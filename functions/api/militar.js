// Cloudflare Pages Function: /api/militar
// Camada "Militar" da página Mapa (pedido da equipe, 22/12): aviões de registro militar que estão no ar
// e transmitindo posição, pelo adsb.lol (dados abertos ODbL 1.0, com crédito). Avião com o sinal desligado não aparece.
// O adsb.lol libera 500 consultas por dia por IP sem chave: aqui é 1 consulta a cada 3 minutos no máximo por data center
// (480 por dia, mesmo com a camada ligada o dia inteiro), mais a lista dos presidenciais a cada 30 min (48 por dia),
// e só quando alguém liga a camada. Se a fonte recusar, a camada mostra a última lista boa, com a hora dela. Entre as leituras, o mapa
// estima a posição de cada avião pela velocidade e pelo rumo. Se ele recusar (429) ou cair, devolve a última lista boa só se tiver até 10 min, com a hora dela; depois disso, "sem sinal".
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
let CHAVE_ADSB = '';
const cab = (url) => (CHAVE_ADSB && url.includes('api.adsb.lol') ? { ...UA, 'x-api-key': CHAVE_ADSB } : UA);
let TRES = 180;
// Chave grátis do adsb.lol (ADSBLOL_KEY, posta pela equipe no Cloudflare): a mesma cota diária de 1.000 consultas da busca de voo.
// Sem chave, o adsb.lol conta 500 por dia por IP, e o IP de saída do Cloudflare é dividido com outros sites, por isso o 429 de 25/12.
// Com chave: a lista militar é lida a cada 5 min (288 por dia) enquanto sobrarem mais de 200 consultas no dia; abaixo disso,
// a camada volta a tentar sem chave, e as últimas 200 ficam para quem está seguindo um voo. As contas são as mesmas do /api/voo.
// Leitura dividida entre os pontos do Cloudflare (25/12): com o KV "danuzio-leituras" (ligação LEITURAS, criada no deploy),
// a última lista boa fica guardada para todos os data centers. Quem chega primeiro depois de 4 min lê a fonte e grava;
// os outros usam a mesma lista. Assim a fonte recebe no máximo ~1 leitura a cada 4 min no site inteiro (~360 gravações
// por dia, dentro das 1.000 do plano grátis do KV). Sem o KV, tudo segue como antes, cada data center por conta própria.
const KV_MIL = 'militar:v1', KV_FRESCA = 240e3, KV_RESERVA = 600e3;
const lerKV = async (env) => { if (!env?.LEITURAS) return null; try { return await env.LEITURAS.get(KV_MIL, { type: 'json', cacheTtl: 30 }); } catch { return null; } };
// 28/12 (equipe: espaçar as consultas e respeitar o limite do adsb.lol): depois de uma recusa, nenhum data center pergunta de novo
// antes do prazo; cada recusa seguida dobra a espera (2, 4, 8... até 30 min, ou o Retry-After deles, se for maior). Volta ao normal na 1ª leitura boa
const KV_PAUSA = 'militar:pausa';
const lerPausa = async (env) => { if (!env?.LEITURAS) return null; try { return await env.LEITURAS.get(KV_PAUSA, { type: 'json', cacheTtl: 30 }); } catch { return null; } };
const gravaPausa = (env, n, retry, w) => { if (!env?.LEITURAS) return 0; const seg = Math.min(Math.max(retry || 0, 120 * 2 ** Math.min(n - 1, 4)), 1800);
  w(env.LEITURAS.put(KV_PAUSA, JSON.stringify({ ate: Date.now() + seg * 1000, n }), { expirationTtl: 7200 }).catch(() => {})); return seg; };
const gravaKV = (env, corpo, w) => { if (env?.LEITURAS) w(env.LEITURAS.put(KV_MIL, JSON.stringify({ lidoEm: Date.now(), corpo }), { expirationTtl: 3600 }).catch(() => {})); };
const VOO = (q) => new Request(`https://danuzio.pages.dev/api/voo?${q}`);
const diaUTC = () => new Date().toISOString().slice(0, 10);
const viraEm = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const lerNum = async (k) => { const h = await caches.default.match(VOO(k)); return h ? Number(await h.text()) || 0 : 0; };
const gravaNum = (k, n, w) => w(caches.default.put(VOO(k), new Response(String(n), { headers: { 'Cache-Control': `public, max-age=${Math.max(60, Math.round((viraEm() - Date.now()) / 1000))}` } })));
const podeChave = async () => {
  const [restam, usadas, bloqueio] = await Promise.all([lerNum(`restam-${diaUTC()}`), lerNum(`usadas-${diaUTC()}`), lerNum('bloqueio')]);
  if (bloqueio > Date.now()) return false;
  return (restam || Math.max(0, 1000 - usadas)) > 200;
};
const conta = async (r, w) => {
  if (!CHAVE_ADSB) return;
  const resta = Number(r.headers.get('x-ratelimit-remaining'));
  if (r.headers.has('x-ratelimit-remaining') && Number.isFinite(resta)) gravaNum(`restam-${diaUTC()}`, Math.max(1, resta), w);
  gravaNum(`usadas-${diaUTC()}`, (await lerNum(`usadas-${diaUTC()}`)) + 1, w);
};
// o site no ar e a prévia usam a mesma cópia guardada, para não consultar o adsb.lol em dobro
const CHAVE = (q) => new Request(`https://danuzio.pages.dev/api/militar?${q}`);

