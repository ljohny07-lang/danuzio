// Busca de lugares para a página Mapa (pedido da equipe, 21/12): país, estado, cidade, lugar ou endereço.
// Com a chave da Esri (ESRI_KEY, plano grátis) usa a busca da Esri; sem ela, o Photon (OpenStreetMap).
// Cada pergunta fica guardada 7 dias para não repetir a busca.
const GEO = 'https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer';
const limpa = (t = '') => t.replace(/, BRA$/, ', Brasil').replace(/, USA$/, ', EUA');
const json = (d, s = 200) => new Response(JSON.stringify(d), {
  status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

// Photon às vezes falha (teste de 23/12 deu 502): tenta de novo e, se ainda falhar, usa o Nominatim (OpenStreetMap)
async function nominatim(q) {
  const j = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=pt-BR&q=${encodeURIComponent(q)}`,
    { headers: { 'user-agent': 'danuzio.pages.dev mapa (busca de lugares)' }, signal: AbortSignal.timeout(6000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return (j || []).map((f) => {
    const b = f.boundingbox; // [sul, norte, oeste, leste]
    return { text: f.display_name.split(', ').filter((t) => !/^(Região|Microrregião|Mesorregião|Região Geográfica)/.test(t)).slice(0, 4).join(', '),
      lon: +f.lon, lat: +f.lat, ...(b ? { ext: { ymin: +b[0], ymax: +b[1], xmin: +b[2], xmax: +b[3] } } : {}) };
  }).filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i);
}
async function osm(q) {
  for (let i = 0; i < 2; i++) { try { const r = await photon1(q); if (r.length || i) return r; } catch {} }
  return nominatim(q);
}
async function photon1(q) {
  const j = await fetch(`https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(q)}`,
    { headers: { 'user-agent': 'danuzio.pages.dev mapa' }, signal: AbortSignal.timeout(6000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return (j.features || []).map((f) => {
    const p = f.properties || {};
    const partes = [p.name, p.street && `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}`, p.city, p.state, p.country]
      .filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
    const e = p.extent; // [oeste, norte, leste, sul]
    return { text: partes.join(', '), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1],
      ...(e ? { ext: { xmin: e[0], ymax: e[1], xmax: e[2], ymin: e[3] } } : {}) };
  }).filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i); // mesmo nome repetido (trechos da mesma avenida) vira um só
}

export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url);
  const q = (u.searchParams.get('q') || '').trim().slice(0, 120);
  const acha = u.searchParams.has('acha');
  const k = (u.searchParams.get('k') || '').slice(0, 400);
  if (q.length < 2) return json([]);
  const chave = new Request(`${u.origin}/__cacheapi/busca?v=3&a=${acha ? 1 : 0}&q=${encodeURIComponent(q.toLowerCase())}&k=${encodeURIComponent(k)}`);
  const c = await caches.default.match(chave);
  if (c) return c;
  let out = [];
  try {
    if (env.ESRI_KEY) {
      const tk = `&token=${encodeURIComponent(env.ESRI_KEY)}`;
      // a chave da Esri só aceita pedidos vindos do site: manda o endereço do site junto
      const ref = { headers: { Referer: `${u.origin}/`, Origin: u.origin } };
      if (acha) {
        const j = await fetch(`${GEO}/findAddressCandidates?f=json&maxLocations=1&langCode=pt&SingleLine=${encodeURIComponent(q)}${k ? '&magicKey=' + encodeURIComponent(k) : ''}${tk}`, ref).then((r) => r.json());
        if (j.error && u.searchParams.has('dbg')) return json({ erro: j.error });
        out = (j.candidates || []).slice(0, 1).map((x) => ({ text: limpa(x.address), lon: x.location.x, lat: x.location.y, ext: x.extent }));
      } else {
        const lon = parseFloat(u.searchParams.get('lon')), lat = parseFloat(u.searchParams.get('lat'));
        const perto = Number.isFinite(lon) && Number.isFinite(lat) ? `&location=${lon.toFixed(1)},${lat.toFixed(1)}` : '';
        const j = await fetch(`${GEO}/suggest?f=json&maxSuggestions=6&langCode=pt${perto}&text=${encodeURIComponent(q)}${tk}`, ref).then((r) => r.json());
        if (j.error && u.searchParams.has('dbg')) return json({ erro: j.error });
        out = (j.suggestions || []).map((x) => ({ text: limpa(x.text), k: x.magicKey }));
      }
    }
    if (!out.length) out = (await osm(q)).slice(0, acha ? 1 : 6);
  } catch {
    try { out = (await osm(q)).slice(0, acha ? 1 : 6); } catch { return json([], 502); }
  }
  const r = json(out);
  if (out.length) waitUntil(caches.default.put(chave, new Response(r.clone().body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=604800' } })));
  return r;
}
