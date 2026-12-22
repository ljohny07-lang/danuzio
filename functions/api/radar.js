// Radar de chuva da FAB (REDEMET/DECEA), produto MaxCAPPI (400 km de raio por radar), a imagem mais recente de cada radar.
// Precisa da chave da API-REDEMET (cadastro grátis em api-redemet.decea.mil.br/cadastro-api), guardada no Cloudflare
// como REDEMET_KEY. Sem a chave, responde { ativo: false } e o botão do radar fica escondido no mapa.
// As imagens passam por aqui (?img=) para o mapa poder desenhá-las (o servidor da FAB não libera CORS).
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(decea\.mil\.br|decea\.gov\.br|aer\.mil\.br)\//i;

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const img = url.searchParams.get('img');
  if (img) {
    if (!HOSTS.test(img)) return new Response('', { status: 400 });
    const r = await fetch(img, { cf: { cacheTtl: 600, cacheEverything: true } }).catch(() => null);
    if (!r || !r.ok) return new Response('', { status: 502 });
    return new Response(r.body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'image/png', 'Cache-Control': 'public, max-age=600' } });
  }
  const json = (o, s = 300) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${s}` } });
  if (!env.REDEMET_KEY) return json({ ativo: false }, 600);

  const cache = caches.default;
  const chave = new Request(new URL('/api/radar?v=1', request.url).toString());
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  const pega = async (d) => {
    const u = `https://api-redemet.decea.mil.br/produtos/radar/maxcappi?api_key=${encodeURIComponent(env.REDEMET_KEY)}${d ? `&data=${d}` : ''}`;
    const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error('REDEMET ' + r.status);
    return r.json();
  };
  let j;
  try {
    j = await pega('');
    // na virada da hora a hora atual pode vir vazia: tenta a hora anterior
    const tem = (x) => (x?.data?.radar || []).flat().some((r) => r && r.path);
    if (!tem(j)) {
      const d = new Date(Date.now() - 36e5);
      j = await pega(`${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`);
    }
  } catch (e) {
    return json({ ativo: true, erro: String(e.message || e), radares: [] }, 120);
  }
  const quadros = j?.data?.radar || [];
  const ultimo = quadros[quadros.length - 1] || [];
  const radares = ultimo.filter((r) => r && r.path).map((r) => ({
    nome: String(r.nome || '').replace(/^Radar\s*-\s*/, ''),
    img: '/api/radar?img=' + encodeURIComponent(r.path),
    hora: r.data || null,
    // cantos da imagem: noroeste, nordeste, sudeste, sudoeste
    cantos: [[+r.lon_min, +r.lat_max], [+r.lon_max, +r.lat_max], [+r.lon_max, +r.lat_min], [+r.lon_min, +r.lat_min]],
  })).filter((r) => r.cantos.flat().every(Number.isFinite));
  const resp = json({ ativo: true, fonte: 'REDEMET (DECEA, Força Aérea Brasileira)', atualizado: new Date().toISOString(), radares }, 300);
  waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
