import { getCollection } from 'astro:content';
import { execSync } from 'node:child_process';
export const todas = async () =>
  (await getCollection('noticias')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
// toda matéria publicada entra no Agora, Hoje, Últimas e editorias (pedido da equipe, 19/12)
export const breaking = async () => (await todas()).slice();
// faixa DN BREAKING NEWS: só as matérias marcadas como urgentes (breaking: true), pedido da equipe (20/12: "somente as mais urgentes").
// Mostra as urgentes das últimas 24 horas; se não houver nenhuma, as 3 urgentes mais recentes, para a faixa nunca sumir.
export const faixa = async () => {
  const marcadas = semRepetir((await todas()).filter((n) => n.data.breaking));
  const limite = Date.now() - 24 * 3600 * 1000;
  const recentes = marcadas.filter((n) => new Date(n.data.data).getTime() >= limite);
  return recentes.length ? recentes : marcadas.slice(0, 3);
};
export const link = (id: string) => `/noticia/${id}/`;

// Painel do editor (Pages CMS): link de edição de cada matéria
export const PAINEL = 'https://app.pagescms.org/github/ljohny07-lang/danuzio/main/collection/noticias';
export const editarUrl = (id: string) => `${PAINEL}/entry/src/content/noticias/${id}.md`;

// Manchete da capa: a matéria em que "Manchete da capa" foi ligada por último fica 3 horas no topo.
// Fora disso, o topo é sempre a urgente (breaking: true) mais recente; matéria comum nunca vira manchete sozinha (equipe, 20/12).
// Sem nenhuma urgente no site, fica a mais nova.
const salvaEm = (id: string) => {
  try { const t = execSync(`git log -1 -G "^destaque: true" --format=%ct -- "src/content/noticias/${id}.md"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); return t ? +t * 1000 : 0; } catch { return 0; }
};
export const manchete = (lista: any[]) => {
  const marcadas = lista.filter((n) => n.data.destaque)
    .map((n) => ({ n, t: Math.max(salvaEm(n.id), n.data.data.getTime()) }))
    .sort((a, b) => b.t - a.t);
  const m = marcadas[0];
  if (m && Date.now() - m.t < 3 * 3600 * 1000) return m.n;
  return lista.find((n) => n.data.breaking) || lista[0];
};

// Mesmo fato em matérias diferentes (equipe, 24/12: a faixa trazia "14 mortos" junto com a matéria que já falava em 19).
// Vale o campo "fato" quando as duas têm; sem ele, o site compara as palavras do título e da chamada
// de matérias do mesmo país publicadas com até 36 horas de diferença. A regra é rígida de propósito:
// na dúvida, as duas aparecem.
const PARADA = new Set('para pela pelo pelos pelas com sem sobre entre apos ante como mais menos depois antes ainda quando onde porque qual quais seus suas dele dela eles elas este esta esse essa isso isto aquele aquela nesta neste nessa nesse dizem segundo afirma durante contra desde cada todo toda todos todas outro outra outros outras muito muita muitos muitas mesmo mesma sera serao esta estao foram sido fazer feito pode podem deve devem tambem apenas'.split(' '));
const palavras = (t: string) => new Set(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/)
  .filter((w) => (w.length >= 4 || /^\d+$/.test(w)) && !PARADA.has(w)).map((w) => (w.length > 5 ? w.slice(0, 5) : w)));
const parecido = (x: string, y: string) => { const A = palavras(x), B = palavras(y); let c = 0; for (const w of A) if (B.has(w)) c++; return { c, j: c / (A.size + B.size - c || 1) }; };
export const mesmoFato = (a: any, b: any) => {
  if (a.id === b.id) return true;
  if (a.data.fato && b.data.fato) return a.data.fato.trim().toLowerCase() === b.data.fato.trim().toLowerCase();
  if ((a.data.pais || '') !== (b.data.pais || '')) return false;
  if (Math.abs(a.data.data.getTime() - b.data.data.getTime()) > 36 * 3600 * 1000) return false;
  const t = parecido(`${a.data.titulo} ${a.data.chamada || ''}`, `${b.data.titulo} ${b.data.chamada || ''}`);
  const c = parecido(a.data.chamada || a.data.titulo, b.data.chamada || b.data.titulo);
  return (t.c >= 6 && t.j >= 0.3) || (c.c >= 5 && c.j >= 0.4);
};
// Da mais nova para a mais antiga: a matéria fica fora quando já há uma mais nova sobre o mesmo fato.
export const semRepetir = <T extends { data: any }>(lista: T[]) => {
  const fica: T[] = [];
  for (const n of lista) if (!fica.some((k) => mesmoFato(k, n))) fica.push(n);
  return fica;
};

// "Atualizado às" (equipe, 24/12: "sempre deixar a matéria em última atualização, como fazem os outros sites").
// Só vale quando a hora é de pelo menos 10 minutos depois da publicação, não está no futuro e o texto da matéria
// mudou de fato depois de publicada: uma linha nova em "atualizacoes" ou uma mudança no título, na chamada, na linha fina
// ou no corpo registrada no histórico. Mexer só na hora, na manchete ou nas marcas não conta.
const VOLATEIS = /^[+-]\s*(atualizado|destaque|breaking|alerta|status|fato|alertaRef|editorias?|assuntos|tags|imagem|imagemCredito|bandeira|telegram)\s*:/;
const mudou = new Map<string, boolean>();
const textoMudou = (id: string) => {
  if (mudou.has(id)) return mudou.get(id)!;
  let r = false;
  try {
    const arq = `src/content/noticias/${id}.md`;
    const cs = execSync(`git log --format=%H --reverse -- "${arq}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').filter(Boolean);
    for (const c of cs.slice(1)) {
      const diff = execSync(`git diff -U0 ${c}^ ${c} -- "${arq}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      if (diff.split('\n').some((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l) && l.slice(1).trim() && l.slice(1).trim() !== '---' && !VOLATEIS.test(l))) { r = true; break; }
    }
  } catch {}
  mudou.set(id, r);
  return r;
};
export const atualizadoEm = (n: any): Date | null => {
  const d = n.data, a = d.atualizado;
  if (!a || a.getTime() < d.data.getTime() + 10 * 60e3 || a.getTime() > Date.now() + 3600e3) return null;
  const nova = (d.atualizacoes || []).some((x: any) => new Date(x.hora).getTime() > d.data.getTime());
  return nova || textoMudou(n.id) ? a : null;
};
