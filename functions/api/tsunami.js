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
  return [...porLugar.values()];
}

export async function onRequestGet({ request, waitUntil }) {
  const u = new URL(request.url);
  const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (u.searchParams.has('exemplo') && u.hostname.startsWith('previa.')) {
    const txt = await pega('https://www.tsunami.gov/events/PHEB/2025/07/29/25210002/2/WEPA40/WEPA40.txt').catch(() => '');
    const b = leBoletim(txt);
    // as horas são trazidas para hoje: o tremor foi há 40 minutos, para a animação mostrar a onda chegando
    const t0 = Date.parse(b.tremor || '2025-07-29T23:25:00Z'), mexe = Date.now() - 40 * 6e4 - t0;
    b.pontos = b.pontos.map((p) => ({ ...p, chega: new Date(Date.parse(p.chega) + mexe).toISOString() }));
    return new Response(JSON.stringify({ tsunamis: [{ centro: 'PTWC', nivel: 'ameaca', titulo: 'EXEMPLO: boletim real de Kamchatka (30/07/2025), horas trazidas para hoje', exemplo: true,
      atualizado: new Date().toISOString(), lat: b.lat ?? 52.2, lon: b.lon ?? 160, mag: b.mag, lugar: b.lugar || 'OFF THE EAST COAST OF KAMCHATKA RUSSIA', tremor: new Date(t0 + mexe).toISOString(), pontos: b.pontos, url: 'https://www.tsunami.gov/' }] }), { headers: head });
  }
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/tsunami?v=1');
  const salvo = await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && Date.now() - Date.parse(g.em) < 120e3) return new Response(JSON.stringify(g), { headers: head }); }
  const corpo = { em: new Date().toISOString(), tsunamis: await ativos().catch(() => []) };
  waitUntil(cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })));
  return new Response(JSON.stringify(corpo), { headers: head });
}
