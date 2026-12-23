// TEMPORÁRIO (só na prévia, sai antes de publicar): confere fontes abertas para a camada de área alagada.
const PERMITIDOS = ['gibs.earthdata.nasa.gov', 'maps.disasters.nasa.gov', 'apiprevmet3.inmet.gov.br', 'servicos.cptec.inpe.br', 'overpass-api.de', 'floodmap.modaps.eosdis.nasa.gov', 'nrt3.modaps.eosdis.nasa.gov', 'geoserver.gfm.eodc.eu', 'api.gfm.eodc.eu', 'portal.inmet.gov.br', 'apitempo.inmet.gov.br'];
export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  if (!u.hostname.startsWith('previa.')) return new Response('não', { status: 404 });
  const alvo = new URL(u.searchParams.get('u') || '');
  if (!PERMITIDOS.includes(alvo.hostname)) return new Response('host fora da lista', { status: 400 });
  const r = await fetch(alvo, { headers: { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' }, signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: 0, text: async () => String(e), headers: new Headers() }));
  let t = await r.text();
  const x = u.searchParams.get('x');
  if (x) t = [...new Set(t.match(new RegExp(x, 'gi')) || [])].slice(0, 400).join('\n');
  const g = x ? '' : u.searchParams.get('g');
  if (g) { const re = new RegExp(g, 'i'); t = t.split(/\n/).filter((l) => re.test(l)).slice(0, 400).join('\n'); }
  else if (!x) t = t.slice(0, 20000);
  return new Response(`status ${r.status} | ${r.headers.get('content-type')}\n${t}`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
