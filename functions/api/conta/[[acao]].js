// Contas dos leitores: cadastro e entrada por código no e-mail (sem senha), entrada pelo Google e área do cliente.
// Pedido da equipe (26/12, "Pode começar"), SÓ NA PRÉVIA até ele aprovar. Preços, cobrança e trava de conteúdo ficam fora desta etapa.
//
// Onde fica: KV "danuzio-contas-previa" (ligação CONTAS), criado no deploy da prévia por scripts/alertas-preparar.mjs.
// Trava dupla para nunca existir no site no ar: (1) o KV só é ligado no deploy da prévia; (2) esta função só responde
// em previa.danuzio.pages.dev, localhost ou num domínio listado em CONTAS_DOMINIOS (variável da Cloudflare, para o futuro danuzionews.com).
//
// Chaves no KV (e-mail nunca vira chave em texto puro: vai o hash):
//   u:<id>            conta {id, email, nome, criado, google, areas, alertas}
//   e:<hash e-mail>   -> id          g:<sub do Google> -> id
//   cod:<hash e-mail> código (hash), tentativas, validade 10 min, uso único
//   s:<hash sessão>   -> id, validade 30 dias (o cookie guarda a sessão; aqui só o hash)
//   lim:...           contadores de envio e de tentativas
//
// E-mail: sem serviço de envio configurado, só contas fictícias de teste (@exemplo.test) entram, com o código mostrado na tela.
// Quando houver RESEND_API_KEY e EMAIL_REMETENTE na Cloudflare, o código vai por e-mail e nunca aparece na tela.
// Google: precisa GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET na Cloudflare; sem eles, o botão aparece desligado.

export const AREAS = [
  { id: 'economia', nome: 'Economia' },
  { id: 'geopolitica', nome: 'Geopolítica' },
  { id: 'eleicoes', nome: 'Eleições' },
  { id: 'guerra', nome: 'Guerra' },
  { id: 'completo', nome: 'Plano completo (todas as áreas)' },
];
const EDITORIAS_ALERTA = ['brasil', 'mundo', 'geopolitica', 'osint', 'politica', 'economia', 'defesa', 'aviacao', 'justica', 'saude', 'desastres', 'seguranca'];
const TESTE = /^[a-z0-9._+-]{1,40}@exemplo\.test$/;      // contas fictícias (domínio .test é reservado e não recebe e-mail)
const DIA = 86400;

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const aleatorio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const limpa = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const emailOk = (e) => typeof e === 'string' && e.length <= 120 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
const iguais = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const SESSAO = '__Host-dn_sessao';

const json = (corpo, status = 200, extra = {}) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...extra } });
const cookieSessao = (v, idade) => `${SESSAO}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${idade}`;
const lerCookie = (req, nome) => { const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + nome.replace(/[$]/g, '\\$') + '=([^;]+)')); return m ? m[1] : ''; };

