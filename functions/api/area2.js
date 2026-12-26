// Cloudflare Pages Function: /api/area2
// "Todos os aviões" pela FlyItalyADSB (26/12, por enquanto só na prévia): aviões num raio em volta do centro do mapa.
// Plano grátis: 30 pedidos/min, 300 mil por mês, raio de até 500 km, uso comercial permitido com crédito (CC BY-SA 4.0).
// A chave (FLYITALY_KEY) fica só no servidor. Para não gastar a cota:
//  - a área anda de 1 em 1 grau e o raio é fixo, então quem mexe um pouco o mapa usa a mesma leitura guardada (45 s);
//  - no máximo 15 leituras por minuto em cada data center (a fonte aceita 30 por minuto);
//  - limite do site inteiro (26/12): 7.000 leituras por dia somando todos os data centers, contadas no KV "danuzio-leituras"
//    (ligação LEITURAS). Cada data center junta 25 leituras antes de somar no KV, para gastar poucas gravações (cerca de 280 por
//    dia, dentro das 1.000 do plano grátis). A conta é aproximada (o KV leva até 1 min para valer em todo lugar).
//    7.000 por dia dá ~217 mil por mês; as ~83 mil restantes das 300 mil ficam para a camada Militar (/api/militar2).
const LIC = { fonte: 'FlyItalyADSB', fonteUrl: 'https://flyitalyadsb.com/', licenca: 'CC BY-SA 4.0', licencaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const RAIO_KM = 370, GUARDA_S = 45, MAX_MIN = 15, MAX_DIA_SITE = 7000, LOTE = 25;
const json = (corpo, seg = 20) => new Response(JSON.stringify({ ...corpo, ...LIC, agora: new Date().toISOString() }), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': `private, max-age=${seg}` },
});
const K = (q) => new Request(`https://danuzio.pages.dev/api/area2?${q}`);
const lerNum = async (k) => { const h = await caches.default.match(K(k)); return h ? Number(await h.text()) || 0 : 0; };
const gravaNum = (k, n, seg, w) => w(caches.default.put(K(k), new Response(String(n), { headers: { 'Cache-Control': `public, max-age=${seg}` } })));

export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url);
  const chave = env?.FLYITALY_KEY;
  if (!chave) return json({ erro: 'A camada Todos os aviões não está disponível agora.', avioes: [] }, 60);
  const lat = parseFloat(u.searchParams.get('lat') || ''), lon = parseFloat(u.searchParams.get('lon') || '');
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return json({ erro: 'faltou a área', avioes: [] });
  const la = Math.round(lat), lo = Math.round(lon), ck = K(`area=${la},${lo}`);
  const salvo = await caches.default.match(ck);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g) return json(g); }
  const min = `min-${Math.floor(Date.now() / 6e4)}`, dia = `dia-${new Date().toISOString().slice(0, 10)}`;
  const kvDia = `area2:${dia}`;
  const [nMin, nLocal, site] = await Promise.all([lerNum(min), lerNum(dia),
    env?.LEITURAS ? env.LEITURAS.get(kvDia, { cacheTtl: 60 }).then((v) => Number(v) || 0).catch(() => 0) : Promise.resolve(0)]);
  if (site + nLocal >= MAX_DIA_SITE) return json({ erro: 'Todos os aviões parou por hoje para não passar da cota grátis da fonte. Volta às 21h de Brasília.', avioes: [], cota: true, limiteDia: true }, 300);
  if (nMin >= MAX_MIN) return json({ erro: 'Muita gente olhando os aviões agora. Tente de novo em 1 minuto.', avioes: [], cota: true });
  gravaNum(min, nMin + 1, 120, waitUntil);
  // a cada 25 leituras deste data center, soma o lote no total do site e zera a conta local
  if (nLocal + 1 >= LOTE && env?.LEITURAS) {
    gravaNum(dia, 0, 90000, waitUntil);
    waitUntil(env.LEITURAS.get(kvDia).then((v) => env.LEITURAS.put(kvDia, String((Number(v) || 0) + nLocal + 1), { expirationTtl: 2 * 86400 })).catch(() => {}));
  } else gravaNum(dia, nLocal + 1, 90000, waitUntil);
  try {
    const r = await fetch(`https://api.flyitalyadsb.com/v2/lat/${la}/lon/${lo}/dist/${RAIO_KM}`, { headers: { ...UA, 'X-Api-Key': chave }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`FlyItalyADSB respondeu ${r.status}`);
    const j = await r.json();
    const avioes = (j.ac || []).filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lon) && a.alt_baro !== 'ground').slice(0, 500).map((a) => ({
      h: a.hex, v: (a.flight || '').trim(), la: a.lat, lo: a.lon,
      ru: Number.isFinite(a.track) ? Math.round(a.track) : Number.isFinite(a.true_heading) ? Math.round(a.true_heading) : null,
      al: Number.isFinite(a.alt_baro) ? Math.round(a.alt_baro * 0.3048) : null, t: a.t || '', m: (a.dbFlags || 0) & 1 ? 1 : 0,
      // 26/12: dados do cartão ao tocar (velocidade em km/h, matrícula, modelo por extenso e operador quando a fonte manda)
      ve: Number.isFinite(a.gs) ? Math.round(a.gs * 1.852) : null, r: a.r || '', d: a.desc || '', op: a.ownOp || '',
    }));
    const corpo = { avioes, centro: [lo, la], total: avioes.length };
    waitUntil(caches.default.put(ck, new Response(JSON.stringify(corpo), { headers: { 'Cache-Control': `public, max-age=${GUARDA_S}` } })));
    return json(corpo);
  } catch (e) {
    return json({ erro: 'A fonte de aviões não respondeu. Tente de novo.', avioes: [], falha: String(e?.message || e).slice(0, 80) });
  }
}
