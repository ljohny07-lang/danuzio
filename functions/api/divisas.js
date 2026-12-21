// Cloudflare Pages Function: /api/divisas
// Divisas dos estados (sem parâmetro) ou dos municípios de um estado (?uf=código IBGE, ex.: 33),
// da malha oficial do IBGE (uso livre). Com ?mundo=1, divisas de estados e províncias de outros países
// (Natural Earth, domínio público), sem o Brasil e com coordenadas encurtadas para pesar menos.
// Guardadas 30 dias, porque quase nunca mudam.
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_1_states_provinces_lines.geojson';
const enxuga = (txt) => {
  const g = JSON.parse(txt);
  const r = (c) => (typeof c[0] === 'number' ? [Math.round(c[0] * 1000) / 1000, Math.round(c[1] * 1000) / 1000] : c.map(r));
  return JSON.stringify({ type: 'FeatureCollection', features: g.features
    .filter((f) => f.geometry && f.properties?.ADM0_A3 !== 'BRA')
    .map((f) => ({ type: 'Feature', properties: {}, geometry: { type: f.geometry.type, coordinates: r(f.geometry.coordinates) } })) });
};
const IBGE = 'https://servicodados.ibge.gov.br/api/v3/malhas';
export async function onRequestGet({ request, waitUntil }) {
  const q = new URL(request.url).searchParams;
  const uf = q.get('uf') || '', mundo = q.get('mundo') === '1';
  if (uf && !/^\d{2}$/.test(uf)) return new Response('uf inválida', { status: 400 });
  const chave = new Request(new URL(`/api/divisas?v=1&uf=${uf}&mundo=${mundo ? 1 : 0}`, request.url).toString());
  const salvo = await caches.default.match(chave);
  if (salvo) return salvo;
  const url = mundo ? NE : uf
    ? `${IBGE}/estados/${uf}?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=municipio`
    : `${IBGE}/paises/BR?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=UF`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(String(r.status));
    const resp = new Response(mundo ? enxuga(await r.text()) : await r.text(), { headers: { 'Content-Type': 'application/geo+json', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
    const guardar = new Response(resp.clone().body, resp);
    guardar.headers.set('Cache-Control', 'public, max-age=2592000');
    waitUntil(caches.default.put(chave, guardar));
    return resp;
  } catch {
    return new Response('{"type":"FeatureCollection","features":[]}', { status: 502, headers: { 'Content-Type': 'application/geo+json' } });
  }
}
