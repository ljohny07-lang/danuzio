// Cloudflare Pages Function: /api/tiroteios
// Tiroteios do Instituto Fogo Cruzado (RJ, PE, BA e PA), uso livre com crédito. A API pede cadastro aprovado:
// a equipe põe o e-mail e a senha da conta da API no Cloudflare como FOGO_CRUZADO_EMAIL e FOGO_CRUZADO_SENHA.
// O login devolve um token que vale 1 hora; o site guarda os pontos por 15 minutos.
const API = 'https://api-service.fogocruzado.org.br/api/v2';
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900' } });
const dia = (d) => d.toISOString().slice(0, 10);

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.FOGO_CRUZADO_EMAIL || !env.FOGO_CRUZADO_SENHA) return json({ ativo: false, pontos: [] });
  const chave = new Request(new URL('/api/tiroteios?v=1', request.url).toString());
  const salvo = await caches.default.match(chave);
  if (salvo) return salvo;
  try {
    const login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: env.FOGO_CRUZADO_EMAIL, password: env.FOGO_CRUZADO_SENHA }), signal: AbortSignal.timeout(9000) }).then((r) => r.json());
    const token = login?.data?.accessToken;
    if (!token) return json({ ativo: true, pontos: [], falha: 'login' }, 502);
    const head = { Authorization: `Bearer ${token}` };
    const estados = await fetch(`${API}/states`, { headers: head }).then((r) => r.json()).then((j) => j.data || j || []).catch(() => []);
    const hoje = new Date(), inicio = new Date(Date.now() - 30 * 864e5);
    const pontos = [];
    for (const e of estados) {
      for (let pagina = 1; pagina <= 5; pagina++) {
        const j = await fetch(`${API}/occurrences?idState=${encodeURIComponent(e.id)}&initialdate=${dia(inicio)}&finaldate=${dia(hoje)}&take=1000&page=${pagina}&order=DESC`,
          { headers: head, signal: AbortSignal.timeout(9000) }).then((r) => r.json());
        const lista = j.data || [];
        for (const o of lista) {
          const lat = parseFloat(o.latitude), lon = parseFloat(o.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          const v = o.victims || [];
          pontos.push({ lat: +lat.toFixed(4), lon: +lon.toFixed(4), t: o.date,
            mortos: v.filter((x) => /mort|dead/i.test(x.situation || '')).length, feridos: v.filter((x) => /ferid|wound/i.test(x.situation || '')).length,
            lugar: [o.neighborhood?.name, o.city?.name, e.name].filter(Boolean).join(', '), policia: !!(o.policeAction || o.agentPresence) });
        }
        if (!j.pageMeta?.hasNextPage) break;
      }
    }
    const r = json({ ativo: true, pontos, atualizado: new Date().toISOString() });
    waitUntil(caches.default.put(chave, r.clone()));
    return r;
  } catch (e) {
    return json({ ativo: true, pontos: [], falha: String(e).slice(0, 120) }, 502);
  }
}
