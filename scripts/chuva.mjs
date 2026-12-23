// Previsão do tempo de hoje e amanhã para as 79 cidades de MS, do INMET (dado público do governo federal), gravada em
// public/camadas/chuva-ms.json a cada publicação do site. O Mapa mostra a chuva prevista por cidade (equipe, 23/12).
// Se o INMET não responder, o arquivo anterior fica como está.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const ARQ = 'public/camadas/chuva-ms.json';
const { municipios } = JSON.parse(readFileSync('config/municipios-ms.json', 'utf8'));
const UA = { 'User-Agent': 'danuzio-site/1.0 (mapa; github actions)' };
const CHUVA = /chuv|pancad|trovoad|temporal|garoa|chuvisc/i;
const forte = (t) => /forte|temporal|intens/i.test(t) ? 2 : CHUVA.test(t) ? 1 : 0;
const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const br = (iso) => iso.split('-').reverse().join('/');
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

function resumoDia(d) {
  if (!d) return null;
  const partes = ['manha', 'tarde', 'noite'].filter((p) => d[p]).map((p) => ({ p, ...d[p] }));
  const lista = partes.length ? partes : [{ p: 'dia', ...d }];
  const txt = lista.map((x) => ({ p: x.p, r: String(x.resumo || '').trim() })).filter((x) => x.r);
  const max = Math.max(...lista.map((x) => +x.temp_max).filter(Number.isFinite));
  const min = Math.min(...lista.map((x) => +x.temp_min).filter(Number.isFinite));
  return { per: txt, chuva: Math.max(0, ...txt.map((x) => forte(x.r))), max: Number.isFinite(max) ? max : null, min: Number.isFinite(min) ? min : null };
}

async function uma(c) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`https://apiprevmet3.inmet.gov.br/previsao/${c[0]}`, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.ok) return (await r.json())[String(c[0])] || null;
    } catch {}
    await dorme(1500);
  }
  return null;
}

const hoje = hojeSP();
const amanha = new Date(Date.parse(hoje + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
const cidades = [];
for (let i = 0; i < municipios.length; i += 6) {
  const lote = municipios.slice(i, i + 6);
  const res = await Promise.all(lote.map(uma));
  lote.forEach((c, k) => {
    const j = res[k];
    if (!j) return;
    const h = resumoDia(j[br(hoje)]), a = resumoDia(j[br(amanha)]);
    if (h || a) cidades.push({ c: c[0], n: c[1], lat: c[2], lon: c[3], h, a });
  });
  await dorme(400);
}
if (cidades.length < 40) {
  console.log(`chuva: INMET respondeu só ${cidades.length} cidades; mantém o arquivo anterior`);
  if (!existsSync(ARQ)) writeFileSync(ARQ, JSON.stringify({ atualizado: null, cidades: [] }));
} else {
  writeFileSync(ARQ, JSON.stringify({ atualizado: new Date().toISOString(), hoje, amanha, fonte: 'INMET', cidades }));
  console.log(`chuva: ${cidades.length} cidades; com chuva hoje ${cidades.filter((c) => c.h?.chuva).length}, amanhã ${cidades.filter((c) => c.a?.chuva).length}`);
}
