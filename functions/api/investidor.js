// Cloudflare Pages Function: /api/investidor (página /investidor/)
// Ibovespa e bitcoin do Yahoo Finance (grátis, não oficial).
// Cada item leva a data do dado. Se uma fonte falha, vai o último dado guardado, com a data dele e o erro.
// As empresas ficam em /api/empresas; o Banco Central é consultado pela própria página (src/lib/banco-central.js).
// Brent e ouro ficam fora pelo mesmo motivo de cotacoes.js: o Yahoo usa outros contratos.
const TICKERS = ['^BVSP', 'BTC-USD'];
const num = (x) => {
  const n = x == null || x === '' ? NaN : Number(x);
  if (!Number.isFinite(n)) throw new Error('valor vazio');
  return n;
};
async function json(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function cotacao(t) {
  const base = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?interval=1d&range=`;
  const hoje = (await json(base + '1d')).chart.result[0];
  // variação sobre o fechamento anterior informado pela fonte, e não sobre a barra diária anterior
  const preco = num(hoje.meta.regularMarketPrice);
  const anterior = hoje.meta.previousClose || hoje.meta.chartPreviousClose || null;
  return { data: new Date(num(hoje.meta.regularMarketTime) * 1000).toISOString(), valor: { preco, variacao: anterior ? (preco / anterior - 1) * 100 : null } };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  // um só documento no cache, por 7 dias: poupa a cota e guarda o último dado bom de cada fonte
  const chave = new Request(new URL('/api/investidor?memoria=1', request.url).toString());
  let itens = {};
  try { const s = await cache.match(chave); if (s) itens = await s.json(); } catch (e) {}
  const agora = Date.now();
  const vencidos = TICKERS.filter((k) => !itens[k] || agora - (itens[k].tentativa || 0) > (itens[k].erro ? 60e3 : 300e3));
  await Promise.all(vencidos.map(async (k) => {
    try { itens[k] = { ...(await cotacao(k)), tentativa: agora }; }
    catch (e) { itens[k] = { valor: null, data: null, ...itens[k], tentativa: agora, erro: e.name === 'TimeoutError' ? 'tempo esgotado' : 'sem resposta' }; }
  }));
  const corpo = JSON.stringify(itens);
  if (vencidos.length) waitUntil(cache.put(chave, new Response(corpo, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=604800' } })));
  return new Response(corpo, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
}
