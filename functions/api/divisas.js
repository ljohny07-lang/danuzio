// Cloudflare Pages Function: /api/divisas
// Divisas dos estados (sem parâmetro) ou dos municípios de um estado (?uf=código IBGE, ex.: 33),
// da malha oficial do IBGE (uso livre). Guardadas 30 dias, porque quase nunca mudam.
const IBGE = 'https://servicodados.ibge.gov.br/api/v3/malhas';
export async function onRequestGet({ request, waitUntil }) {
  const uf = new URL(request.url).searchParams.get('uf') || '';
  if (uf && !/^\d{2}$/.test(uf)) return new Response('uf inválida', { status: 400 });
  const chave = new Request(new URL(`/api/divisas?v=1&uf=${uf}`, request.url).toString());
  const salvo = await caches.default.match(chave);
  if (salvo) return salvo;
  const url = uf
    ? `${IBGE}/estados/${uf}?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=municipio`
    : `${IBGE}/paises/BR?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=UF`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(String(r.status));
    const resp = new Response(await r.text(), { headers: { 'Content-Type': 'application/geo+json', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
    const guardar = new Response(resp.clone().body, resp);
    guardar.headers.set('Cache-Control', 'public, max-age=2592000');
    waitUntil(caches.default.put(chave, guardar));
    return resp;
  } catch {
    return new Response('{"type":"FeatureCollection","features":[]}', { status: 502, headers: { 'Content-Type': 'application/geo+json' } });
  }
}
