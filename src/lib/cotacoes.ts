// Ativos da faixa de cotações. "y" é o símbolo usado pela função /api/cotacoes;
// "tv" é o símbolo do gráfico grátis do TradingView na página /cotacao/<id>/.
export const ATIVOS = [
  { id: 'usd', tv: 'FX_IDC:USDBRL', desc: 'Dólar em reais', nome: 'Dólar', y: 'BRL=X', moeda: 'R$', ex: 5.42, var: 0.35 },
  { id: 'btc', tv: 'BITSTAMP:BTCUSD', desc: 'Bitcoin em dólares', nome: 'Bitcoin', y: 'BTC-USD', moeda: 'US$', ex: 98450, var: -1.2 },
  { id: 'ibov', tv: 'BMFBOVESPA:IBOV', desc: 'Principal índice da Bolsa brasileira (B3)', nome: 'Ibovespa', y: '^BVSP', moeda: '', ex: 128930, var: 0.6 },
  { id: 'nasdaq', tv: 'NASDAQ:IXIC', desc: 'Índice de tecnologia da Bolsa de Nova York', nome: 'Nasdaq', y: '^IXIC', moeda: '', ex: 19840, var: 0.9 },
  { id: 'brent', tv: 'TVC:UKOIL', desc: 'Barril de petróleo Brent, referência mundial', nome: 'Petróleo Brent', y: 'BZ=F', moeda: 'US$', ex: 74.1, var: -0.8 },
  { id: 'ouro', tv: 'COMEX:GC1!', desc: 'Onça-troy de ouro em dólares (contrato futuro da Comex)', nome: 'Ouro', y: 'GC=F', moeda: 'US$', ex: 2640, var: 0.2 },
  { id: 'petr4', tv: 'BMFBOVESPA:PETR4', desc: 'Ação preferencial da Petrobras na B3', nome: 'Petrobras', y: 'PETR4.SA', moeda: 'R$', ex: 37.2, var: 1.1 },
  { id: 'nvda', tv: 'NASDAQ:NVDA', desc: 'Ação da Nvidia na Nasdaq', nome: 'Nvidia', y: 'NVDA', moeda: 'US$', ex: 142.6, var: 2.3 },
  { id: 'pltr', tv: 'NASDAQ:PLTR', desc: 'Ação da Palantir na Nasdaq', nome: 'Palantir', y: 'PLTR', moeda: 'US$', ex: 78.9, var: -1.5 },
  { id: 'spcx', tv: 'NASDAQ:SPCX', desc: 'Ação da SpaceX na Nasdaq', nome: 'SpaceX', y: 'SPCX', moeda: 'US$', ex: 96.4, var: 0.7 },
  { id: 'ant', tv: 'NASDAQ:ANT', desc: 'Ação da Anthropic na Nasdaq', nome: 'Anthropic', y: 'ANT', moeda: 'US$', ex: 104.2, var: 1.8 },
];