// faixas de endereço ICAO (Anexo 10 da OACI): o país onde o avião é registrado
const FAIXAS = [
  ['A00000', 'AFFFFF', 'EUA'], ['E40000', 'E7FFFF', 'Brasil'], ['400000', '43FFFF', 'Reino Unido'], ['380000', '3BFFFF', 'França'],
  ['3C0000', '3FFFFF', 'Alemanha'], ['300000', '33FFFF', 'Itália'], ['340000', '37FFFF', 'Espanha'], ['100000', '1FFFFF', 'Rússia'],
  ['780000', '7BFFFF', 'China'], ['840000', '87FFFF', 'Japão'], ['C00000', 'C3FFFF', 'Canadá'], ['7C0000', '7FFFFF', 'Austrália'],
  ['800000', '83FFFF', 'Índia'], ['738000', '73FFFF', 'Israel'], ['4B8000', '4BFFFF', 'Turquia'], ['480000', '487FFF', 'Holanda'],
  ['448000', '44FFFF', 'Bélgica'], ['488000', '48FFFF', 'Polônia'], ['4A8000', '4AFFFF', 'Suécia'], ['478000', '47FFFF', 'Noruega'],
  ['458000', '45FFFF', 'Dinamarca'], ['468000', '46FFFF', 'Grécia'], ['4B0000', '4B7FFF', 'Suíça'], ['440000', '447FFF', 'Áustria'],
  ['508000', '50FFFF', 'Ucrânia'], ['E00000', 'E3FFFF', 'Argentina'], ['E80000', 'E80FFF', 'Chile'], ['0AC000', '0ACFFF', 'Colômbia'],
  ['0D8000', '0DFFFF', 'Venezuela'], ['0D0000', '0D7FFF', 'México'], ['0B0000', '0B0FFF', 'Cuba'], ['710000', '717FFF', 'Arábia Saudita'],
  ['896000', '896FFF', 'Emirados Árabes'], ['730000', '737FFF', 'Irã'], ['718000', '71FFFF', 'Coreia do Sul'], ['899000', '8993FF', 'Taiwan'],
  ['490000', '497FFF', 'Portugal'], ['460000', '467FFF', 'Finlândia'], ['498000', '49FFFF', 'República Tcheca'], ['470000', '477FFF', 'Hungria'],
  ['4A0000', '4A7FFF', 'Romênia'], ['4CA000', '4CAFFF', 'Irlanda'], ['C80000', 'C87FFF', 'Nova Zelândia'], ['008000', '00FFFF', 'África do Sul'],
  ['010000', '017FFF', 'Egito'], ['760000', '767FFF', 'Paquistão'], ['06A000', '06A3FF', 'Catar'], ['706000', '706FFF', 'Kuwait'],
  ['E84000', 'E84FFF', 'Peru'], ['E90000', 'E90FFF', 'Uruguai'], ['E88000', 'E88FFF', 'Paraguai'], ['E94000', 'E94FFF', 'Bolívia'],
  ['4D0000', '4D03FF', 'Luxemburgo (aviões da OTAN)'],
].map(([a, b, p]) => [parseInt(a, 16), parseInt(b, 16), p]);
// nomes dos tipos mais comuns (código ICAO do modelo), para o leitor entender o que é
const TIPOS = {
  C17: 'Boeing C-17 Globemaster, cargueiro', C30J: 'C-130J Hercules, cargueiro', C130: 'C-130 Hercules, cargueiro', C5M: 'C-5 Galaxy, cargueiro',
  C27J: 'C-27J Spartan, cargueiro', A400: 'Airbus A400M, cargueiro', E390: 'Embraer KC-390, cargueiro', K35R: 'KC-135, avião de reabastecimento', K35T: 'KC-135T, avião de reabastecimento', K35E: 'KC-135E, avião de reabastecimento',
  KC46: 'KC-46 Pegasus, avião de reabastecimento', E3TF: 'E-3 Sentry, avião-radar (AWACS)', E3CF: 'E-3 Sentry, avião-radar (AWACS)',
  E2: 'E-2 Hawkeye, avião-radar', E6: 'E-6 Mercury, comando e comunicação', P8: 'P-8 Poseidon, patrulha marítima', R135: 'RC-135, avião de espionagem eletrônica',
  B52: 'B-52, bombardeiro', B1: 'B-1 Lancer, bombardeiro', B2: 'B-2 Spirit, bombardeiro', F16: 'F-16, caça', F15: 'F-15, caça', F18H: 'F/A-18 Super Hornet, caça',
  F18S: 'F/A-18 Super Hornet, caça', F35: 'F-35, caça', F22: 'F-22 Raptor, caça', A10: 'A-10, avião de ataque', EUFI: 'Eurofighter Typhoon, caça', RFAL: 'Rafale, caça',
  GRIF: 'Gripen, caça', Q4: 'RQ-4 Global Hawk ou MQ-4C Triton, drone de vigilância', Q9: 'MQ-9 Reaper, drone', MQ9: 'MQ-9 Reaper, drone',
  H60: 'Black Hawk ou Seahawk, helicóptero', H47: 'Chinook, helicóptero', H53S: 'CH-53, helicóptero', H64: 'Apache, helicóptero de ataque', EC45: 'UH-72 Lakota, helicóptero',
  AS65: 'MH-65 Dolphin, helicóptero da Guarda Costeira', V22: 'V-22 Osprey, convertiplano', BE20: 'King Air, transporte ou vigilância', LJ35: 'Learjet C-21, transporte',
  C560: 'Cessna Citation, transporte', GLF5: 'Gulfstream, transporte de autoridades', PC12: 'Pilatus PC-12 (U-28), operações especiais', TEX2: 'T-6 Texan II, treinamento',
  TUCA: 'Tucano, treinamento',
  B762: 'Boeing 767, transporte', B763: 'Boeing 767, transporte de autoridades', B764: 'Boeing 767, transporte',
  B752: 'Boeing C-32 (757), transporte de autoridades', KC2: 'Kawasaki C-2, cargueiro', B737: 'Boeing 737 militar (C-40), transporte',
  A332: 'Airbus A330 MRTT, avião de reabastecimento', C295: 'Airbus C-295, cargueiro', CN35: 'CASA CN-235, cargueiro', IL76: 'Ilyushin Il-76, cargueiro',
  P3: 'P-3 Orion, patrulha marítima', C12: 'C-12 Huron, transporte', B350: 'King Air 350, transporte ou vigilância', GLF4: 'Gulfstream IV, transporte de autoridades',
};

