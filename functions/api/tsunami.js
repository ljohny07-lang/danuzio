// Cloudflare Pages Function: /api/tsunami
// Mapa (pedido da equipe, 25/12): tsunami só quando há alerta oficial dos centros dos EUA (PTWC e NTWC, tsunami.gov),
// nunca só por causa de um terremoto forte. Do boletim oficial saem o epicentro e a tabela de horas estimadas de chegada
// da primeira onda em cada ponto do litoral. Alerta cancelado aparece como "cancelado" por 6 horas e o desenho sai.
// ?exemplo=1 (só na prévia): boletim real de Kamchatka (30/07/2025), com as horas trazidas para hoje, marcado como exemplo.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const H = 3600e3;
const pega = (url) => fetch(url, { headers: UA, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 120 } }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
const MES = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };

// lê o boletim em texto: epicentro, magnitude e a tabela "LOCATION REGION COORDINATES ETA(UTC)"
export const leBoletim = (txt) => {
  const emissao = txt.match(/(\d{4}) UTC \w{3} (\w{3}) (\d{1,2}) (\d{4})/);
  const ano = emissao ? +emissao[4] : new Date().getUTCFullYear(), mesE = emissao ? MES[emissao[2]] : 0;
  const c = txt.match(/COORDINATES\s+([\d.]+)\s+(NORTH|SOUTH)\s+([\d.]+)\s+(EAST|WEST)/);
  const mag = txt.match(/MAGNITUDE\s+([\d.]+)/);
  const lugar = txt.match(/\*\s*LOCATION\s+(.+)/);
  const ori = txt.match(/ORIGIN TIME\s+(\d{2})(\d{2}) UTC (\w{3}) (\d{1,2}) (\d{4})/);
  const pontos = [];
  const re = /^[ ]{2,}(\S[^\n]*?\S)[ ]{2,}(\S[^\n]*?\S)[ ]+(\d+\.\d)([NS])[ ]+(\d+\.\d)([EW])[ ]+(\d{2})(\d{2})[ ]+(\d{2})\/(\d{2})[ ]*$/gm;
  let m;
  while ((m = re.exec(txt))) {
    const mes = +m[9] - 1, a = mes < mesE - 6 ? ano + 1 : ano;
    pontos.push({ nome: m[1].trim(), regiao: m[2].trim(), lat: +m[3] * (m[4] === 'S' ? -1 : 1), lon: +m[5] * (m[6] === 'W' ? -1 : 1),
      chega: new Date(Date.UTC(a, mes, +m[10], +m[7], +m[8])).toISOString() });
  }
  return {
    lat: c ? +c[1] * (c[2] === 'SOUTH' ? -1 : 1) : null, lon: c ? +c[3] * (c[4] === 'WEST' ? -1 : 1) : null,
    mag: mag ? +mag[1] : null, lugar: lugar ? lugar[1].trim() : '', emitido: emissao ? new Date(Date.UTC(ano, mesE, +emissao[3], +emissao[1].slice(0, 2), +emissao[1].slice(2))).toISOString() : null,
    tremor: ori ? new Date(Date.UTC(+ori[5], MES[ori[3]], +ori[4], +ori[1], +ori[2])).toISOString() : null,
    pontos: pontos.slice(0, 80),
  };
};


// Direção das ondas (pedido da equipe, 25/12: "Não dá pra ver a direção das ondas?"). Não é previsão nossa:
// cada caminho vai do epicentro até um ponto do litoral que o boletim oficial lista, e a onda anda por ele
// no ritmo da hora prevista de chegada. Por isso a posição no mapa é ESTIMADA. Só entra caminho que vai pelo mar
// (terra pela Natural Earth 1:110m, domínio público); um caminho por direção (setores de 30 graus), no máximo 12.
const TERRA = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson';
let terra = null;
const pegaTerra = async () => {
  if (terra) return terra;
  const g = await fetch(TERRA, { signal: AbortSignal.timeout(9000), cf: { cacheTtl: 2592000, cacheEverything: true } }).then((r) => r.json());
  terra = [];
  for (const f of g.features) {
    const polis = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const pl of polis) {
      let a = 180, b = 90, c = -180, d = -90;
      for (const [x, y] of pl[0]) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
      terra.push({ caixa: [a, b, c, d], aneis: pl });
    }
  }
  return terra;
};
const noAnel = (x, y, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d; } return d; };
const emTerra = (lo, la, T) => T.some((p) => lo >= p.caixa[0] && lo <= p.caixa[2] && la >= p.caixa[1] && la <= p.caixa[3] && noAnel(lo, la, p.aneis[0]) && !p.aneis.slice(1).some((h) => noAnel(lo, la, h)));
const RAD = Math.PI / 180;
const vet = (lo, la) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];
const caminho = (lo1, la1, lo2, la2, n) => {
  const a = vet(lo1, la1), b = vet(lo2, la2), w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, s = Math.sin(w) || 1, k1 = w ? Math.sin((1 - f) * w) / s : 1 - f, k2 = w ? Math.sin(f * w) / s : f;
    const x = k1 * a[0] + k2 * b[0], y = k1 * a[1] + k2 * b[1], z = k1 * a[2] + k2 * b[2];
    out.push([Math.round(Math.atan2(y, x) / RAD * 100) / 100, Math.round(Math.atan2(z, Math.hypot(x, y)) / RAD * 100) / 100]);
  }
  return out;
};
const rumo = (lo1, la1, lo2, la2) => { const y = Math.sin((lo2 - lo1) * RAD) * Math.cos(la2 * RAD), x = Math.cos(la1 * RAD) * Math.sin(la2 * RAD) - Math.sin(la1 * RAD) * Math.cos(la2 * RAD) * Math.cos((lo2 - lo1) * RAD); return (Math.atan2(y, x) / RAD + 360) % 360; };
export const frentesDe = async (t) => {
  if (!t.tremor || t.nivel === 'cancelado' || !(t.pontos || []).length) return [];
  const T = await pegaTerra().catch(() => null); if (!T) return [];
  const N = 40, t0 = Date.parse(t.tremor), porSetor = new Map();
  for (const p of t.pontos) {
    const t1 = Date.parse(p.chega); if (!(t1 > t0)) continue;
    const rota = caminho(t.lon, t.lat, p.lon, p.lat, N);
    // pelo mar: perto do epicentro e da costa a linha de 1:110m é grossa, então ali não conta
    if (rota.slice(Math.ceil(N * 0.08), N - 2).some(([x, y]) => emTerra(x, y, T))) continue;
    const setor = Math.floor(rumo(t.lon, t.lat, p.lon, p.lat) / 30), velho = porSetor.get(setor);
    if (!velho || t1 > velho.t1) porSetor.set(setor, { t0, t1, rota });
  }
  return [...porSetor.values()].map((f) => ({ ...f, t0: new Date(f.t0).toISOString(), t1: new Date(f.t1).toISOString() }));
};

