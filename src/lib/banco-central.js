// Selic, IPCA, dólar PTAX e Focus direto do Banco Central (página /investidor/).
// Roda no navegador do leitor, porque o Banco Central não respondeu às consultas feitas pelo Cloudflare,
// e também na construção do site, para haver um último dado com data se ele estiver fora do ar na visita.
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
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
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
  // jan a out: o ano corrente; nov e dez: o ano que vem (revisão 01/01; antes mostrava 2028 em 1º de janeiro)
  const hoje = atras(0), ano = Number(hoje.slice(0, 4)) + (Number(hoje.slice(5, 7)) >= 11 ? 1 : 0);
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

const CONSULTAS = { selic: () => sgs(432, 15), ipca_mes: () => sgs(433, 150), ipca_12m: () => sgs(13522, 150), ptax, focus };

// Devolve cada item com a data do dado; quem falhar traz o que havia em "guardado", com o erro.
export async function bancoCentral(guardado = {}) {
  const pares = await Promise.all(Object.entries(CONSULTAS).map(async ([k, f]) => {
    try { return [k, await duasVezes(f)()]; }
    catch (e) { return [k, { valor: null, data: null, ...guardado[k], erro: e.name === 'TimeoutError' ? 'tempo esgotado' : 'sem resposta' }]; }
  }));
  return Object.fromEntries(pares);
}
