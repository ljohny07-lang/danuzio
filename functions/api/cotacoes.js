// Cloudflare Pages Function: /api/cotacoes
// Busca as cotações no Yahoo Finance (gratuito, sem chave, mas não oficial) e guarda 5 minutos no cache.
// Dólar e bitcoin têm reserva na AwesomeAPI (gratuita, brasileira). Se o Yahoo bloquear, troque por
// Twelve Data ou brapi.dev (planos grátis com chave, guardada em variável do Cloudflare).
// Brent e ouro fora: o Yahoo usa outros contratos (BZ=F mostrou 87,80 com o Brent da ICE a 90,02; GC=F é o futuro, a página mostra o ouro à vista). O bloco manda para a página ao vivo.
const SIMBOLOS = ['BRL=X', 'BTC-USD', '^BVSP', '^IXIC', 'PETR4.SA', 'NVDA', 'PLTR', 'SPCX', 'ANT'];

async function yahoo(s) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1d&interval=1d`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error(s);
  const m = (await r.json()).chart.result[0].meta;
  const ant = m.chartPreviousClose || m.previousClose;
  return { v: m.regularMarketPrice, var: ant ? ((m.regularMarketPrice - ant) / ant) * 100 : null };
}
async function awesome() {
  const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,BTC-USD');
  const j = await r.json();
  return { 'BRL=X': { v: +j.USDBRL.bid, var: +j.USDBRL.pctChange }, 'BTC-USD': { v: +j.BTCUSD.bid, var: +j.BTCUSD.pctChange } };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request(new URL('/api/cotacoes', request.url).toString());
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  const dados = {};
  const res = await Promise.allSettled(SIMBOLOS.map(yahoo));
  res.forEach((r, i) => { if (r.status === 'fulfilled') dados[SIMBOLOS[i]] = r.value; });
  // dólar comercial: a AwesomeAPI segue o mercado brasileiro (o BRL=X do Yahoo é câmbio internacional e diverge no fechamento)
  try { const aw = await awesome(); dados['BRL=X'] = aw['BRL=X']; if (!dados['BTC-USD']) dados['BTC-USD'] = aw['BTC-USD']; } catch (e) {}
  const resp = new Response(JSON.stringify({ atualizado: new Date().toISOString(), dados }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