const nivelDe = (t) => (/cancel/i.test(t) ? 'cancelado' : /warning/i.test(t) ? 'aviso' : /threat/i.test(t) ? 'ameaca' : /advisory/i.test(t) ? 'atencao' : /watch/i.test(t) ? 'vigilancia' : '');

async function ativos() {
  const feeds = [['PTWC', 'https://www.tsunami.gov/events/xml/PHEBAtom.xml'], ['NTWC', 'https://www.tsunami.gov/events/xml/PAAQAtom.xml']];
  const out = [];
  for (const [centro, url] of feeds) {
    const x = await pega(url).catch(() => '');
    for (const e of x.split('<entry>').slice(1)) {
      const tit = (e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      const quando = (e.match(/<updated>([\s\S]*?)<\/updated>/) || [])[1];
      const nivel = nivelDe(tit);
      if (!quando || !nivel || /information|no tsunami threat/i.test(tit)) continue;
      if (Date.now() - Date.parse(quando) > (nivel === 'cancelado' ? 6 : 24) * H) continue;
      const ll = e.match(/<geo:lat>([-\d.]+)<\/geo:lat>\s*<geo:long>([-\d.]+)<\/geo:long>/) || e.match(/Lat\/Lon:\s*([-\d.]+)\s*\/\s*([-\d.]+)/);
      const txtUrl = (e.match(/href="([^"]+\.txt)"/) || [])[1];
      let b = { lat: null, lon: null, mag: null, lugar: '', tremor: null, pontos: [] };
      if (txtUrl && nivel !== 'cancelado') b = await pega(txtUrl).then(leBoletim).catch(() => b);
      const lat = b.lat ?? (ll ? +ll[1] : null), lon = b.lon ?? (ll ? +ll[2] : null);
      if (lat == null || lon == null) continue;
      out.push({ centro, nivel, titulo: tit.trim(), atualizado: new Date(quando).toISOString(), lat, lon, mag: b.mag, lugar: b.lugar, tremor: b.tremor || null, pontos: b.pontos, url: 'https://www.tsunami.gov/' });
    }
  }
  // o mesmo evento aparece em vários boletins: fica o mais novo de cada lugar
  const porLugar = new Map();
  for (const t of out.sort((a, b) => Date.parse(b.atualizado) - Date.parse(a.atualizado))) {
    const k = `${t.lat.toFixed(0)},${t.lon.toFixed(0)}`; if (!porLugar.has(k)) porLugar.set(k, t);
  }
  const lista = [...porLugar.values()];
  for (const t of lista) t.frentes = await frentesDe(t).catch(() => []);
  return lista;
}

export async function onRequestGet({ request, waitUntil }) {
  const u = new URL(request.url);
  const head = { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=120' };
  if (u.searchParams.has('exemplo') && u.hostname.startsWith('previa.')) {
    const txt = await pega('https://www.tsunami.gov/events/PHEB/2025/07/29/25210002/2/WEPA40/WEPA40.txt').catch(() => '');
    const b = leBoletim(txt);
    // as horas são trazidas para hoje: o tremor foi há 40 minutos, para a animação mostrar a onda chegando
    const t0 = Date.parse(b.tremor || '2025-07-29T23:25:00Z'), mexe = Date.now() - 40 * 6e4 - t0;
    b.pontos = b.pontos.map((p) => ({ ...p, chega: new Date(Date.parse(p.chega) + mexe).toISOString() }));
    const ex = { centro: 'PTWC', nivel: 'ameaca', titulo: 'EXEMPLO: boletim real de Kamchatka (30/07/2025), horas trazidas para hoje', exemplo: true,
      atualizado: new Date().toISOString(), lat: b.lat ?? 52.2, lon: b.lon ?? 160, mag: b.mag, lugar: b.lugar || 'OFF THE EAST COAST OF KAMCHATKA RUSSIA', tremor: new Date(t0 + mexe).toISOString(), pontos: b.pontos, url: 'https://www.tsunami.gov/' };
    ex.frentes = await frentesDe(ex).catch(() => []);
    return new Response(JSON.stringify({ tsunamis: [ex] }), { headers: head });
  }
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/tsunami?v=2');
  const salvo = await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && Date.now() - Date.parse(g.em) < 120e3) return new Response(JSON.stringify(g), { headers: head }); }
  const corpo = { em: new Date().toISOString(), tsunamis: await ativos().catch(() => []) };
  waitUntil(cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })));
  return new Response(JSON.stringify(corpo), { headers: head });
}
