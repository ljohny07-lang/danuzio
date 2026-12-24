// Mapa de notícias do Google (Google News sitemap): matérias dos últimos 2 dias, até 1.000.
import type { APIRoute } from 'astro';
import { todas, link, atualizadoEm } from '../lib/noticias';
import { SITE } from '../lib/site';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site }) => {
  const limite = Date.now() - 48 * 3600 * 1000;
  const lista = (await todas()).filter((n) => !n.data.exemplo && n.data.data.getTime() >= limite).slice(0, 1000);
  const itens = lista.map((n) => `  <url>
    <loc>${esc(new URL(link(n.id), site).href)}</loc>
    <lastmod>${(atualizadoEm(n) || n.data.data).toISOString()}</lastmod>
    <news:news>
      <news:publication><news:name>${esc(SITE.nome)}</news:name><news:language>pt</news:language></news:publication>
      <news:publication_date>${n.data.data.toISOString()}</news:publication_date>
      <news:title>${esc(n.data.titulo)}</news:title>
    </news:news>
  </url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${itens}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
