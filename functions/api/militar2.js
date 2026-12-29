// Cloudflare Pages Function: /api/militar2
// Segunda fonte da camada Militar (25/12): FlyItalyADSB, lista militar da rede deles (/v2/mil), com chave grátis
// (FLYITALY_KEY, posta pela equipe no Cloudflare; nunca vai para o navegador). Os termos permitem uso comercial no plano grátis
// (30 pedidos/min, 300 mil por mês) com crédito "FlyItalyADSB" e link, licença CC BY-SA 4.0.
// Lista separada da do adsb.lol (ODbL 1.0), porque as licenças são outras: o avião que está nas duas só deixa de ser
// desenhado duas vezes no aparelho do visitante; nada é juntado aqui.
// 1 leitura a cada 3 min por data center (480 por dia em cada um), só quando alguém está com a camada ligada.
import { enxuga, corrigeTriton } from './militar.js';
const LIC = { fonte: 'FlyItalyADSB', fonteUrl: 'https://flyitalyadsb.com/', licenca: 'CC BY-SA 4.0', licencaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const json = (corpo) => new Response(JSON.stringify({ ...corpo, ...LIC, agora: new Date().toISOString() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const TRES = 180e3;

export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url), previa = u.hostname.startsWith('previa.') || u.hostname.endsWith('.danuzio.pages.dev') && u.hostname !== 'danuzio.pages.dev';
  const estado = previa && u.searchParams.has('estado');
  const chave = env?.FLYITALY_KEY;
  if (!chave) return json({ semChave: true, avioes: [] });
  const cache = caches.default, ck = new Request('https://danuzio.pages.dev/api/militar2?v=1'), reserva = new Request('https://danuzio.pages.dev/api/militar2?reserva=1');
  if (!estado) {
    const salvo = await cache.match(ck);
    if (salvo) { const g = await salvo.json().catch(() => null); if (g && Date.now() - g.lidoEm < TRES) return json(g.corpo); }
  }
  try {
    const r = await fetch('https://api.flyitalyadsb.com/v2/mil', { headers: { ...UA, 'X-Api-Key': chave }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Object.assign(new Error(`FlyItalyADSB respondeu ${r.status}`), { status: r.status });
    const bruto = await r.json();
    const avioes = enxuga(bruto, Date.now()).map(corrigeTriton);
    const corpo = { atualizado: new Date().toISOString(), avioes };
    if (estado) {
      const caribe = avioes.filter((a) => a.lat >= 8 && a.lat <= 35 && a.lon >= -100 && a.lon <= -58).length;
      return json({ chaveLida: true, status: r.status, total: avioes.length, floridaCaribe: caribe, limiteRestante: r.headers.get('x-ratelimit-remaining') || null, avioes: [] });
    }
    const guarda = JSON.stringify({ lidoEm: Date.now(), corpo });
    waitUntil(Promise.all([cache.put(ck, new Response(guarda, { headers: { 'Cache-Control': 'public, max-age=180' } })), cache.put(reserva, new Response(guarda, { headers: { 'Cache-Control': 'public, max-age=600' } }))]));
    return json(corpo);
  } catch (e) {
    if (estado) return json({ chaveLida: true, status: e?.status || null, falha: String(e?.message || e).slice(0, 80), avioes: [] });
    const v = await cache.match(reserva); const g = v ? await v.json().catch(() => null) : null;
    const falha = String(e?.message || e).slice(0, 80);
    const corpo = g && Date.now() - g.lidoEm < 600e3 ? { ...g.corpo, falha } : { atualizado: null, avioes: [], semSinal: true, falha };
    // 26/12: depois de uma recusa, espera 1 min antes de tentar de novo neste data center (o limite grátis é de 30 pedidos por minuto)
    waitUntil(cache.put(ck, new Response(JSON.stringify({ lidoEm: Date.now() - TRES + 60e3, corpo }), { headers: { 'Cache-Control': 'public, max-age=60' } })));
    return json(corpo);
  }
}
