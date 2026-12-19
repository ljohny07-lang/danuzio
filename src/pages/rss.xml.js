import rss from '@astrojs/rss';
import { todas, link } from '../lib/noticias';
import { SITE } from '../lib/site';
export async function GET(context) {
  const lista = (await todas()).slice(0, 50);
  return rss({
    title: SITE.nome, description: SITE.descricao, site: context.site,
    items: lista.map((n) => ({ title: n.data.titulo, description: n.data.linhaFina, pubDate: n.data.data, link: link(n.id) })),
    customData: '<language>pt-br</language>',
  });
}
