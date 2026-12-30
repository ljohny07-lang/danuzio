// Cloudflare Pages Function: /api/eua (painel dos EUA na página /investidor/). Contas e séries em src/lib/eua.js.
// Consulta o FRED uma vez por hora (ou 5 minutos depois de uma falha) e guarda o último dado bom por 7 dias.
import { dadosEUA } from '../../src/lib/eua.js';

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, chave = new Request(new URL('/api/eua?memoria=1', request.url).toString());
  let g = null;
  try { const r = await cache.match(chave); if (r) g = await r.json(); } catch (e) {}
  const falhou = g && Object.values(g.itens).some((x) => x.erro);
  if (!g || Date.now() - g.tentativa > (falhou ? 300e3 : 3600e3)) {
    g = { tentativa: Date.now(), itens: await dadosEUA(g ? g.itens : {}) };
    waitUntil(cache.put(chave, new Response(JSON.stringify(g), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=604800' } })));
  }
  return new Response(JSON.stringify(g.itens), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });
}
