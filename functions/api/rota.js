// Rota que evita as rodovias fechadas da planilha (pedido da equipe, 22/12). Usa o serviço de rotas da Esri com a chave
// que já está no Cloudflare (ESRI_KEY): 1) o caminho normal; 2) se ele passar por um bloqueio, um desvio com os pontos
// fechados como barreira. Não guarda a localização de ninguém: os pontos chegam, a rota volta e nada fica salvo.
const H = 36e5;
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const pt = (k) => { const v = (u.searchParams.get(k) || '').split(',').map(Number); return v.length === 2 && v.every(Number.isFinite) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 ? v : null; };
  const de = pt('de'), para = pt('para');
  if (!de || !para) return json({ erro: 'Escolha a saída e o destino.' }, 400);
  if (!env.ESRI_KEY) return json({ erro: 'Rotas ainda não ligadas.' }, 503);
  // bloqueios: os mesmos alertas de estrada do mapa
  const m = await fetch(new URL('/api/mapa', request.url)).then((r) => r.json()).catch(() => ({ pontos: [] }));
  const vias = (m.pontos || []).filter((a) => a.cat === 'estrada' && a.sit && Number.isFinite(a.lat));
  const fechadas = vias.filter((a) => a.sit === 'fechada');
  const resolve = async (barreiras) => {
    const p = new URLSearchParams({ f: 'json', token: env.ESRI_KEY, stops: `${de[1]},${de[0]};${para[1]},${para[0]}`, returnDirections: 'false', returnRoutes: 'true', outSR: '4326', startTimeIsUTC: 'true' });
    if (barreiras.length) p.set('barriers', JSON.stringify({ features: barreiras.map((a) => ({ geometry: { x: a.lon, y: a.lat }, attributes: { BarrierType: 0 } })) }));
    const r = await fetch('https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World/solve', {
      method: 'POST', body: p, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: u.origin + '/' }, signal: AbortSignal.timeout(15000) }).then((x) => x.json());
    if (r.error) throw new Error(`Esri ${r.error.code || ''} ${r.error.message || ''}`.trim());
    const f = r.routes?.features?.[0];
    if (!f) return null;
    const linha = (f.geometry?.paths || []).flat().map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
    return { min: Math.round(f.attributes.Total_TravelTime ?? f.attributes.Total_Minutes ?? 0), km: Math.round(f.attributes.Total_Kilometers ?? 0), linha };
  };
  // pontos da planilha a menos de ~400 m do caminho
  const perto = (linha, lista) => lista.filter((a) => linha.some(([x, y], i) => i % 2 === 0 && Math.abs(x - a.lon) < 0.004 && Math.abs(y - a.lat) < 0.004));
  const resumo = (a) => ({ rod: a.rod || '', sit: a.sit, texto: a.texto, lat: a.lat, lon: a.lon });
  try {
    const normal = await resolve([]);
    if (!normal) return json({ erro: 'Não achei caminho entre esses lugares.' }, 404);
    const bloqueios = perto(normal.linha, fechadas);
    const rotas = [{ nome: bloqueios.length ? 'Caminho normal (passa por bloqueio)' : 'Caminho normal', ...normal, bloqueado: bloqueios.length > 0, bloqueios: bloqueios.map(resumo), avisos: perto(normal.linha, vias.filter((a) => a.sit !== 'fechada')).map(resumo) }];
    if (bloqueios.length) {
      // desvio: todas as rodovias fechadas viram barreira (no máximo 200, limite da Esri)
      const desvio = await resolve(fechadas.slice(0, 200)).catch(() => null);
      if (desvio) {
        const ainda = perto(desvio.linha, fechadas);
        rotas.unshift({ nome: ainda.length ? 'Desvio (ainda passa por bloqueio)' : 'Desvio pelos bloqueios conhecidos', ...desvio, bloqueado: ainda.length > 0, bloqueios: ainda.map(resumo), avisos: perto(desvio.linha, vias.filter((a) => a.sit !== 'fechada')).map(resumo) });
      }
    }
    return json({ atualizado: m.atualizado, rotas });
  } catch (e) {
    return json({ erro: String(e.message || e).slice(0, 200) }, 502);
  }
}
