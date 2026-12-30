// Cloudflare Pages Function: /api/empresas?grupo=eua (página /investidor/)
// Preço, variação e 6 meses das empresas do grupo, do Yahoo Finance (grátis, não oficial), de 20 em 20 por pedido.
// A lista de empresas e o valor de mercado inicial vêm de terminal-mercado/ (a mesma lista do terminal).
// Se a fonte falha, vai o último dado guardado, com a data dele e o erro.
import GRUPOS from '../../terminal-mercado/empresas.json';
import VALORES from '../../terminal-mercado/valores.json';

const RANKINGS = { eua15: [['eua'], 15], mundo20: [['brasil', 'eua', 'europa', 'asia'], 20] };
const MOEDAS = { BRL: ['R$', 1], USD: ['US$', 1], EUR: ['€', 1], GBp: ['£', 100], JPY: ['¥', 1], HKD: ['HK$', 1], KRW: ['₩', 1] };
const SEM_VALOR = ['SANB11.SA', 'BSBR']; // o Yahoo dá dois valores que se contradizem para o Santander Brasil
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' };
const NOMES = Object.fromEntries(GRUPOS.flatMap((g) => g.empresas));
const YAHOO = 'https://query1.finance.yahoo.com';
const lotes = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
const pega = async (url, cab = {}) => {
  const r = await fetch(url, { headers: { ...UA, ...cab }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};

function ler(r) {
  const m = r.meta, [moeda, div] = MOEDAS[m.currency] || [m.currency, 1], dias = [], precos = [];
  const casas = m.regularMarketPrice / div < 1 ? 4 : 2;
  r.timestamp.forEach((s, i) => {
    const p = r.indicators.quote[0].close[i];
    if (p > 0) { dias.push(new Date((s + m.gmtoffset) * 1000).toISOString().slice(0, 10)); precos.push(+(p / div).toFixed(casas)); }
  });
  if (precos.length < 2 || !Number.isFinite(m.regularMarketPrice) || !m.regularMarketTime) throw new Error('sem cotação');
  return { data: new Date(m.regularMarketTime * 1000).toISOString(), valor: { preco: m.regularMarketPrice / div, moeda, variacao: m.regularMarketChangePercent ?? null, dias, precos } };
}
async function lote(tickers) {
  const j = await (await pega(`${YAHOO}/v7/finance/spark?range=6mo&interval=1d&symbols=${encodeURIComponent(tickers.join(','))}`)).json();
  const saida = {};
  for (const x of j.spark.result || []) { try { saida[x.symbol] = ler(x.response[0]); } catch (e) {} }
  return saida;
}

// Valor de mercado em dólar. O Yahoo exige cookie e senha de sessão e limita as consultas: tenta 1 vez a cada 12 horas.
async function valores() {
  const r = await fetch('https://fc.yahoo.com/', { headers: UA, signal: AbortSignal.timeout(8000) });
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const senha = await (await pega(`${YAHOO}/v1/test/getcrumb`, { Cookie: cookie })).text();
  const moedas = ['BRL', 'EUR', 'GBP', 'CHF', 'JPY', 'HKD', 'KRW', 'SAR', 'DKK', 'SEK'], linhas = {};
  for (const l of lotes([...Object.keys(NOMES), ...moedas.map((m) => `${m}=X`)], 100)) {
    const j = await (await pega(`${YAHOO}/v7/finance/quote?fields=marketCap,currency,regularMarketPrice&crumb=${encodeURIComponent(senha)}&symbols=${encodeURIComponent(l.join(','))}`, { Cookie: cookie })).json();
    for (const x of j.quoteResponse.result) linhas[x.symbol] = x;
  }
  const usd = {};
  for (const t of Object.keys(NOMES)) {
    const x = linhas[t]; if (!x || !x.marketCap || SEM_VALOR.includes(t)) continue;
    const m = x.currency === 'GBp' ? 'GBP' : x.currency, cambio = m === 'USD' ? 1 : linhas[`${m}=X`]?.regularMarketPrice;
    if (cambio) usd[t] = Math.round(x.marketCap / cambio);
  }
  if (Object.keys(usd).length < Object.keys(NOMES).length * 0.8) throw new Error('resposta incompleta');
  return { data: new Date().toISOString(), usd };
}

const guarda = (corpo) => new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=604800' } });

export async function onRequestGet({ request, waitUntil }) {
  const grupo = new URL(request.url).searchParams.get('grupo');
  const g = GRUPOS.find((x) => x.id === grupo), rank = Object.hasOwn(RANKINGS, grupo) ? RANKINGS[grupo] : null;
  if (!g && !rank) return new Response('{"erro":"grupo desconhecido"}', { status: 404, headers: { 'Content-Type': 'application/json' } });
  const cache = caches.default, agora = Date.now();
  const chave = (n) => new Request(new URL(`/api/empresas?memoria=${n}`, request.url).toString());
  const le = async (n) => { try { const r = await cache.match(chave(n)); return r ? await r.json() : null; } catch (e) { return null; } };

  let [vm, itens] = await Promise.all([le('valores'), le(grupo)]);
  vm = vm || { ...VALORES, tentativa: 0 }; itens = itens || { empresas: {} };
  if (agora - vm.tentativa > 12 * 3600e3) {
    // não segura a página: o valor novo entra na próxima consulta
    waitUntil(valores().then((n) => cache.put(chave('valores'), guarda({ ...n, tentativa: agora })),
      () => cache.put(chave('valores'), guarda({ ...vm, tentativa: agora }))));
  }
  const lista = g ? g.empresas.map(([t]) => t)
    : GRUPOS.filter((x) => rank[0].includes(x.id)).flatMap((x) => x.empresas.map(([t]) => t)).filter((t) => vm.usd[t]).sort((a, b) => vm.usd[b] - vm.usd[a]).slice(0, rank[1]);

  const e = itens.empresas, vencidas = lista.filter((t) => !e[t] || agora - e[t].tentativa > (e[t].erro ? 60e3 : 300e3));
  await Promise.all(lotes(vencidas, 20).map(async (l) => {
    let novos = {}, erro = 'sem cotação na resposta';
    try { novos = await lote(l).catch(() => lote(l)); } catch (x) { erro = x.name === 'TimeoutError' ? 'tempo esgotado' : 'sem resposta'; }
    for (const t of l) e[t] = novos[t] ? { ...novos[t], tentativa: agora } : { valor: null, data: null, ...e[t], tentativa: agora, erro };
  }));
  if (vencidas.length) waitUntil(cache.put(chave(grupo), guarda({ empresas: e })));
  return new Response(JSON.stringify({
    valorMercadoEm: vm.data,
    empresas: lista.map((t) => ({ t, nome: NOMES[t], valorMercado: vm.usd[t] || null, data: e[t].data, erro: e[t].erro, valor: e[t].valor })),
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
}
