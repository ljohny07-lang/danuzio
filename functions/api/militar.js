// Cloudflare Pages Function: /api/militar
// Camada "Militar" da página Mapa (pedido da equipe, 22/12): aviões de registro militar que estão no ar
// e transmitindo posição, pelo adsb.lol (dados abertos ODbL 1.0, com crédito). Avião com o sinal desligado não aparece.
// O adsb.lol libera 500 consultas por dia por IP sem chave: aqui é 1 consulta a cada 5 minutos no máximo,
// e só quando alguém liga a camada. Se ele recusar (429) ou cair, devolve a última lista boa, com a hora dela.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const CINCO = 300;

// faixas de endereço ICAO (Anexo 10 da OACI): o país onde o avião é registrado
const FAIXAS = [
  ['A00000', 'AFFFFF', 'EUA'], ['E40000', 'E7FFFF', 'Brasil'], ['400000', '43FFFF', 'Reino Unido'], ['380000', '3BFFFF', 'França'],
  ['3C0000', '3FFFFF', 'Alemanha'], ['300000', '33FFFF', 'Itália'], ['340000', '37FFFF', 'Espanha'], ['100000', '1FFFFF', 'Rússia'],
  ['780000', '7BFFFF', 'China'], ['840000', '87FFFF', 'Japão'], ['C00000', 'C3FFFF', 'Canadá'], ['7C0000', '7FFFFF', 'Austrália'],
  ['800000', '83FFFF', 'Índia'], ['738000', '73FFFF', 'Israel'], ['4B8000', '4BFFFF', 'Turquia'], ['480000', '487FFF', 'Holanda'],
  ['448000', '44FFFF', 'Bélgica'], ['488000', '48FFFF', 'Polônia'], ['4A8000', '4AFFFF', 'Suécia'], ['478000', '47FFFF', 'Noruega'],
  ['458000', '45FFFF', 'Dinamarca'], ['468000', '46FFFF', 'Grécia'], ['4B0000', '4B7FFF', 'Suíça'], ['440000', '447FFF', 'Áustria'],
  ['508000', '50FFFF', 'Ucrânia'], ['E00000', 'E3FFFF', 'Argentina'], ['E80000', 'E80FFF', 'Chile'], ['0AC000', '0ACFFF', 'Colômbia'],
  ['0D8000', '0DFFFF', 'Venezuela'], ['0D0000', '0D7FFF', 'México'], ['0B0000', '0B0FFF', 'Cuba'], ['710000', '717FFF', 'Arábia Saudita'],
  ['896000', '896FFF', 'Emirados Árabes'], ['730000', '737FFF', 'Irã'], ['718000', '71FFFF', 'Coreia do Sul'], ['899000', '8993FF', 'Taiwan'],
  ['490000', '497FFF', 'Portugal'], ['460000', '467FFF', 'Finlândia'], ['498000', '49FFFF', 'República Tcheca'], ['470000', '477FFF', 'Hungria'],
  ['4A0000', '4A7FFF', 'Romênia'], ['4CA000', '4CAFFF', 'Irlanda'], ['C80000', 'C87FFF', 'Nova Zelândia'], ['008000', '00FFFF', 'África do Sul'],
  ['010000', '017FFF', 'Egito'], ['760000', '767FFF', 'Paquistão'], ['06A000', '06A3FF', 'Catar'], ['706000', '706FFF', 'Kuwait'],
  ['E84000', 'E84FFF', 'Peru'], ['E90000', 'E90FFF', 'Uruguai'], ['E88000', 'E88FFF', 'Paraguai'], ['E94000', 'E94FFF', 'Bolívia'],
  ['4D0000', '4D03FF', 'Luxemburgo (aviões da OTAN)'],
].map(([a, b, p]) => [parseInt(a, 16), parseInt(b, 16), p]);
const pais = (hex) => {
  if (String(hex || '').startsWith('~')) return ''; // endereço provisório, não diz o país
  const n = parseInt(String(hex), 16);
  if (!Number.isFinite(n)) return '';
  for (const [a, b, p] of FAIXAS) if (n >= a && n <= b) return p;
  return '';
};

function enxuga(j, agoraMs) {
  // o adsb.lol manda "now" em milissegundos (a versão antiga mandava em segundos)
  const base = Number.isFinite(j?.now) ? (j.now < 1e12 ? j.now * 1000 : j.now) : agoraMs;
  const out = [];
  for (const a of j?.ac || []) {
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon)) continue;
    if (a.alt_baro === 'ground' || (a.seen_pos ?? 0) > 600) continue; // só quem está no ar, com posição dos últimos 10 min
    out.push({
      lat: +a.lat.toFixed(3), lon: +a.lon.toFixed(3), voo: (a.flight || '').trim(), reg: a.r || '', tipo: a.t || '', desc: a.desc || '',
      dono: a.ownOp || '', pais: pais(a.hex), alt: typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null,
      vel: a.gs ? Math.round(a.gs * 1.852) : null, rumo: Number.isFinite(a.track) ? Math.round(a.track) : null,
      t: new Date(base - (a.seen_pos ?? 0) * 1000).toISOString(),
    });
  }
  return out;
}

const responde = (corpo, segundos) => new Response(JSON.stringify(corpo), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${segundos}` },
});

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request(new URL('/api/militar?v=1', request.url).toString());
  const reserva = new Request(new URL('/api/militar?reserva=1', request.url).toString());
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  try {
    const r = await fetch('https://api.adsb.lol/v2/mil', { headers: UA, signal: AbortSignal.timeout(12000), cf: { cacheTtl: CINCO } });
    if (!r.ok) {
      const espera = Math.min(Math.max(parseInt(r.headers.get('Retry-After') || '', 10) || CINCO, 60), 3600);
      throw Object.assign(new Error(`adsb.lol respondeu ${r.status}`), { espera });
    }
    const avioes = enxuga(await r.json(), Date.now());
    const corpo = { atualizado: new Date().toISOString(), avioes, fonte: 'adsb.lol (ODbL 1.0)' };
    const resp = responde(corpo, CINCO);
    waitUntil(Promise.all([cache.put(chave, resp.clone()), cache.put(reserva, responde(corpo, 6 * 3600))]));
    return resp;
  } catch (e) {
    const velha = await cache.match(reserva);
    const corpo = velha ? await velha.json() : { atualizado: null, avioes: [] };
    corpo.falha = String(e?.message || e).slice(0, 120);
    const resp = responde(corpo, e?.espera || 120);
    waitUntil(cache.put(chave, resp.clone()));
    return resp;
  }
}