// silhueta (forma) e grupo de cada avião, pelo código de tipo do banco do adsb.lol
const FORMA = {}, GRUPO = {};
const poe = (obj, valor, lista) => lista.split(' ').forEach((t) => (obj[t] = valor));
poe(FORMA, 'caca', 'F16 F15 F18H F18S F18 F35 F22 F14 F5 F4 A10 EUFI RFAL GRIF M2K MG29 SU27 SU30 SU35 SU24 SU25 J10 J11 HAWK T38 B1 TOR AMX');
poe(FORMA, 'grande', 'C17 C5M C5 C30J C130 C27J A400 E390 K35R K35T K35E KC46 KC10 DC10 R135 C135 B52 P8 E6 E4 B742 B748 B752 B762 B763 B764 B737 B738 B739 B736 B77W B77L A332 A333 A359 A310 IL76 IL96 A124 Y20 C160 C295 CN35 KC2 MRTT');
poe(FORMA, 'radar', 'E3TF E3CF E7WW E737 E2 A50 E767');
poe(FORMA, 'b2', 'B2');
poe(FORMA, 'heli', 'H60 H47 H53 H53S H64 H1 UH1 EC45 EC35 EC55 EC25 EC30 AS65 AS32 AS50 AS55 A139 A169 NH90 B212 B412 B06 S92 LYNX EH10 PUMA H160 H500 MI8 MI24 V22');
poe(FORMA, 'drone', 'Q4 Q9 MQ9 RQ4 MQ1 Q1 U2 HRON TB2 Q25');
poe(GRUPO, 'juizo', 'E6 E4');
poe(GRUPO, 'espiao', 'R135 U2 Q4 RQ4 P8 E3TF E3CF E7WW E737 E2 A50 E767 EP3 P3');
poe(GRUPO, 'reabast', 'K35R K35T K35E KC46 KC10 MRTT');
poe(GRUPO, 'bomb', 'B52 B1 B2 TU95 T160 TU22');
// E-4B (Juízo Final) tem o código de tipo do 747-200; vai pela matrícula
const E4B = new Set(['73-1676', '73-1677', '74-0787', '75-0125']);
const NOME_GRUPO = { juizo: 'Posto de comando aéreo ("Avião do Juízo Final")', espiao: 'Espionagem, vigilância ou radar', reabast: 'Reabastecedor', bomb: 'Bombardeiro' };

