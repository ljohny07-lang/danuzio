// Registro do que mudou em cada trecho de estrada (página de cada trecho, equipe 23/12): lê os alertas de estrada do site
// (a mesma planilha do Gemini que o Mapa usa), compara com a última leitura e anota o que entrou, mudou de situação ou saiu.
// Guarda 4 dias em public/historico-estradas.json. Roda de hora em hora (workflow dos trechos) e a cada publicação.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const ARQ = 'public/historico-estradas.json';
const API = process.env.URGENTE_URL || 'https://danuzio.pages.dev/api/urgente';
const DIAS = 4;
export const idTrecho = (a) => `${String(a.rod || 'estrada').replace(/[^A-Za-z0-9-]/g, '')}_${a.lat.toFixed(3)}_${a.lon.toFixed(3)}`;

const antes = existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, 'utf8')) : { atual: {}, eventos: [] };
let j;
try { j = await fetch(API, { headers: { 'User-Agent': 'danuzio-site/1.0 (historico; github actions)' }, signal: AbortSignal.timeout(30000) }).then((r) => r.json()); }
catch (e) { console.log('historico: sem resposta dos alertas', e.message); process.exit(0); }
// alerta com vários lugares vira um ponto por lugar, como no Mapa (assim o código bate com o do cartão)
const itens = (j.itens || []).filter((x) => x.cat === 'estrada')
  .flatMap(({ locais, ...x }) => ((locais || []).length > 1 ? locais.map((l) => ({ ...x, local: l.nome, lat: l.lat, lon: l.lon })) : [x]))
  .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
if (!itens.length && Object.keys(antes.atual || {}).length > 3) { console.log('historico: lista vazia, provável falha; nada muda'); process.exit(0); }

const agora = new Date().toISOString();
const atual = {};
for (const a of itens) {
  atual[idTrecho(a)] = { sit: a.sit, texto: a.texto, fonte: a.fonte, url: a.url || '', boletim: a.data, desde: a.desde || '', local: a.local || '', rod: a.rod || '', trecho: a.trecho || '', lat: a.lat, lon: a.lon };
}
const eventos = [...(antes.eventos || [])];
const velho = antes.atual || {};
// 1ª leitura (sem arquivo anterior): só guarda a situação, sem anotar tudo como "novo"
const primeira = !existsSync(ARQ);
for (const [id, a] of Object.entries(primeira ? {} : atual)) {
  const v = velho[id];
  if (!v) eventos.push({ id, t: agora, tipo: 'novo', para: a.sit, texto: a.texto, fonte: a.fonte, boletim: a.boletim });
  else if (v.sit !== a.sit) eventos.push({ id, t: agora, tipo: 'mudou', de: v.sit, para: a.sit, texto: a.texto, fonte: a.fonte, boletim: a.boletim });
  else if (v.texto !== a.texto) eventos.push({ id, t: agora, tipo: 'texto', para: a.sit, texto: a.texto, fonte: a.fonte, boletim: a.boletim });
}
for (const [id, v] of Object.entries(velho)) if (!atual[id]) eventos.push({ id, t: agora, tipo: 'saiu', de: v.sit, texto: v.texto, fonte: v.fonte });
const corte = Date.now() - DIAS * 864e5;
const novo = { atualizado: agora, atual, eventos: eventos.filter((e) => Date.parse(e.t) >= corte).slice(-3000) };
const mudou = JSON.stringify({ a: novo.atual, e: novo.eventos }) !== JSON.stringify({ a: antes.atual, e: antes.eventos });
if (mudou || !existsSync(ARQ)) writeFileSync(ARQ, JSON.stringify(novo));
console.log(`historico: ${Object.keys(atual).length} trechos, ${novo.eventos.length} eventos guardados${mudou ? ' (mudou)' : ''}`);
