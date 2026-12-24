// Cloudflare Pages Function: /api/emalta
// "Em alta" que se atualiza sozinho (pedido da equipe, 24/12): junta as matérias das últimas 72 h, os alertas ativos do Agora
// e o que está em alta agora nas buscas do Google no Brasil e nos EUA (Google Trends, feed público "Trending now") e nas páginas
// mais lidas da Wikipédia em português e em inglês no dia anterior (Wikimedia, dados CC0).
// Regra: só entra assunto que o site tem matéria ou alerta, para o toque levar a algum lugar. Esfriou ou o alerta venceu, sai.
// Os 3 fixos da equipe (20/12) ficam na frente. Guarda 15 minutos no cache.
const UA = { 'User-Agent': 'DanuzioNeto-emalta/1.0 (+https://danuzio.pages.dev/metodologia/)' };
const H = 3600e3;
const norm = (v = '') => ' ' + String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const casa = (texto, termo) => (termo.endsWith('*') ? texto.includes(' ' + norm(termo.slice(0, -1)).trim()) : texto.includes(norm(termo)));
const PARADA = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'o', 'a', 'os', 'as', 'the', 'of', 'and', 'in', 'em', 'no', 'na', 'para', 'vs', 'x']);
// assuntos largos demais para entrar sozinhos (igual ao Em alta da capa)
const DUPLO = new Set(['natal', 'papa', 'eid', 'pascoa']);
const LARGOS = new Set(['america-latina', 'america-do-sul', 'cuba', 'brasil', 'eua', 'mapas', 'graficos', 'emergencias']);

