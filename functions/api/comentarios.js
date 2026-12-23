// Comentários dos leitores (pedido da equipe, 20/12). Tudo guardado no KV privado "danuzio-comentarios".
// Sem cadastro (equipe, 20/12): o leitor escreve só o nome e o comentário. No 1º comentário o site cria sozinho
// um código público (rid) e uma chave secreta que fica só no navegador dele (aqui guardamos só o hash),
// para os próximos comentários e para a equipe ser reconhecida.
// Papéis: leitor, assinante e admin ("Equipe Danuzio"). Admins vêm de config/admins-comentarios.json (gravado no deploy).
// A prévia (previa.danuzio.pages.dev) usa as mesmas chaves com o prefixo "p:", para teste nunca aparecer no site.
//
// GET  /api/comentarios?m=<matéria>          lista (admin também vê pendentes e ocultos)
// GET  /api/comentarios?eu=1                  dados do leitor da chave
// POST {acao:'comentar', m, texto, nome}   (nome só é usado no 1º comentário, sem chave)
// POST {acao:'moderar', m, id, status:'ok'|'oculto'|'apagar'}   só admin
// POST {acao:'papel', rid, papel:'leitor'|'assinante'}          só admin
// A chave secreta vai no cabeçalho "X-Leitor".

const resp = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const aleatorio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const limpa = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const slugOk = (m) => typeof m === 'string' && /^[a-z0-9-]{5,160}$/.test(m);

