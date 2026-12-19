import { getCollection } from 'astro:content';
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
