// Cloudflare Pages Function: /api/avistamentos
// Avistamentos militares e sirenes com selo (pedido da equipe, 25/12: "Quero tudo quase em tempo real, se não tiver, colocar um aviso,
// mas se for importante aparecer, mesmo que seja suspeita"). Duas listas somadas:
//   1. public/avistamentos.json, escrita no código (os primeiros, até o Gemini criar a aba)
//   2. aba "Avistamentos" da planilha "Alertas do site Danuzio (Gemini)", lida só com o cabeçalho exato abaixo
// Selo: oficial (órgão oficial confirmou), osint (com prova: imagem, vídeo ou satélite) ou suspeita (sem prova, "Não confirmado").
// Mesmo nome nas duas listas: vale o registro mais novo. Linha ruim fica de fora, com o motivo em "ignoradas".
import { csv } from './navios.js';
const PLANILHA = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
export const CAB = ['codigo', 'quando', 'nome', 'pais', 'tipo', 'local', 'latitude', 'longitude', 'selo', 'texto', 'fonte', 'link', 'foto', 'credito', 'status'];
export const TIPOS = new Set(['porta-avioes', 'anfibio', 'destroier', 'cruzador', 'litoral', 'submarino', 'apoio', 'hospital', 'guarda-costeira',
  'aviao', 'helicoptero', 'drone', 'tropa', 'terrestre', 'outro', 'sirene', 'treinamento']);
const SELOS = new Set(['oficial', 'osint', 'suspeita']);
const num = (s) => (/^-?\d{1,3}([.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN);
// "DD/MM/AAAA HH:MM" no horário de Brasília
const quandoBR = (s) => {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/); if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4].padStart(2, '0')}:${m[5]}:00-03:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
};
// sirene de teste ou exercício: "SIMULADO" no texto ou no nome (combinado com o Gemini); o resto é alerta real
export const simulado = (t) => /\bsimulad|exerc[ií]cio|\bteste\b|\bdrill\b|\bexercise\b/i.test(t || '');
// quanto tempo cada registro fica: sirene 2 h, o resto 7 dias (treinamento oficial também 7 dias)
export const validade = (a) => (a.tipo === 'sirene' ? 2 : 7 * 24) * 3600e3;

