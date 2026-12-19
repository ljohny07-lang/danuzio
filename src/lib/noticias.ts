import { getCollection } from 'astro:content';
export const todas = async () =>
  (await getCollection('noticias')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
// toda matéria publicada entra na faixa e no Agora (pedido da equipe, 19/12); o campo breaking só fica como marca
export const breaking = async () => (await todas()).slice();
export const link = (id: string) => `/noticia/${id}/`;
