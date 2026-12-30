// Ativos da faixa de cotações. "y" é o símbolo usado pela função /api/cotacoes;
// "tv" é o símbolo do gráfico grátis do TradingView na página /cotacao/<id>/.
export const ATIVOS = [
  { id: 'usd', tv: 'FX_IDC:USDBRL', desc: 'Dólar em reais', nome: 'Dólar', y: 'BRL=X', moeda: 'R$', ex: 5.42, var: 0.35 },
  { id: 'btc', tv: 'BITSTAMP:BTCUSD', desc: 'Bitcoin em dólares', nome: 'Bitcoin', y: 'BTC-USD', moeda: 'US$', ex: 98450, var: -1.2 },
  { id: 'ibov', tv: 'BMFBOVESPA:IBOV', desc: 'Principal índice da Bolsa brasileira (B3)', nome: 'Ibovespa', y: '^BVSP', moeda: '', ex: 128930, var: 0.6 },
  { id: 'nasdaq', tv: 'NASDAQ:IXIC', desc: 'Índice de tecnologia da Bolsa de Nova York', nome: 'Nasdaq', y: '^IXIC', moeda: '', ex: 19840, var: 0.9 },
  { id: 'brent', tv: 'TVC:UKOIL', desc: 'Barril de petróleo Brent, referência mundial', nome: 'Petróleo Brent', y: 'BZ=F', moeda: 'US$', ex: 74.1, var: -0.8 },
  { id: 'ouro', tv: 'TVC:GOLD', desc: 'Onça-troy de ouro em dólares', nome: 'Ouro', y: 'GC=F', moeda: 'US$', ex: 2640, var: 0.2 },
  { id: 'petr4', tv: 'BMFBOVESPA:PETR4', desc: 'Ação preferencial da Petrobras na B3', nome: 'Petrobras', y: 'PETR4.SA', moeda: 'R$', ex: 37.2, var: 1.1 },
  { id: 'nvda', tv: 'NASDAQ:NVDA', desc: 'Ação da Nvidia na Nasdaq', nome: 'Nvidia', y: 'NVDA', moeda: 'US$', ex: 142.6, var: 2.3 },
  { id: 'pltr', tv: 'NASDAQ:PLTR', desc: 'Ação da Palantir na Nasdaq', nome: 'Palantir', y: 'PLTR', moeda: 'US$', ex: 78.9, var: -1.5 },
  { id: 'spcx', tv: 'NASDAQ:SPCX', desc: 'Ação da SpaceX na Nasdaq', nome: 'SpaceX', y: 'SPCX', moeda: 'US$', ex: 96.4, var: 0.7 },
  { id: 'ant', tv: 'NASDAQ:ANT', desc: 'Ação da Anthropic na Nasdaq', nome: 'Anthropic', y: 'ANT', moeda: 'US$', ex: 104.2, var: 1.8 },
];

// Empresas do painel /investidor/ (lista única em terminal-mercado/empresas.json) que ganham página ao vivo.
// O gráfico grátis do TradingView não abre ações de Londres, Tóquio, Hong Kong, Seul e Arábia Saudita (testado em
// 29/12/2026): essas ficam só no painel. Na Alemanha, em Milão e na Suíça só há gráfico diário (diario: true).
import GRUPOS from '../../terminal-mercado/empresas.json';
const NASDAQ = 'INTR XP PICS STNE MSFT GOOGL AMZN NVDA AMD TSLA SPCX MU AAPL META AVGO ANT WMT SBUX PEP COST NFLX MDLZ CSCO EBAY PLTR INTC CMCSA BKNG ADBE QCOM ABNB COIN PYPL HOOD DUOL ZM MRNA GM TMUS MAR AAL UAL HAS HLT MAT MELI BIDU SHOP PDD'.split(' ');
// final do código no Yahoo -> [bolsa no TradingView, nome, só diário]
const BOLSAS: Record<string, [string, string, boolean?]> = {
  SA: ['BMFBOVESPA', 'B3'], PA: ['EURONEXT', 'Bolsa de Paris'], AS: ['EURONEXT', 'Bolsa de Amsterdã'], BR: ['EURONEXT', 'Bolsa de Bruxelas'],
  MC: ['BME', 'Bolsa de Madri'], CO: ['OMXCOP', 'Bolsa de Copenhague'], ST: ['OMXSTO', 'Bolsa de Estocolmo'], HE: ['OMXHEX', 'Bolsa de Helsinque'],
  DE: ['XETR', 'Bolsa da Alemanha', true], MI: ['MIL', 'Bolsa de Milão', true], SW: ['SIX', 'Bolsa da Suíça', true],
};
const daEmpresa = ([y, nome]: string[]) => {
  const [cod, fim] = y.split('.');
  const bolsa = fim ? BOLSAS[fim] : NASDAQ.includes(y) ? ['NASDAQ', 'Nasdaq'] as [string, string] : ['NYSE', 'Bolsa de Nova York'] as [string, string];
  if (!bolsa) return null;
  return { id: cod.toLowerCase(), tv: `${bolsa[0]}:${cod.replace('-', fim ? '_' : '.')}`, nome, y, desc: `Ação ${cod}, ${bolsa[1]}`, diario: !!bolsa[2] };
};
const jaTem = new Set(ATIVOS.map((a) => a.y));
export const EMPRESAS_AO_VIVO = GRUPOS.flatMap((g) => g.empresas).filter(([y]) => !jaTem.has(y)).map(daEmpresa).filter((x) => x !== null);
// código no Yahoo -> página ao vivo
export const AO_VIVO: Record<string, string> = Object.fromEntries([...ATIVOS, ...EMPRESAS_AO_VIVO].map((a) => [a.y, `/cotacao/${a.id}/`]));
export const NO_PAINEL = new Set(GRUPOS.flatMap((g) => g.empresas.map(([y]) => y)));