// palavrões e ofensas comuns: o comentário fica guardado, mas só aparece depois que a equipe aprovar
const BLOQUEIO = ['porra', 'caralho', 'buceta', 'boceta', 'cacete', 'merda', 'foder', 'fuder', 'fodase', 'foda-se', 'puta', 'puto', 'putaria', 'viado', 'veado', 'arrombado', 'arrombada', 'cuzao', 'cuzão', 'desgraçado', 'desgraçada', 'filho da puta', 'fdp', 'vagabundo', 'vagabunda', 'piranha', 'otario', 'otário', 'babaca', 'idiota', 'imbecil', 'retardado', 'macaco', 'crioulo', 'sapatão', 'traveco', 'xota', 'pau no cu', 'vsf', 'tnc', 'pqp', 'krl', 'prr'];
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LISTA = BLOQUEIO.map(semAcento);
function precisaRevisao(texto) {
  const t = ' ' + semAcento(texto).replace(/[^a-z0-9 ]+/g, ' ') + ' ';
  if (LISTA.some((p) => t.includes(' ' + p + ' '))) return true;
  if (/https?:\/\/|www\.|\.(com|net|org|br|xyz|io|me|ly)\b|t\.me\/|wa\.me\//i.test(texto)) return true;  // links
  if (/(.)\1{7,}/.test(texto)) return true;                                                          // aaaaaaaa
  if (texto.replace(/[^A-ZÀ-Ý]/g, '').length > 30 && texto === texto.toUpperCase()) return true;      // tudo em maiúscula
  return false;
}

export async function leitor(env, pre, request) {
  const key = request.headers.get('X-Leitor');
  if (!key || !/^[a-f0-9]{48}$/.test(key)) return null;
  const rid = await env.COMENTARIOS.get(`${pre}chave:${await sha(key)}`);
  if (!rid) return null;
  const p = await env.COMENTARIOS.get(`${pre}leitor:${rid}`, 'json');
  if (!p) return null;
  const admins = (await env.COMENTARIOS.get('config:admins', 'json')) || [];
  if (admins.includes(rid)) p.papel = 'admin';
  return p;
}
const publico = (p) => ({ rid: p.rid, nome: p.nome, papel: p.papel });

export async function onRequestGet({ request, env }) {
  if (!env.COMENTARIOS) return resp({ ativo: false });
  const url = new URL(request.url);
  const pre = url.hostname.startsWith('previa.') ? 'p:' : '';
  const eu = await leitor(env, pre, request);
  if (url.searchParams.get('eu')) return resp({ ativo: true, eu: eu ? publico(eu) : null });
  const m = url.searchParams.get('m');
  if (!slugOk(m)) return resp({ erro: 'matéria inválida' }, 400);
  const lista = (await env.COMENTARIOS.get(`${pre}com:${m}`, 'json')) || [];
  const admin = eu?.papel === 'admin';
  const visiveis = lista.filter((c) => admin || c.status === 'ok' || (eu && c.rid === eu.rid && c.status === 'pendente'))
    .map((c) => ({ id: c.id, rid: admin ? c.rid : undefined, nome: c.nome, papel: c.papel, texto: c.texto, data: c.data, status: c.status, meu: eu ? c.rid === eu.rid : false }));
  return resp({ ativo: true, eu: eu ? publico(eu) : null, comentarios: visiveis });
}

export async function onRequestPost({ request, env }) {
  if (!env.COMENTARIOS) return resp({ erro: 'Comentários indisponíveis no momento.' }, 503);
  const url = new URL(request.url);
  const pre = url.hostname.startsWith('previa.') ? 'p:' : '';
  const b = await request.json().catch(() => null);
  if (!b || typeof b.acao !== 'string') return resp({ erro: 'pedido inválido' }, 400);
  if (b.site) return resp({ ok: true });  // campo escondido: só robô preenche

  let eu = await leitor(env, pre, request);
  let novaChave = null;
  const ipHash = await sha(request.headers.get('CF-Connecting-IP') || '0');

  if (b.acao === 'comentar' && !eu) {
    // 1º comentário deste navegador: cria o leitor só com o nome
    const nome = limpa(b.nome, 60);
    if (nome.length < 2) return resp({ erro: 'Escreva seu nome.' }, 400);
    const rlIp = `${pre}rlc:${ipHash}`;
    const n = +(await env.COMENTARIOS.get(rlIp)) || 0;
    if (n >= 20) return resp({ erro: 'Muitos comentários novos deste endereço hoje. Tente amanhã.' }, 429);
    await env.COMENTARIOS.put(rlIp, String(n + 1), { expirationTtl: 86400 });
    const rid = aleatorio(4);
    novaChave = aleatorio(24);
    eu = { rid, nome, papel: 'leitor', criado: new Date().toISOString() };
    await env.COMENTARIOS.put(`${pre}leitor:${rid}`, JSON.stringify(eu));
    await env.COMENTARIOS.put(`${pre}chave:${await sha(novaChave)}`, rid);
  }
  if (!eu) return resp({ erro: 'Só a equipe pode fazer isso.' }, 403);

  if (b.acao === 'comentar') {
    if (!slugOk(b.m)) return resp({ erro: 'matéria inválida' }, 400);
    const texto = typeof b.texto === 'string' ? b.texto.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000) : '';
    if (texto.length < 3) return resp({ erro: 'Escreva o comentário.' }, 400);
    if (eu.papel !== 'admin') {
      const rl = `${pre}rl:${eu.rid}`, rlIp = `${pre}rli:${ipHash}`;
      if (!novaChave && (await env.COMENTARIOS.get(rl))) return resp({ erro: 'Espere um minuto para comentar de novo.' }, 429);
      if (novaChave && (await env.COMENTARIOS.get(rlIp))) return resp({ erro: 'Espere um minuto para comentar de novo.' }, 429);
      await env.COMENTARIOS.put(rl, '1', { expirationTtl: 60 });
      if (novaChave) await env.COMENTARIOS.put(rlIp, '1', { expirationTtl: 60 });
      const dia = `${pre}dia:${eu.rid}`;
      const n = +(await env.COMENTARIOS.get(dia)) || 0;
      if (n >= 30) return resp({ erro: 'Limite de comentários de hoje atingido.' }, 429);
      await env.COMENTARIOS.put(dia, String(n + 1), { expirationTtl: 86400 });
    }
    const status = eu.papel !== 'admin' && precisaRevisao(texto) ? 'pendente' : 'ok';
    const chave = `${pre}com:${b.m}`;
    const lista = (await env.COMENTARIOS.get(chave, 'json')) || [];
    const c = { id: aleatorio(5), rid: eu.rid, nome: eu.nome, papel: eu.papel, texto, data: new Date().toISOString(), status };
    lista.push(c);
    await env.COMENTARIOS.put(chave, JSON.stringify(lista.slice(-500)));
    return resp({ ok: true, status, key: novaChave || undefined, eu: publico(eu), comentario: { ...c, meu: true } });
  }

  if (eu.papel !== 'admin') return resp({ erro: 'Só a equipe pode fazer isso.' }, 403);

  if (b.acao === 'moderar') {
    if (!slugOk(b.m)) return resp({ erro: 'matéria inválida' }, 400);
    const chave = `${pre}com:${b.m}`;
    let lista = (await env.COMENTARIOS.get(chave, 'json')) || [];
    if (b.status === 'apagar') lista = lista.filter((c) => c.id !== b.id);
    else if (['ok', 'oculto'].includes(b.status)) lista = lista.map((c) => (c.id === b.id ? { ...c, status: b.status } : c));
    else return resp({ erro: 'ação inválida' }, 400);
    await env.COMENTARIOS.put(chave, JSON.stringify(lista));
    return resp({ ok: true });
  }

  if (b.acao === 'papel') {
    if (!/^[a-f0-9]{8}$/.test(b.rid || '') || !['leitor', 'assinante'].includes(b.papel)) return resp({ erro: 'pedido inválido' }, 400);
    const p = await env.COMENTARIOS.get(`${pre}leitor:${b.rid}`, 'json');
    if (!p) return resp({ erro: 'leitor não encontrado' }, 404);
    p.papel = b.papel;
    await env.COMENTARIOS.put(`${pre}leitor:${b.rid}`, JSON.stringify(p));
    return resp({ ok: true });
  }

  return resp({ erro: 'ação desconhecida' }, 400);
}
