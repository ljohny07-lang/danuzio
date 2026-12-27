// Cloudflare Pages Function: /api/navios
// Navios dos EUA da camada Militar do Mapa. O Gemini copia toda semana o resumo do USNI News Fleet and Marine Tracker
// na aba "Navios" da planilha "Alertas do site Danuzio (Gemini)" (pedido da equipe, 23/12). Cada linha é conferida:
// tipo conhecido, região da lista, ponto dentro da região ou perto do porto, data real e não futura, link do USNI.
// Linha ruim fica de fora. Sem aba, aba vazia ou falha: vale a lista do código (public/navios-eua.json).
// Vale sempre a edição mais nova das duas. O mapa esconde os navios 14 dias depois da edição.
const PLANILHA = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
export const CABECALHO = ['navio', 'tipo', 'regiao', 'latitude', 'longitude', 'no_porto', 'data_resumo', 'link_usni'];

// regiões de mar: [lat mín, lat máx, lon mín, lon máx]
export const MARES = {
  'Mar da Arábia': [5, 26, 50, 75], 'Golfo de Omã': [22, 27, 56, 62], 'Golfo Pérsico': [23, 31, 47, 57], 'Mar Vermelho': [12, 30, 32, 44],
  'Golfo de Áden': [10, 16, 42, 52], 'Mar Mediterrâneo': [30, 46, -6, 37], 'Oceano Atlântico': [-40, 65, -80, 0], 'Mar do Caribe': [8, 23, -90, -59],
  'Golfo do México': [18, 31, -98, -80], 'Oceano Pacífico Oriental': [-30, 60, -160, -77], 'Mar do Sul da China': [0, 25, 99, 122],
  'Mar das Filipinas': [5, 30, 120, 140], 'Mar da China Oriental': [23, 34, 117, 131], 'Mar do Japão': [33, 52, 127, 142],
  'Oceano Pacífico Ocidental': [-10, 50, 120, 180], 'Oceano Índico': [-40, 25, 40, 110], 'Mar do Norte': [51, 62, -4, 10], 'Mar Báltico': [53, 66, 9, 31],
};
// portos: [lat, lon]; a posição tem de estar a até 60 km do porto
export const PORTOS = {
  'Norfolk, Virgínia (EUA)': [36.95, -76.33], 'Newport News, Virgínia (EUA)': [36.98, -76.43], 'San Diego, Califórnia (EUA)': [32.68, -117.18],
  'Bremerton, Washington (EUA)': [47.56, -122.63], 'Everett, Washington (EUA)': [47.98, -122.22], 'Pearl Harbor, Havaí (EUA)': [21.35, -157.95],
  'Mayport, Flórida (EUA)': [30.39, -81.4], 'Pascagoula, Mississippi (EUA)': [30.35, -88.56], 'Yokosuka (Japão)': [35.29, 139.67],
  'Sasebo (Japão)': [33.16, 129.72], 'Busan (Coreia do Sul)': [35.1, 129.04], 'Apra, Guam': [13.44, 144.66], 'Singapura': [1.33, 104.0],
  'Map Ta Phut (Tailândia)': [12.66, 101.15], 'Manama (Bahrein)': [26.2, 50.6], 'Jebel Ali, Dubai (Emirados Árabes)': [25.0, 55.05],
  'Duqm (Omã)': [19.66, 57.7], 'Souda, Creta (Grécia)': [35.49, 24.08], 'Nápoles (Itália)': [40.84, 14.27], 'Rota (Espanha)': [36.62, -6.33],
  'Split (Croácia)': [43.5, 16.44], 'Limassol (Chipre)': [34.65, 33.02],
};
// 25/12 (texto novo do Gemini, vale a partir de 28/12): mais tipos de navio; tipo fora da lista continua ignorado
const TIPOS = { 'porta-avioes': 'porta-avioes', 'porta-aviões': 'porta-avioes', anfibio: 'anfibio', 'anfíbio': 'anfibio',
  destroier: 'destroier', 'destróier': 'destroier', cruzador: 'cruzador', litoral: 'litoral', submarino: 'submarino', apoio: 'apoio',
  hospital: 'hospital', 'guarda-costeira': 'guarda-costeira' };
