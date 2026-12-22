// Monta, a cada publicação do site, os arquivos das camadas de risco do Mapa (pedido da equipe, 22/12).
// Roda no GitHub antes do build; se uma fonte falhar, a camada sai vazia com o motivo e o build segue.
//   public/camadas/guerra-risco.json  áreas de guerra (UCDP, eventos dos últimos 60 dias da edição mais nova, CC BY 4.0)
//                                     e países com alerta "Level 4: Do Not Travel" do Departamento de Estado dos EUA (domínio público)
//   public/camadas/espaco-aereo.json  boletins de zona de conflito ativos da EASA (Agência Europeia de Segurança da Aviação)
//   public/camadas/gps.json           interferência de GPS do dia (GPSInterference.com, dados do adsb.lol, ODbL)
//   public/camadas/bases-eua.json     bases militares dos EUA (NTAD, Departamento de Transportes dos EUA, uso público irrestrito)
// Contornos dos países: Natural Earth 1:110m (domínio público).
import fs from 'node:fs';
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const pega = async (url, tipo = 'json') => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return tipo === 'json' ? r.json() : r.text();
};
const r3 = (n) => Math.round(n * 1000) / 1000, r2 = (n) => Math.round(n * 100) / 100;
const arred = (g, f) => JSON.parse(JSON.stringify(g, (k, v) => (typeof v === 'number' ? f(v) : v)));
const hoje = new Date();
fs.mkdirSync('public/camadas', { recursive: true });
const grava = (nome, obj) => { fs.writeFileSync(`public/camadas/${nome}`, JSON.stringify(obj)); console.log(nome, (JSON.stringify(obj).length / 1024).toFixed(0) + ' KB', obj.falha || ''); };

let paises = null;
const contornos = async () => {
  if (!paises) paises = (await pega('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson')).features;
  return paises;
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
const porNome = (lista, nome) => lista.find((f) => [f.properties.NAME, f.properties.ADMIN, f.properties.NAME_LONG, f.properties.NAME_EN].some((n) => norm(n) === norm(nome)));
const porCodigo = (lista, cod) => lista.find((f) => [f.properties.ISO_A3, f.properties.ADM0_A3, f.properties.SOV_A3].includes(String(cod).toUpperCase()));
// nomes em português do Brasil (a Natural Earth traz a grafia de Portugal em alguns)
const BR = { 'Irão': 'Irã', 'Iémen': 'Iêmen', 'Quénia': 'Quênia', 'Arménia': 'Armênia', 'Azerbaijão': 'Azerbaijão', 'Vietname': 'Vietnã', 'Ruanda': 'Ruanda', 'Benim': 'Benin', 'Moçambique': 'Moçambique', 'Polónia': 'Polônia', 'Letónia': 'Letônia', 'Estónia': 'Estônia', 'Eslovénia': 'Eslovênia', 'Macedónia do Norte': 'Macedônia do Norte', 'Bielorrússia': 'Belarus', 'Myanmar': 'Mianmar', 'Barém': 'Bahrein', 'Guiné-Bissau': 'Guiné-Bissau' };
const nomePt = (f) => { const n = f.properties.NAME_PT || f.properties.NAME; return BR[n] || n; };
const avisoPt = (n) => String(n).replace(/^Airspace of the /, 'Espaço aéreo de ').replace(/^Airspace of /, 'Espaço aéreo de ')
  .replace('Persian Gulf and Gulf of Oman', 'Golfo Pérsico e Golfo de Omã').replace('Russian Federation', 'Rússia')
  .replace(/Pakistan – Baluchistan and Khyber Pakhtunkhwa provinces/, 'Paquistão, só as províncias do Baluchistão e de Khyber Pakhtunkhwa')
  .replace(/Yemen – Sana.a Flight Information Region/, 'Iêmen, só a região de controle aéreo de Sanaa');

// ---------- CSV simples com aspas ----------
function* linhasCsv(txt) {
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) { if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; linha.push(campo); campo = ''; yield linha; linha = []; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); yield linha; }
}