// aviões de chefes de Estado e de governo, pelo código ICAO conferido no hexdb.io (22/12/2026)
const PRESIDENCIAIS = {
  adfdf8: ['EUA', 'VC-25A 82-8000 (Boeing 747)'], adfdf9: ['EUA', 'VC-25A 92-9000 (Boeing 747)'],
  e400d9: ['Brasil', 'VC-1A 2101 Santos-Dumont (Airbus A319)'],
  '3b76ae': ['França', 'Airbus A330 F-RARF'],
  '3ea12c': ['Alemanha', 'Airbus A350 10+01'], '3f5d91': ['Alemanha', 'Airbus A350 10+02'], '3e854f': ['Alemanha', 'Airbus A350 10+03'],
  '43c6f9': ['Reino Unido', 'Airbus Voyager ZZ336'],
  '800585': ['Índia', 'Boeing 777 K7066'], '800c3d': ['Índia', 'Boeing 777 K7067'],
  '87c002': ['Japão', 'Boeing 777 80-1111'], '87c003': ['Japão', 'Boeing 777 80-1112'],
  '4bd24b': ['Turquia', 'Boeing 747-8 TC-TRK'], '7386c0': ['Israel', 'Boeing 767 4X-ISR'],
};
// indicativos que só existem com o chefe de Estado a bordo
const INDICATIVO_CHEFE = /^(AF1|AIRFORCE1|AIC001|KAF001)$/;
const pais = (hex) => {
  if (String(hex || '').startsWith('~')) return ''; // endereço provisório, não diz o país
  const n = parseInt(String(hex), 16);
  if (!Number.isFinite(n)) return '';
  for (const [a, b, p] of FAIXAS) if (n >= a && n <= b) return p;
  return '';
};

// Aviões que saíram da lista (25/12, equipe: "Deixa eles aparecendo onde pousaram"): só avião que o radar aberto leu de
// verdade. Visto no solo = "pousou"; última leitura baixa (até 1.500 m) = "provavelmente pousou" (24 h); sumiu no alto =
// "sinal perdido" (90 min, para quem some no alto, como nas Montanhas Rochosas; só o do movimento é desenhado). Sai antes se voltar a aparecer voando. Fica no mesmo registro da leitura, sem gravação a mais.
export function atualizaPousos(antes, pousosAntes, atual, bruto, agora = Date.now()) {
  const vivos = new Set(atual.map((a) => a.hex));
  const chao = new Map((bruto?.ac || []).filter((a) => a.alt_baro === 'ground' && Number.isFinite(a.lat) && Number.isFinite(a.lon)).map((a) => [String(a.hex).toLowerCase(), a]));
  // 26/12: só os do tipo que forma o movimento incomum (reabastecedores e bombardeiros); torre e o resto ficam de fora
  const doMov = (p) => (p.grupo === 'reabast' || p.grupo === 'bomb') && p.tipo !== 'TWR' && p.reg !== 'TWR';
  const lista = (pousosAntes || []).filter((p) => Date.parse(p.ate) > agora && !vivos.has(p.hex) && doMov(p));
  const ja = new Set(lista.map((p) => p.hex));
  for (const p of antes || []) {
    if (!p?.hex || vivos.has(p.hex) || ja.has(p.hex) || !Number.isFinite(p.lat)) continue;
    // baixo: até 1.500 m, ou até 4.000 m já devagar (em descida para pousar), porque a leitura é de 4 em 4 min
    const g = chao.get(p.hex), baixo = Number.isFinite(p.alt) && (p.alt <= 1500 || p.alt <= 4500); // 26/12: até 4.500 m; a página só desenha como pousado se houver base no rumo
    const estado = g ? 'pousou' : baixo ? 'provavel' : 'perdido';
    // 29/12 (equipe: "deveria ser automático"): qualquer militar que some voando alto fica 60 min na última posição; pousos seguem só os do movimento
    if (!doMov(p) && estado !== 'perdido') continue;
    lista.push({ hex: p.hex, reg: p.reg || '', voo: p.voo || '', tipo: p.tipo || '', desc: p.desc || '', grupo: p.grupo || '', forma: p.forma || 'outro', pais: p.pais || '',
      lat: g ? +g.lat.toFixed(3) : p.lat, lon: g ? +g.lon.toFixed(3) : p.lon, alt: g ? 0 : p.alt, rumo: p.rumo ?? null,
      t: g ? new Date(agora).toISOString() : p.t, estado, ate: new Date(agora + (estado === 'perdido' ? (doMov(p) ? 90 : 60) * 6e4 : 24 * 36e5)).toISOString() });
  }
  return lista.slice(-300);
}

