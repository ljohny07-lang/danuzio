// Áreas de espaço aéreo restrito ou fechado (26/12, equipe: "Não tem a área notan no mapa? De fechamento aéreo").
// EUA: restrições temporárias de voo (TFR) da FAA, com a área desenhada (geoserver público da FAA, sem chave),
// casadas com a lista de TFR (tipo, descrição, data de criação). Só as novas e incomuns abrem visíveis no Mapa;
// as antigas e de rotina ficam na camada, desligadas ao abrir. Restrição não é chamada de fechamento.
import { pega } from './espaco.js';
const H = 3600e3;
const WFS = 'https://tfr.faa.gov/geoserver/TFR/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=TFR:V_TFR_LOC&outputFormat=application/json&srsname=EPSG:4326';
const EVENTO = /DISNEY|STADIUM|GAME|PARADE|FIREWORK|SPEEDWAY|RACE|FESTIVAL|CONCERT|AIR SHOW|AIRSHOW|BOWL|FOOTBALL|BASEBALL|SOCCER/i;
const TIPO = { SECURITY: 'segurança', HAZARDS: 'risco (incêndio, resgate, obra)', 'SPACE OPERATIONS': 'lançamento espacial', VIP: 'presença de autoridade (VIP)', SPECIAL: 'especial', 'AIR SHOWS/SPORTS': 'evento', 'UAS PUBLIC GATHERING': 'drones em evento público' };
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const geo = (g) => g && g.type === 'Polygon' ? { type: 'Polygon', coordinates: g.coordinates.map((a) => a.map(([x, y]) => [r4(x), r4(y)])) }
  : g && g.type === 'MultiPolygon' ? { type: 'MultiPolygon', coordinates: g.coordinates.map((p) => p.map((a) => a.map(([x, y]) => [r4(x), r4(y)]))) } : null;
// detalhe oficial (XML da FAA): validade e altitude, só para as novas
export function detalhe(xml) {
  const tag = (t) => (xml.match(new RegExp(`<${t}>([^<]+)</${t}>`)) || [])[1] || null;
  const iso = (s) => s && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) ? new Date(s.slice(0, 16) + 'Z').toISOString() : null;
  const alt = (lado) => { const v = tag(`valDistVer${lado}`), u = tag(`uomDistVer${lado}`), c = tag(`codeDistVer${lado}`); return v == null ? null : { v: +v, u, c }; };
  return { desde: iso(tag('dateEffective')), ate: iso(tag('dateExpire')), alto: alt('Upper'), baixo: alt('Lower') };
}
export async function areasEspaco(agora = Date.now()) {
  const [w, l] = await Promise.all([pega(WFS, 600), pega('https://tfr.faa.gov/tfrapi/exportTfrList', 600).catch(() => '[]')]);
  const lista = new Map((JSON.parse(l) || []).map((t) => [String(t.notam_id || ''), t]));
  const feats = [];
  for (const f of JSON.parse(w).features || []) {
    const p = f.properties || {}, g = geo(f.geometry); if (!g) continue;
    const nid = String(p.NOTAM_KEY || '').split('-')[0], t = lista.get(nid) || {};
    const tipo = String(t.type || p.LEGAL || '').toUpperCase();
    const [m, d, y] = String(t.creation_date || '').split('/').map(Number);
    const criada = y ? Date.UTC(y, m - 1, d) : NaN;
    const desc = String(t.description || p.TITLE || '');
    const fechado = /AIRSPACE (IS )?CLOSED|CLOSURE|ALL AIRCRAFT OPERATIONS ARE PROHIBITED/i.test(desc);
    const novo = agora - criada <= 2.5 * 24 * H && /^(SECURITY|SPECIAL)$/.test(tipo) && !EVENTO.test(desc);
    feats.push({ type: 'Feature', geometry: g, properties: { id: nid, tipo: TIPO[tipo] || tipo.toLowerCase(), classe: fechado ? 'fechado' : 'restrito', novo,
      titulo: desc.slice(0, 160), estado: p.STATE || '', criada: y ? new Date(criada).toISOString() : null, url: `https://tfr.faa.gov/tfr3/?page=detail_${nid.replace('/', '_')}` } });
  }
  // validade e altitude das novas (no máximo 8 leituras, guardadas por 6 h)
  await Promise.all(feats.filter((f) => f.properties.novo).slice(0, 8).map(async (f) => {
    try { Object.assign(f.properties, detalhe(await pega(`https://tfr.faa.gov/download/detail_${f.properties.id.replace('/', '_')}.xml`, 6 * 3600))); } catch {}
  }));
  return { atualizado: new Date(agora).toISOString(), fonte: 'FAA, restrições temporárias de voo (tfr.faa.gov)', type: 'FeatureCollection',
    features: feats.filter((f) => !f.properties.ate || Date.parse(f.properties.ate) > agora) };
}
export async function onRequestGet() {
  try {
    const j = await areasEspaco();
    return new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' } });
  } catch (e) {
    return new Response(JSON.stringify({ type: 'FeatureCollection', features: [], falha: true }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } });
  }
}
