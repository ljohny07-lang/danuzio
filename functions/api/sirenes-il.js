// Cloudflare Pages Function: /api/sirenes-il
// Sirenes e alertas de Israel (pedido do Gerson, 02/01/2027), lidos do canal público oficial do Comando da Frente Interna
// no Telegram (t.me/s/PikudHaOref_all). Sem IA: o site lê o texto e a tabela fixa dá nome e local (src/lib/israel-cidades.json,
// do pacote pikud-haoref-api, licença Apache-2.0). 1 leitura por minuto no site inteiro, só com a camada ligada.
// Fica fora: exercício (תרגיל), aviso sem lugar e o que a própria fonte encerrou ("o evento terminou", "afastado o risco").
import TAB from '../../src/lib/israel-cidades.json';

const CANAL = 'https://t.me/s/PikudHaOref_all';
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const TIPOS = [
  ['ירי רקטות', 'Foguetes e mísseis'], ['כלי טיס עוין', 'Drone ou aeronave hostil'], ['חדירת מחבלים', 'Infiltração de terroristas'],
  ['רעידת אדמה', 'Terremoto'], ['צונאמי', 'Tsunami'], ['חומרים מסוכנים', 'Vazamento de material perigoso'], ['רדיולוגי', 'Evento radiológico'],
  ['בדקות הקרובות', 'Aviso prévio: alertas nos próximos minutos'], ['התרעה מקדימה', 'Aviso prévio: alertas nos próximos minutos'],
];
const FIM = /האירוע הסתיים|הוסר החשש|יכולים לצאת|סיום אירוע/;
const ent = (s) => s.replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

// linha de região: "אזור " + nome de região conhecido (a cidade Azor, "אזור", e "אזור תעשייה ..." não contam)
const eZona = (l) => l.startsWith('אזור ') && !!TAB.z[l.slice(5).trim()];

export function lerCanal(html) {
  const msgs = [];
  for (const bloco of String(html).split('data-post="PikudHaOref_all/').slice(1)) {
    const id = parseInt(bloco, 10);
    const t = bloco.match(/<time[^>]*datetime="([^"]+)"/);
    const m = bloco.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/);
    if (!id || !t || !m) continue;
    const texto = ent(m[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
    const linhas = texto.split('\n').map((l) => l.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu, '').trim());
    const titulo = linhas.find(Boolean) || '';
    const lugares = [];
    for (let i = 0; i < linhas.length; i++) {
      if (!eZona(linhas[i])) continue;
      const zona = linhas[i].slice(5).trim();
      for (let k = i + 1; k < linhas.length && linhas[k] && !eZona(linhas[k]) && !linhas[k].startsWith('היכנסו'); k++) {
        // nomes separados por vírgula e espaço ("אשדוד - א,ב,ד,ה" é um nome só); tira o tempo para abrigo, como "(דקה וחצי)"
        for (const p of linhas[k].replace(/\(\s*[^()]*(?:שניות|דקה|דקות|מיידי)[^()]*\)/g, '').split(/,\s+/)) { const n = p.trim(); if (n) lugares.push([n, zona]); }
      }
    }
    msgs.push({ id, quando: Date.parse(t[1]), titulo, texto, lugares });
  }
  return msgs.sort((a, b) => a.id - b.id);
}

export function ativos(msgs, agora = Date.now()) {
  const por = new Map();
  for (const m of msgs) {
    if (!(m.quando > 0) || agora - m.quando > 2 * 36e5) continue;
    if (/תרגיל/.test(m.texto)) continue;
    if (/עדכון/.test(m.titulo) || FIM.test(m.texto)) { if (FIM.test(m.texto)) for (const [n] of m.lugares) por.delete(n); continue; }
    const tipo = TIPOS.find(([k]) => m.texto.includes(k));
    if (!tipo || !m.lugares.length) continue;
    const previo = tipo[1].startsWith('Aviso prévio'), dura = previo ? 20 : /Foguetes|Terremoto/.test(tipo[1]) ? 30 : 60;
    if (agora - m.quando > dura * 6e4) continue;
    for (const [n, zona] of m.lugares) por.set(n, { zona, nivel: previo ? 'amarelo' : 'vermelho', tipo: tipo[1], quando: m.quando, id: m.id });
  }
  // um ponto por região do Comando (menos texto no mapa): centro das cidades com alerta, nível mais alto, hora do primeiro toque
  const reg = new Map();
  for (const [n, a] of por) {
    const c = TAB.c[n], z = TAB.z[a.zona], p = c || z; if (!p) continue;
    const g = reg.get(a.zona) || { nome: z ? z[0] : a.zona, lat: 0, lon: 0, k: 0, nivel: 'amarelo', tipos: new Set(), desde: a.quando, id: a.id, cidades: [] };
    g.lat += p[1]; g.lon += p[2]; g.k++; g.tipos.add(a.tipo); g.cidades.push(c ? c[0] : n);
    if (a.nivel === 'vermelho') g.nivel = 'vermelho';
    g.desde = Math.min(g.desde, a.quando); if (a.id > g.id) g.id = a.id;
    reg.set(a.zona, g);
  }
  return [...reg.values()].map((g) => ({ nome: g.nome, lat: +(g.lat / g.k).toFixed(4), lon: +(g.lon / g.k).toFixed(4), nivel: g.nivel, tipo: [...g.tipos].join(' · '),
    locais: g.k, cidades: g.cidades.slice(0, 8), desde: new Date(g.desde).toISOString(), link: `https://t.me/PikudHaOref_all/${g.id}` }));
}

export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url), head = { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=30' }, agora = Date.now();
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/sirenes-il?v=1'), UM = 60e3;
  const teste = u.searchParams.has('teste');
  if (!teste) { const salvo = await cache.match(chave); if (salvo) { const g = await salvo.json().catch(() => null); if (g && agora - Date.parse(g.lido) < UM) return new Response(JSON.stringify(g), { headers: head }); } }
  try {
    const r = await fetch(CANAL, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const msgs = lerCanal(await r.text());
    if (!msgs.length) throw new Error('canal sem mensagens legíveis');
    const corpo = { lido: new Date().toISOString(), pais: 'Israel', fonte: 'Comando da Frente Interna de Israel (canal oficial no Telegram)', fonteUrl: 'https://t.me/PikudHaOref_all', regioes: ativos(msgs, agora) };
    if (teste) corpo.teste = { mensagens: msgs.length, ultima: new Date(msgs[msgs.length - 1].quando).toISOString(), titulo: msgs[msgs.length - 1].titulo };
    waitUntil(cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'Cache-Control': 'public, max-age=60' } })));
    return new Response(JSON.stringify(corpo), { headers: head });
  } catch (e) {
    return new Response(JSON.stringify({ lido: null, pais: 'Israel', falha: String(e?.message || e).slice(0, 60), regioes: [] }), { headers: head });
  }
}
