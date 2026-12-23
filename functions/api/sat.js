// Imagem de satélite da NASA (Blue Marble, domínio público) passando pelo site, só para quem não consegue
// abrir a NASA direto (teste de 23/12). Cada quadrinho fica guardado 30 dias.
const NASA = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8';
export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const z = +u.searchParams.get('z'), y = +u.searchParams.get('y'), x = +u.searchParams.get('x');
  const lado = 2 ** z;
  if (![z, y, x].every(Number.isInteger) || z < 0 || z > 8 || y < 0 || x < 0 || y >= lado || x >= lado)
    return new Response('pedido inválido', { status: 400 });
  const r = await fetch(`${NASA}/${z}/${y}/${x}.jpeg`, { cf: { cacheEverything: true, cacheTtl: 2592000 } }).catch(() => null);
  if (!r || !r.ok) return new Response('sem imagem', { status: 502, headers: { 'cache-control': 'no-store' } });
  return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=2592000', 'access-control-allow-origin': '*' } });
}
