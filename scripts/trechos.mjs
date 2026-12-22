// Calcula uma vez a linha de cada rodovia da planilha do Gemini e guarda em public/trechos.json (pedido da equipe, 22/12:
// "todas as linhas visíveis, igual o Alerta Sul"). Roda no GitHub (de hora em hora e a cada publicação), então o mapa
// não depende do serviço de rotas a cada visita.
//  - com Trecho (coluna J, "Cidade A, UF até Cidade B, UF" ou "@lat, lon até @lat, lon"): caminho pelas estradas (OSRM),
//    só aceito se pelo menos 40% dele for pela rodovia do alerta;
//  - sem Trecho, mas com coordenada (@ lat, lon) e o nome da rodovia: pedaço da própria rodovia (OpenStreetMap) com
//    cerca de 1 km para cada lado do ponto. A janelinha do mapa avisa que a extensão não foi informada.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const PLANILHA = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
const ARQ = 'public/trechos.json';
const UA = { 'User-Agent': 'danuzio-site/1.0 (mapa de alertas; github actions)' };
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const COORD = /@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
const H = 36e5;
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
// Overpass (dados do OpenStreetMap): tenta dois servidores e duas vezes; se nenhum responder, devolve null (tenta de novo na próxima hora)
let overpassFalhou = false;
async function overpass(q) {
  for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
    await dorme(2000);
    const j = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' } })
      .then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (j) return j;
  }
  overpassFalhou = true;
  return null;
}
const csv = (t) => {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) { if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
};
export const rodovia = (t = '') => { const m = String(t).match(/\b(BR|[A-Z]{2})\s?-\s?(\d{3})\b/); return m && (m[1] === 'BR' || UFS.includes(m[1])) ? `${m[1]}-${m[2]}` : ''; };
export const chaveTrecho = (rod, trecho) => `${rod}|${trecho.trim().toLowerCase()}`;
export const chavePonto = (rod, la, lo) => `${rod}|@${(+la).toFixed(4)},${(+lo).toFixed(4)}`;
const norm = (s) => String(s).toUpperCase().replace(/[^A-Z0-9;]/g, '');
const dist = ([x1, y1], [x2, y2]) => { const k = Math.PI / 180, a = Math.sin((y2 - y1) * k / 2) ** 2 + Math.cos(y1 * k) * Math.cos(y2 * k) * Math.sin((x2 - x1) * k / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(a)); };

const salvo = existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, 'utf8')) : { trechos: {}, lugares: {} };
salvo.trechos ||= {}; salvo.lugares ||= {};
const antes = JSON.stringify(salvo.trechos);

let r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/export?format=csv&gid=0`, { headers: UA }).catch(() => null);
if (!r || !r.ok || !(r.headers.get('content-type') || '').includes('csv')) r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&gid=0`, { headers: UA });
if (!r.ok || !(r.headers.get('content-type') || '').includes('csv')) { console.log('planilha fechada ou fora do ar', r.status); process.exit(0); }
const [, ...linhas] = csv(await r.text());

const pedidos = [];
for (const c of linhas) {
  const [, , , texto = '', , , , local = '', , trecho = '', situ = ''] = c.map((x) => (x || '').trim());
  if (!situ && !trecho) continue;
  const rod = rodovia(`${texto} ${local} ${trecho}`);
  if (trecho && / at[eé] |>|→/i.test(trecho)) pedidos.push({ tipo: 'trecho', rod, trecho, k: chaveTrecho(rod, trecho) });
  else if (rod) {
    for (const parte of local.split(';')) { const m = parte.trim().match(COORD); if (m) pedidos.push({ tipo: 'ponto', rod, la: +m[1], lo: +m[2], k: chavePonto(rod, m[1], m[2]) }); }
  }
}
const VERSAO = 2;
const vale = (g) => g && (g.l || (g.v === VERSAO && Date.now() - g.t < 6 * H));
const faltam = [...new Map(pedidos.filter((p) => !vale(salvo.trechos[p.k])).map((p) => [p.k, p])).values()];
console.log(`pedidos ${pedidos.length}, faltam ${faltam.length}`);

