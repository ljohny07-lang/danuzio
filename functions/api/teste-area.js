// 29/12, só na prévia: teste único da consulta por área em volta de Cuba (centro 22,-78, 250 milhas náuticas) contra a lista geral de militares,
// no adsb.lol e na FlyItalyADSB. Não guarda nada e não entra no mapa.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const QUER = ['59-1471', '59-1515', '57-1439', '62-3499', '23-46120', '21-46088', '59-1444', '59-1508'];
const resumo = (j) => {
  const ac = j?.ac || j?.aircraft || [];
  const mil = ac.filter((a) => ((a.dbFlags || 0) & 1) || /^(Q4|P8|K35R|KC46|E3TF|R135|C17|C30J)$/.test(a.t || ''));
  const achados = ac.filter((a) => QUER.includes((a.r || '').trim()) || /^(BLKCAT|SHELL|EXXON)/.test((a.flight || '').trim()))
    .map((a) => `${(a.r || '').trim()} ${(a.flight || '').trim()} ${a.t || ''} ${a.lat},${a.lon} alt ${a.alt_baro} visto ${a.seen_pos ?? a.seen}s`);
  return { total: ac.length, militares: mil.length, militaresPerto: mil.filter((a) => a.lat > 15 && a.lat < 30 && a.lon > -88 && a.lon < -68).length, achados };
};
const pede = async (url, h) => { try { const r = await fetch(url, { headers: { ...UA, ...h }, cache: 'no-store', signal: AbortSignal.timeout(15000) }); return r.ok ? resumo(await r.json()) : { status: r.status }; } catch (e) { return { erro: String(e?.message || e).slice(0, 80) }; } };
export async function onRequestGet({ request, env }) {
  if (!new URL(request.url).hostname.startsWith('previa.')) return new Response('não', { status: 404 });
  const fi = env?.FLYITALY_KEY ? { 'X-Api-Key': env.FLYITALY_KEY } : null;
  const out = {
    adsbLolMil: await pede('https://api.adsb.lol/v2/mil', {}),
    adsbLolArea: await pede('https://api.adsb.lol/v2/point/22/-78/250', {}),
    flyItalyMil: fi ? await pede('https://api.flyitalyadsb.com/v2/mil', fi) : 'sem chave',
    flyItalyArea: fi ? await pede('https://api.flyitalyadsb.com/v2/point/22/-78/250', fi) : 'sem chave',
  };
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