// 26/12 (equipe: "quase todos os aviões militares dos EUA"): quem chega sem posição exata, só com a região da antena
// que ouviu (rr_lat/rr_lon), vira uma região aproximada, nunca um avião num ponto. Fora: torre, teste e altura absurda.
// 26/12 (equipe: "Não entendi esse círculo"): jato executivo com matrícula civil, sem operador militar conhecido, não é
// militar, mesmo que a fonte marque assim (ex.: PS-SMB, Citation de matrícula brasileira). Ficam os usados por militares e conhecidos.
const EXECUTIVOS = new Set('C25A C25B C25C C25M C510 C525 C550 C560 C56X C650 C680 C68A C700 C750 CL30 CL35 E50P E55P E545 E550 E35L E135 LJ31 LJ35 LJ40 LJ45 LJ55 LJ60 LJ70 LJ75 H25B H25C HA4T FA10 FA20 FA50 FA7X FA8X F2TH F900 G150 G280 GALX GLF2 GLF3 GLF4 GLF5 GLF6 GL5T GL7T GLEX CL60 PC12 PC24 SF50 PRM1 BE40 EA50 P180 TBM7 TBM8 TBM9'.split(' '));
const MIL_CONHECIDOS = new Set(['N291SR']);
const MIL_INDICATIVO = /^(ARTEMIS|ATHENA)/;
export const civil = (a) => {
  const reg = String(a.r || ''), voo = String(a.flight || '').trim();
  if (MIL_CONHECIDOS.has(reg) || MIL_INDICATIVO.test(voo)) return false;
  const regCivil = /^[A-Z0-9]{1,2}-[A-Z0-9]{3,5}$/.test(reg) || /^N\d[0-9A-Z]{0,4}$/.test(reg);
  return regCivil && EXECUTIVOS.has(a.t || '') && !a.ownOp;
};
// 29/12 (equipe: "Quero esses que faltaram aparecendo no mapa", "deveria ser automático"): militar que a fonte manda sem posição de agora.
// Com a última posição lida (lastPosition) de até 60 min: fica nela, como "última posição". Só com a região da antena (rr_lat/rr_lon):
// fica no ponto aproximado, como "posição aproximada". Nada disso para quem está no chão ou baixo (abaixo de 1.500 m)
// 29/12: P-8 não voa acima de ~12.500 m; a essa altura, com tipo P-8 na fonte, é quase sempre o MQ-4C Triton (indicativo BLKCAT)
export const corrigeTriton = (a) => (a.tipo === 'P8' && a.alt > 12500 ? { ...a, forma: 'drone', desc: 'provável MQ-4C Triton, drone de vigilância (a fonte diz P-8)' } : a);
export function semPosicao(j, agora = Date.now()) {
  const out = [];
  for (const a of j?.ac || []) {
    if (Number.isFinite(a.lat) && (a.seen_pos ?? 0) <= 600) continue;
    if (a.alt_baro === 'ground' || (typeof a.alt_baro === 'number' && (a.alt_baro < 5000 || a.alt_baro > 70000))) continue;
    if (a.t === 'TWR' || a.r === 'TWR' || civil(a) || (!a.r && !a.t)) continue;
    const ult = Number.isFinite(a.lastPosition?.lat) && (a.lastPosition.seen_pos ?? 9e9) <= 3600 ? a.lastPosition : Number.isFinite(a.lat) && (a.seen_pos ?? 9e9) <= 3600 ? a : null;
    const est = ult ? 'perdido' : Number.isFinite(a.rr_lat) && Number.isFinite(a.rr_lon) ? 'aprox' : null;
    if (!est) continue;
    const [b] = enxuga({ ac: [{ ...a, lat: ult ? ult.lat : a.rr_lat, lon: ult ? ult.lon : a.rr_lon, seen_pos: 0, lastPosition: undefined }], now: agora }, agora);
    if (!b) continue;
    out.push({ ...b, lat: +b.lat.toFixed(est === 'aprox' ? 1 : 3), lon: +b.lon.toFixed(est === 'aprox' ? 1 : 3), rumo: est === 'aprox' ? null : b.rumo, estado: est,
      t: new Date(agora - (ult ? (ult.seen_pos ?? 0) : (a.seen ?? 0)) * 1000).toISOString() });
  }
  return out.slice(0, 80);
}
export function aproximados(j) {
  const out = [];
  for (const a of j?.ac || []) {
    if (Number.isFinite(a.lat) || Number.isFinite(a.lastPosition?.lat) || !Number.isFinite(a.rr_lat) || !Number.isFinite(a.rr_lon)) continue;
    const voo = (a.flight || '').replace(/[^A-Za-z0-9-]/g, '');
    if (a.t === 'TWR' || a.r === 'TWR' || /^TEST/i.test(voo) || /^C[0-7]$/.test(a.category || '') || a.alt_baro === 'ground') continue;
    if (typeof a.alt_baro === 'number' && (a.alt_baro > 60000 || a.alt_baro < 0)) continue;
    if ((a.seen ?? 0) > 600) continue;
    // 26/12: sem matrícula e sem tipo não entra (não dá para dizer o que é); KC-46 vem como B762 com matrícula AA-46NNN
    if (!a.r && !a.t) continue;
    if (civil(a)) continue;
    const kc46 = a.t === 'B762' && /^\d{2}-46\d{3}$/.test(a.r || '');
    out.push({ hex: String(a.hex || '').toLowerCase(), voo, reg: a.r || '', tipo: a.t || '', desc: kc46 ? 'KC-46 Pegasus, avião de reabastecimento' : a.desc || TIPOS[a.t] || '', lat: +a.rr_lat.toFixed(1), lon: +a.rr_lon.toFixed(1) });
  }
  return out.slice(0, 60);
}
export function enxuga(j, agoraMs) {
  // o adsb.lol manda "now" em milissegundos (a versão antiga mandava em segundos)
  const base = Number.isFinite(j?.now) ? (j.now < 1e12 ? j.now * 1000 : j.now) : agoraMs;
  const out = [];
  for (let a of j?.ac || []) {
    // sem posição nova (só sinal Mode S), vale a última posição da fonte se tiver até 10 min (25/12: 2 dos KC-135 do movimento)
    if (!Number.isFinite(a.lat) && Number.isFinite(a.lastPosition?.lat) && Number.isFinite(a.lastPosition?.lon)) a = { ...a, lat: a.lastPosition.lat, lon: a.lastPosition.lon, seen_pos: a.lastPosition.seen_pos };
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon)) continue;
    if (a.alt_baro === 'ground' || (a.seen_pos ?? 0) > 600) continue; // só quem está no ar, com posição dos últimos 10 min
    // torre, veículo de solo e obstáculo não são avião (25/12: torre "TWR" PHXT01 aparecia na lista); categoria C0 a C7 do ADS-B
    if (a.t === 'TWR' || a.r === 'TWR' || /^C[0-7]$/.test(a.category || '')) continue;
    if (!PRESIDENCIAIS[String(a.hex || '').toLowerCase()] && civil(a)) continue;
    const hex = String(a.hex || '').toLowerCase(), pres = PRESIDENCIAIS[hex], voo = (a.flight || '').replace(/[^A-Za-z0-9-]/g, '');
    // o KC-46 vem como B762 (25/12: DECOR70, matrícula 22-46100); a matrícula 'AA-46NNN' separa ele do 767 de transporte
    const kc46 = a.t === 'B762' && /^\d{2}-46\d{3}$/.test(a.r || '');
    const t = a.t || '', grupo = pres ? 'pres' : E4B.has(a.r) ? 'juizo' : kc46 ? 'reabast' : GRUPO[t] || '';
    out.push({
      hex, forma: pres || E4B.has(a.r) ? 'grande' : FORMA[t] || 'outro', grupo, funcao: pres ? 'Avião presidencial' : NOME_GRUPO[grupo] || '',
      ...(pres ? { presPais: pres[0], presAviao: pres[1], chefe: INDICATIVO_CHEFE.test(voo) } : {}),
      lat: +a.lat.toFixed(3), lon: +a.lon.toFixed(3), voo, reg: a.r || '', tipo: a.t || '', desc: E4B.has(a.r) ? 'E-4B Nightwatch, posto de comando aéreo' : kc46 ? 'KC-46 Pegasus, avião de reabastecimento' : a.desc || TIPOS[t] || '',
      dono: a.ownOp || '', pais: pres ? pres[0] : pais(a.hex), alt: typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null,
      vel: a.gs ? Math.round(a.gs * 1.852) : null, rumo: Number.isFinite(a.track) ? Math.round(a.track) : Number.isFinite(a.true_heading) ? Math.round(a.true_heading) : Number.isFinite(a.mag_heading) ? Math.round(a.mag_heading) : null,
      t: new Date(base - (a.seen_pos ?? 0) * 1000).toISOString(),
    });
  }
  return out;
}

