// Cloudflare Pages Function: /api/camadas
// Camadas extras da página Mapa (pedido da equipe, 21/12), todas grátis e sem chave:
//   ciclones: GDACS (ONU e Comissão Europeia, todo o mundo) com área e trajeto, e NHC/NOAA (Atlântico e Pacífico) com cone e trajeto previsto
//   aviões em emergência: códigos 7500, 7600 e 7700 no adsb.lol (dados ODbL 1.0, com crédito); militares marcados
//   terremotos de magnitude 6 ou mais nos últimos 30 dias (USGS), para a linha do tempo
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
  const txt = await pega(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&fromdate=${de}&todate=${ate}`, 'text');
  const j = txt.trim().startsWith('{') ? JSON.parse(txt) : { features: [] };
  const atuais = (j.features || []).filter((f) => String(f.properties?.iscurrent) === 'true').slice(0, 6);
  const out = [];
  await Promise.allSettled(atuais.map(async (f) => {
    const p = f.properties, nome = p.eventname || p.name || 'Ciclone';
    const nivel = p.alertlevel === 'Red' ? 3 : p.alertlevel === 'Orange' ? 2 : 1;
    const base = { fonte: 'GDACS', nome, nivel, texto: p.severitydata?.severitytext || '', url: p.url?.report || 'https://www.gdacs.org/' };
    if (f.geometry?.type === 'Point') out.push({ type: 'Feature', geometry: f.geometry, properties: { ...base, parte: 'centro' } });
    if (!p.url?.geometry) return;
    const g = await pega(p.url.geometry);
    for (const x of g.features || []) {
      const t = x.geometry?.type || '';
      if (/Polygon/.test(t)) out.push({ type: 'Feature', geometry: enxuga(x.geometry), properties: { ...base, parte: 'area' } });
      else if (/LineString/.test(t)) out.push({ type: 'Feature', geometry: enxuga(x.geometry), properties: { ...base, parte: 'trajeto' } });
    }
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

async function terremotos() {
  const j = await pega('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson');
  return (j.features || []).filter((f) => f.properties.mag >= 6 && f.properties.type === 'earthquake').map((f) => ({
    lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], mag: f.properties.mag, lugar: f.properties.place, t: new Date(f.properties.time).toISOString(), url: f.properties.url,
  }));
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request('https://danuzio.pages.dev/api/camadas?v=5') // site no ar e prévia dividem a mesma cópia;
  const salvo = await cache.match(chave);
  // a validade (10 min) é conferida pela hora dentro da cópia, porque a chave é do endereço do site no ar
  if (salvo) { const g = await salvo.clone().json().catch(() => null); if (g && Date.now() - Date.parse(g.atualizado) < 600e3) return salvo; }
  const [a, b, c, d] = await Promise.allSettled([gdacs(), nhc(), avioes(), terremotos()]);
  const ok = (r) => (r.status === 'fulfilled' ? r.value : []);
  const corpo = {
    atualizado: new Date().toISOString(),
    ciclones: { type: 'FeatureCollection', features: [...ok(a), ...ok(b)] },
    avioes: ok(c), terremotos: ok(d),
    falhas: [['gdacs', a], ['nhc', b], ['avioes', c], ['terremotos', d]].filter(([, r]) => r.status === 'rejected').map(([n, r]) => `${n}: ${String(r.reason?.message || r.reason).slice(0, 120)}`),
  };
  const resp = new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' } });
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
