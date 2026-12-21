// Cloudflare Pages Function: /api/urgente
// Alertas curtos em tempo real para o Agora (pedido da equipe, 20/12). Sem IA e sem custo:
// só fontes oficiais e gratuitas, com limites altos para não dar alarme falso. Guarda 3 minutos no cache.
//   Terremotos: USGS (M6.0+ nas últimas 36 h; pedido da equipe, 21/12)
//   Ciclones, enchentes e vulcões: GDACS (ONU e Comissão Europeia), só alerta laranja ou vermelho
//   Tsunami: centros de alerta dos EUA (PTWC e NTWC), só aviso, ameaça ou vigilância
//   Alerta vermelho do INMET (Grande Perigo)
//   Dólar (variação de 2% ou mais no dia) e Ibovespa (queda de 3% ou mais), de /api/cotacoes
//   Alertas escritos pela equipe: /urgentes.json (pasta src/content/urgentes)
//   Alertas que o Gemini escreve na planilha "Alertas do site Danuzio (Gemini)" do Drive da equipe (21/12).
//   A planilha só é lida depois de aberta para leitura por link; antes disso esta fonte fica vazia.

const UA = { 'User-Agent': 'DanuzioNeto-alertas/1.0 (+https://danuzio.pages.dev)' };
const H = 3600e3;
const pega = (url, tipo = 'json') =>
  fetch(url, { headers: UA, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 120 } }).then((r) => {
    if (r.status === 204) return tipo === 'json' ? {} : '';
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return tipo === 'json' ? r.json() : r.text();
  });

// nomes de lugar do USGS e do GDACS em português
const PAISES = {
  Japan: 'Japão', Indonesia: 'Indonésia', Philippines: 'Filipinas', Turkey: 'Turquia', 'Türkiye': 'Turquia', Mexico: 'México', Peru: 'Peru', Chile: 'Chile',
  Argentina: 'Argentina', Bolivia: 'Bolívia', Colombia: 'Colômbia', Ecuador: 'Equador', Venezuela: 'Venezuela', Brazil: 'Brasil', Cuba: 'Cuba',
  'Papua New Guinea': 'Papua-Nova Guiné', 'New Zealand': 'Nova Zelândia', Taiwan: 'Taiwan', China: 'China', India: 'Índia', Iran: 'Irã', Iraq: 'Iraque',
  Afghanistan: 'Afeganistão', Pakistan: 'Paquistão', Greece: 'Grécia', Italy: 'Itália', Russia: 'Rússia', Alaska: 'Alasca', Hawaii: 'Havaí',
  California: 'Califórnia', 'Puerto Rico': 'Porto Rico', Haiti: 'Haiti', 'Dominican Republic': 'República Dominicana', Guatemala: 'Guatemala',
  'El Salvador': 'El Salvador', 'Costa Rica': 'Costa Rica', Nicaragua: 'Nicarágua', Panama: 'Panamá', Honduras: 'Honduras', Vanuatu: 'Vanuatu',
  Tonga: 'Tonga', Fiji: 'Fiji', 'Solomon Islands': 'Ilhas Salomão', Myanmar: 'Mianmar', Nepal: 'Nepal', Vietnam: 'Vietnã', Bangladesh: 'Bangladesh',
  'United States': 'Estados Unidos', Australia: 'Austrália', Madagascar: 'Madagascar', Mozambique: 'Moçambique', Spain: 'Espanha', Portugal: 'Portugal',
  Israel: 'Israel', Lebanon: 'Líbano', Syria: 'Síria', Ukraine: 'Ucrânia', Algeria: 'Argélia', Morocco: 'Marrocos', Iceland: 'Islândia',
  'South Sandwich Islands region': 'região das Ilhas Sandwich do Sul', 'Mid-Atlantic Ridge': 'Dorsal Mesoatlântica', 'Kermadec Islands': 'Ilhas Kermadec',
};
const RUMO = { N: 'norte', S: 'sul', E: 'leste', W: 'oeste', NE: 'nordeste', NW: 'noroeste', SE: 'sudeste', SW: 'sudoeste',
  NNE: 'norte-nordeste', ENE: 'leste-nordeste', ESE: 'leste-sudeste', SSE: 'sul-sudeste', SSW: 'sul-sudoeste', WSW: 'oeste-sudoeste', WNW: 'oeste-noroeste', NNW: 'norte-noroeste' };