async function presidenciais(request, waitUntil) {
  const cache = caches.default, chave = CHAVE('pres=3');
  const salvo = await cache.match(chave);
  // a validade vai dentro da cópia: a chave é do endereço do site no ar e o cache dele pode não expirar sozinho
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && g.ate > Date.now()) return g.lista; }
  const r = await fetch(`https://api.adsb.lol/v2/hex/${Object.keys(PRESIDENCIAIS).join(',')}`, { headers: cab('https://api.adsb.lol/'), cache: 'no-store', signal: AbortSignal.timeout(9000) });
  await conta(r, waitUntil);
  if (!r.ok) throw new Error(`adsb.lol respondeu ${r.status}`);
  const lista = enxuga(await r.json(), Date.now());
  waitUntil(cache.put(chave, new Response(JSON.stringify({ ate: Date.now() + 1800e3, lista }), { headers: { 'Cache-Control': 'public, max-age=1800' } })));
  return lista;
}

// cópia guardada no cache do data center (com validade) e resposta ao navegador (sem cache, para não repetir leitura velha)
const responde = (corpo, segundos) => new Response(JSON.stringify(corpo), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${segundos}` },
});
// fonte e licença em toda resposta (ODbL 1.0: atribuição e lista derivada aberta sob a mesma licença, ver /metodologia/#dados-abertos)
// 27/12 (equipe: "preciso identificar todos na hora de um ataque em Cuba"): consulta por área sobre Cuba e o sul da Flórida,
// para pegar helicópteros, drones e aviões de governo que não entram na lista militar. Duas áreas de 250 milhas náuticas
// (oeste: Havana, Pinar del Río, Keys e Miami; leste: Camagüey a Guantánamo), uma lida por vez a cada 4 min (cada uma
// renova a cada 8 min), para caber na cota diária do adsb.lol junto com a lista militar.
const AREAS = [[23.0, -81.6], [21.0, -77.0]];
const GOVERNO = /guard|police|polic[ií]a|gobierno|government|army|navy|air force|fuerza|customs|\bcbp\b|homeland|sheriff|ej[eé]rcito|marina|fab\b/i;
const naArea = (a) => (a.dbFlags & 1) || a.category === 'A7' || a.category === 'B6' || /^7[567]00$/.test(a.squawk || '') || GOVERNO.test(a.ownOp || '');
export async function lerArea(env, waitUntil) {
  const cache = caches.default, agora = Date.now(), vez = Math.floor(agora / 240e3) % AREAS.length;
  CHAVE_ADSB = env?.ADSBLOL_KEY && (await podeChave()) ? env.ADSBLOL_KEY : '';
  const listas = [];
  let leu = false;
  for (let i = 0; i < AREAS.length; i++) {
    const k = CHAVE('area=' + i); const s = await cache.match(k); let g = s ? await s.json().catch(() => null) : null;
    if ((!g || (g.ate < agora && i === vez)) && !leu) {
      leu = true;
      try {
        const [la, lo] = AREAS[i];
        const r = await fetch(`https://api.adsb.lol/v2/point/${la}/${lo}/250`, { headers: cab('https://api.adsb.lol/'), cache: 'no-store', signal: AbortSignal.timeout(12000) });
        await conta(r, waitUntil);
        if (!r.ok) throw new Error('adsb.lol ' + r.status);
        const j = await r.json();
        const avioes = enxuga({ ...j, ac: (j.ac || []).filter(naArea) }, agora).map((a) => ({ ...a, area: true }));
        g = { avioes, lidoEm: agora, ate: agora + 480e3 };
        waitUntil(cache.put(k, new Response(JSON.stringify(g), { headers: { 'Cache-Control': 'public, max-age=1800' } })));
      } catch {}
    }
    if (g && agora - g.lidoEm < 20 * 6e4) listas.push(...g.avioes);
  }
  const vistos = new Set(); return listas.filter((a) => !vistos.has(a.hex) && vistos.add(a.hex));
}
// rastro (27/12): a cada leitura nova, a posição de cada avião fica guardada por 1 hora em fatias de 3 min neste data center;
// ao tocar no avião, o Mapa pede as fatias e desenha o caminho da última hora que o site viu (grátis, sem consulta extra à fonte)
const FATIA = 180e3;
export async function guardaRastro(avioes, waitUntil, pref = 'r') {
  if (!avioes?.length) return;
  const k = CHAVE(`rastro=${pref}${Math.floor(Date.now() / FATIA)}`);
  if (await caches.default.match(k)) return;
  const pos = {}; for (const a of avioes) pos[a.hex] = [a.lon, a.lat, Date.parse(a.t) || Date.now()];
  waitUntil(caches.default.put(k, new Response(JSON.stringify(pos), { headers: { 'Cache-Control': 'public, max-age=3900' } })));
}
export async function leRastro(hex) {
  const agora = Math.floor(Date.now() / FATIA), pts = [];
  const ks = []; for (let i = 20; i >= 0; i--) for (const p of ['r', 'a']) ks.push(CHAVE(`rastro=${p}${agora - i}`));
  const rs = await Promise.all(ks.map((k) => caches.default.match(k).then((r) => (r ? r.json() : null)).catch(() => null)));
  for (const j of rs) { const p = j?.[hex]; if (p && !pts.some((x) => x[2] === p[2])) pts.push(p); }
  return pts.sort((a, b) => a[2] - b[2]);
}
export const LICENCA_ADSB = { fonte: 'adsb.lol', fonteUrl: 'https://www.adsb.lol/', licenca: 'ODbL 1.0', licencaUrl: 'https://opendatacommons.org/licenses/odbl/1.0/' };
// 25/12 (site vai ser divulgado; plano grátis = 100 mil chamadas de Function por dia na conta): o navegador guarda a
// resposta até a próxima leitura esperada (até 4 min), e o mapa pede de novo sem gastar chamada enquanto isso vale
let SEG_LEITOR = 60;
const aoLeitor = (corpo, seg = SEG_LEITOR) => new Response(JSON.stringify({ ...corpo, ...LICENCA_ADSB, agora: new Date().toISOString() }), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': `private, max-age=${Math.max(20, Math.min(240, Math.round(seg)))}` },
});

