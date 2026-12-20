// Acesso ao Cloudflare KV "danuzio-alertas" pela API (usa o mesmo token do deploy, guardado nos segredos do GitHub).
// Guarda: inscrições dos celulares (chaves "sub:..."), as chaves VAPID ("config:vapid") e as matérias já avisadas ("enviado:...").
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CONTA = process.env.CLOUDFLARE_ACCOUNT_ID;
export const NOME_KV = 'danuzio-alertas';
const base = () => `https://api.cloudflare.com/client/v4/accounts/${CONTA}/storage/kv/namespaces`;

async function cf(caminho, opcoes = {}) {
  const r = await fetch(base() + caminho, { ...opcoes, headers: { Authorization: `Bearer ${TOKEN}`, ...(opcoes.headers || {}) } });
  return r;
}
async function json(caminho, opcoes) {
  const r = await cf(caminho, opcoes);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 300)}`);
  return j;
}

export function temCredenciais() { return Boolean(TOKEN && CONTA); }

export async function acharOuCriarKV(nome = NOME_KV) {
  const j = await json('?per_page=100');
  const achado = j.result.find((n) => n.title === nome);
  if (achado) return achado.id;
  const c = await json('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: nome }) });
  return c.result.id;
}

export async function ler(ns, chave) {
  const r = await cf(`/${ns}/values/${encodeURIComponent(chave)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Cloudflare ${r.status} ao ler ${chave}`);
  return r.text();
}

export async function gravar(ns, chave, valor) {
  const r = await cf(`/${ns}/values/${encodeURIComponent(chave)}`, { method: 'PUT', body: valor });
  if (!r.ok) throw new Error(`Cloudflare ${r.status} ao gravar ${chave}`);
}

export async function apagar(ns, chave) {
  await cf(`/${ns}/values/${encodeURIComponent(chave)}`, { method: 'DELETE' });
}

export async function listarInscricoes(ns) {
  const todas = [];
  let cursor = '';
  do {
    const j = await json(`/${ns}/keys?prefix=sub:&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    for (const k of j.result) if (k.metadata && k.metadata.e) todas.push({ chave: k.name, ...k.metadata });
    cursor = j.result_info && j.result_info.cursor;
  } while (cursor);
  return todas;
}