const traduz = (s = '') => {
  let t = s.trim();
  for (const [en, pt] of Object.entries(PAISES)) t = t.replace(new RegExp(`\\b${en}\\b`, 'g'), pt);
  const PARTE = { northern: 'no norte', southern: 'no sul', central: 'no centro', eastern: 'no leste', western: 'no oeste' };
  t = t.replace(/^(northern|southern|central|eastern|western) (.+)$/i, (_, p, l) => `${PARTE[p.toLowerCase()]} de ${l}`)
    .replace(/ de Dorsal/, ' da Dorsal').replace(/^off the coast of (.+)$/i, 'na costa de $1').replace(/^near the coast of (.+)$/i, 'perto da costa de $1');
  return t.replace(/^(\d+) km ([NSEW]{1,3}) of (.+)$/, (_, km, r, l) => `a ${km} km a ${RUMO[r] || r} de ${l}`);
};

async function terremotos() {
  const j = await pega('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson');
  return j.features
    .filter((f) => f.properties.mag >= 6 && Date.now() - f.properties.time < 36 * H && f.properties.type === 'earthquake')
    .map((f) => {
      const p = f.properties, m = p.mag.toFixed(1).replace('.', ',');
      const forte = p.mag >= 7 || ['orange', 'red'].includes(p.alert);
      return {
        id: 'usgs-' + f.id, tipo: 'terremoto', nivel: forte ? 'extremo' : 'alerta', data: new Date(p.time).toISOString(),
        texto: `Terremoto de magnitude ${m} ${((l) => /^(a \d|no |na |perto )/.test(l) ? l : /^região/.test(l) ? 'na ' + l : 'em ' + l)(traduz(p.place))}`,
        nota: p.status === 'reviewed' ? '' : 'estimativa preliminar',
        fonte: 'USGS', url: p.url,
        lat: f.geometry?.coordinates?.[1], lon: f.geometry?.coordinates?.[0], local: traduz(p.place),
      };
    });
}

