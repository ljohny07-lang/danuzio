import { getCollection } from 'astro:content';
export const todas = async () =>
  (await getCollection('noticias')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
export const breaking = async () => (await todas()).filter((n) => n.data.breaking);
export const link = (id: string) => `/noticia/${id}/`;
