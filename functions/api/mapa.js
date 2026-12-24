// Cloudflare Pages Function: /api/mapa
// Alertas com local (os mesmos de /api/urgente) e as áreas de risco para a página Mapa:
//   avisos do INMET em vigor (amarelo, laranja e vermelho, com o polígono oficial)
//   áreas dos eventos laranja e vermelho do GDACS (ciclones, enchentes, vulcões)
// Tudo grátis e sem chave. Guarda 10 minutos no cache.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const H = 3600e3;
const pega = (url) => fetch(url, { headers: UA, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 300 } })
  .then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); });
// arredonda coordenadas (3 casas, ~100 m) para a resposta ficar leve
const enxuga = (g) => JSON.parse(JSON.stringify(g, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

async function inmet() {
  const j = await pega('https://apiprevmet3.inmet.gov.br/avisos/ativos');
  const agora = Date.now();
  const hora = (s) => Date.parse(String(s).replace(' ', 'T') + ':00-03:00');
  const NIVEL = { 'Perigo Potencial': 1, Perigo: 2, 'Grande Perigo': 3 };
  return [...(j.hoje || []), ...(j.futuro || [])]
    .filter((a) => !a.encerrado && hora(a.fim) >= agora && hora(a.inicio) <= agora + 24 * H && a.poligono)
    .flatMap((a) => {
      try {
        return [{ type: 'Feature', geometry: enxuga(JSON.parse(a.poligono)), properties: {
          fonte: 'INMET', nivel: NIVEL[a.severidade] || 1, titulo: `${a.descricao} (${a.severidade})`,
          fenomeno: String(a.descricao || 'Aviso de tempo'), grau: String(a.severidade || ''),
          estados: ((l) => (l.length > 6 ? `${l.slice(0, 6).join(', ')} e mais ${l.length - 6}` : l.join(', ')))(String(a.estados || '').split(',').map((x) => x.trim()).filter(Boolean)),
          // início e fim em milissegundos: o mapa só mostra o aviso entre esses dois horários (pedido da equipe, 21/12)
          ini: hora(a.inicio), fim: hora(a.fim),
          texto: String(a.riscos || '').slice(0, 220), quando: `${String(a.inicio).slice(8, 10)}/${String(a.inicio).slice(5, 7)} às ${String(a.inicio).slice(11, 16)} até ${String(a.fim).slice(8, 10)}/${String(a.fim).slice(5, 7)} às ${String(a.fim).slice(11, 16)}`,
          url: 'https://avisos.inmet.gov.br/',
        } }];
      } catch { return []; }
    })
    .sort((x, y) => x.properties.nivel - y.properties.nivel);
}

async function gdacs(alertas) {
  const com = alertas.filter((a) => a.area && /^https:\/\/www\.gdacs\.org\//.test(a.area)).slice(0, 6);
  const res = await Promise.allSettled(com.map(async (a) => {
    const g = await pega(a.area);
    return (g.features || []).filter((f) => /Polygon/.test(f.geometry?.type || '')).map((f) => ({
      type: 'Feature', geometry: enxuga(f.geometry),
      properties: { fonte: 'GDACS', nivel: a.nivel === 'extremo' ? 3 : 2, titulo: a.texto, fenomeno: a.texto, grau: a.nivel === 'extremo' ? 'Alerta vermelho' : 'Alerta laranja', texto: '', quando: '', ini: 0, fim: 4e12, url: a.url },
    }));
  }));
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const chave = new Request(new URL('/api/mapa?v=5', request.url).toString());
  // o cache da Cloudflare às vezes devolve a cópia depois do prazo: confere a hora em que foi feita
  const salvo0 = await cache.match(chave);
  const salvo = salvo0 && Date.now() - Number(salvo0.headers.get('x-feito') || 0) < 600e3 ? salvo0 : null;
  // conferência rápida (?contar=1): quantas estradas têm o trecho desenhado
  if (new URL(request.url).searchParams.has('contar')) {
    const d = await fetch(new URL('/api/mapa', request.url)).then((r) => r.json()).catch(() => ({ pontos: [] }));
    const e = d.pontos.filter((x) => x.cat === 'estrada');
    const csvTxt = await fetch('https://docs.google.com/spreadsheets/d/1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4/export?format=csv&gid=0').then((r) => r.text()).catch(() => '');
    const amostra = csvTxt.split('\n').filter((l) => /BR-163|MS-386/.test(l)).slice(0, 2).map((l) => l.slice(0, 120));
    const u0 = await fetch(new URL('/api/urgente', request.url)).then((r) => r.json()).catch((e) => ({ erro: String(e) }));
    return new Response(JSON.stringify({ amostra, urgente: { atualizado: u0.atualizado, itens: (u0.itens || []).length, planilha: (u0.itens || []).filter((x) => String(x.id).startsWith('pl-')).length, falhas: u0.falhas, erro: u0.erro }, atualizado: d.atualizado, estradas: e.length, comTrecho: e.filter((x) => x.trecho).length, desenhadas: e.filter((x) => x.linha).map((x) => x.rod) }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  // alerta de exemplo com foto, só na prévia (?exemplo=foto): não usa nem grava o cache
  const demo = new URL(request.url).searchParams.get('exemplo') === 'foto' && /^previa\./.test(new URL(request.url).hostname);
  if (salvo && !demo) return salvo;
  const urg = await fetch(new URL(demo ? '/api/urgente?exemplo=foto' : '/api/urgente', request.url)).then((r) => r.json()).catch(() => ({ itens: [] }));
  const alertas = urg.itens || [];
  const [a, b] = await Promise.allSettled([inmet(), gdacs(alertas)]);
  const areas = [...(a.status === 'fulfilled' ? a.value : []), ...(b.status === 'fulfilled' ? b.value : [])];
  // No mapa (pedido da equipe, 21/12): aviso oficial que a própria fonte ainda mantém (INMET, ONU, tsunami) fica enquanto
  // ela não retirar; o resto (terremoto, alertas da equipe e da planilha) sai em no máximo 24 horas.
  const VIVOS = ['inmet', 'TC', 'FL', 'VO', 'tsunami'];
  const pontos = alertas.filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon))
    .filter((x) => VIVOS.includes(x.tipo) || (x.cat === 'estrada' && x.sit && x.sit !== 'liberada') || Date.now() - Date.parse(x.data) <= (x.horas || 24) * H)
    .map(({ area, ...x }) => x)
    // alerta com mais de um lugar: um ponto em cada lugar, com o nome daquele lugar
    .flatMap(({ locais, ...x }) => (locais || []).length > 1 ? locais.map((l, n) => ({ ...x, id: `${x.id}-${n}`, local: l.nome, lat: l.lat, lon: l.lon, aprox: l.aprox || '' })) : [x]);
  const resp = new Response(JSON.stringify({
    atualizado: new Date().toISOString(), pontos, areas: { type: 'FeatureCollection', features: areas },
    falhas: [a.status === 'rejected' && 'inmet', b.status === 'rejected' && 'gdacs'].filter(Boolean),
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600', 'x-feito': String(Date.now()) } });
  if (demo) resp.headers.set('Cache-Control', 'no-store'); else waitUntil(cache.put(chave, resp.clone()));
  return resp;
}
