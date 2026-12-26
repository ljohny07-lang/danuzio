// Cloudflare Pages Function: /api/aovivo?id=chave
// Câmeras e TVs ao vivo no Mapa (pedido da equipe, 25/12): acha o vídeo ao vivo de agora de um canal do YouTube da lista abaixo
// (o vídeo de uma transmissão 24 h muda de número quando ela reinicia). Só canais da lista; nada de endereço vindo de fora.
// Só é chamada quando a pessoa toca em Assistir; resposta guardada 20 min no servidor e 10 min no navegador.
export const CANAIS = {
  // câmeras
  santos: 'channel/UC-5CVLXN0tBhGsqv-DMcHuw', bnutv: 'channel/UCQnRFONVlt96xf5lYVr4Tzg',
  // TVs do Brasil
  cnnbrasil: 'channel/UCvdwhh_fDyWccR42-rReZLw', jovempan: 'channel/UCP391YRAjSOdM_bwievgaZA', recordnews: 'channel/UCuiLR4p6wQ3xLEm15pEn1Xw',
  tvbrasil: 'channel/UCSv9d0kQegylHWpP83jWSQg', tvsenado: '@tvsenado', tvcamara: '@camaradosdeputados',
  // mundo
  aljazeera: 'channel/UCNye-wNBqNL5ZzHSJj3l8Bg', dw: 'channel/UCknLrEdhRCp1aegoMqRaCZg', france24: 'channel/UCQfwfsi5VrQ8yKZ-UWmAEFg',
  skynews: 'channel/UCoMdktPbSTixAyNGwb-UYkQ', euronews: 'channel/UCSrZ3UV4jOidv8ppoVuvW9Q', nhk: 'channel/UCSPEjw8F2nQDtmUKPFNF7_A',
  // América Latina
  livenowfox: '@livenowfox',
  ntn24: 'channel/UCEJs1fTF3KszRJGxJY14VrA', france24es: 'channel/UCUdOoVWuWmgo1wByzcsyKDQ', dwes: 'channel/UCT4Jg8h03dD0iN3Pb5L0PMA',
};

// lê a página "/live" do canal: número do vídeo, se está ao vivo e se o canal deixa passar em outros sites
export function analisa(html) {
  const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/) || html.match(/"currentVideoEndpoint":\{.{0,400}?"url":"\/watch\?v=([\w-]{11})/) || html.match(/"videoDetails":\{"videoId":"([\w-]{11})"/)
    || html.match(/<meta itemprop="identifier" content="([\w-]{11})">/);
  if (!m) return { video: null, aoVivo: false, incorpora: false };
  return { video: m[1], aoVivo: /"isLiveNow":true|"isLive":true/.test(html), incorpora: !/"playableInEmbed":false/.test(html) };
}

export async function onRequestGet({ request, waitUntil }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const caminho = Object.prototype.hasOwnProperty.call(CANAIS, id) ? CANAIS[id] : null;
  if (!caminho) return resp({ erro: 'canal fora da lista' }, 404);
  const dbg = new URL(request.url).hostname.startsWith('previa.') && new URL(request.url).searchParams.get('debug') === '1';
  const cache = caches.default, chave = new Request(`https://danuzio.pages.dev/api/aovivo?id=${id}&v=1`);
  const salvo = !dbg && (await cache.match(chave));
  if (salvo) return resp(await salvo.json());
  let corpo = { id, video: null, aoVivo: false, incorpora: false, link: `https://www.youtube.com/${caminho}/live` };
  try {
    const r = await fetch(`https://www.youtube.com/${caminho}/live`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      'Accept-Language': 'pt-BR,pt;q=0.9', Cookie: 'CONSENT=YES+cb; SOCS=CAI' }, signal: AbortSignal.timeout(8000) });
    const html = r.ok ? await r.text() : '';
    if (r.ok) corpo = { ...corpo, ...analisa(html) };
    if (dbg) return resp({ ...corpo, status: r.status, url: r.url, tam: html.length, canonical: (html.match(/<link rel="canonical"[^>]*>/) || [''])[0], titulo: (html.match(/<title>[^<]*<\/title>/) || [''])[0], vd: (html.match(/"videoDetails":\{[^}]{0,120}/) || [''])[0], live: (html.match(/"isLive(Now)?":(true|false)/g) || []).slice(0, 4), emb: (html.match(/"playableInEmbed":(true|false)/) || [''])[0],
      ids: [...new Set((html.match(/"videoId":"[\w-]{11}"/g) || []).map((x) => x.slice(11, 22)))].slice(0, 6), cve: (html.match(/"currentVideoEndpoint":.{0,160}/) || [''])[0], og: (html.match(/<meta property="og:url"[^>]*>/) || [''])[0] });
  } catch {}
  waitUntil(cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'Cache-Control': `public, max-age=${corpo.video ? 1200 : 300}` } })));
  return resp(corpo);
}
const resp = (c, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=600' } });