const TIPOS_GDACS = { TC: 'Ciclone tropical', FL: 'Enchente', VO: 'Erupção vulcânica', WF: 'Incêndio florestal', DR: 'Seca' };
async function gdacs() {
  const ontem = new Date(Date.now() - 3 * 24 * H).toISOString().slice(0, 10);
  const hoje = new Date(Date.now() + 24 * H).toISOString().slice(0, 10);
  const j = await pega(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;FL;VO&fromdate=${ontem}&todate=${hoje}&alertlevel=orange;red`);
  return (j.features || [])
    .filter((f) => f.properties && String(f.properties.iscurrent) === 'true' && ['Orange', 'Red'].includes(f.properties.alertlevel))
    .map((f) => {
      const p = f.properties, c = f.geometry?.type === 'Point' ? f.geometry.coordinates : null;
      const tipo = TIPOS_GDACS[p.eventtype] || 'Desastre';
      const nome = p.eventtype === 'TC' && p.eventname ? ` ${p.eventname}` : '';
      return {
        id: `gdacs-${p.eventtype}-${p.eventid}-${p.episodeid || ''}`, tipo: p.eventtype, nivel: p.alertlevel === 'Red' ? 'extremo' : 'alerta',
        data: new Date((p.datemodified || p.fromdate) + (/Z|[+-]\d\d:?\d\d$/.test(p.datemodified || p.fromdate) ? '' : 'Z')).toISOString(),
        texto: `${tipo}${nome}${p.country ? ' em ' + traduz(p.country) : ''}: alerta ${p.alertlevel === 'Red' ? 'vermelho' : 'laranja'} da ONU`,
        nota: '', fonte: 'GDACS', url: p.url?.report || 'https://www.gdacs.org/',
        lat: c?.[1], lon: c?.[0], area: p.url?.geometry || '',
      };
    });
}

async function tsunami() {
  const feeds = [['PTWC', 'https://www.tsunami.gov/events/xml/PHEBAtom.xml'], ['NTWC', 'https://www.tsunami.gov/events/xml/PAAQAtom.xml']];
  const out = [];
  for (const [nome, url] of feeds) {
    const x = await pega(url, 'text').catch(() => '');
    for (const e of x.split('<entry>').slice(1)) {
      const tit = (e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      const quando = (e.match(/<updated>([\s\S]*?)<\/updated>/) || [])[1];
      const id = (e.match(/<id>([\s\S]*?)<\/id>/) || [])[1] || tit;
      if (!quando || Date.now() - Date.parse(quando) > 12 * H) continue;
      // só aviso, ameaça ou vigilância; "Information Statement" e "no threat" ficam de fora
      if (!/warning|threat|advisory|watch/i.test(tit) || /information|no tsunami threat|cancel/i.test(tit)) continue;
      const lugar = (e.match(/<summary[^>]*>([\s\S]*?)<\/summary>/) || [])[1] || '';
      out.push({
        id: 'tsu-' + id, tipo: 'tsunami', nivel: 'extremo', data: new Date(quando).toISOString(),
        texto: `Alerta de tsunami emitido pelo centro ${nome} dos EUA`, nota: lugar.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120),
        fonte: `${nome} (NOAA)`, url: 'https://www.tsunami.gov/',
      });
    }
  }
  return out;
}

// centro aproximado de um polígono GeoJSON (texto ou objeto), para pôr o alerta no mapa
const centro = (g) => {
  try {
    const o = typeof g === 'string' ? JSON.parse(g) : g;
    const pts = (o.type === 'MultiPolygon' ? o.coordinates.flat(2) : o.coordinates.flat(1));
    const [x, y] = pts.reduce((a, [px, py]) => [a[0] + px, a[1] + py], [0, 0]);
    return { lat: +(y / pts.length).toFixed(4), lon: +(x / pts.length).toFixed(4) };
  } catch { return {}; }
};
async function inmet() {
  const j = await pega('https://apiprevmet3.inmet.gov.br/avisos/ativos');
  const agora = Date.now();
  const hora = (s) => Date.parse(String(s).replace(' ', 'T') + ':00-03:00');
  return (j.hoje || [])
    .filter((a) => a.severidade === 'Grande Perigo' && !a.encerrado && hora(a.inicio) <= agora + 6 * H && hora(a.fim) >= agora)
    .map((a) => ({
      id: 'inmet-' + a.id, tipo: 'inmet', nivel: 'extremo', data: new Date(Math.min(hora(a.inicio), agora)).toISOString(),
      texto: `Alerta vermelho do INMET: ${a.descricao} em ${String(a.estados || '').split(',').join(', ')}`,
      nota: `até ${String(a.fim).slice(8, 10)}/${String(a.fim).slice(5, 7)} às ${String(a.fim).slice(11, 16)}`,
      fonte: 'INMET', url: 'https://avisos.inmet.gov.br/',
      ...centro(a.poligono),
    }));
}

async function mercado(origem) {
  const j = await pega(new URL('/api/cotacoes', origem).toString());
  const d = j.dados || {}, out = [], dia = new Date().toISOString().slice(0, 10);
  const pct = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`;
  const usd = d['BRL=X'];
  if (usd && Math.abs(usd.var) >= 2)
    out.push({ id: `usd-${dia}-${usd.var > 0 ? 'a' : 'b'}`, tipo: 'mercado', nivel: 'alerta', data: j.atualizado,
      texto: `Dólar ${usd.var > 0 ? 'dispara' : 'despenca'} ${pct(usd.var)} hoje e vai a R$ ${usd.v.toFixed(2).replace('.', ',')}`, nota: '', fonte: 'AwesomeAPI', url: '/cotacao/' });
  const ibov = d['^BVSP'];
  if (ibov && ibov.var <= -3)
    out.push({ id: `ibov-${dia}`, tipo: 'mercado', nivel: 'alerta', data: j.atualizado,
      texto: `Ibovespa despenca ${pct(ibov.var)} hoje`, nota: '', fonte: 'B3 via Yahoo Finance', url: '/cotacao/' });
  return out;
}

async function equipe(origem) {
  const j = await pega(new URL('/urgentes.json', origem).toString());
  return (j.itens || []).filter((a) => Date.parse(a.data) + (a.horas || 12) * H > Date.now());
}

// Planilha do Gemini. Colunas: Status | Quando (Brasília) | Nível | Texto | Fonte | Link da fonte | Horas no ar | Local | Categoria
const PLANILHA = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
const csv = (t) => {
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
// "21/12/2026 14:05" ou "21/12/2026 14:05:00", hora de Brasília (UTC-3, sem horário de verão; pedido da equipe, 21/12)
const quando = (s = '') => {
  // aceita 20/12/2026 20:00 e também 2026-12-20 20:00 (horário de Brasília)
  const iso = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]+(\d{1,2}):(\d{2})/);
  const m = iso ? [iso[0], iso[3], iso[2], iso[1], iso[4], iso[5]] : s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T,]+(\d{1,2})[:h](\d{2})/);
  if (!m) return NaN;
  const [, d, mes, a, h, min] = m;
  return Date.parse(`${a}-${mes.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${min}:00-03:00`);
};
async function planilha(env = {}, origem = 'https://danuzio.pages.dev') {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&gid=0`,
    { headers: UA, signal: AbortSignal.timeout(9000), redirect: 'manual', cf: { cacheTtl: 60 } });
  // planilha ainda fechada: o Google manda para a tela de login; fica vazia, sem erro
  if (r.status !== 200 || !(r.headers.get('content-type') || '').includes('csv')) return [];
  const [, ...linhas] = csv(await r.text());
  const agora = Date.now();
  const itens = linhas.map((c) => {
    // coluna H "Local": cidade, estado ou país (o site acha o ponto no mapa); também aceita "lat, lon" ou lat em H e lon em I
    const [status = '', hora, nivel = '', texto = '', fonte = '', link = '', horas = '', local = '', lo = ''] = c.map((x) => (x || '').trim());
    const cat = categoria(lo) || categoria(texto);
    let lat = NaN, lon = NaN, nomeLocal = '';
    const par = local.match(/^(-?\d+(?:[.,]\d+)?)\s*[;,\s]\s*(-?\d+(?:[.,]\d+)?)$/);
    if (par) { lat = parseFloat(par[1].replace(',', '.')); lon = parseFloat(par[2].replace(',', '.')); }
    else if (/^-?\d+([.,]\d+)?$/.test(local) && /^-?\d+([.,]\d+)?$/.test(lo)) { lat = parseFloat(local.replace(',', '.')); lon = parseFloat(lo.replace(',', '.')); }
    else nomeLocal = local.slice(0, 240);
    // sem Local: tenta achar o lugar no próprio texto, ex.: "em Juiz de Fora (MG)"
    if (!nomeLocal && Number.isNaN(lat)) {
      const m = texto.match(/\b(?:em|no|na|de)\s+([A-ZÀ-Ú][\wÀ-ú'.-]*(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][\wÀ-ú'.-]*)*)\s*\(([A-Z]{2})\)/);
      if (m) nomeLocal = `${m[1]}, ${m[2]}, Brasil`;
    }
    const t = quando(hora);
    // horas no ar (regra da equipe, 21/12): 6 serviço fora do ar, 12 a 24 a maioria, até 72 desastre ou guerra; vazio = 12
    const h = Math.min(72, Math.max(1, parseInt(horas, 10) || 12));
    const st = status.toUpperCase();
    if (!(st === 'ATIVO' || st === '') || !texto || !fonte || Number.isNaN(t)) return null;
    if (t > agora + H || t + h * H < agora) return null;
    return {
      id: `pl-${t}-${texto.slice(0, 24).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`,
      tipo: 'equipe', nivel: /urgente|extremo/i.test(nivel) ? 'extremo' : 'alerta',
      data: new Date(t).toISOString(), horas: h,
      texto: texto.length > 160 ? `${texto.slice(0, 157).trim()}...` : texto,
      nota: '', fonte: fonte.slice(0, 80), url: /^https:\/\/[^\s"<>]+$/.test(link) ? link : '',
      ...(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : {}),
      ...(nomeLocal ? { local: nomeLocal } : {}),
      ...(cat ? { cat } : {}),
    };
  }).filter(Boolean);
  // acha o ponto de cada local escrito (OpenStreetMap/Nominatim, grátis; cada lugar fica guardado 30 dias para não repetir a busca)
  // vários lugares no mesmo alerta (ex.: dois desabamentos em ruas diferentes) vêm separados por ";" e viram um ponto cada
  let buscas = 0;
  // o mais novo primeiro; lugar já guardado (achado ou não) não conta no limite de buscas da rodada
  for (const i of itens.filter((x) => x.local && x.lat == null).sort((x, y) => Date.parse(y.data) - Date.parse(x.data))) {
    const partes = i.local.split(';').map((x) => x.trim()).filter(Boolean).slice(0, 3);
    const locais = [];
    for (const nome of partes) {
      const guardado = await jaBuscado(nome);
      if (!guardado && buscas >= 12) break;
      if (!guardado) buscas++;
      const p = await geo(nome, env, origem).catch(() => null);
      if (p) locais.push({ nome, ...p });
    }
    if (locais.length) { Object.assign(i, { lat: locais[0].lat, lon: locais[0].lon }); if (locais.length > 1) i.locais = locais; }
  }
  return itens;
}
// coluna I "Categoria" (pedido da equipe, 21/12): cada tipo de fato tem um ícone no mapa
function categoria(t = '') {
  const s = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!s) return '';
  if (/atentad|ataque|explos|terror/.test(s)) return 'atentado';
  if (/tiro|disparo|baleado|violencia|crime/.test(s)) return 'tiroteio';
  if (/guerra|bombard|missil|drone|conflito|militar/.test(s)) return 'guerra';
  if (/acident|queda|colis|naufrag|aviao|trem/.test(s)) return 'acidente';
  if (/desastr|desab|chuva|enchente|clima|tempest|terremot|incendio|furacao|ciclone|deslizamento/.test(s)) return 'desastre';
  if (/fora do ar|servic|pane|apagao|pix|internet|app/.test(s)) return 'servico';
  if (/saude|surto|epidem|virus|doenca|hospital/.test(s)) return 'saude';
  return '';
}
// acha o ponto de um lugar: Esri primeiro (com a chave da equipe, a mesma da busca do mapa), depois Photon e Nominatim.
// O Nominatim sozinho falhava muito vindo do Cloudflare (21/12: alerta de Florianópolis e outros 11 ficaram sem ponto).
// Lugar achado fica guardado 30 dias; lugar não achado espera 1 hora para tentar de novo, sem gastar as buscas de cada rodada.
async function geo(lugar, env = {}, origem = 'https://danuzio.pages.dev', rastro = null) {
  const cache = caches.default;
  const chave = new Request(`https://danuzio.pages.dev/api/geo/${encodeURIComponent(lugar.toLowerCase())}`);
  const falhou = new Request(`https://danuzio.pages.dev/api/geo-falhou2/${encodeURIComponent(lugar.toLowerCase())}`);
  const salvo = await cache.match(chave);
  if (salvo && !rastro) return salvo.json();
  if (!rastro && await cache.match(falhou)) return null;
  // cada serviço responde o ponto, "nada" (não achou) ou dá erro (fora do ar ou limite de pedidos).
  // Photon e Nominatim pedem no máximo 1 busca por segundo: espera entre uma e outra.
  const ok = (r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const tenta = [
    async () => {
      if (!env.ESRI_KEY) return 'nada';
      const j = await fetch(`https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&langCode=pt&SingleLine=${encodeURIComponent(lugar)}&token=${encodeURIComponent(env.ESRI_KEY)}`,
        { headers: { Referer: `${origem}/`, Origin: origem }, signal: AbortSignal.timeout(6000) }).then(ok);
      if (j.error) throw new Error('esri');
      const c = (j.candidates || [])[0];
      return c && c.score >= 80 ? { lat: c.location.y, lon: c.location.x } : 'nada';
    },
    async () => {
      await espera();
      const j = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(lugar)}`, { headers: UA, signal: AbortSignal.timeout(6000) }).then(ok);
      const c = j.features?.[0]?.geometry?.coordinates;
      return c ? { lat: c[1], lon: c[0] } : 'nada';
    },
    async () => {
      await espera();
      const [a] = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=pt-BR&q=${encodeURIComponent(lugar)}`, { headers: UA, signal: AbortSignal.timeout(6000) }).then(ok);
      return a ? { lat: +a.lat, lon: +a.lon } : 'nada';
    },
  ];
  let erro = false;
  for (const f of tenta) {
    const q = await f().catch((e) => { erro = true; rastro?.push('erro ' + String(e?.message || e).slice(0, 80)); return null; });
    rastro?.push(JSON.stringify(q));
    if (q && q !== 'nada' && Number.isFinite(q.lat) && Number.isFinite(q.lon)) {
      const p = { lat: +q.lat.toFixed(4), lon: +q.lon.toFixed(4) };
      await cache.put(chave, new Response(JSON.stringify(p), { headers: { 'Cache-Control': 'public, max-age=2592000' } }));
      return p;
    }
  }
  // só marca "não achado" quando os serviços responderam e não acharam; se algum deu erro, tenta de novo na próxima rodada
  if (!erro) await cache.put(falhou, new Response('1', { headers: { 'Cache-Control': 'public, max-age=3600' } }));
  return null;
}
async function jaBuscado(lugar) {
  const k = encodeURIComponent(lugar.toLowerCase());
  return !!((await caches.default.match(new Request(`https://danuzio.pages.dev/api/geo/${k}`))) || (await caches.default.match(new Request(`https://danuzio.pages.dev/api/geo-falhou2/${k}`))));
}
let ultimaBusca = 0;
async function espera() {
  const falta = ultimaBusca + 1100 - Date.now();
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
  ultimaBusca = Date.now();
}
export async function onRequestGet({ request, env, waitUntil }) {
  const cache = caches.default;
  const chave = new Request(new URL('/api/urgente', request.url).toString());
  const pede = new URL(request.url);
  if (pede.searchParams.has('geo')) { const rastro = []; await geo(pede.searchParams.get('geo'), env, pede.origin, rastro); return new Response(JSON.stringify(rastro)); }
  if (pede.searchParams.has('plan')) { const t0 = Date.now(); try { const v = await planilha(env, pede.origin); return new Response(JSON.stringify({ ms: Date.now() - t0, sem: v.filter((x) => x.local && x.lat == null).map((x) => x.local) })); } catch (e) { return new Response(JSON.stringify({ ms: Date.now() - t0, erro: String(e?.stack || e).slice(0, 400) })); } }
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  const fontes = { terremotos, gdacs, tsunami, inmet, mercado: () => mercado(request.url), equipe: () => equipe(request.url), planilha: () => planilha(env, new URL(request.url).origin) };
  const nomes = Object.keys(fontes);
  // cada fonte guarda a última resposta boa por 6 h: se o site dela cair (o GDACS cai às vezes), o alerta não some
  const guarda = (n) => new Request(new URL(`/api/urgente/ultima/${n}`, request.url).toString());
  const res = await Promise.allSettled(nomes.map(async (n) => {
    try {
      const v = await fontes[n]();
      waitUntil(cache.put(guarda(n), new Response(JSON.stringify(v), { headers: { 'Cache-Control': 'public, max-age=21600' } })));
      return v;
    } catch (e) {
      const velho = await cache.match(guarda(n));
      if (velho) return (await velho.json()).filter((a) => Date.parse(a.data) + 12 * H > Date.now());
      throw e;
    }
  }));
  const itens = [], falhas = [];
  res.forEach((r, i) => (r.status === 'fulfilled' ? itens.push(...r.value) : falhas.push(nomes[i])));
  itens.sort((a, b) => Date.parse(b.data) - Date.parse(a.data));
  const resp = new Response(JSON.stringify({ atualizado: new Date().toISOString(), itens: itens.slice(0, 30), falhas }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=180' },
  });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