const ORDEM = ['porta-avioes', 'anfibio', 'cruzador', 'destroier', 'litoral', 'submarino', 'hospital', 'apoio', 'guarda-costeira'];
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };
const num = (s) => (/^-?\d{1,3}([.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN);
const dia = (s) => {
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) { const b = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (b) m = [b[0], b[3], b[2].padStart(2, '0'), b[1].padStart(2, '0')]; }
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`, t = Date.parse(iso + 'T12:00:00Z');
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso ? null : iso;
};
export const csv = (t) => {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) { if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
};

// confere o texto da aba e devolve { edicao, url, navios, ignoradas } ou null se a aba não for a de navios
export function confere(texto, agora = Date.now()) {
  const [cab, ...linhas] = csv(texto || '');
  if (!cab || cab.map((x) => x.trim().toLowerCase()).slice(0, 8).join('|') !== CABECALHO.join('|')) return null;
  const amanha = new Date(agora + 864e5).toISOString().slice(0, 10), ok = [], ignoradas = [];
  linhas.forEach((c, i) => {
    const [nome = '', tipoTxt = '', regiao = '', la = '', lo = '', porto = '', data = '', link = '', fotoTxt = ''] = c.map((x) => (x || '').trim());
    if (!nome && !tipoTxt && !regiao) return; // linha em branco
    const erro = (m) => ignoradas.push({ linha: i + 2, motivo: m });
    if (!/^(USS|USNS|USCGC) [A-Za-z0-9 .'-]{2,40}$/.test(nome)) return erro('nome do navio');
    if (ok.some((n) => n.nome === nome)) return erro('navio repetido');
    const tipo = TIPOS[tipoTxt.toLowerCase()]; if (!tipo) return erro('tipo');
    const lat = num(la), lon = num(lo);
    if (!(lat >= -70 && lat <= 75 && lon >= -180 && lon <= 180)) return erro('coordenada');
    const ehPorto = /^(sim|s|true|1)$/i.test(porto);
    if (ehPorto) { const p = PORTOS[regiao]; if (!p) return erro('porto fora da lista'); if (km(lat, lon, p[0], p[1]) > 60) return erro('ponto longe do porto'); }
    else { const b = MARES[regiao]; if (!b) return erro('região fora da lista'); if (lat < b[0] || lat > b[1] || lon < b[2] || lon > b[3]) return erro('ponto fora da região'); }
    const d = dia(data); if (!d || d > amanha) return erro('data');
    if (!/^https:\/\/news\.usni\.org\/[A-Za-z0-9/_.-]+$/.test(link)) return erro('link');
    // coluna I "foto" (26/12, opcional): endereço direto de uma foto deste navio; vazia, o mapa usa a foto da Wikipédia
    const foto = /^https:\/\/[^\s"<>]{8,500}$/.test(fotoTxt) ? fotoTxt : '';
    ok.push({ nome, tipo, onde: ehPorto ? `No porto de ${regiao}` : regiao, porto: ehPorto, lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, data: d, url: link, ...(foto ? { foto } : {}) });
  });
  if (!ok.length) return { edicao: null, navios: [], ignoradas };
  // só a edição mais nova da aba (o Gemini apaga as antigas, mas se sobrar alguma, fica de fora)
  const edicao = ok.map((n) => n.data).sort().pop();
  const navios = ok.filter((n) => n.data === edicao).sort((x, y) => ORDEM.indexOf(x.tipo) - ORDEM.indexOf(y.tipo));
  const url = navios[0].url;
  return { edicao, url, fonte: 'USNI News Fleet and Marine Tracker', navios: navios.map(({ data, url: _, ...n }) => n), ignoradas };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/navios?v=5');
  const salvo = await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && g.ate > Date.now()) { delete g.ate; return resposta(g); } }
  let doCodigo = null, daPlanilha = null;
  try { doCodigo = await fetch(new URL('/navios-eua.json', request.url)).then((r) => r.json()); } catch {}
  try {
    // "sheet=Navios" lê a aba pelo nome; se a aba não existir, o Google devolve a primeira (alertas): o cabeçalho barra
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&headers=1&sheet=Navios`,
      { headers: UA, signal: AbortSignal.timeout(9000), redirect: 'manual' });
    if (r.status === 200 && (r.headers.get('content-type') || '').includes('csv')) daPlanilha = confere(await r.text());
  } catch {}
  const usaPlanilha = daPlanilha?.edicao && (!doCodigo?.edicao || daPlanilha.edicao >= doCodigo.edicao);
  const corpo = usaPlanilha
    ? { ...daPlanilha, origem: 'planilha' }
    : { ...(doCodigo || { navios: [] }), origem: 'codigo', ignoradas: daPlanilha?.ignoradas || [], abaNavios: daPlanilha ? 'ok' : 'sem aba' };
  naAgua(corpo.navios || []);
  waitUntil(cache.put(chave, new Response(JSON.stringify({ ...corpo, ate: Date.now() + 3600e3 }), { headers: { 'Cache-Control': 'public, max-age=3600' } })));
  return resposta(corpo);
}
// 26/12 (teste do Antigravity): no porto de Map Ta Phut o ponto da planilha caía em terra (ruas e píer). Navio no porto
// desses lugares vai para um ponto conferido na água, um ao lado do outro, para os ícones não ficarem empilhados.
// 27/12 (auditoria): Miami também, na entrada do porto (Government Cut), no mar
const AGUA = [[/Map Ta Phut/i, 12.618, 101.15], [/Miami/i, 25.762, -80.112]];
function naAgua(lista) {
  for (const [re, la, lo] of AGUA) {
    const aqui = lista.filter((n) => n.porto !== false && /porto/i.test(n.onde || '') && re.test(n.onde || ''));
    aqui.forEach((n, i) => { n.lat = la; n.lon = Math.round((lo + (i - (aqui.length - 1) / 2) * 0.014) * 1000) / 1000; n.aprox = true; });
  }
}
const resposta = (corpo) => new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' } });
