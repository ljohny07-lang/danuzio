// Cloudflare Pages Function: /api/voo
// Mapa (pedido da equipe, 25/12): buscar um voo e acompanhar ao vivo, como a tela de bordo do avião,
// e "Todos os aviões" na área que está na tela.
//   /api/voo?q=LA3794   um voo (número do voo, código de rádio como TAM3794, ou matrícula como PR-XMR)
//   /api/voo?lat=-23.5&lon=-46.6&r=120   aviões perto de um ponto (raio em milhas náuticas, até 250)
// Posição: adsb.lol (dados abertos ODbL 1.0, com crédito). Origem e destino: tabela aberta de rotas do
// Virtual Radar Server (domínio público, CC0), servida pelo adsb.lol. A tabela é a rota de costume daquele número de voo,
// então pode estar errada no dia: só mostramos quando a posição do avião combina com ela.
// O adsb.lol libera cerca de 500 consultas por dia por IP sem chave: cada voo fica guardado 15 s e cada área 30 s
// no data center, para quem acompanha o mesmo voo ou a mesma região dividir a mesma consulta.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
// chave gratuita do adsb.lol (quando houver): a equipe põe no Cloudflare como ADSBLOL_KEY; sem ela, vale o limite por endereço
let CHAVE_ADSB = '';
const cab = (url) => (CHAVE_ADSB && url.includes('api.adsb.lol') ? { ...UA, 'x-api-key': CHAVE_ADSB } : UA);
const CHAVE = (q) => new Request(`https://danuzio.pages.dev/api/voo?${q}`);

