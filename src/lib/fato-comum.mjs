// Reconhece o alerta e a matéria do mesmo fato quando falta o código "Ref" (equipe, 24/12).
// Margem segura: só liga quando tudo bate ao mesmo tempo. Na dúvida, não liga (alerta e matéria seguem os dois).
//  1. hora do fato a até 36 h da matéria;
//  2. lugar a até 300 km quando os dois têm ponto (ou o mesmo país/estado escrito);
//  3. pelo menos um nome próprio específico do alerta (cidade, pessoa, doença, rodovia) no título ou na chamada da matéria,
//     sem contar nome de país ou estado;
//  4. se o alerta traz número (mortos, casos, km), pelo menos um deles está na matéria;
//  5. pelo menos 5 palavras fortes do alerta na matéria e a maior parte delas (60%, ou 50% com 6 ou mais);
//  6. os dois falam de parada ou os dois falam de volta ao normal (\"trens retomados\" não é \"ponte atacada\").
// Estrada só liga quando o trecho aparece sozinho (tem "Desde"): trecho de boletim fica no cartão do boletim.
const AMPLOS = new Set(('brasil eua estados unidos russia ucrania china cuba israel ira iraque paraguai argentina venezuela '
  + 'mexico canada franca alemanha italia espanha portugal reino unido japao india paquistao afeganistao siria libano '
  + 'iemen arabia saudita turquia europa africa america asia mundo governo presidente ministerio sobe '
  + 'acre alagoas amapa amazonas bahia ceara distrito federal espirito santo goias maranhao mato grosso sul minas gerais '
  + 'para paraiba parana pernambuco piaui rio janeiro grande norte rondonia roraima santa catarina paulo sao sergipe tocantins '
  + 'ms mg sp rj rs pr sc ba pe ce go df am pa mt es pb rn al pi ma se to ro rr ap ac').split(' '));
const PARADA = new Set(('para pela pelo pelos pelas como mais menos sobre entre apos antes desde ainda segundo segunda diz dizem disse '
  + 'afirma este esta esse essa isso nesta neste nessa desse dessa deste desta numa num uma uns umas dos das nos nas aos '
  + 'que com sem por sua seu suas seus ele ela eles elas ser sao foi era sera tem ter terem vai vao fica ficam deixa deixam '
  + 'nova novo novos novas apenas tambem quando onde qual quais cerca mil milhoes ano anos dia dias hoje ontem '
  + 'numero pessoas contra fonte alerta').split(' '));
