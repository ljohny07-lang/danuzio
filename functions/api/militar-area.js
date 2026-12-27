// Cloudflare Pages Function: /api/militar-area
// Aviões, helicópteros e drones sobre Cuba e o sul da Flórida (27/12), pelo adsb.lol (ODbL 1.0). Ver lerArea em militar.js.
import { lerArea, guardaRastro, LICENCA_ADSB } from './militar.js';
export async function onRequestGet({ env, waitUntil }) {
  const avioes = await lerArea(env, waitUntil).catch(() => []);
  waitUntil(guardaRastro(avioes, waitUntil, 'a'));
  return new Response(JSON.stringify({ avioes, ...LICENCA_ADSB, agora: new Date().toISOString() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } });
}
