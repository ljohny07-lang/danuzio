// Cloudflare Pages Function: /api/investidor (página /investidor/)
// Cotações do Yahoo Finance (grátis, não oficial) e dados do Banco Central (SGS, PTAX e Focus).
// Cada item leva a data do dado. Se uma fonte falha, vai o último dado guardado, com a data dele e o erro.
// Brent e ouro ficam fora pelo mesmo motivo de cotacoes.js: o Yahoo usa outros contratos.
const TICKERS = ['^BVSP', 'BTC-USD', 'PETR4.SA', 'VALE3.SA', 'ITUB4.SA', 'BBAS3.SA', 'WEGE3.SA', 'EMBJ3.SA', 'MGLU3.SA'];
const FOCUS = ['IPCA', 'Selic', 'Câmbio', 'PIB Total'];
const OLINDA = 'https://olinda.bcb.gov.br/olinda/servico/';
const diaBR = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const atras = (dias) => diaBR(Date.now() - dias * 864e5);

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
  const [hoje, meses] = (await Promise.all([json(base + '1d'), json(base + '6mo')])).map((j) => j.chart.result[0]);
  // variação sobre o fechamento anterior informado pela fonte, e não sobre a barra diária anterior
  const preco = num(hoje.meta.regularMarketPrice);
  const anterior = hoje.meta.previousClose || hoje.meta.chartPreviousClose || null;
  const f = meses.indicators.quote[0].close, dias = [], precos = [];
  meses.timestamp.forEach((s, i) => {
    if (f[i] > 0) { dias.push(new Date((s + meses.meta.gmtoffset) * 1000).toISOString().slice(0, 10)); precos.push(+f[i].toFixed(2)); }
  });
  if (precos.length < 2) throw new Error('sem histórico');
  return { data: new Date(num(hoje.meta.regularMarketTime) * 1000).toISOString(), valor: { preco, anterior, variacao: anterior ? (preco / anterior - 1) * 100 : null, dias, precos } };
}
async function sgs(serie, dias) {
  const br = (iso) => iso.split('-').reverse().join('/');
  const j = await json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${br(atras(dias))}&dataFinal=${br(atras(0))}`);
  // a 432 (Selic) pode trazer datas futuras: só vale até hoje
  const u = j.map((l) => ({ data: l.data.split('/').reverse().join('-'), v: l.valor })).filter((l) => l.data <= atras(0)).pop();
  if (!u) throw new Error('sem dados');
  return { data: u.data, valor: num(u.v) };
}
async function ptax() {
  const us = (iso) => { const [a, m, d] = iso.split('-'); return `'${m}-${d}-${a}'`; };
  const j = await json(`${OLINDA}PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial=${us(atras(15))}&@dataFinalCotacao=${us(atras(0))}&$format=json`);
  const l = j.value.sort((a, b) => (a.dataHoraCotacao < b.dataHoraCotacao ? -1 : 1)), u = l.at(-1), p = l.at(-2);
  if (!u) throw new Error('sem dados');
  const venda = num(u.cotacaoVenda);
  return { data: u.dataHoraCotacao.slice(0, 16).replace(' ', 'T') + ':00-03:00', valor: { compra: num(u.cotacaoCompra), venda, variacao: p ? (venda / num(p.cotacaoVenda) - 1) * 100 : null } };
}
async function focus() {
  const ano = Number(atras(0).slice(0, 4)) + 1;
  const filtro = `DataReferencia eq '${ano}' and baseCalculo eq 0 and Data ge '${atras(45)}' and (${FOCUS.map((i) => `Indicador eq '${i}'`).join(' or ')})`;
  const { value } = await json(`${OLINDA}Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$format=json&$select=Indicador,IndicadorDetalhe,Data,Mediana&$filter=${encodeURIComponent(filtro)}`);
  const medianas = {}, datas = [];
  for (const i of FOCUS) {
    const l = value.filter((v) => v.Indicador === i && !v.IndicadorDetalhe).sort((a, b) => (a.Data < b.Data ? -1 : 1)), u = l.at(-1);
    if (!u) throw new Error(`sem ${i} ${ano}`);
    const limite = new Date(Date.parse(u.Data) - 28 * 864e5).toISOString().slice(0, 10);
    const antes = l.filter((v) => v.Data <= limite).pop();
    medianas[i] = { agora: num(u.Mediana), antes: antes ? num(antes.Mediana) : null };
    datas.push(u.Data);
  }
  return { data: datas.sort()[0], valor: { ano, medianas } };
}

// o servidor do Banco Central oscila: uma segunda chance antes de desistir
const duasVezes = (f) => () => f().catch(() => new Promise((ok) => setTimeout(ok, 1000)).then(f));

// chave -> [segundos até consultar de novo, função]
const FONTES = {
  selic: [3600, duasVezes(() => sgs(432, 15))], ipca_mes: [3600, duasVezes(() => sgs(433, 150))], ipca_12m: [3600, duasVezes(() => sgs(13522, 150))],
  ptax: [1800, duasVezes(ptax)], focus: [3600, duasVezes(focus)],
};
for (const t of TICKERS) FONTES[t] = [300, () => cotacao(t)];

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  // um só documento no cache, por 7 dias: poupa a cota e guarda o último dado bom de cada fonte
  const chave = new Request(new URL('/api/investidor?memoria=1', request.url).toString());
  let itens = {};
  try { const s = await cache.match(chave); if (s) itens = await s.json(); } catch (e) {}
  const agora = Date.now();
  const vencidos = Object.keys(FONTES).filter((k) => !itens[k] || agora - (itens[k].tentativa || 0) > (itens[k].erro ? 60 : FONTES[k][0]) * 1000);
  await Promise.all(vencidos.map(async (k) => {
    try { itens[k] = { ...(await FONTES[k][1]()), tentativa: agora }; }
    catch (e) { itens[k] = { valor: null, data: null, ...itens[k], tentativa: agora, erro: e.name === 'TimeoutError' ? 'tempo esgotado' : 'sem resposta' }; }
  }));
  const corpo = JSON.stringify(itens);
  if (vencidos.length) waitUntil(cache.put(chave, new Response(corpo, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=604800' } })));
  return new Response(corpo, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
}
