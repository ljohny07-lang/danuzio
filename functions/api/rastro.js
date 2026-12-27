// Cloudflare Pages Function: /api/rastro?hex=abc123 — caminho da última hora de um avião, pelas leituras que o site guardou
import { leRastro } from './militar.js';
export async function onRequestGet({ request }) {
  const hex = (new URL(request.url).searchParams.get('hex') || '').toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(hex)) return new Response('{"pontos":[]}', { status: 400, headers: { 'Content-Type': 'application/json' } });
  const pontos = await leRastro(hex).catch(() => []);
  return new Response(JSON.stringify({ pontos }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
}
