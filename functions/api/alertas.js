// Inscrição dos celulares nos alertas urgentes (POST inscreve, DELETE desinscreve, GET diz se está ligado).
// Cada inscrição fica guardada só no KV privado do site, sem nome nem e-mail: só o endereço de entrega do navegador.
const HOSTS = [/\.googleapis\.com$/, /\.push\.apple\.com$/, /\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.services\.mozilla\.com$/];
const resp = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
async function chave(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return 'sub:' + [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}
function valido(sub) {
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === 'https:' && HOSTS.some((r) => r.test(u.hostname)) && sub.endpoint.length < 700
      && typeof sub.keys?.p256dh === 'string' && sub.keys.p256dh.length < 120 && typeof sub.keys?.auth === 'string' && sub.keys.auth.length < 40;
  } catch { return false; }
}

export const onRequestGet = ({ env }) => resp({ ativo: Boolean(env.ALERTAS) });

export async function onRequestPost({ request, env }) {
  if (!env.ALERTAS) return resp({ erro: 'alertas desligados' }, 503);
  const b = await request.json().catch(() => null);
  if (!b || !valido(b.sub || {})) return resp({ erro: 'inscrição inválida' }, 400);
  const meta = { e: b.sub.endpoint, k: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } };
  if (b.teste) meta.t = 1;
  await env.ALERTAS.put(await chave(b.sub.endpoint), '', { metadata: meta });
  return resp({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!env.ALERTAS) return resp({ erro: 'alertas desligados' }, 503);
  const b = await request.json().catch(() => null);
  if (!b || typeof b.endpoint !== 'string') return resp({ erro: 'faltou o endpoint' }, 400);
  await env.ALERTAS.delete(await chave(b.endpoint));
  return resp({ ok: true });
}