function liberado(url, env) {
  const h = url.hostname;
  const extras = String(env.CONTAS_DOMINIOS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return h === 'previa.danuzio.pages.dev' || h === 'localhost' || h === '127.0.0.1' || extras.includes(h);
}

// contador simples com validade (KV não é exato entre data centers; serve de freio, não de cofre)
async function conta(env, chave, max, segundos) {
  const n = parseInt((await env.CONTAS.get(chave)) || '0', 10);
  if (n >= max) return false;
  await env.CONTAS.put(chave, String(n + 1), { expirationTtl: Math.max(60, segundos) });
  return true;
}

async function usuarioDaSessao(env, req) {
  const s = lerCookie(req, SESSAO);
  if (!/^[a-f0-9]{64}$/.test(s)) return null;
  const id = await env.CONTAS.get('s:' + (await sha(s)));
  if (!id) return null;
  return env.CONTAS.get('u:' + id, 'json');
}

async function abreSessao(env, id) {
  const s = aleatorio(32);
  await env.CONTAS.put('s:' + (await sha(s)), id, { expirationTtl: 30 * DIA });
  const lista = (await env.CONTAS.get('ss:' + id, 'json')) || [];
  lista.push(await sha(s));
  await env.CONTAS.put('ss:' + id, JSON.stringify(lista.slice(-20)));
  return cookieSessao(s, 30 * DIA);
}

async function acharOuCriar(env, { email, nome = '', google = '' }) {
  const he = await sha(email.toLowerCase());
  let id = (google && (await env.CONTAS.get('g:' + google))) || (await env.CONTAS.get('e:' + he));
  let u = id ? await env.CONTAS.get('u:' + id, 'json') : null;
  if (!u) {
    id = aleatorio(12);
    u = { id, email: email.toLowerCase(), nome: limpa(nome, 60), criado: new Date().toISOString(), google: !!google, gsub: google || '', areas: [], alertas: { editorias: [], telegram: false }, teste: TESTE.test(email.toLowerCase()) };
  } else if (google && !u.gsub) { u.google = true; u.gsub = google; }
  await env.CONTAS.put('u:' + id, JSON.stringify(u));
  await env.CONTAS.put('e:' + he, id);
  if (google) await env.CONTAS.put('g:' + google, id);
  return u;
}

// o que o cliente vê de si mesmo (nunca de outro: tudo sai pelo id da própria sessão)
const publico = (u) => ({
  nome: u.nome, email: u.email, criado: u.criado, google: !!u.google, teste: !!u.teste,
  areas: u.areas || [], alertas: u.alertas || { editorias: [], telegram: false },
  // plano e pagamentos: só exemplo marcado como teste, sem preço (preços ainda sem ok da equipe)
  exemplo: { plano: 'Exemplo de teste: nenhum plano pago existe ainda', pagamentos: [] },
});

async function enviaEmail(env, para, codigo) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_REMETENTE, to: [para], subject: `Seu código de entrada: ${codigo}`,
      text: `Seu código para entrar no portal Danuzio Neto é ${codigo}.\n\nEle vale por 10 minutos e só pode ser usado uma vez. Se não foi você que pediu, ignore este e-mail.` }),
  });
  return r.ok;
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  if (!liberado(url, env) || !env.CONTAS) return json({ erro: 'indisponivel' }, 404);
  const acao = (params.acao || [])[0] || '';
  const metodo = request.method;

  // pedidos que mudam algo só vêm do próprio site (defesa contra envio por outro site)
  if (metodo === 'POST') {
    const origem = request.headers.get('Origin');
    if (!origem || new URL(origem).host !== url.host) return json({ erro: 'origem' }, 403);
  }
  const corpo = metodo === 'POST' ? await request.json().catch(() => ({})) : {};
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const hip = (await sha('ip:' + ip)).slice(0, 24);

  if (acao === 'config' && metodo === 'GET') {
    return json({ areas: AREAS, editorias: EDITORIAS_ALERTA, google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), email: !!(env.RESEND_API_KEY && env.EMAIL_REMETENTE) });
  }

  if (acao === 'codigo' && metodo === 'POST') {
    const email = String(corpo.email || '').trim().toLowerCase();
    if (!emailOk(email)) return json({ erro: 'email' }, 400);
    const teste = TESTE.test(email);
    const podeEnviar = !!(env.RESEND_API_KEY && env.EMAIL_REMETENTE);
    if (!teste && !podeEnviar) return json({ erro: 'sem_envio' }, 503);
    const he = await sha(email);
    if (!(await conta(env, 'lim:env:' + he, 3, 900))) return json({ erro: 'muitos_envios' }, 429);
    if (!(await conta(env, 'lim:ip:' + hip, 10, 3600))) return json({ erro: 'muitos_envios' }, 429);
    const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
    await env.CONTAS.put('cod:' + he, JSON.stringify({ h: await sha(he + ':' + codigo), t: 0 }), { expirationTtl: 600 });
    if (!teste) { if (!(await enviaEmail(env, email, codigo))) return json({ erro: 'falha_envio' }, 502); return json({ ok: true }); }
    return json({ ok: true, teste: true, codigo }); // só conta fictícia @exemplo.test: o código aparece na tela
  }

  if (acao === 'entrar' && metodo === 'POST') {
    const email = String(corpo.email || '').trim().toLowerCase();
    const codigo = String(corpo.codigo || '').replace(/\D/g, '');
    if (!emailOk(email) || codigo.length !== 6) return json({ erro: 'dados' }, 400);
    if (!(await conta(env, 'lim:tent:' + hip, 30, 3600))) return json({ erro: 'muitas_tentativas' }, 429);
    const he = await sha(email);
    const c = await env.CONTAS.get('cod:' + he, 'json');
    if (!c) return json({ erro: 'codigo_vencido' }, 400);
    if (c.t >= 5) { await env.CONTAS.delete('cod:' + he); return json({ erro: 'muitas_tentativas' }, 429); }
    if (!iguais(c.h, await sha(he + ':' + codigo))) {
      await env.CONTAS.put('cod:' + he, JSON.stringify({ ...c, t: c.t + 1 }), { expirationTtl: 600 });
      return json({ erro: 'codigo_errado', restam: 4 - c.t }, 400);
    }
    await env.CONTAS.delete('cod:' + he); // uso único
    const u = await acharOuCriar(env, { email, nome: corpo.nome });
    return json({ ok: true, conta: publico(u) }, 200, { 'Set-Cookie': await abreSessao(env, u.id) });
  }

  // Google: código de autorização com PKCE e "state" guardado num cookie curto
  if (acao === 'google' && metodo === 'GET') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return Response.redirect(url.origin + '/entrar/?erro=google_off', 302);
    const state = aleatorio(16), verif = aleatorio(32);
    const desafio = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verif)));
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: url.origin + '/api/conta/google-volta', response_type: 'code',
      scope: 'openid email profile', state, code_challenge: desafio, code_challenge_method: 'S256', prompt: 'select_account' });
    return new Response(null, { status: 302, headers: { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q,
      'Set-Cookie': `__Host-dn_google=${state}.${verif}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
  }
  if (acao === 'google-volta' && metodo === 'GET') {
    const [state, verif] = lerCookie(request, '__Host-dn_google').split('.');
    const limpar = '__Host-dn_google=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
    const falha = (m) => new Response(null, { status: 302, headers: { Location: url.origin + '/entrar/?erro=' + m, 'Set-Cookie': limpar } });
    if (!state || !iguais(state, url.searchParams.get('state') || '') || !url.searchParams.get('code')) return falha('google');
    const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: url.origin + '/api/conta/google-volta', grant_type: 'authorization_code', code_verifier: verif }) }).then((r) => r.json()).catch(() => ({}));
    if (!t.id_token) return falha('google');
    // o id_token veio direto do Google por conexão segura (servidor a servidor): basta conferir emissor, destino e validade
    let d = {}; try { d = JSON.parse(atob(t.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch {}
    const okIss = d.iss === 'https://accounts.google.com' || d.iss === 'accounts.google.com';
    if (!okIss || d.aud !== env.GOOGLE_CLIENT_ID || !(d.exp * 1000 > Date.now()) || !d.email || d.email_verified !== true || !d.sub) return falha('google');
    const u = await acharOuCriar(env, { email: d.email, nome: d.name || '', google: String(d.sub) });
    return new Response(null, { status: 302, headers: [['Location', url.origin + '/conta/'], ['Set-Cookie', limpar], ['Set-Cookie', await abreSessao(env, u.id)]] });
  }

  // daqui para baixo, só com sessão
  const u = await usuarioDaSessao(env, request);
  if (!u) return json({ erro: 'sem_sessao' }, 401);

  if (acao === 'eu' && metodo === 'GET') return json({ conta: publico(u) });

  if (acao === 'preferencias' && metodo === 'POST') {
    const eds = Array.isArray(corpo.editorias) ? corpo.editorias.filter((e) => EDITORIAS_ALERTA.includes(e)) : u.alertas?.editorias || [];
    const novo = { ...u, nome: corpo.nome !== undefined ? limpa(corpo.nome, 60) : u.nome,
      alertas: { editorias: [...new Set(eds)], telegram: corpo.telegram !== undefined ? !!corpo.telegram : !!u.alertas?.telegram } };
    // áreas pagas: nesta etapa só a conta fictícia de teste pode marcar, para ver a tela (sem cobrança)
    if (u.teste && Array.isArray(corpo.areas)) novo.areas = corpo.areas.filter((a) => AREAS.some((x) => x.id === a));
    await env.CONTAS.put('u:' + u.id, JSON.stringify(novo));
    return json({ ok: true, conta: publico(novo) });
  }

  if (acao === 'dados' && metodo === 'GET') { // LGPD: cópia dos próprios dados
    return new Response(JSON.stringify(publico(u), null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="meus-dados-danuzio.json"', 'Cache-Control': 'no-store' } });
  }

  if (acao === 'sair' && metodo === 'POST') {
    const s = lerCookie(request, SESSAO);
    if (s) await env.CONTAS.delete('s:' + (await sha(s)));
    return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao('', 0) });
  }

  if (acao === 'excluir' && metodo === 'POST') { // LGPD: o próprio cliente apaga a conta e os dados
    if (corpo.confirmar !== 'EXCLUIR') return json({ erro: 'confirmar' }, 400);
    const sess = (await env.CONTAS.get('ss:' + u.id, 'json')) || [];
    await Promise.all([...sess.map((h) => env.CONTAS.delete('s:' + h)), env.CONTAS.delete('ss:' + u.id), env.CONTAS.delete('u:' + u.id),
      env.CONTAS.delete('e:' + (await sha(u.email))), env.CONTAS.delete('cod:' + (await sha(u.email))), ...(u.gsub ? [env.CONTAS.delete('g:' + u.gsub)] : [])]);
    return json({ ok: true }, 200, { 'Set-Cookie': cookieSessao('', 0) });
  }

  return json({ erro: 'acao' }, 404);
}
