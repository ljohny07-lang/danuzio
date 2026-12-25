// Cloudflare Pages Function: /api/sirenes
// Sirenes de alerta aéreo da Ucrânia em tempo real (pedido da equipe, 25/12), pela API do alerts.in.ua.
// Regras deles: token pessoal (variável ALERTS_UA_TOKEN no Cloudflare, pedido grátis em https://alerts.in.ua/api-request),
// no máximo 8 a 10 consultas por minuto por IP e, em site público, o visitante nunca consulta a API direto: passa por aqui.
// Aqui é 1 consulta a cada 3 min no site inteiro (KV LEITURAS). Fica de fora o que não é sirene tocando agora: alertas fixos que duram
// desde 2022 (Crimeia e Luhansk), registro com mais de 14 dias e o que não é área da Ucrânia.
// Israel: o Comando da Frente Interna não tem acesso oficial aberto e bloqueia quem está fora de Israel; não entra.
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
// centro aproximado de cada oblast (capital), para o ponto do mapa
export const OBLASTS = {
  'Вінницька область': ['Vinnytsia', 49.23, 28.47], 'Волинська область': ['Volyn', 50.75, 25.34], 'Дніпропетровська область': ['Dnipropetrovsk', 48.46, 35.05],
  'Донецька область': ['Donetsk', 48.0, 37.8], 'Житомирська область': ['Zhytomyr', 50.25, 28.66], 'Закарпатська область': ['Zakarpattia', 48.62, 22.29],
  'Запорізька область': ['Zaporizhzhia', 47.84, 35.14], 'Івано-Франківська область': ['Ivano-Frankivsk', 48.92, 24.71], 'Київська область': ['Kyiv (região)', 50.3, 30.6],
  'Кіровоградська область': ['Kirovohrad', 48.51, 32.26], 'Луганська область': ['Luhansk', 48.57, 39.31], 'Львівська область': ['Lviv', 49.84, 24.03],
  'Миколаївська область': ['Mykolaiv', 46.97, 31.99], 'Одеська область': ['Odesa', 46.48, 30.72], 'Полтавська область': ['Poltava', 49.59, 34.55],
  'Рівненська область': ['Rivne', 50.62, 26.25], 'Сумська область': ['Sumy', 50.91, 34.8], 'Тернопільська область': ['Ternopil', 49.55, 25.59],
  'Харківська область': ['Kharkiv', 49.99, 36.23], 'Херсонська область': ['Kherson', 46.64, 32.62], 'Хмельницька область': ['Khmelnytskyi', 49.42, 26.99],
  'Черкаська область': ['Cherkasy', 49.44, 32.06], 'Чернівецька область': ['Chernivtsi', 48.29, 25.94], 'Чернігівська область': ['Chernihiv', 51.5, 31.29],
  'м. Київ': ['Kiev (cidade)', 50.45, 30.52], 'Автономна Республіка Крим': ['Crimeia', 44.95, 34.1],
};
const FIXOS = new Set(['Автономна Республіка Крим', 'Луганська область']);
const DIAS14 = 14 * 864e5;

export function agrupa(alertas, agora = Date.now()) {
  const por = new Map();
  for (const a of alertas || []) {
    const ob = a.location_oblast || a.location_title, t = Date.parse(a.started_at);
    if (!OBLASTS[ob] || !(t > 0) || agora - t > DIAS14) continue;
    if (FIXOS.has(ob) && agora - t > 2 * 864e5) continue; // alerta nominal que nunca termina
    if (a.alert_type && a.alert_type !== 'air_raid') continue;
    const g = por.get(ob) || { ob, desde: t, nivel: 'yellow', partes: 0 };
    g.desde = Math.min(g.desde, t); g.partes++;
    if (a.alert_level !== 'yellow') g.nivel = 'red';
    por.set(ob, g);
  }
  return [...por.values()].map((g) => { const [nome, lat, lon] = OBLASTS[g.ob]; return { nome, lat, lon, nivel: g.nivel === 'red' ? 'vermelho' : 'amarelo', desde: new Date(g.desde).toISOString(), toda: g.partes === 1 }; });
}

export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url), head = { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=60' };
  const agora = Date.now();
  if (u.searchParams.has('exemplo') && u.hostname.startsWith('previa.')) {
    const h = (m) => new Date(agora - m * 6e4).toISOString();
    return new Response(JSON.stringify({ lido: new Date().toISOString(), exemplo: true, pais: 'Ucrânia', regioes: [
      { nome: 'Kharkiv', lat: 49.99, lon: 36.23, nivel: 'vermelho', desde: h(12), toda: true }, { nome: 'Sumy', lat: 50.91, lon: 34.8, nivel: 'vermelho', desde: h(31), toda: true },
      { nome: 'Kiev (cidade)', lat: 50.45, lon: 30.52, nivel: 'amarelo', desde: h(4), toda: true }] }), { headers: head });
  }
  const token = env?.ALERTS_UA_TOKEN;
  if (!token) return new Response(JSON.stringify({ lido: null, semChave: true, regioes: [] }), { headers: head });
  // 1 leitura a cada 3 min no site inteiro (25/12, como declarado à alerts.in.ua): a última leitura fica no KV LEITURAS,
  // dividida por todos os data centers, e numa cópia local de cada um. Só há leitura enquanto alguém está com a camada ligada.
  const cache = caches.default, chave = new Request('https://danuzio.pages.dev/api/sirenes?v=2'), TRES = 180e3;
  const salvo = await cache.match(chave);
  if (salvo) { const g = await salvo.json().catch(() => null); if (g && agora - Date.parse(g.lido) < TRES) return new Response(JSON.stringify(g), { headers: head }); }
  let kv = null;
  if (env?.LEITURAS) try { kv = await env.LEITURAS.get('sirenes:v1', { type: 'json', cacheTtl: 30 }); } catch {}
  const guarda = (corpo) => waitUntil(cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'Cache-Control': 'public, max-age=180' } })));
  if (kv?.lido && agora - Date.parse(kv.lido) < TRES) { guarda(kv); return new Response(JSON.stringify(kv), { headers: head }); }
  try {
    const r = await fetch('https://api.alerts.in.ua/v1/alerts/active.json', { headers: { ...UA, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    const corpo = { lido: new Date().toISOString(), pais: 'Ucrânia', fonte: 'alerts.in.ua', fonteUrl: 'https://alerts.in.ua/', regioes: agrupa(j.alerts, agora) };
    guarda(corpo);
    if (env?.LEITURAS) waitUntil(env.LEITURAS.put('sirenes:v1', JSON.stringify(corpo), { expirationTtl: 3600 }).catch(() => {}));
    return new Response(JSON.stringify(corpo), { headers: head });
  } catch (e) {
    // sem sinal: a leitura de outro data center vale até 7 min; mais velha, nunca volta como se estivesse tocando
    if (kv?.lido && agora - Date.parse(kv.lido) < 7 * 6e4) return new Response(JSON.stringify(kv), { headers: head });
    return new Response(JSON.stringify({ lido: null, falha: String(e?.message || e).slice(0, 60), regioes: [] }), { headers: head });
  }
}
