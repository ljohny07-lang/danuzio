// Cloudflare Pages Function: /api/gdelt
// Fatos do mundo pelo GDELT (27/12, equipe: notícias do mundo a cada 15 min, marcadas "não confirmado"). O GDELT lê
// notícias do mundo todo e publica a cada 15 min uma tabela de fatos com lugar e link da notícia (dados abertos, grátis,
// com crédito ao GDELT Project). Aqui entram só ataques, combates, violência em massa e protestos com bastante cobertura,
// com lugar no nível de cidade (sem ponto no meio do país), sem link de site brasileiro. Fica 1 hora no Mapa.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const VALE = 60 * 6e4;
const CHAVE = new Request('https://danuzio.pages.dev/api/gdelt?lista=1');
// código CAMEO do fato -> nome em português (o mais específico primeiro)
const NOMES = [[/^1831|^1832|^1833|^1834/, 'Atentado suicida'], [/^183/, 'Atentado a bomba'], [/^186/, 'Assassinato'], [/^180|^181|^182/, 'Agressão'],
  [/^195/, 'Ataque aéreo'], [/^194/, 'Combate com armas'], [/^19/, 'Confronto armado'], [/^20/, 'Violência em massa'], [/^145/, 'Protesto violento'], [/^14/, 'Protesto']];
const nome = (cod) => (NOMES.find(([re]) => re.test(cod)) || [])[1];

async function descompacta(buf) {
  const v = new DataView(buf);
  let fim = buf.byteLength - 22; while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('zip sem fim');
  const cd = v.getUint32(fim + 16, true); if (v.getUint32(cd, true) !== 0x02014b50) throw new Error('zip sem índice');
  const metodo = v.getUint16(cd + 10, true), tam = v.getUint32(cd + 20, true), loc = v.getUint32(cd + 42, true);
  const ini = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true);
  const dados = new Uint8Array(buf, ini, tam);
  if (metodo === 0) return new TextDecoder().decode(dados);
  return await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}

export function fatos(tsv, agora = Date.now()) {
  const out = [], vistos = new Set();
  for (const l of tsv.split('\n')) {
    const c = l.split('\t'); if (c.length < 61) continue;
    const cod = c[26], rotulo = nome(cod); if (!rotulo) continue;
    if (!['3', '4'].includes(c[51])) continue; // só cidade (1 = país, 2 = estado: ponto impreciso)
    const lat = +c[56], lon = +c[57]; if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) continue;
    const art = +c[33] || 0, fontes = +c[32] || 0, protesto = /^14/.test(cod);
    // 28/12: o GDELT classifica por máquina e erra (ex.: 'confronto' em matéria de escritório de advocacia); só entra com muitas
    // notícias de vários sites sobre o mesmo fato
    if (art < (protesto ? 15 : 8) || fontes < 3) continue;
    const url = c[60].trim(); let host = ''; try { host = new URL(url).hostname; } catch { continue; }
    if (!url.startsWith('http') || /\.br$/i.test(host)) continue;
    const k = `${lat.toFixed(1)}|${lon.toFixed(1)}|${rotulo}`; if (vistos.has(k)) continue; vistos.add(k);
    const d = c[59]; const t = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +d.slice(8, 10), +d.slice(10, 12));
    const lugar = c[52].split(',').map((x) => x.trim()).filter(Boolean); const local = lugar[0] || ''; // só a cidade: o nome do país vem em inglês na fonte
    out.push({ id: 'gd-' + c[0], tipo: 'gdelt', nivel: 'alerta', data: new Date(Number.isFinite(t) ? t : agora).toISOString(), horas: 1, texto: `${rotulo} em ${local}`,
      local, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, cat: protesto ? 'protesto' : 'guerra', art, fonte: 'GDELT · não confirmado', url, gdelt: true });
  }
  return out.sort((a, b) => b.art - a.art).slice(0, 40);
}

export async function onRequestGet({ waitUntil }) {
  const cache = caches.default, agora = Date.now();
  const salvo = await cache.match(CHAVE); let g = salvo ? await salvo.json().catch(() => null) : null;
  if (!g || g.ate < agora) {
    try {
      const ult = await fetch('https://data.gdeltproject.org/gdeltv2/lastupdate.txt', { headers: UA, signal: AbortSignal.timeout(8000) }).then((r) => r.text());
      const u = (ult.match(/https?:\/\/data\.gdeltproject\.org\/gdeltv2\/\d{14}\.export\.CSV\.zip/) || [])[0];
      if (u && u.replace('http:', 'https:') !== g?.arquivo) {
        const buf = await fetch(u.replace('http:', 'https:'), { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
        const novos = fatos(await descompacta(buf), agora);
        const velhos = (g?.pontos || []).filter((p) => Date.parse(p.data) > agora - VALE && !novos.some((n) => n.texto === p.texto));
        g = { arquivo: u.replace('http:', 'https:'), pontos: [...novos, ...velhos].slice(0, 80) };
      }
      g = { ...(g || { pontos: [] }), ate: agora + 5 * 6e4 };
      waitUntil(cache.put(CHAVE, new Response(JSON.stringify(g), { headers: { 'Cache-Control': 'public, max-age=7200' } })));
    } catch (e) { g = { ...(g || { pontos: [] }), falha: String(e?.message || e).slice(0, 80) }; }
  }
  const pontos = (g.pontos || []).filter((p) => Date.parse(p.data) > agora - VALE);
  return new Response(JSON.stringify({ pontos, fonte: 'GDELT Project', fonteUrl: 'https://www.gdeltproject.org/', ...(g.falha ? { falha: g.falha } : {}) }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120' } });
}