const H = 3600e3;
export const norm = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rod = (s) => (String(s).match(/\b(BR|MS|SP|RJ|MG|PR|SC|RS|GO|MT|BA|PY|RJ)[- ]?\d{2,3}\b/gi) || []).map((r) => norm(r).replace(/[- ]/g, ''));
// palavras fortes: 4 letras ou mais, fora da lista de parada, cortadas nas 5 primeiras letras ("investiga" e
// "investigados" contam igual); números por extenso viram algarismo ("três" = "3")
const NUM = { um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8', nove: '9', dez: '10' };
export const fortes = (s) => {
  const t = norm(s).replace(/\b(br|ms|sp|rj|mg|pr|sc|rs|go|mt|ba|py)[- ](\d{2,3})\b/g, '$1$2');
  const out = new Set();
  for (let w of t.match(/[a-z0-9]+/g) || []) {
    if (NUM[w]) w = NUM[w];
    if (/^\d+$/.test(w)) { out.add(w); continue; }
    if (w.length < 4 || PARADA.has(w)) continue;
    out.add(/^(br|ms|sp|rj|mg|pr|sc|rs|go|mt|ba|py)\d/.test(w) ? w : w.slice(0, 5));
  }
  return out;
};
// fato que volta ao normal ("retomado", "reabre", "liberada") não é o mesmo fato da parada ou do ataque
const VOLTA = /\b(retom|reabr|libera|retorn|normaliz|restabelec|volta)/;
// nomes próprios: palavra com maiúscula fora do começo da frase, sigla de rodovia ou doença em caixa alta
export const proprios = (s) => {
  const out = new Set(rod(s));
  const ws = String(s).split(/\s+/);
  ws.forEach((w, i) => {
    const limpa = w.replace(/^[("“'«]+|[)"”'».,;:!?]+$/g, '');
    if (!limpa) return;
    const ini = i === 0 || /[.!?:;]$/.test(ws[i - 1] || '');
    if (/^\p{Lu}/u.test(limpa) && (!ini || /^\p{Lu}{3,}$/u.test(limpa))) {
      for (const p of norm(limpa).split(/[^a-z0-9]+/)) if (p.length >= 4 && !AMPLOS.has(p) && !PARADA.has(p)) out.add(p);
    }
  });
  return out;
};
// primeira palavra da frase com maiúscula ("Trump diz..."): só vale como nome se a matéria também a escreve com
// maiúscula no meio de uma frase ("disse Trump"), para "Ataque" ou "Sobe" no começo não contarem como nome
const primeira = (s) => { const w = norm(String(s).trim().split(/\s+/)[0] || '').replace(/[^a-z0-9]/g, ''); return /^\p{Lu}/u.test(String(s).trim()) && w.length >= 4 && !AMPLOS.has(w) && !PARADA.has(w) ? w : ''; };
const km = (a, b) => {
  const R = 6371, r = Math.PI / 180;
  const d = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(d));
};
export const momento = (a) => Date.parse((a.cat === 'estrada' && a.desde) || a.inicio || a.data) || 0;
// devolve a matéria do mesmo fato, ou null
export function mesmoFato(a, mats) {
  if (!a || !a.texto || !Array.isArray(mats)) return null;
  if (a.ref) { const m = mats.find((x) => x.ref === a.ref); if (m) return { u: m.u, t: m.t, como: 'ref' }; }
  if (a.cat === 'estrada' && !a.desde) return null;
  const t = momento(a); if (!t) return null;
  const fa = fortes(`${a.texto}`), pa = proprios(a.texto);
  if (fa.size < 4) return null;
  let melhor = null;
  for (const m of mats) {
    const tm = Date.parse(m.dt); if (!tm || Math.abs(tm - t) > 36 * H) continue;
    if (Number.isFinite(a.lat) && Number.isFinite(m.lat) && km(a, m) > 300) continue;
    const fm = fortes(m.x), ft = fortes(`${m.t} ${m.c || ''}`);
    const p1 = primeira(a.texto), pa2 = p1 && proprios(m.x).has(p1) ? new Set([...pa, p1]) : pa;
    // o nome em comum tem que estar no título ou na chamada da matéria, não só no meio do texto
    const nomes = [...pa2].filter((p) => ft.has(p.slice(0, 5)) || ft.has(p));
    if (VOLTA.test(norm(a.texto)) !== VOLTA.test(norm(m.x))) continue;
    if (!nomes.length) continue;
    // estrada: a mesma rodovia tem que estar no título da matéria
    if (a.cat === 'estrada') { const r = rod(a.texto)[0]; if (!r || !rod(m.t).includes(r)) continue; }
    // número do alerta (mortos, casos, km) tem que aparecer na matéria: "2 mortos em Kiev" não é a matéria sem mortos
    const nums = [...fa].filter((w) => /^\d+$/.test(w));
    if (nums.length && !nums.some((w) => fm.has(w))) continue;
    const comuns = [...fa].filter((w) => fm.has(w)).length;
    const parte = comuns / fa.size;
    if (comuns < 5 || !(parte >= 0.6 || (comuns >= 6 && parte >= 0.5))) continue;
    const nota = parte + nomes.length * 0.1;
    if (!melhor || nota > melhor.nota) melhor = { u: m.u, t: m.t, como: 'auto', nota };
  }
  if (melhor) delete melhor.nota;
  return melhor;
}
