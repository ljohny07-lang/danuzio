import rss from '@astrojs/rss';
import { todas, link } from '../lib/noticias';
import { SITE, assinatura } from '../lib/site';
export async function GET(context) {
  const lista = (await todas()).slice(0, 50);
  return rss({
    title: SITE.nome, description: SITE.descricao, site: context.site,
    xmlns: { dc: 'http://purl.org/dc/elements/1.1/' },
    items: lista.map((n) => ({ title: n.data.titulo, description: n.data.linhaFina, pubDate: n.data.data, link: link(n.id), customData: `<dc:creator><![CDATA[${assinatura(n.data)}]]></dc:creator>` })),
    customData: '<language>pt-br</language>',
  });
}