// código da companhia: o número que o passageiro vê (IATA) para o código de rádio (ICAO)
const IATA = {
  LA: ['TAM', 'LAN'], JJ: ['TAM'], G3: ['GLO'], AD: ['AZU'], '2Z': ['PTB'], H2: ['SKU'], AR: ['ARG'], AA: ['AAL'], UA: ['UAL'], DL: ['DAL'],
  AF: ['AFR'], KL: ['KLM'], LH: ['DLH'], BA: ['BAW'], IB: ['IBE'], TP: ['TAP'], CM: ['CMP'], AV: ['AVA'], EK: ['UAE'], QR: ['QTR'],
  TK: ['THY'], UX: ['AEA'], LX: ['SWR'], AZ: ['ITY'], AC: ['ACA'], AM: ['AMX'], ET: ['ETH'], LO: ['LOT'], EY: ['ETD'], SQ: ['SIA'],
  CX: ['CPA'], NH: ['ANA'], JL: ['JAL'], KE: ['KAL'], QF: ['QFA'], NZ: ['ANZ'], SA: ['SAA'], AT: ['RAM'], MS: ['MSR'], SV: ['SVA'],
  WN: ['SWA'], B6: ['JBU'], AS: ['ASA'], NK: ['NKS'], F9: ['FFT'], FR: ['RYR'], U2: ['EZY'], W6: ['WZZ'], VY: ['VLG'], H3: ['ARE'],
  P5: ['RPB'], '4M': ['LAP'], XL: ['LNE'], JA: ['JAT'], Z8: ['AZN'], OB: ['BOV'], O6: ['ONE'], PZ: ['LAP'], DM: ['DWI'], VB: ['VIV'],
  Y4: ['VOI'], '5D': ['SLI'], CA: ['CCA'], MU: ['CES'], CZ: ['CSN'], AI: ['AIC'], SU: ['AFL'], OS: ['AUA'], SN: ['BEL'], SK: ['SAS'],
  AY: ['FIN'], EI: ['EIN'], VS: ['VIR'], LY: ['ELY'], RJ: ['RJA'], GF: ['GFA'], WY: ['OMA'], KQ: ['KQA'], DT: ['DTA'],
};
const ICAO_IATA = {};
for (const [i, cs] of Object.entries(IATA)) for (const c of cs) if (!ICAO_IATA[c]) ICAO_IATA[c] = i;
ICAO_IATA.TAM = 'LA';
const CIAS = {
  TAM: 'LATAM', LAN: 'LATAM', GLO: 'Gol', AZU: 'Azul', PTB: 'Voepass', ARG: 'Aerolíneas Argentinas', AAL: 'American Airlines', UAL: 'United',
  DAL: 'Delta', AFR: 'Air France', KLM: 'KLM', DLH: 'Lufthansa', BAW: 'British Airways', IBE: 'Iberia', TAP: 'TAP', CMP: 'Copa', AVA: 'Avianca',
  UAE: 'Emirates', QTR: 'Qatar Airways', THY: 'Turkish Airlines', AEA: 'Air Europa', SWR: 'Swiss', ITY: 'ITA Airways', ACA: 'Air Canada',
  AMX: 'Aeroméxico', ETH: 'Ethiopian', ETD: 'Etihad', SKU: 'Sky Airline', ARE: 'LATAM Colombia', BOV: 'BoA', JAT: 'JetSMART', SAA: 'South African',
  RAM: 'Royal Air Maroc', LNE: 'LATAM Equador', LAP: 'LATAM Paraguai', LPE: 'LATAM Peru', ONE: 'Avianca Brasil', SWA: 'Southwest', JBU: 'JetBlue',
};
// nomes dos aviões mais comuns
const TIPOS = {
  A319: 'Airbus A319', A320: 'Airbus A320', A20N: 'Airbus A320neo', A321: 'Airbus A321', A21N: 'Airbus A321neo', A332: 'Airbus A330-200',
  A333: 'Airbus A330-300', A339: 'Airbus A330neo', A359: 'Airbus A350-900', A35K: 'Airbus A350-1000', A388: 'Airbus A380', B737: 'Boeing 737-700',
  B738: 'Boeing 737-800', B38M: 'Boeing 737 MAX 8', B39M: 'Boeing 737 MAX 9', B744: 'Boeing 747-400', B748: 'Boeing 747-8', B752: 'Boeing 757',
  B763: 'Boeing 767-300', B772: 'Boeing 777-200', B77W: 'Boeing 777-300ER', B788: 'Boeing 787-8', B789: 'Boeing 787-9', B78X: 'Boeing 787-10',
  E190: 'Embraer 190', E195: 'Embraer 195', E290: 'Embraer 190-E2', E295: 'Embraer 195-E2', E170: 'Embraer 170', E175: 'Embraer 175',
  AT72: 'ATR 72', AT76: 'ATR 72-600', AT75: 'ATR 72-500', C208: 'Cessna Caravan', E55P: 'Embraer Phenom 300', E50P: 'Embraer Phenom 100',
  LJ40: 'Learjet 40', EC30: 'Airbus H130, helicóptero', B407: 'Bell 407, helicóptero', EC55: 'Airbus H155, helicóptero', BK17: 'Airbus H145, helicóptero',
  S22T: 'Cirrus SR22', PC12: 'Pilatus PC-12', BE20: 'King Air', CL60: 'Challenger 600', GLF6: 'Gulfstream G650', E550: 'Embraer Praetor 600',
};