export async function onRequestGet({ request, waitUntil, env }) {
  const cache = caches.default;
  const chave = CHAVE('v=8');
  // sem sinal novo, a lista anterior só vale por 10 min (equipe, 25/12: "Tem que ser em tempo real")
  const reserva = CHAVE('reserva=4');
  // ?teste=1 (só na prévia): ignora a cópia guardada, para conferir a resposta do adsb.lol na hora
  const teste = new URL(request.url).hostname.startsWith('previa.') && new URL(request.url).searchParams.has('teste');
  const salvo = teste ? null : await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && g.ate > Date.now()) { const s = (g.ate - Date.now()) / 1000; delete g.ate; return aoLeitor(g, s); } }
  const kv = teste ? null : await lerKV(env), idadeKV = kv?.lidoEm ? Date.now() - kv.lidoEm : Infinity;
  if (kv?.corpo?.avioes?.length && idadeKV < KV_FRESCA) {
    const seg = Math.max(30, Math.round((KV_FRESCA - idadeKV) / 1000));
    waitUntil(cache.put(chave, responde({ ...kv.corpo, ate: Date.now() + seg * 1000 }, seg)));
    guardaRastro(kv.corpo.avioes, waitUntil);
    return aoLeitor(kv.corpo, seg);
  }
  CHAVE_ADSB = env?.ADSBLOL_KEY && (await podeChave()) ? env.ADSBLOL_KEY : '';
  TRES = CHAVE_ADSB ? 300 : 180;
  const pausa = teste ? null : await lerPausa(env);
  try {
    if (pausa?.ate > Date.now()) throw Object.assign(new Error(`adsb.lol em pausa por limite, nova consulta às ${new Date(pausa.ate).toISOString().slice(11, 16)} UTC`), { espera: Math.round((pausa.ate - Date.now()) / 1000), pausado: true });
    // sem número no fim do endereço (23/12): com ele o pedido furava a cópia rápida do próprio adsb.lol e voltava 429
    let r = await fetch('https://api.adsb.lol/v2/mil', { headers: cab('https://api.adsb.lol/'), cache: 'no-store', signal: AbortSignal.timeout(12000) });
    await conta(r, waitUntil);
    // 26/12: sem a chave, o IP de saída dividido do Cloudflare leva 429 e o mapa ficava sem aviões; tenta uma vez com a chave
    if (r.status === 429 && !CHAVE_ADSB && env?.ADSBLOL_KEY) {
      CHAVE_ADSB = env.ADSBLOL_KEY;
      r = await fetch('https://api.adsb.lol/v2/mil', { headers: cab('https://api.adsb.lol/'), cache: 'no-store', signal: AbortSignal.timeout(12000) });
      await conta(r, waitUntil);
    }
    if (r.status === 429 && CHAVE_ADSB) gravaNum('bloqueio', Date.now() + 15 * 6e4, waitUntil);
    if (r.status === 429 || r.status === 503) { const seg = gravaPausa(env, (pausa?.n || 0) + 1, parseInt(r.headers.get('Retry-After') || '', 10), waitUntil); if (seg) throw Object.assign(new Error(`adsb.lol respondeu ${r.status}, nova consulta em ${Math.round(seg / 60)} min`), { espera: seg }); }
    if (!r.ok) {
      const espera = Math.min(Math.max(parseInt(r.headers.get('Retry-After') || '', 10) || TRES, 60), 3600);
      throw Object.assign(new Error(`adsb.lol respondeu ${r.status}${teste ? ' | retry-after ' + r.headers.get('Retry-After') + ' | ' + (await r.text().catch(() => '')).slice(0, 200) : ''}`), { espera });
    }
    const bruto = await r.json();
    const avioes = enxuga(bruto, Date.now()).map(corrigeTriton);
    // os presidenciais que não são militares (ex.: Turquia, Índia) vêm de uma consulta à parte, guardada por 30 min
    const ja = new Set(avioes.map((a) => a.hex));
    const pres = await presidenciais(request, waitUntil).catch(() => []);
    for (const a of pres) if (!ja.has(a.hex)) avioes.push(a);
    const fonteHora = Number.isFinite(bruto?.now) ? new Date(bruto.now < 1e12 ? bruto.now * 1000 : bruto.now).toISOString() : null;
    const corpo = { atualizado: new Date().toISOString(), fonteHora, avioes, fonte: 'adsb.lol (ODbL 1.0)' };
    // a leitura anterior (do KV dividido ou da reserva deste data center) diz quem saiu da lista desde então
    let anterior = kv?.corpo || null;
    if (!anterior) { const v = await cache.match(reserva); anterior = v ? await v.json().catch(() => null) : null; }
    corpo.pousados = atualizaPousos(anterior?.avioes, anterior?.pousados, avioes, bruto);
    corpo.semPos = semPosicao(bruto).map(corrigeTriton);
    waitUntil(Promise.all([cache.put(chave, responde({ ...corpo, ate: Date.now() + TRES * 1000 }, TRES)), cache.put(reserva, responde({ ...corpo, ate: Date.now() + 600e3 }, 600))]));
    if (avioes.length) gravaKV(env, corpo, waitUntil);
    if (pausa && env?.LEITURAS) waitUntil(env.LEITURAS.delete(KV_PAUSA).catch(() => {}));
    guardaRastro(avioes, waitUntil);
    return aoLeitor(corpo, TRES);
  } catch (e) {
    const velha = await cache.match(reserva);
    let corpo = velha ? await velha.json().catch(() => null) : null;
    if (!corpo || !(corpo.ate > Date.now())) corpo = { atualizado: null, avioes: [] };
    // a fonte recusou aqui, mas outro data center leu há menos de 10 min: vale a lista dele
    if (!corpo.avioes?.length && kv?.corpo?.avioes?.length && idadeKV < KV_RESERVA) corpo = { ...kv.corpo };
    corpo.semSinal = !corpo.avioes?.length;
    delete corpo.ate;
    corpo.falha = String(e?.message || e).slice(0, 120);
    // 26/12: a falha fica guardada no máximo 2 min (antes seguia o Retry-After, até 1 h sem aviões no mapa)
    const pausa = Math.min(e?.espera || 120, 120);
    waitUntil(cache.put(chave, responde({ ...corpo, ate: Date.now() + pausa * 1000 }, pausa)));
    return aoLeitor(corpo);
  }
}
