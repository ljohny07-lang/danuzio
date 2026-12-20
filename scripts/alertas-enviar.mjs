// Roda no GitHub depois do deploy: manda o alerta no celular das matérias com "alerta: true",
// uma vez só por matéria (nunca reenvia ao editar) e só se a matéria for das últimas 24 horas.
// Teste: um commit com [teste-alerta] na mensagem manda um aviso de teste só para inscrições de teste.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import * as webpush from 'web-push';
import { ler, gravar, apagar, listarInscricoes } from './alertas-cf.mjs';

const ns = process.env.ALERTAS_KV;
if (!ns) { console.log('Alertas desligados (sem KV).'); process.exit(0); }
const { publicKey, privateKey } = JSON.parse(await ler(ns, 'config:vapid'));
webpush.setVapidDetails('https://danuzio.pages.dev', publicKey, privateKey);

const pasta = 'src/content/noticias';
const campo = (txt, nome) => { const m = txt.match(new RegExp(`^${nome}:\\s*(.+)$`, 'm')); return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''; };
const dataBR = (v) => { const t = v.replace(' ', 'T'); return new Date(/([zZ]|[+-]\d\d:?\d\d)$/.test(t) ? t : `${t.length === 16 ? t + ':00' : t}-03:00`); };

const agora = Date.now();
const devidos = [];
for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.md'))) {
  const txt = fs.readFileSync(path.join(pasta, arq), 'utf8');
  const topo = txt.split(/^---\s*$/m)[1] || '';
  if (!/^alerta:\s*true\s*$/m.test(topo)) continue;
  const d = dataBR(campo(topo, 'data'));
  if (!(agora - d.getTime() < 24 * 3600 * 1000)) continue;
  const id = arq.replace(/\.md$/, '');
  const titulo = campo(topo, 'chamada') || campo(topo, 'titulo');
  devidos.push({ id, titulo, url: `/noticia/${id}/`, d });
}
devidos.sort((a, b) => b.d - a.d);

const msg = execSync('git log -1 --format=%B').toString();
const teste = msg.includes('[teste-alerta]');
// [alerta-ultima]: manda a matéria mais recente do site, só se houver no máximo 2 inscrições (lançamento com a equipe e o Danuzio)
const ultima = msg.includes('[alerta-ultima]');
if (!devidos.length && !teste && !ultima) { console.log('Nenhum alerta novo.'); process.exit(0); }

const inscricoes = await listarInscricoes(ns);
console.log('Inscrições:', inscricoes.length, '(teste:', inscricoes.filter((s) => s.t).length + ')');

async function mandar(lista, carga) {
  let ok = 0, falha = 0;
  for (const s of lista) {
    try {
      await webpush.sendNotification({ endpoint: s.e, keys: s.k }, JSON.stringify(carga), { TTL: 6 * 3600, urgency: 'high', topic: carga.tag.slice(0, 32).replace(/[^A-Za-z0-9_-]/g, '') });
      ok++;
    } catch (e) {
      falha++;
      if (e.statusCode === 404 || e.statusCode === 410) await apagar(ns, s.chave);  // celular desinstalou ou desligou
      else console.log('Falha', e.statusCode, String(e.body || e.message).slice(0, 120));
    }
  }
  return { ok, falha };
}

if (teste) {
  const r = await mandar(inscricoes.filter((s) => s.t), { titulo: 'Teste de alerta do Danuzio', corpo: 'Se chegou, os alertas estão funcionando. Toque para abrir.', url: '/app/', tag: 'teste' });
  console.log('Teste:', r);
}

for (const m of devidos.slice(0, 3)) {
  if (await ler(ns, `enviado:${m.id}`)) continue;
  await gravar(ns, `enviado:${m.id}`, new Date().toISOString());  // marca antes, para nunca repetir
  const r = await mandar(inscricoes, { titulo: m.titulo, corpo: 'Toque para ler no Danuzio Neto', url: m.url, tag: m.id });
  console.log('Alerta', m.id, r);
}

if (ultima) {
  if (inscricoes.length > 2) console.log('Alerta da última NÃO enviado: há', inscricoes.length, 'inscrições (limite 2).');
  else {
    let m = null;
    for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.md'))) {
      const topo = fs.readFileSync(path.join(pasta, arq), 'utf8').split(/^---\s*$/m)[1] || '';
      if (/^exemplo:\s*true\s*$/m.test(topo)) continue;
      const d = dataBR(campo(topo, 'data'));
      if (!m || d > m.d) m = { id: arq.replace(/\.md$/, ''), titulo: campo(topo, 'chamada') || campo(topo, 'titulo'), d };
    }
    if (m && !(await ler(ns, `enviado:${m.id}`))) {
      await gravar(ns, `enviado:${m.id}`, new Date().toISOString());
      const r = await mandar(inscricoes, { titulo: m.titulo, corpo: 'Toque para ler no Danuzio Neto', url: `/noticia/${m.id}/`, tag: m.id });
      console.log('Alerta da última', m.id, r);
    } else console.log('Alerta da última: já enviado ou sem matéria', m && m.id);
  }
}
