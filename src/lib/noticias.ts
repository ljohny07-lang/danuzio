import { getCollection } from 'astro:content';
import { execSync } from 'node:child_process';
export const todas = async () =>
  (await getCollection('noticias')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
// toda matéria publicada entra no Agora, Hoje, Últimas e editorias (pedido da equipe, 19/12)
export const breaking = async () => (await todas()).slice();
// faixa DN BREAKING NEWS: só as matérias marcadas como urgentes (breaking: true), pedido da equipe (20/12: "somente as mais urgentes").
// Mostra as urgentes das últimas 24 horas; se não houver nenhuma, as 3 urgentes mais recentes, para a faixa nunca sumir.
export const faixa = async () => {
  const marcadas = (await todas()).filter((n) => n.data.breaking);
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