const texto = (url) => fetch(url, { headers: UA, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 900 } }).then((r) => (r.ok ? r.text() : ''));
const trends = async (geo) => {
  let x = await texto(`https://trends.google.com/trending/rss?geo=${geo}`).catch(() => '');
  // o Google às vezes responde vazio no domínio .com para o Brasil; tenta o .com.br
  if (!/<item>/.test(x)) x = await texto(`https://trends.google.com.br/trending/rss?geo=${geo}`).catch(() => '');
  return [...x.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim()).filter(Boolean).slice(0, 25);
};
const wiki = async (proj) => {
  const d = new Date(Date.now() - 30 * H);
  const ymd = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
  const j = await fetch(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${proj}/all-access/${ymd}`, { headers: UA, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 3600 } })
    .then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return ((j.items || [])[0]?.articles || []).map((a) => a.article).filter((t) => !/:/.test(t) && !/^(Main_Page|Wikipédia|Página_principal)$/i.test(t))
    .slice(0, 40).map((t) => t.replace(/_/g, ' ').replace(/\s*\([^)]*\)\s*$/, ''));
};
// termo em alta casa com um texto do site quando todas as palavras fortes dele estão lá
const palavras = (t) => norm(t).trim().split(' ').filter((w) => w.length >= 3 && !PARADA.has(w));
const bate = (txt, ws) => ws.length && ws.every((w) => txt.includes(' ' + w + ' '));
const titulo = (t) => t.replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request(new URL('/api/emalta?v=3', request.url).toString());
  const salvo = await cache.match(chave);
  if (salvo && Date.now() - Number(salvo.headers.get('x-feito') || 0) < 15 * 60e3) return salvo;
  const [base, urg, tBR, tUS, wPT, wEN] = await Promise.all([
    fetch(new URL('/emalta-base.json', request.url)).then((r) => r.json()),
    fetch(new URL('/api/urgente', request.url)).then((r) => r.json()).catch(() => ({ itens: [] })),
    trends('BR'), trends('US'), wiki('pt.wikipedia'), wiki('en.wikipedia'),
  ]);
  const agora = Date.now();
  const mats = base.materias.filter((m) => agora - Date.parse(m.t) <= 72 * H).map((m) => ({ ...m, nx: norm(m.x) }));
  // alerta com matéria do mesmo fato (campo "mat") fica de fora: a matéria já conta, e o fato não pesa duas vezes
  // estradas ficam de fora aqui: já entram pelo fixo "Chuvas e enchentes", e palavras como "desvio" puxavam assunto errado
  const alertas = (urg.itens || []).filter((a) => !a.vencido && a.texto && a.cat !== 'estrada' && !a.mat).map((a) => ({ ...a, nx: norm(`${a.texto} ${a.local || ''}`) }));
  const assuntos = new Map(base.assuntos.map((a) => [a.s, a]));
  const pontos = new Map(), deAlerta = new Set();
  const soma = (s, v) => pontos.set(s, (pontos.get(s) || 0) + v);
  for (const m of mats) for (const s of m.a) soma(s, agora - Date.parse(m.t) <= 24 * H ? 2 : 1);
  // palavras com dois sentidos não ligam alerta a assunto ("cessar-fogo de Natal" não é Religiões; Natal também é cidade)
  const casaAlerta = (txt, t) => !DUPLO.has(t) && casa(txt, t);
  for (const al of alertas) for (const a of base.assuntos) if (a.t.some((t) => casaAlerta(al.nx, t))) { soma(a.s, 2); deAlerta.add(a.s); }
  // termos em alta lá fora que batem com o que o site publicou: sobem o assunto e podem virar destaque próprio
  const emAlta = [...tBR.map((t) => [t, 'Google BR']), ...tUS.map((t) => [t, 'Google EUA']), ...wPT.map((t) => [t, 'Wikipédia']), ...wEN.map((t) => [t, 'Wikipedia'])];
  const proprios = [], usados = new Set();
  for (const [t, fonte] of emAlta) {
    const ws = palavras(t); if (!ws.length || ws.join(' ').length < 4) continue;
    const m = mats.find((x) => bate(x.nx, ws));
    const al = !m && alertas.find((x) => bate(x.nx, ws));
    if (!m && !al) continue;
    for (const s of m ? m.a : base.assuntos.filter((a) => a.t.some((tt) => casaAlerta(al.nx, tt))).map((a) => a.s)) soma(s, 3);
    const k = ws.join(' ');
    // destaque próprio só para nome de 2 palavras ou mais (pessoa, empresa, lugar), que bata no título da matéria;
    // palavra solta como "Natal" ou "China" só ajuda o assunto a subir
    if (ws.length >= 2 && m && bate(norm(m.ti), ws) && !usados.has(k) && proprios.length < 2 && !base.assuntos.some((a) => norm(a.n).trim() === k)) {
      usados.add(k);
      proprios.push({ nome: titulo(t).slice(0, 28), u: m ? m.u : '/agora/', fonte });
    }
  }
  const fixos = base.fixos.filter((s) => assuntos.has(s));
  const auto = [...pontos.entries()]
    .filter(([s, v]) => v >= 2 && !fixos.includes(s) && !LARGOS.has(s) && assuntos.get(s) && assuntos.get(s).g !== 'Países')
    .sort((a, b) => b[1] - a[1]).map(([s]) => s);
  const link = (s) => (assuntos.get(s)?.p ? `/assunto/${s}/` : '/agora/');
  const itens = [
    ...fixos.map((s, i) => ({ nome: assuntos.get(s).n, u: link(s), destaque: i === 0 })),
    ...proprios,
    ...auto.map((s) => ({ nome: assuntos.get(s).n, u: link(s), ...(deAlerta.has(s) ? { alerta: true } : {}) })),
  ].slice(0, 9);
  const resp = new Response(JSON.stringify({ atualizado: new Date().toISOString(), itens,
    fontes: { trendsBR: tBR.length, trendsUS: tUS.length, wikiPT: wPT.length, wikiEN: wEN.length, materias72h: mats.length, alertas: alertas.length } }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600', 'x-feito': String(Date.now()) },
  });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