async function guerraRisco() {
  const out = { atualizado: hoje.toISOString(), guerra: { type: 'FeatureCollection', features: [] }, risco: { type: 'FeatureCollection', features: [] }, falhas: [] };
  // guerra: UCDP Candidate Events, a edição mensal mais nova
  try {
    const pag = await pega('https://ucdp.uu.se/downloads/', 'text');
    const nomes = [...pag.matchAll(/candidateged\/(GEDEvent_v(\d+)_0_(\d+)\.csv)/gi)].map((m) => ({ arq: m[1], v: +m[2], n: +m[3] }));
    if (!nomes.length) throw new Error('arquivo do UCDP não encontrado na página');
    nomes.sort((a, b) => b.v - a.v || b.n - a.n);
    const arq = nomes[0].arq;
    const csv = await pega(`https://ucdp.uu.se/downloads/candidateged/${arq}`, 'text');
    const it = linhasCsv(csv); const cab = it.next().value.map((x) => x.trim());
    const ix = (n) => cab.indexOf(n);
    const [iLat, iLon, iIni, iBest, iPrec, iConf, iPais, iTipo] = ['latitude', 'longitude', 'date_start', 'best', 'where_prec', 'conflict_name', 'country', 'type_of_violence'].map(ix);
    const ev = [];
    for (const l of it) {
      if (l.length < cab.length - 2) continue;
      const lat = +l[iLat], lon = +l[iLon], prec = +l[iPrec];
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || prec > 4) continue; // descarta os que só têm o país inteiro
      if (+l[iTipo] !== 1) continue; // só conflito armado com um governo de um dos lados (tipo 1 do UCDP); fica de fora a briga entre facções e o ataque a civis
      ev.push({ lat, lon, d: l[iIni].slice(0, 10), mortes: +l[iBest] || 0, conf: l[iConf], pais: l[iPais], tipo: +l[iTipo] });
    }
    const ultimo = ev.reduce((m, e) => (e.d > m ? e.d : m), '');
    const corte = new Date(Date.parse(ultimo) - 60 * 864e5).toISOString().slice(0, 10);
    const celulas = new Map();
    for (const e of ev) {
      if (e.d < corte) continue;
      const k = `${Math.floor(e.lat)},${Math.floor(e.lon)}`;
      const c = celulas.get(k) || { lat: Math.floor(e.lat), lon: Math.floor(e.lon), eventos: 0, mortes: 0, conf: new Map(), pais: e.pais, de: e.d, ate: e.d };
      c.eventos++; c.mortes += e.mortes; c.conf.set(e.conf, (c.conf.get(e.conf) || 0) + 1);
      if (e.d < c.de) c.de = e.d; if (e.d > c.ate) c.ate = e.d;
      celulas.set(k, c);
    }
    for (const c of celulas.values()) {
      if (c.eventos < 2 && c.mortes < 1) continue;
      out.guerra.features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[c.lon, c.lat], [c.lon + 1, c.lat], [c.lon + 1, c.lat + 1], [c.lon, c.lat + 1], [c.lon, c.lat]]] },
        properties: { eventos: c.eventos, mortes: c.mortes, pais: c.pais, de: c.de, ate: c.ate, conflitos: [...c.conf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]).join(' · ') } });
    }
    out.guerraFonte = { edicao: arq, de: corte, ate: ultimo, url: 'https://ucdp.uu.se/downloads/' };
  } catch (e) { out.falhas.push(`guerra: ${e.message}`.slice(0, 160)); }
  // risco: alertas de viagem nível 4 do Departamento de Estado dos EUA
  try {
    const xml = await pega('https://travel.state.gov/_res/rss/TAsTWs.xml', 'text');
    const lista = await contornos();
    for (const item of xml.split('<item>').slice(1)) {
      const titulo = (item.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      if (!/Level 4/i.test(titulo)) continue;
      const link = ((item.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
      const data = ((item.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
      const cod = (link.match(/destination\.([a-z]{3})\.html/i) || [])[1];
      const nome = titulo.replace(/<!\[CDATA\[|\]\]>/g, '').split(' - ')[0].trim();
      const f = (cod && porCodigo(lista, cod)) || porNome(lista, nome);
      if (!f) { out.falhas.push(`risco: sem contorno para ${nome}`); continue; }
      out.risco.features.push({ type: 'Feature', geometry: arred(f.geometry, r2), properties: { pais: nomePt(f), data: data ? new Date(data).toISOString().slice(0, 10) : '', url: link.startsWith('https://travel.state.gov/') ? link : 'https://travel.state.gov/' } });
    }
  } catch (e) { out.falhas.push(`risco: ${e.message}`.slice(0, 160)); }
  return out;
}

async function espacoAereo() {
  const out = { atualizado: hoje.toISOString(), features: [], falhas: [] };
  try {
    const j = await pega('https://www.easa.europa.eu/en/domains/air-operations/czibs/export-json?page&_format=json');
    const lista = await contornos();
    for (const z of j.conflict_zones || []) {
      if (z.status !== 'Active') continue;
      const [d, m, a] = String(z.valid_until_date || '').split('/');
      const ate = a ? `${a}-${m}-${d}` : '';
      if (ate && Date.parse(ate + 'T23:59:59Z') < hoje.getTime()) continue; // venceu
      const parcial = /–|-|flight information region|provinces|gulf/i.test(z.name.replace(/^Airspace of /, ''));
      for (const nome of String(z.country || '').split(',').map((x) => x.trim()).filter(Boolean)) {
        const f = porNome(lista, nome === 'Russia' ? 'Russia' : nome);
        if (!f) { out.falhas.push(`sem contorno para ${nome}`); continue; }
        out.features.push({ type: 'Feature', geometry: arred(f.geometry, r2), properties: { pais: nomePt(f), aviso: avisoPt(z.name), ate, parcial } });
      }
    }
  } catch (e) { out.falhas.push(e.message.slice(0, 160)); }
  return out;
}

async function gps() {
  const out = { atualizado: hoje.toISOString(), features: [], falhas: [] };
  try {
    const g = await pega('https://api.gpsinterference.com/v1/interference/latest.geojson');
    out.data = g.date || g.properties?.date || g.metadata?.date || '';
    out.semDados = g.masked_regions || []; // países que a fonte não publica
    for (const f of g.features || []) {
      const p = f.properties || {}, pct = +(p.percent ?? p.p);
      if (!(pct >= 10)) continue; // só onde 10% ou mais dos aviões tiveram o sinal afetado
      out.features.push({ type: 'Feature', geometry: arred(f.geometry, r3), properties: { p: Math.round(pct), b: p.bad ?? p.b, g: p.good ?? p.g } });
    }
  } catch (e) { out.falhas.push(e.message.slice(0, 160)); }
  return out;
}

async function bases() {
  const out = { atualizado: hoje.toISOString(), features: [], falhas: [] };
  try {
    const base = 'https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_Military_Bases/FeatureServer/0/query';
    for (let off = 0; off < 20000; off += 2000) {
      const q = `${base}?where=1%3D1&outFields=siteName,featureName,countryName,stateNameCode,siteReportingComponent,siteOperationalStatus,isJointBase&returnGeometry=true&outSR=4326&geometryPrecision=3&resultOffset=${off}&resultRecordCount=2000&f=geojson`;
      const g = await pega(q);
      for (const f of g.features || []) {
        const pts = JSON.stringify(f.geometry?.coordinates || []).match(/-?\d+(\.\d+)?,-?\d+(\.\d+)?/g) || [];
        if (!pts.length) continue;
        let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
        for (const s of pts) { const [x, y] = s.split(',').map(Number); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const p = f.properties || {};
        out.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r3((x0 + x1) / 2), r3((y0 + y1) / 2)] },
          properties: { nome: p.featureName || p.siteName || '', forca: p.siteReportingComponent || '', pais: p.countryName || '', estado: p.stateNameCode || '', situacao: p.siteOperationalStatus || '', conjunta: p.isJointBase || '' } });
      }
      if ((g.features || []).length < 2000 && !g.properties?.exceededTransferLimit) break;
    }
  } catch (e) { out.falhas.push(e.message.slice(0, 160)); }
  return out;
}

const [a, b, c, d] = await Promise.allSettled([guerraRisco(), espacoAereo(), gps(), bases()]);
const ok = (r, padrao) => (r.status === 'fulfilled' ? r.value : { ...padrao, falhas: [String(r.reason?.message || r.reason)] });
grava('guerra-risco.json', ok(a, { guerra: { type: 'FeatureCollection', features: [] }, risco: { type: 'FeatureCollection', features: [] } }));
grava('espaco-aereo.json', ok(b, { features: [] }));
grava('gps.json', ok(c, { features: [] }));
grava('bases-eua.json', ok(d, { features: [] }));