// fonte e licença em toda resposta (ODbL 1.0, ver /metodologia/#dados-abertos); a rota de costume tem a fonte dela no campo rota
const LICENCA_ADSB = { fonte: 'adsb.lol', fonteUrl: 'https://www.adsb.lol/', licenca: 'ODbL 1.0', licencaUrl: 'https://opendatacommons.org/licenses/odbl/1.0/' };
const json = (corpo, seg = 0) => new Response(JSON.stringify({ ...corpo, ...LICENCA_ADSB }), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': seg ? `public, max-age=${seg}` : 'no-store' },
});
// Cota do adsb.lol (25/12): a chave grátis dá 1.000 consultas por dia, numa janela de 24 h que vira à meia-noite UTC
// (21h de Brasília). Sem chave, ou com a cota no fim, a busca de voo e "Todos os aviões" somem do mapa, para o visitante
// não ver recurso quebrado. A fonte informa quantas consultas restam (x-ratelimit-remaining); quando não informa,
// vale a nossa conta deste data center. Reserva: "Todos os aviões" para quando restarem 300; seguir voo, quando restarem 80;
// e cada voo usa no máximo 150 consultas por dia (cerca de 25 minutos seguindo), para um voo só não gastar tudo.
const LIM_DIA = 1000, RESERVA_TODOS = 300, RESERVA_VOO = 80, MAX_POR_VOO = 150;
const diaUTC = () => new Date().toISOString().slice(0, 10);
const viraEm = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const lerNum = async (k) => { const h = await caches.default.match(CHAVE(k)); return h ? Number(await h.text()) || 0 : 0; };
const gravaNum = (k, n, waitUntil) => waitUntil(caches.default.put(CHAVE(k), new Response(String(n), { headers: { 'Cache-Control': `public, max-age=${Math.max(60, Math.round((viraEm() - Date.now()) / 1000))}` } })));
const cota = async () => {
  if (!CHAVE_ADSB) return { voo: false, todos: false, motivo: 'sem chave' };
  const [restam, usadas, bloqueio] = await Promise.all([lerNum(`restam-${diaUTC()}`), lerNum(`usadas-${diaUTC()}`), lerNum('bloqueio')]);
  if (bloqueio > Date.now()) return { voo: false, todos: false, motivo: 'limite', volta: bloqueio };
  const sobra = restam || Math.max(0, LIM_DIA - usadas);
  return { voo: sobra > RESERVA_VOO, todos: sobra > RESERVA_TODOS, sobra, volta: viraEm() };
};
let ctxEspera = null;
const busca = async (url, ms = 9000) => {
  const r = await fetch(url, { headers: cab(url), cache: 'no-store', signal: AbortSignal.timeout(ms) });
  const w = ctxEspera || (() => {});
  const resta = Number(r.headers.get('x-ratelimit-remaining'));
  if (Number.isFinite(resta) && r.headers.has('x-ratelimit-remaining')) gravaNum(`restam-${diaUTC()}`, Math.max(1, resta), w);
  gravaNum(`usadas-${diaUTC()}`, (await lerNum(`usadas-${diaUTC()}`)) + 1, w);
  if (r.status === 429) {
    const ra = Number(r.headers.get('retry-after'));
    gravaNum('bloqueio', Date.now() + (Number.isFinite(ra) && ra > 0 ? ra * 1000 : 15 * 6e4), w);
    throw Object.assign(new Error('limite'), { limite: true });
  }
  if (!r.ok) throw new Error(`fonte respondeu ${r.status}`);
  return r.json();
};
// guarda no cache do data center por "seg" segundos
const guardado = async (chave, seg, waitUntil, faz) => {
  const cache = caches.default, k = CHAVE(chave);
  const h = await cache.match(k);
  if (h) return h.json();
  const corpo = await faz();
  waitUntil(cache.put(k, json(corpo, seg)));
  return corpo;
};

