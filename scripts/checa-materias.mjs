// Checagem automática das matérias antes de cada publicação (pedido da equipe, 24/12). Sem IA e sem custo.
// Roda no GitHub antes do build. Não trava o site inteiro por causa de uma matéria:
//   BARRA   a matéria fica fora desta publicação (o arquivo sai só da cópia do GitHub, o repositório não muda)
//           e volta sozinha quando for corrigida: texto sem título, editoria que não existe, data inválida ou no futuro.
//   CONSERTA a matéria sai, mas sem a parte errada: foto do próprio site que não existe (a matéria sai sem foto).
//   AVISA   só registra: "local" fora do país informado, título repetido, foto repetida em outra matéria, link interno quebrado, link mal escrito,
//           "alertaRef" fora do formato, "atualizado" antes da publicação.
// O resultado fica no resumo da execução do GitHub e em /checagem.json no site (para o Muse, o Gemini e a gente conferir).
// Uso local: node scripts/checa-materias.mjs --so-ver  (só mostra, não mexe em nenhum arquivo)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const SO_VER = process.argv.includes('--so-ver');
const DIR = 'src/content/noticias';
const FORA = '.materias-fora';
const agora = Date.now();

// editorias válidas: as mesmas do content.config.ts
const cfg = fs.readFileSync('src/content.config.ts', 'utf8');
const EDS = (cfg.match(/const EDS = \[([^\]]+)\]/)?.[1] || '').split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean);
const semAcento = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const lista = (v) => (v == null || v === '' ? [] : typeof v === 'string' ? v.split(',') : Array.isArray(v) ? v : [v]);
// mesma leitura de data do site: sem fuso = horário de Brasília
const dataDe = (v) => {
  if (v instanceof Date) return v.getTime();
  if (typeof v !== 'string') return NaN;
  const t = v.trim().replace(' ', 'T');
  return Date.parse(/([zZ]|[+-]\d\d:?\d\d)$/.test(t) ? t : `${t.length === 16 ? t + ':00' : t}-03:00`);
};
// caixa de cada país (sul, oeste, norte, leste), com folga; país fora da lista não é conferido
const CAIXA = {
  brasil: [-34.5, -74.5, 5.9, -28.6], eua: [18.5, -179.9, 71.6, -66.5], 'estados unidos': [18.5, -179.9, 71.6, -66.5],
  cuba: [19.6, -85.2, 23.5, -73.9], ucrania: [44.2, 22, 52.5, 40.3], russia: [41, 19, 82, 180], israel: [29.4, 34.2, 33.4, 35.95],
  ira: [24.8, 44, 39.8, 63.4], china: [18, 73.4, 53.6, 135.1], taiwan: [21.8, 119.3, 25.4, 122.1], venezuela: [0.6, -73.4, 12.3, -59.7],
  argentina: [-55.1, -73.6, -21.7, -53.6], japao: [24, 122.9, 45.6, 146], alemanha: [47.2, 5.8, 55.1, 15.1], 'reino unido': [49.8, -8.7, 60.9, 1.8],
  franca: [41.3, -5.2, 51.1, 9.6], romenia: [43.6, 20.2, 48.3, 29.8], mexico: [14.5, -118.5, 32.8, -86.7], 'coreia do sul': [33, 124.6, 38.7, 131],
  'coreia do norte': [37.6, 124.2, 43.1, 130.7], india: [6.7, 68.1, 35.6, 97.4], turquia: [35.8, 25.6, 42.2, 44.9], paraguai: [-27.7, -62.7, -19.2, -54.2],
  bolivia: [-22.9, -69.7, -9.6, -57.4], colombia: [-4.3, -79.1, 13.4, -66.8], chile: [-56, -76, -17.4, -66.4], peru: [-18.4, -81.4, -0.03, -68.6],
  uruguai: [-35, -58.5, -30.1, -53], canada: [41.6, -141.1, 83.2, -52.6], espanha: [27.6, -18.2, 43.8, 4.4], italia: [35.4, 6.6, 47.1, 18.6],
  portugal: [32.6, -31.3, 42.2, -6.2], polonia: [49, 14.1, 54.9, 24.2], finlandia: [59.7, 20.5, 70.1, 31.6], libano: [33, 35.1, 34.7, 36.7],
  siria: [32.3, 35.7, 37.4, 42.4], iraque: [29, 38.8, 37.4, 48.6], 'arabia saudita': [16.3, 34.5, 32.2, 55.7], egito: [22, 24.7, 31.7, 36.9],
};
const foraDoPais = (pais, l) => {
  const c = CAIXA[semAcento(pais || 'Brasil')];
  if (!c || !l || typeof l.lat !== 'number' || typeof l.lon !== 'number') return false;
  return l.lat < c[0] - 0.5 || l.lat > c[2] + 0.5 || l.lon < c[1] - 0.5 || l.lon > c[3] + 0.5;
};
const palavras = (t) => new Set(semAcento(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
const igual = (a, b) => { const A = palavras(a), B = palavras(b); let c = 0; for (const w of A) if (B.has(w)) c++; return c / (A.size + B.size - c || 1); };

const arquivos = fs.readdirSync(DIR).filter((f) => f.endsWith('.md'));
const slugs = new Set(arquivos.map((f) => f.replace(/\.md$/, '')));
const barradas = [], consertadas = [], avisos = [];
const lidas = [];
for (const f of arquivos) {
  const id = f.replace(/\.md$/, '');
  const caminho = path.join(DIR, f);
  const texto = fs.readFileSync(caminho, 'utf8');
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const motivos = [];
  let d = null;
  try { d = m ? yaml.load(m[1]) : null; } catch (e) { motivos.push('cabeçalho com erro de escrita (YAML): ' + String(e.message).split('\n')[0]); }
  if (!m) motivos.push('falta o cabeçalho entre as linhas ---');
  if (d) {
    if (!d.titulo || String(d.titulo).trim().length < 5) motivos.push('falta o título');
    if (!EDS.includes(semAcento(d.editoria || ''))) motivos.push(`editoria "${d.editoria ?? ''}" não existe`);
    const ruins = lista(d.editorias).filter((e) => !EDS.includes(semAcento(e)));
    if (ruins.length) motivos.push(`editorias que não existem: ${ruins.join(', ')}`);
    const t = dataDe(d.data);
    if (!Number.isFinite(t)) motivos.push(`data inválida ("${d.data ?? ''}")`);
    else if (t > agora + 2 * 3600e3) motivos.push(`data no futuro (${new Date(t).toISOString()})`);
    if (d.atualizado != null && !Number.isFinite(dataDe(d.atualizado))) motivos.push(`"atualizado" inválido ("${d.atualizado}")`);
    for (const a of Array.isArray(d.atualizacoes) ? d.atualizacoes : []) if (!a || !Number.isFinite(a.hora instanceof Date ? a.hora.getTime() : Date.parse(String(a.hora)))) motivos.push(`hora inválida em "atualizacoes" ("${a?.hora ?? ''}"): use 2026-12-24T18:00:00-03:00`);
  }
  if (motivos.length) { barradas.push({ id, motivos }); continue; }
  lidas.push({ id, d, caminho, texto, t: dataDe(d.data) });
}

// consertos: a matéria sai sem a parte errada
const tiraCampo = (texto, campo) => texto.replace(new RegExp(`^${campo}:.*(?:\\r?\\n[ \\t]+.*)*\\r?\\n`, 'm'), '');
for (const n of lidas) {
  const feitos = [];
  if (typeof n.d.imagem === 'string' && n.d.imagem.startsWith('/') && !fs.existsSync(path.join('public', n.d.imagem))) {
    n.texto = tiraCampo(tiraCampo(n.texto, 'imagem'), 'imagemCredito'); feitos.push(`foto ${n.d.imagem} não existe no site: saiu sem foto`);
  }
  if (feitos.length) { consertadas.push({ id: n.id, motivos: feitos }); if (!SO_VER) fs.writeFileSync(n.caminho, n.texto); }
}

// avisos
const recentes = lidas.filter((n) => n.t > agora - 7 * 864e5);
for (const n of recentes) {
  const msgs = [];
  for (const o of lidas) {
    if (o.id === n.id) continue;
    if (Math.abs(o.t - n.t) < 3 * 864e5 && igual(n.d.titulo, o.d.titulo) >= 0.8 && n.t >= o.t) msgs.push(`título quase igual ao de ${o.id}`);
    if (n.d.imagem && o.d.imagem === n.d.imagem && n.t >= o.t) msgs.push(`mesma foto de ${o.id}`);
  }
  const corpo = n.texto.slice((n.texto.match(/^---[\s\S]*?\n---/) || [''])[0].length);
  for (const mm of corpo.matchAll(/\]\((?:https:\/\/(?:previa\.)?danuzio\.pages\.dev)?\/noticia\/([a-z0-9-]+)\/?\)/g)) {
    if (!slugs.has(mm[1])) msgs.push(`link para matéria que não existe: /noticia/${mm[1]}/`);
  }
  for (const f of n.d.fontes || []) if (f.url && !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(f.url)) msgs.push(`link de fonte mal escrito: ${f.url}`);
  for (const mm of corpo.matchAll(/\]\(([^)\s]+)\)/g)) if (!/^(https?:\/\/[^\s/]+\.|\/|#|mailto:)/.test(mm[1])) msgs.push(`link mal escrito no texto: ${mm[1]}`);
  // lugar fora do país informado: só aviso, porque às vezes é certo (ex.: matéria de Cuba com a fala na sede da ONU, em Nova York)
  if (n.d.local && foraDoPais(n.d.pais, n.d.local)) msgs.push(`"local" (${n.d.local.nome}) fica fora de ${n.d.pais || 'Brasil'}: conferir se é isso mesmo`);
  if (n.d.alertaRef && !/^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/.test(String(n.d.alertaRef))) msgs.push(`"alertaRef" fora do formato: ${n.d.alertaRef}`);
  if (n.d.imagem && !n.d.imagemCredito) msgs.push('foto sem crédito (se for gerada por IA, o crédito tem que dizer "Imagem gerada por IA")');
  if (n.d.atualizado && dataDe(n.d.atualizado) < n.t) msgs.push('"atualizado" é anterior à publicação');
  // auditoria 27/12: link solto do X no texto (o certo é o cartão do post, traduzido)
  if (/(^|[^"=])https?:\/\/(x|twitter)\.com\/[^\s)]+\/status\//m.test(corpo.replace(/<div class="post-x"[\s\S]*?<\/details>/g, ''))) msgs.push('link do X solto no texto: usar o cartão do post');
  if (msgs.length) avisos.push({ id: n.id, motivos: [...new Set(msgs)] });
}
// auditoria 27/12: ano da data diferente do ano no nome do arquivo (ex.: 2026-12-25-... com data de 2025)
for (const n of lidas) { const a = (n.id.match(/^(\d{4})-/) || [])[1]; if (a && n.t && new Date(n.t).getUTCFullYear() !== +a && Math.abs(new Date(n.t).getUTCFullYear() - +a) >= 1 && !(n.id.startsWith(a + '-01-01') || n.id.startsWith(a + '-12-31'))) avisos.push({ id: n.id, motivos: [`data com ano ${new Date(n.t).getUTCFullYear()}, mas o arquivo é de ${a}`] }); }

// tira da publicação as barradas (só na cópia do GitHub)
if (!SO_VER && barradas.length) {
  fs.mkdirSync(FORA, { recursive: true });
  for (const b of barradas) fs.renameSync(path.join(DIR, b.id + '.md'), path.join(FORA, b.id + '.md'));
}
const res = { feito: new Date().toISOString(), materias: arquivos.length, barradas, consertadas, avisos };
if (!SO_VER) { fs.mkdirSync('public', { recursive: true }); fs.writeFileSync('public/checagem.json', JSON.stringify(res, null, 1)); }
const linhas = [
  `Checagem das matérias: ${arquivos.length} lidas, ${barradas.length} fora desta publicação, ${consertadas.length} publicadas com conserto, ${avisos.length} com aviso.`,
  ...barradas.map((x) => `FORA  ${x.id}: ${x.motivos.join('; ')}`),
  ...consertadas.map((x) => `CONSERTO  ${x.id}: ${x.motivos.join('; ')}`),
  ...avisos.map((x) => `AVISO  ${x.id}: ${x.motivos.join('; ')}`),
];
console.log(linhas.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['### ' + linhas[0], '', ...linhas.slice(1).map((l) => '- ' + l)].join('\n') + '\n');
for (const x of barradas) console.log(`::error title=Matéria fora da publicação::${x.id}: ${x.motivos.join('; ')}`);
