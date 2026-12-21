// Cloudflare Pages Function: /api/conflitos
// Conflitos armados do UCDP (Universidade de Uppsala), dados CC BY 4.0, grátis.
// Só funciona depois que a chave grátis do UCDP for posta no Cloudflare como UCDP_TOKEN (a equipe põe direto no painel).
// O UCDP solta os eventos mês a mês, com até um mês de atraso: o mapa mostra o mês mais recente publicado.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const TIPO = { 1: 'Conflito entre Estado e grupo armado', 2: 'Conflito entre grupos armados', 3: 'Violência contra civis' };

export async function onRequestGet({ request, env, waitUntil }) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
  if (!env.UCDP_TOKEN) return json({ ativo: false, pontos: [] });
  const cache = caches.default;
  const chave = new Request(new URL('/api/conflitos', request.url).toString());
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  // versões mensais: 26.0.11 (novembro de 2026), 26.0.10 (outubro)... tenta a mais nova primeiro
  const agora = new Date(), versoes = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, 1));
    versoes.push(`${String(d.getUTCFullYear()).slice(2)}.0.${d.getUTCMonth() + 1}`);
  }
  if (env.UCDP_VERSAO) versoes.unshift(env.UCDP_VERSAO);
  const head = { ...UA, 'x-ucdp-access-token': env.UCDP_TOKEN };
  for (const v of versoes) {
    try {
      const pontos = [];
      let pagina = 0, total = 1;
      while (pagina < total && pagina < 6) {
        const r = await fetch(`https://ucdpapi.pcr.uu.se/api/gedevents/${v}?pagesize=1000&page=${pagina}`, { headers: head, signal: AbortSignal.timeout(9000) });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        total = j.TotalPages || 0;
        for (const e of j.Result || []) {
          const mortos = e.best ?? e.best_est ?? 0;
          if (!(mortos >= 1) || !Number.isFinite(e.latitude) || !Number.isFinite(e.longitude)) continue;
          pontos.push({ lat: +(+e.latitude).toFixed(3), lon: +(+e.longitude).toFixed(3), mortos, tipo: TIPO[e.type_of_violence] || 'Conflito armado',
            lado: [e.side_a, e.side_b].filter(Boolean).join(' x '), lugar: [e.where_coordinates || e.adm_1, e.country].filter(Boolean).join(', '),
            t: (e.date_end || e.date_start || '').slice(0, 10) });
        }
        pagina++;
      }
      if (!total) continue;
      const resp = json({ ativo: true, versao: v, pontos });
      waitUntil(cache.put(chave, new Response(resp.clone().body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=43200' } })));
      return resp;
    } catch {}
  }
  return json({ ativo: true, pontos: [], falha: true });
}
