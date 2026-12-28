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
import MUNICIPIOS_MS from '../../config/municipios-ms.json';
import { mesmoFato, fortes } from '../../src/lib/fato-comum.mjs';
import { lista as listaAvist } from './avistamentos.js';
import { espacoAereo } from './espaco.js';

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
  // regra da equipe (25/12), a mesma do Mapa: magnitude 6 ou mais, e de 4 a 5,9 quando forem rasos (até 30 km) com tremor forte
  // (intensidade 6 ou mais, ou alerta de impacto amarelo, laranja ou vermelho do USGS)
  const de = new Date(Date.now() - 36 * H).toISOString().slice(0, 16);
  const j = await pega(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventtype=earthquake&minmagnitude=4&starttime=${de}`);
  const forteRaso = (f) => f.properties.mag >= 6 || (f.properties.mag >= 4 && (f.geometry?.coordinates?.[2] ?? 999) <= 30
    && ((f.properties.mmi ?? 0) >= 6 || ['yellow', 'orange', 'red'].includes(f.properties.alert)));
  return j.features
    .filter((f) => forteRaso(f) && Date.now() - f.properties.time < 36 * H && f.properties.type === 'earthquake')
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
        lat: c?.[1], lon: c?.[0], area: p.url?.geometry || '', ...(p.country ? { sigla: siglaDe(traduz(String(p.country).split(',')[0])) } : {}),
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
      // ícone pelo tipo do evento (pedido da equipe, 25/12): calor ou chuva; os outros tipos seguem com a sirene
      ...(/calor/i.test(a.descricao) ? { cat: 'calor' } : /chuva|tempestade/i.test(a.descricao) ? { cat: 'chuva' } : {}), evento: a.descricao,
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
      texto: `Dólar ${usd.var > 0 ? 'dispara' : 'despenca'} ${pct(usd.var)} hoje e vai a R$ ${usd.v.toFixed(2).replace('.', ',')}`, nota: '', fonte: 'AwesomeAPI', url: '/cotacao/', sigla: 'BRASIL' });
  const ibov = d['^BVSP'];
  if (ibov && ibov.var <= -3)
    out.push({ id: `ibov-${dia}`, tipo: 'mercado', nivel: 'alerta', data: j.atualizado,
      texto: `Ibovespa despenca ${pct(ibov.var)} hoje`, nota: '', fonte: 'B3 via Yahoo Finance', url: '/cotacao/', sigla: 'BRASIL' });
  return out;
}

// avistamentos com selo (25/12): os das últimas 12 h vão para o Agora com o selo na frente; sirenes, uma linha por país
async function avistamentos(origem) {
  const { itens } = await listaAvist(origem), agora = Date.now(), out = [];
  const SELO = { oficial: 'Oficial', osint: 'OSINT', suspeita: 'Não confirmado' };
  const recentes = itens.filter((a) => agora - Date.parse(a.quando) <= 12 * H);
  const sirenes = new Map();
  const previa = new URL(origem).hostname.startsWith('previa.');
  for (const a of recentes) {
    if (a.tipo === 'sirene' && a.simulado) continue; // simulado fica só no Mapa
    if (a.tipo !== 'sirene' && !previa) continue; // no ar, só as sirenes da aba vão ao Agora
    if (a.tipo === 'sirene') { const k = a.pais || a.local; if (!sirenes.has(k)) sirenes.set(k, []); sirenes.get(k).push(a); continue; }
    out.push({ id: 'av-' + (a.codigo || a.nome).replace(/[^a-z0-9]+/gi, '-').toLowerCase(), tipo: 'equipe', nivel: 'alerta', data: new Date(a.quando).toISOString(), horas: 12,
      texto: `${SELO[a.selo]}: ${a.nome} ${a.tipo === 'treinamento' ? 'confirmado' : 'visto'} em ${a.local}`.slice(0, 160), nota: '', fonte: a.fonte.slice(0, 80), url: a.link, lat: a.lat, lon: a.lon, local: a.local });
  }
  for (const [pais, l] of sirenes) {
    const a = l[0];
    out.push({ id: 'av-sirene-' + pais.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), tipo: 'equipe', nivel: 'extremo', data: new Date(a.quando).toISOString(), horas: 2,
      texto: (l.length > 1 ? `Sirenes tocam em ${l.length} lugares de ${pais}` : `Sirene toca em ${a.local}`) + (l.every((x) => x.selo === 'suspeita') ? ' (não confirmado)' : ''),
      nota: '', fonte: a.fonte.slice(0, 80), url: a.link, lat: a.lat, lon: a.lon, local: a.local });
  }
  return out;
}

async function equipe(origem) {
  const j = await pega(new URL('/urgentes.json', origem).toString());
  return (j.itens || []).filter((a) => Date.parse(a.data) + (a.horas || 12) * H > Date.now());
}

// Planilha do Gemini. Colunas: Status | Quando (Brasília) | Nível | Texto | Fonte | Link da fonte | Horas no ar | Local | Categoria | Trecho | Situação | Desde
// J "Trecho" e K "Situação" (22/12): rodovia pintada no mapa entre dois pontos, por situação (Fechada, Restrição, Atenção, Liberada)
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
// Foto do momento (equipe, 24/12). O Gemini só escreve na planilha, então a imagem chega por link:
// - endereço direto de imagem (órgão oficial, Flickr, Wikimedia...): o site mostra a imagem; se o link quebrar ou expirar, ela some sem deixar buraco
// - link de post (Instagram, X, Telegram, YouTube, TikTok, Facebook, Threads): o site não copia a imagem de ninguém, mostra só o link do post
// Sem crédito (ou com "Reprodução" sozinho) a foto não entra. Hora: "24/12/2026 14:10" = registro; "publicada 24/12/2026 14:10" = hora do post.
const POST = /^https:\/\/(?:[a-z0-9-]+\.)*(?:instagram\.com|x\.com|twitter\.com|t\.me|telegram\.me|youtube\.com|youtu\.be|tiktok\.com|facebook\.com|fb\.watch|threads\.net|threads\.com)\//i;
function fotoDe(u = '', cred = '', h = '') {
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?\/[^\s"'<>\\]{0,480}$/i.test(u)) return null;
  const c = cred.replace(/^imagem:\s*/i, '').trim().slice(0, 120);
  if (!c || /^reprodu[cç][aã]o\.?$/i.test(c)) return null;
  const m = h.match(/^\s*(publicad[oa]|pub\.?|registro|gravad[oa])?\s*(?:às|as|em)?\s*(.*)$/i) || [];
  const t = m[2] ? quando(m[2]) : NaN;
  const ok = Number.isFinite(t) && t <= Date.now() + H && t >= Date.now() - 30 * 24 * H;
  return { u, cred: c, ...(POST.test(u) ? { post: true } : {}), ...(ok ? { h: new Date(t).toISOString() } : {}), ...(ok && /^pub/i.test(m[1] || '') ? { pub: true } : {}) };
}
// Sigla do lugar no selo do alerta (equipe, 24/12: "SP, NY, AM, FR, EUA, MS, PR"). Tirada do lugar que já vem no alerta:
// no Brasil a UF; nos EUA o estado quando conhecido; fora, o nome curto do país (Omã, não OM; Armênia, não AM).
const UF_SIG = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const UF_NOME = { acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES', goias: 'GO',
  maranhao: 'MA', 'mato grosso do sul': 'MS', 'mato grosso': 'MT', 'minas gerais': 'MG', para: 'PA', paraiba: 'PB', parana: 'PR', pernambuco: 'PE', piaui: 'PI',
  'rio de janeiro': 'RJ', 'rio grande do norte': 'RN', 'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE', tocantins: 'TO' };
// estados e cidades dos EUA; sigla que coincide com UF brasileira (SC, PA, MA, AL, MT, MS) vira "EUA" para não confundir
const EUA_LUGAR = [[/nova york|new york/, 'NY'], [/calif[oó]rnia|los angeles|san francisco|san diego/, 'CA'], [/fl[oó]rida|miami|orlando|tampa|doral/, 'FL'],
  [/texas|houston|dallas|austin/, 'TX'], [/hava[ií]|hawaii|honolulu/, 'HI'], [/alasca|alaska|anchorage/, 'AK'], [/illinois|chicago/, 'IL'], [/arizona|phoenix/, 'AZ'],
  [/nevada|las vegas/, 'NV'], [/colorado|denver/, 'CO'], [/louisiana|nova orleans|new orleans/, 'LA'], [/washington,? d\.?c|distrito de col[uú]mbia|casa branca|pent[aá]gono/, 'DC'],
  [/nova jersey|new jersey/, 'NJ'], [/pensilv[aâ]nia|pennsylvania|filad[eé]lfia/, 'EUA'], [/massachusetts|boston/, 'EUA'], [/oklahoma/, 'OK'], [/oregon|portland/, 'OR'],
  [/ohio/, 'OH'], [/michigan|detroit/, 'MI'], [/minnesota|minneapolis/, 'MN'], [/tennessee|nashville/, 'TN'], [/kentucky/, 'KY'], [/carolina do norte|north carolina/, 'NC'],
  [/virg[ií]nia/, 'VA'], [/ge[oó]rgia, (eua|estados unidos)|atlanta/, 'GA'], [/utah/, 'UT'], [/kansas/, 'KS'], [/nebraska/, 'NE'], [/iowa/, 'IA']];
const PAIS_CURTO = { 'estados unidos': 'EUA', eua: 'EUA', 'reino unido': 'Reino Unido', 'emirados árabes unidos': 'EAU', 'república dominicana': 'R. Dominicana',
  'papua-nova guiné': 'Papua-N. Guiné', 'faixa de gaza': 'Gaza', 'república democrática do congo': 'RD Congo', 'arábia saudita': 'Arábia Saudita', brasil: 'Brasil' };
const semAc = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function siglaDe(local = '', texto = '') {
  const l = String(local).split(';')[0].replace(COORD_G, '').trim();
  const partes = l.split(',').map((x) => x.trim()).filter(Boolean);
  const par = (l.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
  let fim = par || partes[partes.length - 1] || '';
  fim = fim.replace(/^(região|regiao) d[aeo]s?\s+/i, '').trim();
  if (UF_SIG.includes(fim.toUpperCase()) && fim.length === 2) return fim.toUpperCase();
  const f = semAc(fim);
  if (UF_NOME[f]) return UF_NOME[f];
  if (/^(eua|estados unidos|usa|united states)$/.test(f) || /\b(eua|estados unidos)\b/.test(semAc(l))) {
    const achou = EUA_LUGAR.find(([re]) => re.test(l.toLowerCase()));
    return achou ? achou[1] : 'EUA';
  }
  if (f && !/\d/.test(f) && fim.length <= 22 && /^[A-ZÀ-Ú]/.test(fim)) {
    const curto = PAIS_CURTO[fim.toLowerCase()] || fim;
    return curto.length <= 16 ? curto.toUpperCase() : '';
  }
  // sem lugar escrito: "(SP)" no texto, ou o nome de um estado
  const m = String(texto).match(/\(([A-Z]{2})\)/);
  if (m && UF_SIG.includes(m[1])) return m[1];
  const u = String(texto).match(/\b(?:em|no|na|de|do|da|para o|para a)\s+([A-Z]{2})\b/);
  if (u && UF_SIG.includes(u[1])) return u[1];
  // nome do estado escrito no texto ("Pará" fica de fora: "para" é palavra comum)
  const t = semAc(texto);
  let est = Object.keys(UF_NOME).filter((k) => k !== 'para' && new RegExp(`\\b${k}\\b`).test(t));
  est = est.filter((k) => !est.some((o) => o !== k && o.includes(k)));
  if (est.length === 1) return UF_NOME[est[0]];
  return '';
}
// 26/12: a última leitura boa da planilha fica no KV. Se a leitura falhar, o Agora usa essa cópia, respeitando a validade
// de cada alerta (horas no ar), em vez de ficar sem os alertas do Gemini. Grava no máximo a cada 10 min e só se mudou.
async function planilhaGuardada(env, origem, waitUntil) {
  const KV = env?.LEITURAS, K = 'planilha:v1';
  try {
    const v = await planilha(env, origem, (p) => waitUntil(p.catch(() => {})));
    if (KV && v.length) waitUntil((async () => {
      const ant = await KV.get(K, { type: 'json', cacheTtl: 60 }).catch(() => null);
      const novo = JSON.stringify(v);
      if (!ant || (ant.corpo !== novo && Date.now() - ant.em > 10 * 6e4)) await KV.put(K, JSON.stringify({ em: Date.now(), corpo: novo }), { expirationTtl: 3 * 86400 });
    })().catch(() => {}));
    return v;
  } catch (e) {
    const ant = KV ? await KV.get(K, { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
    if (!ant) throw e;
    const agora = Date.now();
    return JSON.parse(ant.corpo).filter((x) => x.sit && x.sit !== 'liberada' ? true : Date.parse(x.data) + (x.horas || 12) * H > agora);
  }
}
// coluna T "Área" (28/12): vértices no formato do NOTAM (2004N07505W ou 200400N0750500W) ou "lat, lon; lat, lon".
// De 3 a 60 pontos; devolve o anel fechado em [lon, lat], ou nada se o texto não servir
const poligono = (txt = '') => {
  const pts = [];
  const icao = txt.toUpperCase().match(/\d{4,6}(?:\.\d+)?[NS]\s*\d{5,7}(?:\.\d+)?[EW]/g);
  if (icao) for (const t of icao) {
    const m = t.replace(/\s+/g, '').match(/^(\d{2})(\d{2})(\d{2}(?:\.\d+)?)?([NS])(\d{3})(\d{2})(\d{2}(?:\.\d+)?)?([EW])$/); if (!m) continue;
    const la = (+m[1] + +m[2] / 60 + (+m[3] || 0) / 3600) * (m[4] === 'S' ? -1 : 1), lo = (+m[5] + +m[6] / 60 + (+m[7] || 0) / 3600) * (m[8] === 'W' ? -1 : 1);
    pts.push([Math.round(lo * 1e5) / 1e5, Math.round(la * 1e5) / 1e5]);
  } else for (const par of txt.split(';')) {
    const m = par.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/); if (m) pts.push([+m[2], +m[1]]);
  }
  const ok = pts.filter(([lo, la]) => Math.abs(la) <= 90 && Math.abs(lo) <= 180);
  if (ok.length < 3 || ok.length > 60 || ok.length !== pts.length) return null;
  const [a, b] = [ok[0], ok[ok.length - 1]]; if (a[0] !== b[0] || a[1] !== b[1]) ok.push([...a]);
  return ok;
};
export async function planilha(env = {}, origem = 'https://danuzio.pages.dev', depois = null) {
  // "export" devolve o texto como aparece na planilha; o "gviz" adivinha o tipo de cada coluna e apagava a hora
  // das linhas que o Gemini escreveu como data de verdade (22/12: só 2 rodovias apareciam no mapa)
  let r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/export?format=csv&gid=0`,
    { headers: UA, signal: AbortSignal.timeout(9000), redirect: 'follow', cf: { cacheTtl: 60 } }).catch(() => null);
  if (!r || r.status !== 200 || !(r.headers.get('content-type') || '').includes('csv'))
    r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&gid=0`,
      { headers: UA, signal: AbortSignal.timeout(9000), redirect: 'manual', cf: { cacheTtl: 60 } });
  // planilha ainda fechada: o Google manda para a tela de login; fica vazia, sem erro
  if (r.status !== 200 || !(r.headers.get('content-type') || '').includes('csv')) return [];
  const [, ...linhas] = csv(await r.text());
  const agora = Date.now();
  const itens = linhas.map((c) => {
    // coluna H "Local": cidade, estado ou país (o site acha o ponto no mapa); também aceita "lat, lon" ou lat em H e lon em I
    const [status = '', hora, nivel = '', texto = '', fonte = '', link = '', horas = '', local = '', lo = '', trecho = '', situ = '', desdeTxt = '', refTxt = '', pedeTxt = '', fotoTxt = '', credTxt = '', horaFotoTxt = '', siglaTxt = '', inicioTxt = '', areaTxt = ''] = c.map((x) => (x || '').trim());
    // colunas M "Ref" e N "Matéria" (24/12, opcionais: linhas antigas sem elas seguem iguais). Ref é o código curto do alerta
    // (ex.: MS-1223-01) que a matéria do Muse repete em "alertaRef"; Matéria = SIM quando o Gemini acha que o fato pede matéria.
    const ref = /^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/.test(refTxt) ? refTxt.toUpperCase() : '';
    const pedeMateria = /^s(im)?$/i.test(pedeTxt);
    // colunas O "Foto", P "Crédito da foto" e Q "Hora da foto" (24/12, opcionais): imagem do momento do fato
    const foto = fotoDe(fotoTxt, credTxt, horaFotoTxt);
    const sit = situacao(situ);
    const cat = sit ? 'estrada' : tipo(categoria(lo) || categoria(texto), texto);
    const rod = cat === 'estrada' ? rodovia(`${texto} ${local} ${trecho}`) : '';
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
    // hora apagada pela leitura da planilha (a coluna B mistura data e texto e o Google descarta um dos tipos):
    // alerta ATIVO sem hora fica no ar como recente, até o Gemini marcar ENCERRADO
    const t = (hora || '').trim() ? quando(hora) : (status.trim().toUpperCase() === 'ATIVO' ? agora - 30 * 6e4 : NaN);
    // horas no ar (regra da equipe, 21/12): 6 serviço fora do ar, 12 a 24 a maioria, até 72 desastre ou guerra; vazio = 12
    const h = Math.min(72, Math.max(1, parseInt(horas, 10) || 12));
    const st = status.toUpperCase();
    if (!(st === 'ATIVO' || st === '') || !texto || !fonte || Number.isNaN(t)) return null;
    // rodovia fechada, com restrição ou atenção fica no ar até o Gemini marcar ENCERRADO ou Liberada (equipe, 22/12);
    // os outros alertas seguem saindo pelas horas no ar (até 72 h)
    const rodoviaAberta = !!sit && sit !== 'liberada';
    if (t > agora + H || (!rodoviaAberta && t + h * H < agora)) return null;
    // passou das horas no ar: continua no mapa, mas sai do Agora e da faixa
    const vencido = rodoviaAberta && t + h * H < agora;
    // coluna L "Desde" (22/12): hora em que a situação atual da estrada começou, segundo a fonte oficial (Brasília).
    // Vazia, em formato errado ou no futuro: ignorada, sem afetar a linha
    const td = cat === 'estrada' && desdeTxt ? quando(desdeTxt) : NaN;
    const desde = Number.isFinite(td) && td <= agora + H ? new Date(td).toISOString() : '';
    // coluna S "Início" (24/12, opcional): hora em que o fato começou, que não muda quando a coluna B é renovada.
    // O Agora ordena por ela; vazia, errada, no futuro ou depois da coluna B: ignorada
    const ti = inicioTxt ? quando(inicioTxt) : NaN;
    const inicio = Number.isFinite(ti) && ti <= t + 60e3 && ti <= agora + H && ti > t - 30 * 24 * H ? new Date(ti).toISOString() : '';
    return {
      id: `pl-${t}-${texto.slice(0, 24).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`,
      // urgente só para perigo em andamento (equipe, 21/12): retomada, reabertura ou volta ao normal fica como alerta
      tipo: 'equipe', nivel: sit !== 'liberada' && sit !== 'atencao' && /urgente|extremo/i.test(nivel) && !/retomad|reabert|normaliz|restabelec|volta(m|ram)? a funcionar|liberad[ao]|encerrad|suspens[ao] (do|da) alerta/i.test(texto) ? 'extremo' : 'alerta',
      data: new Date(t).toISOString(), horas: h,
      texto: texto.length > 160 ? `${texto.slice(0, 157).trim()}...` : texto,
      nota: '', fonte: fonte.slice(0, 80), url: /^https:\/\/[^\s"<>]+$/.test(link) ? link : '',
      ...(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : {}),
      ...(nomeLocal ? { local: nomeLocal.replace(COORD_G, '').replace(/\s+;/g, ';').trim(), localBruto: nomeLocal } : {}),
      ...(cat ? { cat } : {}),
      ...(cat === 'estrada' ? { sit: sit || 'fechada' } : {}),
      ...(rod ? { rod } : {}),
      ...(trecho && cat === 'estrada' ? { trecho: trecho.slice(0, 240) } : {}),
      ...(vencido ? { vencido: true } : {}),
      ...(desde ? { desde } : {}),
      ...(inicio ? { inicio } : {}),
      ...(ref ? { ref } : {}),
      ...(pedeMateria ? { pedeMateria: true } : {}),
      ...(foto ? { foto } : {}),
      // coluna T "Área" (28/12, opcional): polígono do NOTAM ou da zona, desenhado em vermelho no Mapa
      ...(poligono(areaTxt) ? { poligono: poligono(areaTxt) } : {}),
      // coluna R "Sigla" (24/12, opcional): corrige a sigla do lugar que o site acha sozinho
      ...(/^[A-Za-zÀ-ú][A-Za-zÀ-ú .-]{1,15}$/.test(siglaTxt) ? { sigla: siglaTxt.toUpperCase() } : {}),
    };
  }).filter(Boolean);
  // acha o ponto de cada local escrito; vários lugares no mesmo alerta vêm separados por ";" e viram um ponto cada.
  // Todos os lugares já buscados ficam numa só lista guardada (1 leitura e 1 gravação por rodada), porque o Cloudflare
  // limita os pedidos de cada rodada e, passando do limite, a planilha toda falhava e os alertas novos ficavam sem ponto (21/12).
  // nada aqui pode derrubar a planilha: se a busca de lugar falhar, o alerta entra no Agora sem ponto e tenta de novo na rodada seguinte
  try {
  const lista = await lugaresGuardados();
  const agora2 = Date.now();
  // os lugares novos são buscados depois da resposta (o site não fica esperando) e entram no mapa na rodada seguinte, uns 3 minutos depois
  const faltam = [];
  for (const i of itens.filter((x) => x.local && x.lat == null).sort((x, y) => Date.parse(y.data) - Date.parse(x.data))) {
    const partes = (i.localBruto || i.local).split(';').map((x) => x.trim()).filter(Boolean).slice(0, 3);
    const locais = [];
    for (const bruto of partes) {
      // coordenada exata no fim do lugar (pedido da equipe, 21/12): "Ponte sobre o Rio Dourados, BR-163, Caarapó, MS @ -22.3981, -54.8123"
      const m = bruto.match(COORD);
      const nome = bruto.replace(COORD, '').trim();
      if (m) {
        const la = +m[1], lo = +m[2];
        if (Math.abs(la) <= 90 && Math.abs(lo) <= 180 && coordConfere(nome, la, lo)) { locais.push({ nome, lat: la, lon: lo }); continue; }
      }
      const k = nome.toLowerCase();
      let g = lista[k];
      const valido = g && (g.p ? agora2 - g.t < 30 * 864e5 : agora2 - g.t < H);
      if (!valido) {
        if (!faltam.includes(nome)) faltam.push(nome);
        g = null;
      }
      if (g?.p) {
        // lugar em MS com a cidade no fim ("..., Itaquiraí, MS"): ponto achado longe demais da cidade é erro da busca
        // (23/12: Estrada da Balsinha, Itaquiraí, caiu em Campo Grande); fica no centro da cidade
        const cid = cidadeMS(nome);
        // limite largo: municípios de MS são grandes (Porto Murtinho e Corumbá passam de 100 km da sede); o erro de 23/12 foi de 350 km
        const limite = /corumb/i.test(cid?.[1] || '') ? 320 : 160;
        const ponto = cid && kmEntre(g.p, [cid[2], cid[3]]) > limite ? [cid[2], cid[3]] : g.p;
        // lugar mais exato que a cidade (km, ponte, estrada) que caiu no centro dela: posição aproximada, o cartão avisa
        const aprox = cid && nome.split(',').length > 2 && kmEntre(ponto, [cid[2], cid[3]]) < 3 ? cid[1] : '';
        locais.push({ nome, lat: ponto[0], lon: ponto[1], ...(aprox ? { aprox } : {}), ...(ponto !== g.p ? { corrigido: true } : {}) });
      }
    }
    if (locais.length) { Object.assign(i, { lat: locais[0].lat, lon: locais[0].lon }, locais[0].aprox ? { aprox: locais[0].aprox } : {}, locais[0].corrigido ? { corrigido: true } : {}); if (locais.length > 1) i.locais = locais; }
  }
  // linhas já prontas, calculadas no GitHub de hora em hora (scripts/trechos.mjs): valem para o mundo todo de uma vez
  const prontos = (await fetch(new URL('/trechos.json', origem), { cf: { cacheTtl: 300 } }).then((x) => x.json()).catch(() => ({}))).trechos || {};
  for (const i of itens.filter((x) => x.cat === 'estrada' && x.rod)) {
    let g = i.trecho ? prontos[`${i.rod}|${i.trecho.trim().toLowerCase()}`] : null;
    if (!i.trecho) for (const parte of String(i.localBruto || i.local || '').split(';')) {
      const m = parte.trim().match(COORD); if (!m) continue;
      g = prontos[`${i.rod}|@${(+m[1]).toFixed(4)},${(+m[2]).toFixed(4)}`]; if (g?.l) break;
    }
    if (g?.l) { i.linha = g.l; if (g.curto) i.curto = true; }
  }
  // trecho da rodovia (coluna J): "Cidade A, MS até Cidade B, MS" ou "@lat, lon até @lat, lon"; o caminho pela estrada vem do OSRM
  const rotas = await rotasGuardadas();
  const faltamRotas = [];
  for (const i of itens.filter((x) => x.trecho)) {
    const pontas = i.trecho.split(/\s+(?:até|ate)\s+|\s*(?:>|→)\s*/i).map((x) => x.trim()).filter(Boolean).slice(0, 2);
    if (pontas.length < 2) continue;
    const xy = pontas.map((pt) => {
      const m = pt.match(/@?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (m && Math.abs(+m[1]) <= 90) return [+m[2], +m[1]];
      const g = lista[pt.replace(COORD, '').trim().toLowerCase()];
      if (g?.p) return [g.p[1], g.p[0]];
      const nome = pt.replace(COORD, '').trim();
      // pontas dos trechos vão para o começo da fila: sem elas a estrada não é pintada
      if (nome && (!g || (!g.p && Date.now() - g.t > H))) { const j = faltam.indexOf(nome); if (j >= 0) faltam.splice(j, 1); faltam.unshift(nome); }
      return null;
    });
    if (!xy[0] || !xy[1]) continue;
    // a chave leva a rodovia: o mesmo par de cidades pode ser ligado por estradas diferentes (ex.: BR-163 e MS-156)
    const k = `${i.rod || ''}|` + xy.flat().map((n) => n.toFixed(3)).join(',');
    if (i.linha) { /* já veio pronta do trechos.json */ }
    else if (rotas[k]?.l) i.linha = rotas[k].l;
    else if (!i.linha && (!rotas[k] || Date.now() - rotas[k].t > (rotas[k].fora ? 24 * H : H))) faltamRotas.push([k, xy, i.rod || '']);
    if (i.linha) {
      // ponto do alerta longe do trecho (lugar achado errado, ex.: "Córrego São Paulo" caindo em SP): vai para o meio do trecho
      const perto = i.lat != null && i.linha.some(([x, y]) => Math.abs(x - i.lon) < 0.4 && Math.abs(y - i.lat) < 0.4);
      // ponto que a busca errou e foi trazido para a sede da cidade: com o trecho desenhado, o meio do trecho é melhor
      if (!perto || i.corrigido) { const m = i.linha[Math.floor(i.linha.length / 2)]; i.lon = m[0]; i.lat = m[1]; delete i.aprox; }
    } else if (i.lat == null) { i.lon = (xy[0][0] + xy[1][0]) / 2; i.lat = (xy[0][1] + xy[1][1]) / 2; }
  }
  if (faltamRotas.length) {
    const p = (async () => {
      // a Cloudflare corta o trabalho de fundo em uns 30 s: para em 18 s e guarda o que já tiver
      const ini = Date.now();
      for (const [k, xy, rod] of faltamRotas.slice(0, 6)) {
        if (Date.now() - ini > 18e3) break;
        try {
          const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${xy[0].join(',')};${xy[1].join(',')}?overview=simplified&geometries=geojson&steps=true`,
            { headers: UA, signal: AbortSignal.timeout(8000) }).then((x) => x.json());
          const rota = r?.routes?.[0];
          const l = rota?.geometry?.coordinates;
          // só pinta se o caminho for mesmo pela rodovia do alerta (pelo menos 40% da distância com aquele número)
          let fora = false;
          if (rod && rota) {
            const alvo = rod.replace(/[^A-Z0-9]/gi, '').toUpperCase();
            const passos = (rota.legs || []).flatMap((g) => g.steps || []);
            const naRod = passos.filter((st) => `${st.ref || ''};${st.name || ''}`.toUpperCase().replace(/[^A-Z0-9;]/g, '').split(';').includes(alvo))
              .reduce((t, st) => t + (st.distance || 0), 0);
            fora = !rota.distance || naRod / rota.distance < 0.4;
          }
          rotas[k] = { l: !fora && l && l.length > 1 ? l.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]) : null, t: Date.now(), ...(fora ? { fora: true } : {}) };
        } catch { rotas[k] = { l: null, t: Date.now() }; }
      }
      await guardaRotas({ ...(await rotasGuardadas()), ...rotas });
    })();
    if (depois) depois(p); else await p;
  }
  if (faltam.length) {
    const busca = (async () => {
      // a Cloudflare corta o trabalho de fundo em uns 30 s: guarda a cada lugar achado e para em 20 s
      const ini = Date.now();
      for (const nome of faltam.slice(0, 14)) {
        if (Date.now() - ini > 20e3) break;
        const r = await geo(nome, env, origem).catch(() => ({ p: null, erro: true }));
        if (r.p || !r.erro) {
          lista[nome.toLowerCase()] = { p: r.p, t: Date.now() };
          await guardaLugares({ ...(await lugaresGuardados()), [nome.toLowerCase()]: lista[nome.toLowerCase()] });
        }
      }
    })();
    if (depois) depois(busca); else await busca;
  }
  } catch {}
  return itens;
}
// coluna I "Categoria" (pedido da equipe, 21/12): cada tipo de fato tem um ícone no mapa
function categoria(t = '') {
  const s = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!s) return '';
  if (/atentad|terror/.test(s)) return 'atentado';
  if (/tiro|disparo|baleado/.test(s)) return 'tiroteio';
  if (/explos/.test(s)) return 'explosao';
  if (/guerra|bombard|missil|drone|militar|conflito/.test(s)) return 'guerra';
  if (/estrada fechada|ponte fechada|rodovia fechada|ponte caida/.test(s)) return 'estrada';
  if (/aviao|aeroport|\bvoos?\b|aereo/.test(s)) return 'aviao';
  if (/onibus|greve/.test(s)) return 'onibus';
  if (/\btrem|trens|metro\b|ferrovi/.test(s)) return 'trem';
  if (/acident|colis|naufrag/.test(s)) return 'acidente';
  if (/enchent|inunda|alagam/.test(s)) return 'enchente';
  if (/desliz/.test(s)) return 'deslizamento';
  if (/incendi|fogo/.test(s)) return 'incendio';
  if (/vento|vendaval|tornado|furac|ciclone|tempestade/.test(s)) return 'vento';
  if (/apagao|sem energia|falta de luz|energia eletrica/.test(s)) return 'apagao';
  if (/falta de agua|sem agua|abastecimento de agua|^agua$/.test(s)) return 'agua';
  if (/fora do ar|servic|pane|pix|internet|\bapps?\b|hacker/.test(s)) return 'servico';
  if (/saude|surto|epidem|virus|doenca|hospital|nuclear|radioativ/.test(s)) return 'saude';
  if (/infra|transport|ponte|rodovi|estrada|porto/.test(s)) return 'infra';
  if (/desastr|chuva|desab|barragem|defesa civil|clima/.test(s)) return 'desastre';
  return '';
}
// a coluna I dá o tipo geral; o texto acerta o ícone dentro dele (pedido da equipe, 21/12):
// estrada ou ponte fechada = X vermelho; greve de ônibus = ônibus; enchente, deslizamento etc. no Desastre
const FECHADO = /interditad|interdi[cç][aã]o|bloquead|fechad|queda d[ae] ponte|ponte caiu|rompimento|sem passagem/i;
const REABERTO = /retomad|\breabert[oa]s?\b|liberad[ao] (para|ao|o) tr[aá]fego|normalizad/i;
function tipo(cat, texto) {
  const t = String(texto || '');
  if (cat === 'infra' || cat === 'estrada') {
    if (/[oô]nibus|greve/i.test(t)) return 'onibus';
    if (/\btrens?\b|metr[oô]|ferrovi/i.test(t)) return 'trem';
    if (/aeroporto|\bvoos?\b/i.test(t)) return 'aviao';
    if (FECHADO.test(t) && !REABERTO.test(t)) return 'estrada';
    return 'infra';
  }
  if (cat === 'desastre') {
    for (const k of ['enchente', 'deslizamento', 'incendio', 'vento', 'apagao', 'agua']) if (categoria(t) === k) return k;
    if (/enchent|inunda|alagam/i.test(t)) return 'enchente';
    if (/desliz/i.test(t)) return 'deslizamento';
  }
  return cat;
}
// acha o ponto de um lugar: Esri primeiro (com a chave da equipe, a mesma da busca do mapa), depois Photon (OpenStreetMap).
// Responde { p: [lat, lon] } ou { p: null } quando não achou; erro: true quando algum serviço falhou (tenta de novo depois).
async function geo(lugar, env = {}, origem = 'https://danuzio.pages.dev', rastro = null) {
  const ok = (r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const tenta = [
    async () => {
      if (!env.ESRI_KEY) return 'nada';
      const j = await fetch(`https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&langCode=pt&outFields=CntryName,Region,Country&SingleLine=${encodeURIComponent(lugar)}&token=${encodeURIComponent(env.ESRI_KEY)}`,
        { headers: { Referer: `${origem}/`, Origin: origem }, signal: AbortSignal.timeout(6000) }).then(ok);
      if (j.error) throw new Error('esri ' + (j.error.code || ''));
      const c = (j.candidates || [])[0];
      return c && c.score >= 80 ? [c.location.y, c.location.x, `${c.attributes?.CntryName || ''} ${c.attributes?.Region || ''} ${c.attributes?.Country || ''}`] : 'nada';
    },
    async () => {
      await espera();
      const j = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(lugar)}`, { headers: UA, signal: AbortSignal.timeout(6000) }).then(ok);
      const f0 = j.features?.[0], c = f0?.geometry?.coordinates, pr = f0?.properties || {};
      return c ? [c[1], c[0], [pr.city, pr.county, pr.state, pr.country, pr.countrycode].filter(Boolean).join(' ')] : 'nada';
    },
    // não achou o lugar exato (rodovia, rio, bairro): fica pelo menos na cidade, com os dois últimos pedaços (ex.: "Dourados, MS")
    async () => {
      const partes = lugar.split(',').map((x) => x.trim()).filter(Boolean);
      if (partes.length < 3) return 'nada';
      const curto = partes.slice(-2).join(', ');
      await espera();
      const j = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(curto)}`, { headers: UA, signal: AbortSignal.timeout(6000) }).then(ok);
      const f0 = j.features?.[0], c = f0?.geometry?.coordinates, pr = f0?.properties || {};
      return c ? [c[1], c[0], [pr.city, pr.county, pr.state, pr.country, pr.countrycode].filter(Boolean).join(' ')] : 'nada';
    },
    // nome estrangeiro que o Photon só acha sozinho (ex.: "Zaporizhzhia, Ucrânia"): busca o primeiro pedaço e confere o país
    async () => {
      const partes = lugar.split(',').map((x) => x.trim()).filter(Boolean);
      if (partes.length < 2) return 'nada';
      await espera();
      const j = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(partes[0])}`, { headers: UA, signal: AbortSignal.timeout(6000) }).then(ok);
      const f0 = j.features?.[0], c = f0?.geometry?.coordinates, pr = f0?.properties || {};
      return c ? [c[1], c[0], [pr.city, pr.county, pr.state, pr.country, pr.countrycode].filter(Boolean).join(' ')] : 'nada';
    },
  ];
  let erro = false;
  for (const f of tenta) {
    const q = await f().catch((e) => { erro = true; rastro?.push('erro ' + String(e?.message || e).slice(0, 80)); return null; });
    rastro?.push(JSON.stringify(q));
    // confere se o ponto caiu no país ou região escrito no fim do Local (a Ponte da Crimeia caiu na Espanha, 21/12)
    if (Array.isArray(q) && q.length === 3 && q.slice(0, 2).every(Number.isFinite)) {
      if (confere(lugar, q[2])) return { p: q.slice(0, 2).map((n) => +n.toFixed(4)) };
      rastro?.push('outro país: ' + q[2]);
    }
  }
  return { p: null, erro };
}
// o Photon recusa buscas seguidas: espera 1,1 segundo entre uma e outra (roda depois da resposta, o site não espera)
let ultimaBusca = 0;
async function espera() {
  const falta = ultimaBusca + 1100 - Date.now();
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
  ultimaBusca = Date.now();
}
const COORD = /@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
const COORD_G = /\s*@\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/g;
// trava do @: lugar no Brasil (termina com sigla de estado ou "Brasil") tem que cair dentro do Brasil; lugar de fora não pode cair no Brasil
const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const MUN_MS = new Map(MUNICIPIOS_MS.municipios.map((m) => [semAcento(m[1]), m]));
function cidadeMS(nome) {
  const p = String(nome).split(',').map((x) => x.trim()).filter(Boolean);
  if (p.length < 2 || p[p.length - 1].toUpperCase() !== 'MS') return null;
  return MUN_MS.get(semAcento(p[p.length - 2])) || null;
}
function kmEntre(a, b) {
  const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2));
}
function coordConfere(nome, la, lo) {
  const fim = String(nome).split(',').map((x) => x.trim()).filter(Boolean).pop() || '';
  const noBrasil = la >= -34 && la <= 5.5 && lo >= -74.1 && lo <= -34.7;
  if (UFS.includes(fim) || /^brasil$/i.test(fim)) return noBrasil;
  if (!String(nome).includes(',')) return true;
  return !noBrasil;
}
const CHAVE_LUGARES = new Request('https://danuzio.pages.dev/api/geo-lugares-v5');
// nomes em português e em inglês (o Photon responde em inglês) dos países e regiões que mais aparecem nos alertas
const NOMES = [['ucrania', 'ukrain', 'ua'], ['russia', 'russ', 'ru'], ['crimeia', 'crime', 'krym', 'kerch', 'ucrania', 'ukrain', 'ukr', 'russia', 'russ', 'rus', 'ua', 'ru'], ['espanha', 'spain', 'espa', 'es'],
  ['estados unidos', 'united states', 'eua', 'usa', 'us'], ['alemanha', 'german', 'deutsch', 'de'], ['franca', 'france', 'fr'], ['italia', 'ital', 'it'],
  ['reino unido', 'united kingdom', 'england', 'inglaterra', 'gb'], ['ira', 'iran', 'ir'], ['iraque', 'iraq', 'iq'], ['israel', 'il'], ['siria', 'syria', 'sy'],
  ['libano', 'leban', 'lb'], ['palestina', 'palestin', 'gaza', 'ps'], ['iemen', 'yemen', 'ye'], ['egito', 'egypt', 'eg'], ['turquia', 'turk', 'tr'],
  ['japao', 'japan', 'jp'], ['coreia', 'korea', 'kr', 'kp'], ['china', 'cn'], ['taiwan', 'tw'], ['india', 'in'], ['paquistao', 'pakistan', 'pk'],
  ['afeganistao', 'afghan', 'af'], ['servia', 'serbia', 'srbija', 'rs'], ['romenia', 'romania', 'ro'], ['polonia', 'poland', 'polska', 'pl'],
  ['congo', 'cd', 'cg'], ['africa do sul', 'south africa', 'za'], ['equador', 'ecuador', 'ec'], ['colombia', 'co'], ['venezuela', 've'], ['mexico', 'mx'],
  ['argentina', 'ar'], ['chile', 'cl'], ['peru', 'pe'], ['bolivia', 'bo'], ['paraguai', 'paraguay', 'py'], ['uruguai', 'uruguay', 'uy'], ['cuba', 'cu'],
  ['haiti', 'ht'], ['filipinas', 'philippin', 'ph'], ['indonesia', 'id'], ['australia', 'au'], ['canada', 'ca'], ['portugal', 'pt'], ['grecia', 'greece', 'gr'],
  ['brasil', 'brazil', 'br']];
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const tira = (t = '') => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// o fim do Local ("..., Crimeia", "..., MS", "..., Itália") tem que bater com o país ou a região do ponto achado
function confere(lugar, achado) {
  const fim = String(lugar).split(',').map((x) => x.trim()).filter(Boolean).pop() || '';
  const a = ` ${tira(achado)} `;
  const noBrasil = /brasil|brazil| br | bra /.test(a);
  if (UFS.includes(fim)) return noBrasil;
  const f = tira(fim);
  // um nome só (ex.: "Mar do Caribe"): não tem país para conferir
  if (!f || !String(lugar).includes(',')) return true;
  // lugar fora do Brasil não pode cair no Brasil (ex.: "Crimeia" achou o bairro Criméia, em São Paulo)
  if (noBrasil && !/^bras/.test(f)) return false;
  const grupo = NOMES.find((g) => g.some((n) => n.length > 2 && f.startsWith(n)));
  const nomes = grupo ? grupo : [f.slice(0, 5)];
  return nomes.some((n) => (n.length <= 2 ? a.includes(` ${n} `) : a.includes(n)));
}
const CHAVE_ROTAS = new Request('https://danuzio.pages.dev/api/rotas-trechos-v1');
async function rotasGuardadas() {
  const r = await caches.default.match(CHAVE_ROTAS).catch(() => null);
  return r ? r.json().catch(() => ({})) : {};
}
async function guardaRotas(l) {
  const agora = Date.now();
  const limpa = Object.fromEntries(Object.entries(l).filter(([, g]) => agora - g.t < 30 * 864e5).slice(-200));
  await caches.default.put(CHAVE_ROTAS, new Response(JSON.stringify(limpa), { headers: { 'Cache-Control': 'public, max-age=2592000' } }));
}
// coluna K "Situação" da rodovia
function situacao(t = '') {
  const s = tira(t);
  if (!s) return '';
  if (/liberad|reabert|normal/.test(s)) return 'liberada';
  if (/restri|meia pista|pare e siga|parcial/.test(s)) return 'restricao';
  if (/atenc|risco|cuidado/.test(s)) return 'atencao';
  if (/fechad|interdit|bloquead|total/.test(s)) return 'fechada';
  return '';
}
const rodovia = (t = '') => { const m = String(t).match(/\b(BR|[A-Z]{2})\s?-\s?(\d{3})\b/); return m && (m[1] === 'BR' || UFS.includes(m[1])) ? `${m[1]}-${m[2]}` : ''; };
async function lugaresGuardados() {
  const r = await caches.default.match(CHAVE_LUGARES).catch(() => null);
  return r ? r.json().catch(() => ({})) : {};
}
async function guardaLugares(lista) {
  const agora = Date.now();
  const limpa = Object.fromEntries(Object.entries(lista).filter(([, g]) => agora - g.t < 30 * 864e5).slice(-400));
  await caches.default.put(CHAVE_LUGARES, new Response(JSON.stringify(limpa), { headers: { 'Cache-Control': 'public, max-age=2592000' } }));
}
// Alerta de exemplo só na prévia (previa.danuzio.pages.dev/agora/?exemplo=foto): mostra como fica a foto do momento,
// sem mexer na planilha. No site no ar este endereço não muda nada.
const EXEMPLO = () => [
  { id: 'exemplo-foto-1', tipo: 'equipe', nivel: 'alerta', data: new Date(Date.now() - 40 * 6e4).toISOString(), horas: 12,
    texto: 'EXEMPLO (só na prévia): ponte da MS-384 em Antônio João (MS) com passagem interditada', nota: '',
    fonte: 'Exemplo de teste', url: '', lat: -22.1928, lon: -55.9497, local: 'Antônio João, MS', sigla: 'MS', cat: 'estrada', sit: 'fechada', rod: 'MS-384',
    foto: { u: '/imagens/ponte-ms384-antonio-joao.svg', cred: 'Reprodução/@marcelope1', h: new Date(Date.now() - 55 * 6e4).toISOString() } },
  { id: 'exemplo-foto-2', tipo: 'equipe', nivel: 'alerta', data: new Date(Date.now() - 50 * 6e4).toISOString(), horas: 12,
    texto: 'EXEMPLO (só na prévia): alerta com link de foto quebrado, que deve aparecer sem foto e sem buraco', nota: '',
    fonte: 'Exemplo de teste', url: '', lat: -20.4697, lon: -54.6201, local: 'Campo Grande, MS', sigla: 'MS',
    foto: { u: 'https://previa.danuzio.pages.dev/imagens/nao-existe-exemplo.jpg', cred: 'Reprodução/Exemplo' } },
  { id: 'exemplo-foto-3', tipo: 'equipe', nivel: 'alerta', data: new Date(Date.now() - 60 * 6e4).toISOString(), horas: 12,
    texto: 'EXEMPLO (só na prévia): alerta com a imagem num post de rede social', nota: '',
    fonte: 'Exemplo de teste', url: '', lat: -21.7, lon: -55.0, local: 'Mato Grosso do Sul', sigla: 'MS',
    foto: { u: 'https://www.instagram.com/p/EXEMPLO/', cred: 'Reprodução/Instagram @perfil', post: true, pub: true, h: new Date(Date.now() - 70 * 6e4).toISOString() } },
];
export async function onRequestGet({ request, env, waitUntil }) {
  const pedido = new URL(request.url);
  if (pedido.searchParams.get('exemplo') === 'foto' && /^previa\./.test(pedido.hostname)) {
    const base = await onRequestGet({ request: new Request(new URL('/api/urgente', request.url).toString()), env, waitUntil }).then((r) => r.json()).catch(() => ({ itens: [] }));
    return new Response(JSON.stringify({ ...base, itens: [...EXEMPLO(), ...(base.itens || [])] }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  const cache = caches.default;
  const chave = new Request(new URL('/api/urgente', request.url).toString());
  // o cache da Cloudflare às vezes devolve a cópia depois do prazo: confere a hora em que foi feita
  const salvo0 = await cache.match(chave);
  const salvo = salvo0 && Date.now() - Number(salvo0.headers.get('x-feito') || 0) < 180e3 ? salvo0 : null;
  if (salvo) return salvo;
  const fontes = { terremotos, gdacs, tsunami, inmet, mercado: () => mercado(request.url), equipe: () => equipe(request.url), avistamentos: () => avistamentos(request.url), espaco: () => espacoAereo(), planilha: () => planilhaGuardada(env, new URL(request.url).origin, waitUntil) };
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
  // aviso da FAA que o Gemini já pôs na planilha (mesmo lugar e "FAA" no texto): fica só o da planilha (26/12)
  const daPlanilha = itens.filter((x) => String(x.id).startsWith('pl-') && /FAA|espa[cç]o a[eé]reo/i.test(x.texto || ''));
  for (let i = itens.length - 1; i >= 0; i--) {
    const x = itens[i]; if (x.tipo !== 'espaco') continue;
    const lugares = (x.texto.match(/Miami|Fort Lauderdale|Opa-locka|Homestead|Boca Raton|West Palm Beach|Key West|Tampa|Orlando|Jacksonville|San Juan|[A-Z][a-z]+ AAF|[A-Z][a-z]+, [A-Z]{2}/g) || []);
    if (daPlanilha.some((p) => lugares.some((l) => (p.texto || '').toLowerCase().includes(l.split(',')[0].toLowerCase())))) itens.splice(i, 1);
  }
  itens.sort((a, b) => Date.parse(b.data) - Date.parse(a.data));
  // alerta da planilha com local escrito e ainda sem ponto no mapa: fica listado aqui para conferir
  const semPonto = itens.filter((x) => x.local && x.lat == null).map((x) => x.local.slice(0, 80));
  itens.forEach((x) => { delete x.localBruto; if (!x.sigla) { const sg = siglaDe(x.local || '', x.texto || ''); if (sg) x.sigla = sg; } });
  // alerta e matéria do mesmo fato (equipe, 24/12): pelo código Ref ou, sem ele, por hora, lugar e nomes em comum.
  // O Agora, o painel, o Mapa e o Em alta usam o mesmo campo "mat", para ficarem sincronizados.
  const mats = await fetch(new URL('/materias-fatos.json', request.url)).then((r) => (r.ok ? r.json() : { itens: [] })).then((d) => d.itens || []).catch(() => []);
  for (const x of itens) { const m = mesmoFato(x, mats); if (m) x.mat = m; }
  // Ref repetido (26/12, teste do Antigravity): o Gemini deu o mesmo código a 2 fatos diferentes (enchente em Dom Pedrito e
  // falta de luz no RS) e o card da enchente abriu a matéria da luz. Com o código em mais de um alerta, a matéria fica só
  // com o alerta que mais se parece com ela (2 palavras fortes em comum, no mínimo); os outros seguem sem link.
  const porRef = {};
  for (const x of itens) if (x.ref && x.mat?.como === 'ref') (porRef[x.ref] ||= []).push(x);
  for (const lista of Object.values(porRef)) {
    if (lista.length < 2) continue;
    const m = mats.find((y) => y.ref === lista[0].ref); const fm = m ? fortes(m.x) : new Set();
    const nota = (x) => [...fortes(x.texto || '')].filter((w) => fm.has(w)).length;
    const melhor = lista.reduce((a, b) => (nota(b) > nota(a) ? b : a));
    for (const x of lista) if (x !== melhor || nota(x) < 2) { delete x.mat; x.refDup = true; }
  }
  const resp = new Response(JSON.stringify({ atualizado: new Date().toISOString(), itens: itens.slice(0, 160), falhas, semPonto }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=180', 'x-feito': String(Date.now()) },
  });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