async function lugar(nome) {
  const k = nome.toLowerCase();
  if (salvo.lugares[k]?.p) return salvo.lugares[k].p;
  const m = nome.match(/^@?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) return [+m[2], +m[1]];
  await dorme(1100); // Nominatim: no máximo 1 pedido por segundo
  const j = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(nome)}`, { headers: UA }).then((x) => x.json()).catch(() => []);
  const p = j[0] ? [+(+j[0].lon).toFixed(5), +(+j[0].lat).toFixed(5)] : null;
  salvo.lugares[k] = { p, t: Date.now() };
  return p;
}
// ponto da própria rodovia perto do meio do trecho (OpenStreetMap), para obrigar o caminho a passar por ela
async function pontoDaRodovia(a, b, rod) {
  const [s, w, n, e] = [Math.min(a[1], b[1]) - 0.15, Math.min(a[0], b[0]) - 0.15, Math.max(a[1], b[1]) + 0.15, Math.max(a[0], b[0]) + 0.15];
  const q = `[out:json][timeout:25];way(${s},${w},${n},${e})["ref"~"(^|;) ?${rod}(;|$)"];out geom;`;
  const j = await overpass(q);
  const pts = (j?.elements || []).flatMap((w) => (w.geometry || []).map((g) => [g.lon, g.lat]));
  if (!pts.length) return null;
  const meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return pts.reduce((m, p) => (dist(p, meio) < dist(m, meio) ? p : m), pts[0]);
}
async function rota(a, b, rod, via = null) {
  await dorme(1100);
  const pts = [a, ...(via ? [via] : []), b].map((p) => p.join(',')).join(';');
  const j = await fetch(`https://router.project-osrm.org/route/v1/driving/${pts}?overview=full&geometries=geojson&steps=true`, { headers: UA }).then((x) => x.json());
  const r0 = j?.routes?.[0];
  if (!r0) return { l: null, motivo: 'sem caminho' };
  if (rod) {
    const alvo = norm(rod);
    const na = r0.legs.flatMap((g) => g.steps).filter((s) => norm(`${s.ref || ''};${s.name || ''}`).split(';').includes(alvo)).reduce((t, s) => t + s.distance, 0);
    if (na / r0.distance < 0.4) return { l: null, motivo: `caminho mais curto não é pela ${rod}` };
  }
  // simplifica: um ponto a cada ~150 m
  const out = []; let ult = null;
  for (const p of r0.geometry.coordinates) { if (!ult || dist(ult, p) > 150) { out.push([+p[0].toFixed(5), +p[1].toFixed(5)]); ult = p; } }
  const fim = r0.geometry.coordinates.at(-1); out.push([+fim[0].toFixed(5), +fim[1].toFixed(5)]);
  return { l: out };
}
async function pedaco(rod, la, lo) {
  const q = `[out:json][timeout:25];way(around:3000,${la},${lo})["ref"~"(^|;) ?${rod}(;|$)"];out geom;`;
  const j = await overpass(q);
  const ways = (j?.elements || []).filter((w) => w.geometry?.length > 1).map((w) => w.geometry.map((g) => [g.lon, g.lat]));
  if (!ways.length) return { l: null, motivo: `não achei a ${rod} perto do ponto` };
  // junta os pedaços da rodovia que se tocam, para ter um caminho contínuo
  let linhaToda = ways.shift();
  for (let mudou = true; mudou && ways.length;) {
    mudou = false;
    for (let i = 0; i < ways.length; i++) {
      const w = ways[i], a0 = linhaToda[0], a1 = linhaToda.at(-1);
      const igual = (p, q) => dist(p, q) < 5;
      if (igual(a1, w[0])) linhaToda = linhaToda.concat(w.slice(1));
      else if (igual(a1, w.at(-1))) linhaToda = linhaToda.concat(w.slice(0, -1).reverse());
      else if (igual(a0, w.at(-1))) linhaToda = w.slice(0, -1).concat(linhaToda);
      else if (igual(a0, w[0])) linhaToda = w.slice(1).reverse().concat(linhaToda);
      else continue;
      ways.splice(i, 1); mudou = true; break;
    }
  }
  const alvo = [lo, la];
  let iMin = 0; linhaToda.forEach((p, i) => { if (dist(p, alvo) < dist(linhaToda[iMin], alvo)) iMin = i; });
  if (dist(linhaToda[iMin], alvo) > 3000) return { l: null, motivo: `a ${rod} fica longe do ponto` };
  const out = [linhaToda[iMin]];
  for (let i = iMin - 1, d = 0; i >= 0 && d < 1000; i--) { d += dist(linhaToda[i], linhaToda[i + 1]); out.unshift(linhaToda[i]); }
  for (let i = iMin + 1, d = 0; i < linhaToda.length && d < 1000; i++) { d += dist(linhaToda[i], linhaToda[i - 1]); out.push(linhaToda[i]); }
  return out.length > 1 ? { l: out.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]), curto: true } : { l: null, motivo: 'pedaço curto demais' };
}

const ini = Date.now();
for (const p of faltam) {
  if (Date.now() - ini > 8 * 6e4) break;
  try {
    let res;
    if (p.tipo === 'trecho') {
      const [a, b] = p.trecho.split(/\s+(?:até|ate)\s+|\s*(?:>|→)\s*/i).map((x) => x.trim()).filter(Boolean);
      const pa = a && await lugar(a), pb = b && await lugar(b);
      res = pa && pb ? await rota(pa, pb, p.rod) : { l: null, motivo: 'não achei uma das cidades' };
      // o caminho mais curto foge da rodovia: passa por um ponto dela no meio do trecho e confere de novo
      if (!res.l && pa && pb && p.rod) { const v = await pontoDaRodovia(pa, pb, p.rod); if (v) { const r2 = await rota(pa, pb, p.rod, v); if (r2.l) res = r2; else res.motivo += ' (nem passando por ela)'; } }
    } else res = await pedaco(p.rod, p.la, p.lo);
    // falha do servidor do OpenStreetMap não vale como resposta: tenta de novo na próxima rodada
    salvo.trechos[p.k] = { ...res, t: overpassFalhou && !res.l ? 0 : Date.now(), v: VERSAO };
    overpassFalhou = false;
    console.log(p.k, res.l ? `ok ${res.l.length} pontos` : res.motivo);
  } catch (e) { console.log(p.k, 'erro', e.message); salvo.trechos[p.k] = { l: null, motivo: 'erro', t: Date.now() }; }
}
// só guarda o que a planilha ainda usa (e o que foi pedido nos últimos 7 dias)
const usados = new Set(pedidos.map((p) => p.k));
salvo.trechos = Object.fromEntries(Object.entries(salvo.trechos).filter(([k, v]) => usados.has(k) || Date.now() - v.t < 7 * 24 * H));
salvo.lugares = Object.fromEntries(Object.entries(salvo.lugares).filter(([, v]) => Date.now() - v.t < 30 * 24 * H));
if (JSON.stringify(salvo.trechos) !== antes) {
  salvo.atualizado = new Date().toISOString();
  writeFileSync(ARQ, JSON.stringify(salvo));
  console.log('trechos.json atualizado');
} else console.log('nada novo');