export function confere(texto, agora = Date.now()) {
  const [cab, ...linhas] = csv(texto || '');
  if (!cab || cab.map((x) => x.trim().toLowerCase()).slice(0, CAB.length).join('|') !== CAB.join('|')) return null;
  const ok = [], ignoradas = [];
  linhas.forEach((c, i) => {
    const v = c.map((x) => (x || '').trim()); const [codigo = '', quando = '', nome = '', pais = '', tipo = '', local = '', la = '', lo = '', selo = '', txt = '', fonte = '', link = '', foto = '', credito = '', status = ''] = v;
    if (!nome && !tipo && !quando) return;
    const erro = (m) => ignoradas.push({ linha: i + 2, motivo: m });
    const q = quandoBR(quando); if (!q || Date.parse(q) > agora + 10 * 6e4) return erro('quando');
    if (nome.length < 2 || nome.length > 80) return erro('nome');
    if (!TIPOS.has(tipo.toLowerCase())) return erro('tipo');
    const lat = num(la), lon = num(lo); if (!(lat >= -80 && lat <= 85 && lon >= -180 && lon <= 180)) return erro('coordenada');
    if (!SELOS.has(selo.toLowerCase())) return erro('selo');
    if (!/^(ATIVO|ENCERRADO)$/i.test(status)) return erro('status');
    if (!/^https:\/\/[^\s"<>]+$/.test(link)) return erro('link');
    ok.push({ codigo: codigo.slice(0, 20), quando: q, nome, pais: pais.slice(0, 40), tipo: tipo.toLowerCase(), local: local.slice(0, 100), lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100,
      selo: selo.toLowerCase(), texto: txt.slice(0, 400), fonte: fonte.slice(0, 120), link, ...(/^https:\/\/[^\s"<>]+$/.test(foto) ? { foto, credito: credito.slice(0, 80) } : {}),
      status: status.toUpperCase(), origem: 'planilha', ...(tipo.toLowerCase() === 'sirene' ? { simulado: simulado(nome + ' ' + txt) } : {}) });
  });
  return { itens: ok, ignoradas };
}

// soma as duas listas, tira o vencido e o encerrado, e deixa o mais novo de cada nome
const NAVAIS = new Set(['porta-avioes', 'anfibio', 'destroier', 'cruzador', 'litoral', 'submarino', 'apoio', 'hospital', 'guarda-costeira']);
const FORCA = { suspeita: 0, osint: 1, oficial: 2 };
const RUMOS = { norte: 0, nordeste: 45, leste: 90, sudeste: 135, sul: 180, sudoeste: 225, oeste: 270, noroeste: 315 };
// rumo e velocidade escritos no texto da planilha ("rumo sudeste a 10,5 nós"), para a posição estimada do navio
const movDoTexto = (t) => {
  const r = String(t || '').match(/rumo\s+(?:a\s+|ao\s+)?(noroeste|nordeste|sudoeste|sudeste|norte|leste|sul|oeste)\b/i);
  const v = String(t || '').match(/(\d{1,2}(?:,\d)?)\s*n[óo]s\b/i);
  if (!r || !v) return null;
  const kn = parseFloat(v[1].replace(',', '.'));
  return { rumo: RUMOS[r[1].toLowerCase()], velocidade: `${v[1]} nós (${Math.round(kn * 1.852)} km/h)` };
};
const FIXOS = ['etiqueta', 'modelos', 'indicativos', 'indicativosOsint', 'indicativosFonte', 'hexes', 'mmsi', 'materia'];
export async function lista(origem, agora = Date.now()) {
  let doCodigo = [], daPlanilha = null;
  try { doCodigo = (await fetch(new URL('/avistamentos.json', origem)).then((r) => r.json())).itens || []; } catch {}
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&headers=1&sheet=Avistamentos`, { headers: UA, signal: AbortSignal.timeout(9000), redirect: 'manual' });
    if (r.status === 200 && (r.headers.get('content-type') || '').includes('csv')) daPlanilha = confere(await r.text(), agora);
  } catch {}
  const todos = [...doCodigo.map((a) => ({ ...a, origem: 'codigo', ...(a.tipo === 'sirene' && a.simulado === undefined ? { simulado: simulado(a.nome + ' ' + (a.texto || '')) } : {}) })), ...(daPlanilha?.itens || [])];
  // 26/12 (equipe: sem repetir os pontos postos à mão): o mesmo código, ou o mesmo nome, é um registro só. Vale a versão mais nova
  // inteira, sem misturar textos (empate: a do código); só a foto e o crédito vêm da outra versão quando a escolhida não tem.
  // Se a planilha encerrar o código, ele sai do mapa
  const grupos = new Map();
  for (const a of todos) {
    const k = a.codigo ? 'c:' + a.codigo.toUpperCase() : 'n:' + a.nome.toLowerCase().replace(/\s+/g, ' ');
    if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a);
  }
  const unicos = [];
  for (const g of grupos.values()) {
    g.sort((x, y) => Date.parse(y.quando) - Date.parse(x.quando));
    if (g.some((a) => a.status === 'ENCERRADO' && Date.parse(a.quando) >= Date.parse(g.find((b) => b.status === 'ATIVO')?.quando || 0))) continue;
    const t0 = Date.parse((g.find((a) => a.status === 'ATIVO') || g[0]).quando);
    let esc = g.find((a) => a.status === 'ATIVO' && a.origem === 'codigo' && Date.parse(a.quando) === t0) || g.find((a) => a.status === 'ATIVO') || g[0];
    // a versão da planilha mais nova fica com os campos fixos do código que ligam o ponto ao mapa (etiqueta, modelos, indicativos,
    // hexes, MMSI, matéria); contagem, rumo, velocidade e posição anterior não passam, porque mudam com o tempo
    const doCod = g.find((a) => a.origem === 'codigo');
    // 26/12: versão nova da planilha marcada como suspeita, quando o código tem OSINT com fonte ou oficial, não traz prova nova: fica a do código
    if (doCod && esc.origem === 'planilha' && doCod.status === 'ATIVO' && esc.selo === 'suspeita' && (FORCA[doCod.selo] ?? 0) > 0) esc = doCod;
    if (doCod && esc.origem === 'planilha') {
      for (const k of FIXOS) if (doCod[k] !== undefined && esc[k] === undefined) esc = { ...esc, [k]: doCod[k] };
      // o tipo do navio não muda (navio-hospital continua hospital, mesmo que a planilha diga apoio)
      if (NAVAIS.has(doCod.tipo) && NAVAIS.has(esc.tipo) && doCod.tipo !== esc.tipo && (esc.tipo === 'apoio' || esc.tipo === 'outro')) esc = { ...esc, tipo: doCod.tipo };
    }
    if (esc.origem === 'planilha' && NAVAIS.has(esc.tipo) && !Number.isFinite(esc.rumo)) { const m = movDoTexto(esc.texto); if (m) esc = { ...esc, ...m, aproximada: true }; }
    if (!esc.foto) { const f = g.find((a) => a.foto && a.origem === 'planilha') || g.find((a) => a.foto); if (f) esc = { ...esc, foto: f.foto, credito: f.credito || '' }; }
    // 28/12 (equipe: "somente os que forem mais suspeito mesmo"): alerta de avião da planilha com "MOVIMENTO INCOMUM:" só liga o anel
    // quando é perto de Cuba e cita avião de vigilância, radar, drone ou reabastecedor; o anel vale só no avião ao vivo a até 300 km do ponto
    // e fora da Flórida (soPerto). Os outros alertas da planilha ficam como estão, sem etiqueta
    const SUSP = [[/\b(E-?3|AWACS|SENTRY|SNTRY)/i, 'e3'], [/\bRC-?135/i, 'rc135'], [/\bP-?8\b|Poseidon/i, 'p8'], [/\bU-?2\b/i, 'u2'], [/\b(MQ-?4C?|RQ-?4|Triton|Global Hawk)/i, 'q4'], [/\bKC-?135/i, 'kc135'], [/\bKC-?46/i, 'kc46']];
    const txtA = `${esc.nome} ${esc.texto || ''}`, modsA = SUSP.filter(([r]) => r.test(txtA)).map(([, id]) => id);
    if (esc.origem === 'planilha' && esc.tipo === 'aviao' && !esc.etiqueta && /^\s*MOVIMENTO INCOMUM\s*:/i.test(esc.texto || '') && modsA.length
      && esc.lat >= 17.5 && esc.lat <= 25.5 && esc.lon >= -87 && esc.lon <= -72) {
      const ind = [...new Set([...txtA.matchAll(/\b([A-Z]{3,6}) ?(\d{2,3})\b/g)].map((m) => (m[1] === 'SENTRY' ? 'SNTRY' : m[1]) + m[2]).filter((k) => !/^(NOTAM|FIR|ICAO|UTC|BRT|FL)\d/.test(k)))];
      esc = { ...esc, etiqueta: 'MOVIMENTO INCOMUM', modelos: modsA, soPerto: true, texto: esc.texto.replace(/^\s*MOVIMENTO INCOMUM\s*:\s*/i, ''), ...(ind.length && !esc.indicativos ? { indicativos: ind } : {}) };
    }
    unicos.push(esc);
  }
  const porNome = new Map();
  for (const a of unicos.sort((x, y) => Date.parse(y.quando) - Date.parse(x.quando))) {
    const k = a.nome.toLowerCase().replace(/\s+/g, ' ');
    if (!porNome.has(k)) porNome.set(k, a);
  }
  const itens = [...porNome.values()].filter((a) => a.status === 'ATIVO' && agora - Date.parse(a.quando) <= validade(a));
  return { atualizado: new Date(agora).toISOString(), itens, aba: daPlanilha ? 'ok' : 'sem aba', ignoradas: daPlanilha?.ignoradas || [] };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/avistamentos?v=4');
  const salvo = await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && g.ate > Date.now()) { delete g.ate; return resp(g); } }
  const corpo = await lista(request.url);
  waitUntil(cache.put(chave, new Response(JSON.stringify({ ...corpo, ate: Date.now() + 180e3 }), { headers: { 'Cache-Control': 'public, max-age=180' } })));
  return resp(corpo);
}
const resp = (c) => new Response(JSON.stringify(c), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=120' } });
