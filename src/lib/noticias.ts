import { getCollection } from 'astro:content';
import { execSync } from 'node:child_process';
export const todas = async () =>
  (await getCollection('noticias')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
// toda matéria publicada entra no Agora, Hoje, Últimas e editorias (pedido da equipe, 19/12)
export const breaking = async () => (await todas()).slice();
// faixa DN BREAKING NEWS: só as matérias marcadas com breaking: true (fato grande e recente, pedido da equipe, 19/12).
// Mostra as marcadas das últimas 72 horas; se não houver, as 3 marcadas mais recentes, para a faixa nunca sumir.
export const faixa = async () => {
  const marcadas = (await todas()).filter((n) => n.data.breaking);
  const limite = Date.now() - 72 * 3600 * 1000;
  const recentes = marcadas.filter((n) => new Date(n.data.data).getTime() >= limite);
  return recentes.length ? recentes : marcadas.slice(0, 3);
};
export const link = (id: string) => `/noticia/${id}/`;

// Painel do editor (Pages CMS): link de edição de cada matéria
export const PAINEL = 'https://app.pagescms.org/github/ljohny07-lang/danuzio/main/collection/noticias';
export const editarUrl = (id: string) => `${PAINEL}/entry/src/content/noticias/${id}.md`;

// Manchete da capa: a matéria em que "Manchete da capa" foi ligada por último (hora do salvamento que ligou a opção).
// Ela fica 3 horas; depois disso, ou se nenhuma estiver marcada, a manchete é a matéria mais nova.
const salvaEm = (id: string) => {
  try { const t = execSync(`git log -1 -G "^destaque: true" --format=%ct -- "src/content/noticias/${id}.md"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); return t ? +t * 1000 : 0; } catch { return 0; }
};
export const manchete = (lista: any[]) => {
  const marcadas = lista.filter((n) => n.data.destaque)
    .map((n) => ({ n, t: Math.max(salvaEm(n.id), n.data.data.getTime()) }))
    .sort((a, b) => b.t - a.t);
  const m = marcadas[0];
  return m && Date.now() - m.t < 3 * 3600 * 1000 ? m.n : lista[0];
};
