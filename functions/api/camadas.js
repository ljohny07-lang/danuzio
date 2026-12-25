// Cloudflare Pages Function: /api/camadas
// Camadas extras da página Mapa (pedido da equipe, 21/12), todas grátis e sem chave:
//   ciclones: GDACS (ONU e Comissão Europeia, todo o mundo) com área e trajeto, e NHC/NOAA (Atlântico e Pacífico) com cone e trajeto previsto
//   aviões em emergência: códigos 7500, 7600 e 7700 no adsb.lol (dados ODbL 1.0, com crédito); militares marcados
//   terremotos dos últimos 30 dias (USGS): 6 ou mais, e de 4 a 5,9 rasos com tremor forte (regra de 25/12)
// Guarda 10 minutos no cache.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const H = 3600e3;
const pega = (url, tipo = 'json') => fetch(url, { headers: UA, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 300 } })
  .then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return tipo === 'json' ? r.json() : r.text(); });
const enxuga = (g) => JSON.parse(JSON.stringify(g, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const CAT = { TD: 'Depressão tropical', TS: 'Tempestade tropical', HU: 'Furacão', MH: 'Furacão', STD: 'Depressão subtropical', STS: 'Tempestade subtropical', PTC: 'Ciclone em formação', PC: 'Ciclone pós-tropical' };

async function gdacs() {
  const de = new Date(Date.now() - 7 * 24 * H).toISOString().slice(0, 10), ate = new Date(Date.now() + 24 * H).toISOString().slice(0, 10);
  // sem ciclone no período, o GDACS responde vazio (sem JSON): conta como nenhum
  const txt = await pega(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=green;orange;red&fromdate=${de}&todate=${ate}`, 'text');
  const j = txt.trim().startsWith('{') ? JSON.parse(txt) : { features: [] };
  const atuais = (j.features || []).filter((f) => String(f.properties?.iscurrent) === 'true').slice(0, 6);
  const out = [];
  await Promise.allSettled(atuais.map(async (f) => {
    const p = f.properties, nome = p.eventname || p.name || 'Ciclone';
    const nivel = p.alertlevel === 'Red' ? 3 : p.alertlevel === 'Orange' ? 2 : 1;
    // 25/12 (furacões no nível do Windy): vento máximo, país, pontos do caminho com data e categoria, cone de previsão
    const vento = Math.round(p.severitydata?.severity || 0) || null;
    const base = { fonte: `GDACS${p.source ? ' / ' + p.source : ''}`, nome, nivel, texto: p.severitydata?.severitytext || '', url: p.url?.report || 'https://www.gdacs.org/',
      vento, pais: p.country || '', agora: p.polygondate || p.todate || '' };
    const centro = f.geometry?.type === 'Point' ? f.geometry : null;
    if (!p.url?.geometry) { if (centro) out.push({ type: 'Feature', geometry: centro, properties: { ...base, parte: 'centro' } }); return; }
    const g = await pega(p.url.geometry);
    const agora = Date.parse((p.polygondate || p.todate || '') + 'Z') || Date.now();
    const pts = [];
    for (const x of g.features || []) {
      const t = x.geometry?.type || '', cl = x.properties?.Class || '', lab = x.properties?.polygonlabel || '';
      if (cl === 'Poly_Cones') out.push({ type: 'Feature', geometry: enxuga(x.geometry), properties: { ...base, parte: 'area' } });
      else if (/^Point_Polygon/.test(cl)) {
        const cs = x.geometry.coordinates[0] || [], lo = cs.reduce((s, c) => s + c[0], 0) / cs.length, la = cs.reduce((s, c) => s + c[1], 0) / cs.length;
        const m = lab.match(/(\d{2})\/(\d{2}) (\d{2}):(\d{2})/), d = new Date(agora);
        const quando = m ? Date.UTC(d.getUTCFullYear() - (+m[2] - 1 > d.getUTCMonth() + 6 ? 1 : 0), +m[2] - 1, +m[1], +m[3], +m[4]) : null;
        pts.push({ lo, la, quando });
      } else if (/LineString/.test(t) && /^Line/.test(cl)) {
        const c0 = x.geometry.coordinates[0];
        out.push({ type: 'Feature', geometry: enxuga(x.geometry), properties: { ...base, parte: 'trajeto', cat: lab, inicio: c0 } });
      }
      // as áreas de vento (verde, laranja, vermelho) ficam de fora: pesam e cobrem muito do mapa
    }
    // ponto mais novo já observado = posição atual; depois dele, previsão
    for (const q of pts) out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+q.lo.toFixed(3), +q.la.toFixed(3)] },
      properties: { ...base, parte: 'ponto', quando: q.quando ? new Date(q.quando).toISOString() : '', previsto: q.quando ? q.quando > agora + 60e3 : false } });
    // trecho previsto: o que começa no ponto atual ou depois dele
    for (const ft of out) if (ft.properties.parte === 'trajeto' && ft.properties.nome === nome && ft.properties.inicio) {
      const ini = pts.find((q) => Math.abs(q.lo - ft.properties.inicio[0]) < 0.05 && Math.abs(q.la - ft.properties.inicio[1]) < 0.05);
      if (ini?.quando && ini.quando >= agora - 60e3) ft.properties.parte = 'previsto';
      delete ft.properties.inicio;
    }
    // rumo: dos dois últimos pontos observados
    const obs = pts.filter((q) => q.quando && q.quando <= agora + 60e3).sort((a, b) => a.quando - b.quando);
    let indo = '';
    if (obs.length >= 2) {
      const [a, b] = obs.slice(-2), y = Math.sin((b.lo - a.lo) * Math.PI / 180) * Math.cos(b.la * Math.PI / 180), xx = Math.cos(a.la * Math.PI / 180) * Math.sin(b.la * Math.PI / 180) - Math.sin(a.la * Math.PI / 180) * Math.cos(b.la * Math.PI / 180) * Math.cos((b.lo - a.lo) * Math.PI / 180);
      const r = (Math.atan2(y, xx) * 180 / Math.PI + 360) % 360;
      indo = ['o norte', 'o nordeste', 'o leste', 'o sudeste', 'o sul', 'o sudoeste', 'o oeste', 'o noroeste'][Math.round(r / 45) % 8];
    }
    const foiFuracao = out.some((ft) => ft.properties.nome === nome && ft.properties.parte === 'trajeto' && /HU|MH/.test(ft.properties.cat || ''));
    if (centro) out.push({ type: 'Feature', geometry: centro, properties: { ...base, parte: 'centro', indo, foiFuracao } });
  }));
  return out;
}

async function nhc() {
  const cs = await pega('https://www.nhc.noaa.gov/CurrentStorms.json');
  const ativos = cs.activeStorms || [];
  if (!ativos.length) return [];
  const svc = 'https://mapservices.weather.noaa.gov/tropical/rest/services/tropical/NHC_tropical_weather/MapServer';
  const info = await pega(`${svc}?f=json`);
  const camadas = info.layers || [];
  const id = (nome) => camadas.find((l) => l.name === nome)?.id;
  const out = [];
  await Promise.allSettled(ativos.map(async (s) => {
    const bin = s.binNumber, base = { fonte: 'NHC/NOAA', nome: `${CAT[s.classification] || 'Ciclone'} ${s.name}`, nivel: s.classification === 'HU' || s.classification === 'MH' ? 3 : 2,
      texto: `Ventos de ${Math.round((s.intensity || 0) * 1.852)} km/h`, url: 'https://www.nhc.noaa.gov/' };
    if (Number.isFinite(s.latitudeNumeric) && Number.isFinite(s.longitudeNumeric))
      out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.longitudeNumeric, s.latitudeNumeric] }, properties: { ...base, parte: 'centro' } });
    for (const [nome, parte] of [[`${bin} Forecast Cone`, 'area'], [`${bin} Forecast Track`, 'previsto'], [`${bin} Past Track`, 'trajeto']]) {
      const n = id(nome); if (n == null) continue;
      const g = await pega(`${svc}/${n}/query?where=1%3D1&outFields=*&f=geojson`).catch(() => null);
      for (const x of g?.features || []) out.push({ type: 'Feature', geometry: enxuga(x.geometry), properties: { ...base, parte } });
    }
  }));
  return out;
}

async function avioes() {
  const QUE = { '7500': 'sequestro ou interferência ilícita', '7600': 'falha de rádio', '7700': 'emergência geral' };
  const res = await Promise.allSettled(Object.keys(QUE).map((c) => pega(`https://api.adsb.lol/v2/sqk/${c}`)));
  if (res.every((r) => r.status === 'rejected')) throw res[0].reason;
  const out = [], vistos = new Set();
  res.forEach((r) => {
    if (r.status !== 'fulfilled') return;
    for (const a of r.value.ac || []) {
      if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon) || vistos.has(a.hex) || (a.seen_pos ?? 0) > 300) continue;
      vistos.add(a.hex);
      out.push({ lat: +a.lat.toFixed(3), lon: +a.lon.toFixed(3), voo: (a.flight || '').trim(), reg: a.r || '', tipo: a.t || '', desc: a.desc || '',
        codigo: a.squawk, motivo: QUE[a.squawk] || 'emergência', militar: !!((a.dbFlags || 0) & 1), alt: typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null,
        vel: a.gs ? Math.round(a.gs * 1.852) : null, rumo: a.track ?? null });
    }
  });
  return out;
}

// terremotos (regra da equipe, 25/12): magnitude 6 ou mais, e também de 4 a 5,9 quando forem rasos (até 30 km)
// e o USGS marcar tremor forte (intensidade 6 ou mais), que é quando costumam causar estrago em terra.
// Para os das últimas 24 horas, o alcance "sentido até" vem do ShakeMap do USGS (contorno de intensidade mais fraco);
// sem ShakeMap, fica uma estimativa pela magnitude, marcada como estimada.
const RAD = Math.PI / 180;
const distKm = (a, b) => { const h = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
const raioEstimado = (mag, prof) => Math.round(10 ** (0.44 * mag - 0.29) * (prof > 70 ? 0.7 : 1));
async function raioShake(f) {
  const det = await pega(f.properties.detail);
  const sm = det.properties?.products?.shakemap?.[0];
  const u = sm?.contents?.['download/cont_mmi.json']?.url;
  if (!u) return null;
  const c = await pega(u);
  const fs = (c.features || []).filter((x) => x.properties?.value >= 3).sort((a, b) => a.properties.value - b.properties.value);
  if (!fs.length) return null;
  const epi = f.geometry.coordinates, bb = c.bbox || [];
  let max = 0, borda = false;
  for (const linha of fs[0].geometry.coordinates) for (const p of linha) {
    max = Math.max(max, distKm(epi, p));
    if (bb.length === 4 && (Math.abs(p[0] - bb[0]) < 0.02 || Math.abs(p[0] - bb[2]) < 0.02 || Math.abs(p[1] - bb[1]) < 0.02 || Math.abs(p[1] - bb[3]) < 0.02)) borda = true;
  }
  return { raio: Math.round(max), borda, mmi: fs[0].properties.value };
}
const filtroTremor = (p, prof) => p.mag >= 6 || (p.mag >= 4 && prof <= 30 && ((p.mmi ?? 0) >= 6 || ['yellow', 'orange', 'red'].includes(p.alert)));
async function terremotos() {
  const de = new Date(Date.now() - 30 * 24 * H).toISOString().slice(0, 10), base = 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventtype=earthquake&orderby=time';
  const [a, b] = await Promise.all([pega(`${base}&starttime=${de}&minmagnitude=6`), pega(`${base}&starttime=${de}&minmagnitude=4&maxmagnitude=5.99&maxdepth=30&minmmi=6`).catch(() => ({ features: [] }))]);
  const vistos = new Set(), lista = [];
  for (const f of [...(a.features || []), ...(b.features || [])]) {
    const prof = f.geometry.coordinates[2];
    if (vistos.has(f.id) || !filtroTremor(f.properties, prof)) continue;
    vistos.add(f.id); lista.push(f);
  }
  return Promise.all(lista.map(async (f) => {
    const p = f.properties, prof = f.geometry.coordinates[2];
    let r = null;
    if (Date.now() - p.time < 24 * H) r = await raioShake(f).catch(() => null);
    return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], mag: p.mag, prof: Math.round(prof), lugar: p.place, t: new Date(p.time).toISOString(), url: p.url,
      mmi: p.mmi ?? null, alerta: p.alert || null,
      raio: r ? Math.max(r.raio, 20) : raioEstimado(p.mag, prof), raioFonte: r ? (r.borda ? 'shakemap+' : 'shakemap') : 'estimado' };
  }));
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request('https://danuzio.pages.dev/api/camadas?v=8') // site no ar e prévia dividem a mesma cópia;
  const salvo = await cache.match(chave);
  // a validade (10 min) é conferida pela hora dentro da cópia, porque a chave é do endereço do site no ar
  if (salvo) { const g = await salvo.clone().json().catch(() => null); if (g && Date.now() - Date.parse(g.atualizado) < 600e3) return salvo; }
  const [a, b, c, d] = await Promise.allSettled([gdacs(), nhc(), avioes(), terremotos()]);
  const ok = (r) => (r.status === 'fulfilled' ? r.value : []);
  const corpo = {
    atualizado: new Date().toISOString(),
    ciclones: { type: 'FeatureCollection', features: [...ok(a), ...ok(b)] },
    avioes: ok(c), avioesFonte: { fonte: 'adsb.lol', fonteUrl: 'https://www.adsb.lol/', licenca: 'ODbL 1.0', licencaUrl: 'https://opendatacommons.org/licenses/odbl/1.0/' }, terremotos: ok(d),
    falhas: [['gdacs', a], ['nhc', b], ['avioes', c], ['terremotos', d]].filter(([, r]) => r.status === 'rejected').map(([n, r]) => `${n}: ${String(r.reason?.message || r.reason).slice(0, 120)}`),
  };
  const resp = new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' } });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
