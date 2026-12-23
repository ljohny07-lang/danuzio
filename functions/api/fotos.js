// Fotos de moradores para o Mapa (equipe, 23/12, ideia do Cheias MS). PRONTO, MAS FECHADO AO PÚBLICO:
// só a equipe (admins dos comentários) envia enquanto o segredo FOTOS_ABERTO não for "sim". Toda foto entra como
// pendente e só aparece no Mapa depois que a equipe aprova. Guardado no KV dos comentários; a prévia usa o prefixo "p:".
// O navegador reduz a foto antes de enviar (até 1600 px, JPEG), o que também apaga a localização escondida no arquivo.
//
// GET  /api/fotos                lista das aprovadas (a equipe vê também as pendentes)
// GET  /api/fotos?img=<id>       a imagem (pendente só para a equipe, com a chave no cabeçalho X-Leitor)
// POST {acao:'enviar', img:'data:image/jpeg;base64,...', texto, lugar, lat, lon, aceite:true}
// POST {acao:'moderar', id, status:'ok'|'oculto'|'apagar'}   só a equipe
import { leitor } from './comentarios.js';

const resp = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const limpa = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const MAX = 900 * 1024;
const idOk = (id) => typeof id === 'string' && /^[a-f0-9]{12}$/.test(id);
const novoId = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
const prefixo = (request) => (new URL(request.url).hostname.startsWith('previa.') ? 'p:' : '');

export async function onRequestGet({ request, env }) {
  if (!env.COMENTARIOS) return resp({ ativo: false, fotos: [] });
  const pre = prefixo(request), u = new URL(request.url);
  const eu = await leitor(env, pre, request).catch(() => null), admin = eu?.papel === 'admin';
  const lista = (await env.COMENTARIOS.get(`${pre}foto:lista`, 'json')) || [];
  const img = u.searchParams.get('img');
  if (img) {
    const f = lista.find((x) => x.id === img);
    if (!idOk(img) || !f || (f.status !== 'ok' && !admin)) return new Response('não encontrada', { status: 404 });
    const dados = await env.COMENTARIOS.get(`${pre}foto:img:${img}`, 'arrayBuffer');
    if (!dados) return new Response('não encontrada', { status: 404 });
    return new Response(dados, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': f.status === 'ok' && !admin ? 'public, max-age=86400' : 'no-store' } });
  }
  const vis = lista.filter((f) => admin || f.status === 'ok').map(({ rid, ...f }) => (admin ? { ...f, rid } : f));
  return resp({ ativo: true, aberto: env.FOTOS_ABERTO === 'sim', admin, fotos: vis });
}

export async function onRequestPost({ request, env }) {
  if (!env.COMENTARIOS) return resp({ erro: 'Fotos indisponíveis no momento.' }, 503);
  const pre = prefixo(request);
  const b = await request.json().catch(() => null);
  if (!b || typeof b.acao !== 'string') return resp({ erro: 'pedido inválido' }, 400);
  const eu = await leitor(env, pre, request).catch(() => null), admin = eu?.papel === 'admin';
  const chaveLista = `${pre}foto:lista`;
  const lista = (await env.COMENTARIOS.get(chaveLista, 'json')) || [];

  if (b.acao === 'enviar') {
    if (env.FOTOS_ABERTO !== 'sim' && !admin) return resp({ erro: 'O envio de fotos ainda não está aberto.' }, 403);
    if (!eu) return resp({ erro: 'Comente uma vez numa matéria para ter seu nome no site antes de enviar foto.' }, 401);
    if (b.aceite !== true) return resp({ erro: 'Confirme que a foto é sua e que pode ser publicada.' }, 400);
    const m = typeof b.img === 'string' && b.img.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return resp({ erro: 'A foto tem que ser JPEG.' }, 400);
    const bin = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
    if (bin.length > MAX || bin[0] !== 0xff || bin[1] !== 0xd8) return resp({ erro: 'Foto inválida ou grande demais.' }, 400);
    // até 5 fotos por pessoa por dia
    const dia = Date.now() - 864e5;
    if (!admin && lista.filter((f) => f.rid === eu.rid && Date.parse(f.data) > dia).length >= 5) return resp({ erro: 'Limite de 5 fotos por dia.' }, 429);
    const lat = Number(b.lat), lon = Number(b.lon);
    const f = { id: novoId(), rid: eu.rid, nome: eu.nome, texto: limpa(b.texto, 280), lugar: limpa(b.lugar, 80),
      ...(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon) ? { lat: +lat.toFixed(4), lon: +lon.toFixed(4) } : {}),
      data: new Date().toISOString(), status: 'pendente' };
    if (!f.lugar && f.lat == null) return resp({ erro: 'Diga onde a foto foi tirada.' }, 400);
    await env.COMENTARIOS.put(`${pre}foto:img:${f.id}`, bin);
    lista.push(f);
    await env.COMENTARIOS.put(chaveLista, JSON.stringify(lista.slice(-500)));
    return resp({ ok: true, id: f.id, status: f.status });
  }

  if (b.acao === 'moderar') {
    if (!admin) return resp({ erro: 'Só a equipe pode fazer isso.' }, 403);
    const i = lista.findIndex((f) => f.id === b.id);
    if (i < 0 || !['ok', 'oculto', 'apagar'].includes(b.status)) return resp({ erro: 'pedido inválido' }, 400);
    if (b.status === 'apagar') { await env.COMENTARIOS.delete(`${pre}foto:img:${b.id}`); lista.splice(i, 1); }
    else lista[i] = { ...lista[i], status: b.status, moderado: new Date().toISOString(), por: eu.nome };
    await env.COMENTARIOS.put(chaveLista, JSON.stringify(lista));
    return resp({ ok: true });
  }
  return resp({ erro: 'pedido inválido' }, 400);
}