const RAD = Math.PI / 180, R = 6371;
const dist = (a, b) => {
  const d1 = (b[1] - a[1]) * RAD, d2 = (b[0] - a[0]) * RAD;
  const h = Math.sin(d1 / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(d2 / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
const rumo = (a, b) => {
  const y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD);
  const x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
};
// a rota da tabela combina com o avião? (perto da linha entre os dois aeroportos e apontando para o destino)
const combina = (pos, ori, des, trilha) => {
  const total = dist(ori, des), dOri = dist(ori, pos), dDes = dist(pos, des);
  const desvio = dOri + dDes - total; // 0 quando está em cima da linha
  if (desvio > Math.max(120, total * 0.18)) return false;
  if (dDes > 150 && Number.isFinite(trilha)) {
    const dif = Math.abs(((rumo(pos, des) - trilha + 540) % 360) - 180);
    if (dif > 75) return false;
  }
  return true;
};

const enxuto = (a) => ({
  hex: a.hex, voo: (a.flight || '').trim(), reg: a.r || '', tipo: a.t || '', nomeTipo: TIPOS[a.t] || '',
  lat: a.lat, lon: a.lon, rumo: Number.isFinite(a.track) ? Math.round(a.track) : Number.isFinite(a.true_heading) ? Math.round(a.true_heading) : null,
  alt: a.alt_baro === 'ground' ? 0 : Number.isFinite(a.alt_baro) ? Math.round(a.alt_baro * 0.3048) : Number.isFinite(a.alt_geom) ? Math.round(a.alt_geom * 0.3048) : null,
  noChao: a.alt_baro === 'ground', vel: Number.isFinite(a.gs) ? Math.round(a.gs * 1.852) : null,
  sobe: Number.isFinite(a.baro_rate ?? a.geom_rate) ? Math.round(a.baro_rate ?? a.geom_rate) : null,
  visto: Math.round(a.seen_pos ?? a.seen ?? 0), militar: !!((a.dbFlags || 0) & 1),
});

// "LA 3794", "la3794", "TAM3794", "PR-XMR"
const candidatos = (q) => {
  const t = q.toUpperCase().replace(/\s+/g, '');
  if (/^P[PRSTU]-?[A-Z]{3}$/.test(t)) return { reg: t.replace(/^(P[PRSTU])-?/, '$1-') };
  let m = t.match(/^([A-Z]{3})(\d{1,4}[A-Z]?)$/);
  if (m) return { cs: [m[1] + m[2]], numero: m[2], iata: ICAO_IATA[m[1]] || null };
  m = t.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
  if (m && IATA[m[1]]) return { cs: IATA[m[1]].map((c) => c + m[2]), numero: m[2], iata: m[1] };
  if (/^[A-Z0-9]{3,8}$/.test(t)) return { cs: [t] };
  return null;
};

const rota = async (cs, waitUntil) => guardado(`rota=${cs}`, 6 * 3600, waitUntil, async () => {
  try {
    const j = await busca(`https://vrs-standing-data.adsb.lol/routes/${cs.slice(0, 2)}/${cs}.json`, 6000);
    const ap = (j._airports || []).map((x) => ({ iata: x.iata || x.icao, cidade: x.location || '', nome: x.name || '', lat: x.lat, lon: x.lon }));
    return ap.length >= 2 ? { aeroportos: ap } : { aeroportos: [] };
  } catch { return { aeroportos: [] }; }
});

export async function onRequestGet({ request, waitUntil, env }) {
  CHAVE_ADSB = env?.ADSBLOL_KEY || ''; ctxEspera = waitUntil;
  const u = new URL(request.url), q = (u.searchParams.get('q') || '').trim();
  const fimCota = 'A cota diária de consultas de voo acabou. Volta às 21h de Brasília.';
  try {
    // o mapa pergunta se a busca de voo e "Todos os aviões" estão disponíveis
    if (u.searchParams.has('estado')) { const c = await cota(); return json({ voo: c.voo, todos: c.todos, volta: c.volta || null }, 60); }
    const c0 = await cota();
    if (q) {
      if (!c0.voo) return json({ erro: c0.motivo === 'sem chave' ? 'A busca de voo não está disponível agora.' : fimCota, cota: true });
      const c = candidatos(q);
      if (!c) return json({ erro: 'Digite o número do voo, como LA 3794, ou a matrícula, como PR-XMR.' });
      let achado = null, cs = '';
      if (c.reg) {
        const j = await guardado(`reg=${c.reg}`, 8, waitUntil, () => busca(`https://api.adsb.lol/v2/reg/${c.reg}`));
        achado = (j.ac || [])[0] || null; cs = (achado?.flight || '').trim();
      } else {
        const porVoo = await lerNum(`voo-${diaUTC()}-${c.cs[0]}`);
        if (porVoo >= MAX_POR_VOO) return json({ erro: 'Este voo já foi acompanhado bastante hoje e atingiu a reserva dele. Volta às 21h de Brasília.', cota: true });
        for (const x of c.cs) {
          const j = await guardado(`cs=${x}`, 8, waitUntil, async () => { gravaNum(`voo-${diaUTC()}-${c.cs[0]}`, (await lerNum(`voo-${diaUTC()}-${c.cs[0]}`)) + 1, waitUntil); return busca(`https://api.adsb.lol/v2/callsign/${x}`); });
          const a = (j.ac || []).find((v) => Number.isFinite(v.lat));
          if (a) { achado = a; cs = x; break; }
        }
      }
      if (!achado || !Number.isFinite(achado.lat)) return json({ erro: 'Esse voo não está no ar agora, ou o avião está sem sinal (comum sobre o mar e em partes da Amazônia).', fonte: 'adsb.lol (ODbL 1.0)' });
      const av = enxuto(achado);
      const pre = cs.slice(0, 3);
      const iata = c.iata || ICAO_IATA[pre] || null, numero = c.numero || cs.slice(3);
      const corpo = { ...av, codigo: cs, cia: CIAS[pre] || '', vooIata: iata && numero ? `${iata} ${numero}` : '', fonte: 'adsb.lol (ODbL 1.0)', rota: null, rotaNaoConfere: false };
      if (cs && /^[A-Z]{3}\d/.test(cs)) {
        const r = await rota(cs, waitUntil);
        const ap = r.aeroportos;
        if (ap.length >= 2) {
          const ori = ap[0], des = ap[ap.length - 1], pos = [av.lon, av.lat];
          if (combina(pos, [ori.lon, ori.lat], [des.lon, des.lat], av.rumo)) {
            const falta = dist(pos, [des.lon, des.lat]), total = dist([ori.lon, ori.lat], [des.lon, des.lat]);
            corpo.rota = { origem: ori, destino: des, faltaKm: Math.round(falta), totalKm: Math.round(total),
              progresso: Math.max(0, Math.min(1, 1 - falta / Math.max(total, 1))),
              faltaMin: av.vel > 250 && !av.noChao ? Math.round((falta / av.vel) * 60 + (falta > 60 ? 8 : 3)) : null, fonte: 'Virtual Radar Server (CC0)' };
          } else corpo.rotaNaoConfere = true;
        }
      }
      return json(corpo);
    }
    const lat = parseFloat(u.searchParams.get('lat')), lon = parseFloat(u.searchParams.get('lon'));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      if (!c0.todos) return json({ erro: 'A camada Todos os aviões está desligada agora para guardar a cota do dia.', cota: true });
      // a área anda de 1 em 1 grau e o raio é fixo: quem mexe um pouco o mapa usa a mesma consulta guardada
      const la = Math.round(lat), lo = Math.round(lon), r = 200;
      const j = await guardado(`area=${la},${lo}`, 30, waitUntil, () => busca(`https://api.adsb.lol/v2/point/${la}/${lo}/${r}`));
      const lista = (j.ac || []).filter((a) => Number.isFinite(a.lat) && a.alt_baro !== 'ground').slice(0, 500).map((a) => {
        const e = enxuto(a); return { h: e.hex, v: e.voo, la: e.lat, lo: e.lon, ru: e.rumo, al: e.alt, t: e.tipo, m: e.militar ? 1 : 0 };
      });
      return json({ avioes: lista, centro: [lo, la], fonte: 'adsb.lol (ODbL 1.0)' });
    }
    return json({ erro: 'faltou o voo ou a área' });
  } catch (e) {
    return json({ erro: e?.limite ? 'A fonte de aviões atingiu o limite de consultas agora. Tente de novo mais tarde.' : 'A fonte de aviões não respondeu. Tente de novo.', cota: !!e?.limite });
  }
}
