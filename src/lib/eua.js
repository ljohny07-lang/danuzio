// Juros, inflação, emprego, PIB e títulos dos EUA (página /investidor/), do FRED, o banco de dados do Fed de St. Louis.
// Consultado a cada publicação do site (quase de hora em hora): o FRED não aceita consulta direta do navegador
// nem respondeu às consultas feitas pelo Cloudflare.
const desde = (dias) => new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);

// CSV -> { SERIE: [[data, número], ...] }, sem os dias em branco. As séries de um pedido precisam ter a mesma frequência.
// O FRED não responde a pedido sem User-Agent (o padrão do Cloudflare) nem a quem finge ser navegador.
async function fred(series, dias) {
  const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${series.join(',')}&cosd=${desde(dias)}`, { headers: { 'User-Agent': 'portal-noticias/1.0' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const linhas = (await r.text()).trim().split(/\r?\n/).map((l) => l.split(',')), nomes = linhas.shift().slice(1);
  const saida = Object.fromEntries(series.map((s) => [s, []]));
  for (const [data, ...vs] of linhas) nomes.forEach((s, i) => { if (saida[s] && vs[i] && Number.isFinite(+vs[i])) saida[s].push([data, +vs[i]]); });
  if (series.some((s) => !saida[s].length)) throw new Error('sem dados');
  return saida;
}
const ultimo = async (s, dias) => { const [data, v] = (await fred([s], dias))[s].at(-1); return { data, valor: { v } }; };

// compara o último mês com o de "atras" meses antes; se esse mês não existe na série, não calcula
export function compara(serie, atras, conta) {
  const [data, v] = serie.at(-1), d = new Date(data + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() - atras);
  const antes = serie.find(([x]) => x === d.toISOString().slice(0, 10));
  return antes ? { data, v: conta(v, antes[1]) } : null;
}
const pct = (a, b) => (a / b - 1) * 100;

const CONSULTAS = {
  fed: async () => { const s = await fred(['DFEDTARL', 'DFEDTARU'], 15), [data, max] = s.DFEDTARU.at(-1); return { data, valor: { min: s.DFEDTARL.at(-1)[1], max } }; },
  mensais: async () => {
    const s = await fred(['CPIAUCSL', 'CPIAUCNS', 'CPILFENS', 'PCEPI', 'PCEPILFE', 'UNRATE', 'PAYEMS'], 500);
    const valor = {
      cpi_mes: compara(s.CPIAUCSL, 1, pct), cpi_12m: compara(s.CPIAUCNS, 12, pct), nucleo_12m: compara(s.CPILFENS, 12, pct),
      pce_12m: compara(s.PCEPI, 12, pct), nucleo_pce_12m: compara(s.PCEPILFE, 12, pct),
      desemprego: { data: s.UNRATE.at(-1)[0], v: s.UNRATE.at(-1)[1] }, vagas: compara(s.PAYEMS, 1, (a, b) => a - b),
    };
    return { data: s.UNRATE.at(-1)[0], valor };
  },
  pedidos: () => ultimo('ICSA', 40),
  pib: () => ultimo('A191RL1Q225SBEA', 400),
  tesouro: async () => { const s = await fred(['DGS2', 'DGS10', 'DGS30'], 20); return { data: s.DGS10.at(-1)[0], valor: { a2: s.DGS2.at(-1)[1], a10: s.DGS10.at(-1)[1], a30: s.DGS30.at(-1)[1] } }; },
  hipoteca: () => ultimo('MORTGAGE30US', 40),
};

// Devolve cada item com a data do dado; quem falhar traz o que havia em "guardado", com o erro.
export async function dadosEUA(guardado = {}) {
  return Object.fromEntries(await Promise.all(Object.entries(CONSULTAS).map(async ([k, f]) => {
    try { return [k, await f().catch(() => new Promise((ok) => setTimeout(ok, 1000)).then(f))]; }
    catch (e) { return [k, { valor: null, data: null, ...guardado[k], erro: e.name === 'TimeoutError' ? 'tempo esgotado' : 'sem resposta' }]; }
  })));
}

// Uma consulta por publicação. Quem falhar traz o último dado bom da publicação anterior, com o aviso.
let consulta;
export const euaNaPublicacao = () => (consulta ??= (async () => {
  const itens = await dadosEUA();
  if (Object.values(itens).some((x) => x.erro)) {
    const site = process.env.SITE_URL || 'https://danuzio.pages.dev';
    const velho = await fetch(`${site}/investidor/eua.json`, { signal: AbortSignal.timeout(10000) }).then((r) => r.json()).catch(() => null);
    if (velho) for (const k in itens) if (itens[k].erro && velho.itens[k]?.valor) itens[k] = { ...velho.itens[k], erro: itens[k].erro };
  }
  return { consultado: new Date().toISOString(), itens };
})());
