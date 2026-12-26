// Avisos do espaço aéreo (26/12, equipe: "Alerta notan automático estão ativados??"). Duas fontes oficiais da FAA, grátis e sem chave:
//   1. avisos do centro de comando da FAA (ATCSCC, fly.faa.gov): rotas obrigatórias, paradas em solo e programas de fluxo
//   2. restrições temporárias de voo (TFR, tfr.faa.gov)
// Só entra o incomum: "operações especiais", motivo militar ou de segurança, fechamento de espaço aéreo. Fica de fora: clima, volume,
// feriado, VIP de rotina, drone, evento e o que já existia antes (TFR criada há mais de 2 dias). Texto em português, hora de Brasília.
const UA = { 'User-Agent': 'DanuzioNeto-espaco/1.0 (+https://danuzio.pages.dev)' };
const H = 3600e3;
const AEROPORTOS = {
  MIA: ['Miami', 25.795, -80.29], FLL: ['Fort Lauderdale', 26.072, -80.15], OPF: ['Opa-locka', 25.907, -80.278], TMB: ['Kendall-Tamiami', 25.648, -80.433],
  HST: ['Base Aérea de Homestead', 25.489, -80.384], BCT: ['Boca Raton', 26.379, -80.108], PBI: ['West Palm Beach', 26.683, -80.096], EYW: ['Key West', 24.556, -81.76],
  TPA: ['Tampa', 27.976, -82.533], MCO: ['Orlando', 28.43, -81.309], JAX: ['Jacksonville', 30.494, -81.688], SJU: ['San Juan', 18.439, -66.002],
};
const CENTROS = { ZMA: ['Flórida (centro de Miami)', 25.82, -80.32], ZJX: ['Flórida e Geórgia (centro de Jacksonville)', 30.69, -81.91], ZSU: ['Porto Rico e Caribe', 18.43, -66.0],
  ZHU: ['Golfo do México (centro de Houston)', 29.96, -95.34], ZNY: ['Nova York', 40.78, -73.1], ZDC: ['Washington', 38.76, -77.47], ZTL: ['Atlanta', 33.38, -84.3] };
const INCOMUM = /SPECIAL OPERATIONS|MILITARY|NATIONAL SECURITY|\bSECURITY\b|NATIONAL DEFENSE|AIRSPACE CLOSURE|AIRSPACE CLOSED|AIRSPACE IS CLOSED|CONFLICT ZONE|HOSTILE/i;
const ROTINA = /VOLCANIC|OPERATIONS PLAN|HOTLINE|NRP SUSPENSION|HOLIDAY|WEATHER|\bWX\b|THUNDERSTORM|VOLUME|RUNWAY|EQUIPMENT|STAFFING|VIP/i;

const limpa = (h) => h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const mmddyyyy = (d) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${d.getUTCFullYear()}`;
const iso = (d) => d.toISOString().slice(0, 10);
// "DDHHMM" em UTC, no mês certo perto da data de referência
export function ddhhmm(s, ref) {
  const m = String(s).match(/^(\d{2})(\d{2})(\d{2})$/); if (!m) return null;
  let d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), +m[1], +m[2], +m[3]));
  if (d - ref > 15 * 24 * H) d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - 1, +m[1], +m[2], +m[3]));
  if (ref - d > 15 * 24 * H) d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, +m[1], +m[2], +m[3]));
  return d;
}
// lista do dia: número, data e título de cada aviso
export function lista(html) {
  const out = [];
  for (const tr of html.split(/<tr/i)) {
    const m = tr.match(/adv_otherdis\?adv_date=(\d{8})&(?:amp;)?advn=(\d+)/); if (!m) continue;
    out.push({ data: m[1], n: +m[2], titulo: limpa('<tr' + tr) });
  }
  return out;
}
// texto de um aviso: campos que importam
export function aviso(html, ref = new Date()) {
  const t = limpa(html), msg = (t.match(/MESSAGE:\s*([\s\S]*?)\s*EFFECTIVE TIME:/) || [])[1] || '';
  const campo = (k) => ((msg.match(new RegExp(k + ':\\s*([^:]*?)(?=\\s+[A-Z][A-Z /]+:|$)')) || [])[1] || '').trim();
  const v = msg.match(/VALID:[^0-9]*(\d{6})\s+TO\s+(\d{6})/) || t.match(/EFFECTIVE TIME:\s*(\d{6})-(\d{6})/);
  return { cab: (t.match(/ATCSCC ADVZY \d+ [A-Z/]+ \d{2}\/\d{2}\/\d{4}[^M]*/) || [''])[0].trim(), nome: (msg.match(/NAME:\s*(\S+)/) || [])[1] || '', area: campo('CONSTRAINED AREA'), motivo: campo('REASON'),
    obs: campo('REMARKS'), trafego: campo('INCLUDE TRAFFIC'), de: v ? ddhhmm(v[1], ref) : null, ate: v ? ddhhmm(v[2], ref) : null, texto: msg.slice(0, 1500) };
}
const horaBR = (d) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
const nomesLugar = (a) => {
  const cods = new Set((`${a.nome} ${a.trafego}`.toUpperCase().match(/(?<![A-Z])K?(MIA|FLL|OPF|TMB|HST|BCT|PBI|EYW|TPA|MCO|JAX|SJU)(?![A-Z])/g) || []).map((c) => c.replace(/^K/, '')));
  const ordem = Object.keys(AEROPORTOS);
  return [...cods].sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b)).map((c) => AEROPORTOS[c]).filter(Boolean);
};

export const pega = async (url, cacheS) => {
  const chave = new Request('https://danuzio.pages.dev/_cache/faa?u=' + encodeURIComponent(url));
  const c = caches.default, s = await c.match(chave).catch(() => null);
  if (s) return s.text();
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const txt = await r.text();
  await c.put(chave, new Response(txt, { headers: { 'Cache-Control': `public, max-age=${cacheS}` } })).catch(() => {});
  return txt;
};

export async function espacoAereo(agora = Date.now()) {
  const hoje = new Date(agora), ontem = new Date(agora - 24 * H), out = [];
  // 1. avisos do centro de comando: listas de hoje e de ontem (UTC), lidas no máximo a cada 10 min; cada aviso lido uma vez só
  // 26/12: menos leituras por chamada (o /api/urgente tem limite de 50 leituras externas no total): ontem só nas 6 primeiras horas UTC
  const dias = hoje.getUTCHours() < 6 ? [hoje, ontem] : [hoje];
  const listas = await Promise.all(dias.map((d) => pega(`https://www.fly.faa.gov/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=${iso(d)}&airflow=true&ctop=true&gStop=true&gDelay=true&route=true&other=true`, 600).then(lista).catch(() => [])));
  const cand = listas.flat().filter((x) => !ROTINA.test(x.titulo)).slice(0, 10);
  const avisos = (await Promise.all(cand.map(async (x) => {
    const url = `https://www.fly.faa.gov/adv/adv_otherdis?adv_date=${x.data}&advn=${x.n}`;
    try { return { ...aviso(await pega(url, 172800), new Date(agora)), url }; } catch { return null; }
  }))).filter((a) => a && INCOMUM.test(`${a.motivo} ${a.obs} ${a.nome} ${a.texto.slice(0, 600)}`) && a.ate && a.ate.getTime() > agora);
  // vários avisos com o mesmo motivo na mesma região viram um alerta só
  const grupos = new Map();
  for (const a of avisos) {
    const motivo = /SPECIAL OPERATIONS/i.test(a.obs + a.texto) ? 'especiais' : /MILITARY|DEFENSE/i.test(a.obs + a.texto) ? 'militar' : /CLOS/i.test(a.obs + a.texto) ? 'fechamento' : 'seguranca';
    const k = motivo + '|' + (a.area.split('/').pop() || '');
    if (!grupos.has(k)) grupos.set(k, { motivo, avisos: [] });
    grupos.get(k).avisos.push(a);
  }
  for (const [k, g] of grupos) {
    const ordem = Object.values(AEROPORTOS).map((l) => l[0]);
    const lugares = [...new Map(g.avisos.flatMap(nomesLugar).map((l) => [l[0], l])).values()].sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
    const centro = CENTROS[k.split('|')[1]] || null, ponto = lugares[0] || centro;
    const ate = new Date(Math.max(...g.avisos.map((a) => a.ate.getTime()))), de = new Date(Math.min(...g.avisos.map((a) => (a.de || a.ate).getTime())));
    const onde = lugares.length ? (lugares.length > 2 ? `${lugares.slice(0, 2).map((l) => l[0]).join(', ')} e outros aeroportos vizinhos` : lugares.map((l) => l[0]).join(' e ')) : centro ? centro[0] : 'parte do espaço aéreo dos EUA';
    const porque = { especiais: 'por “operações especiais”', militar: 'por motivo militar', fechamento: 'com fechamento de espaço aéreo', seguranca: 'por motivo de segurança' }[g.motivo];
    out.push({ cat: 'espaco', sigla: 'EUA', id: `faa-${g.motivo}-${k.split('|')[1]}-${iso(de)}`, tipo: 'espaco', nivel: 'alerta', data: de.toISOString(), ate: ate.toISOString(),
      horas: Math.max(1, Math.ceil((ate.getTime() - agora) / H) + 1),
      texto: `FAA muda rotas de voo ${porque} para quem chega a ${onde}, até ${horaBR(ate)}`.slice(0, 160),
      nota: `${g.avisos.length > 1 ? `${g.avisos.length} avisos` : 'Aviso'} do centro de comando da FAA (${g.avisos.map((a) => (a.nome.split(':')[0] || a.cab).trim()).slice(0, 4).join(', ')}). Não é fechamento de aeroporto: os voos seguem rotas obrigatórias.`,
      fonte: 'FAA, centro de comando (ATCSCC)', url: g.avisos[0].url, ...(ponto ? { lat: ponto[1], lon: ponto[2], local: lugares.length ? `${lugares[0][0]}, EUA` : `${ponto[0]}, EUA` } : {}) });
  }
  // 2. restrições temporárias de voo novas (criadas nos últimos 2 dias), só de segurança ou especiais
  try {
    const tfr = JSON.parse(await pega('https://tfr.faa.gov/tfrapi/exportTfrList', 600));
    for (const t of tfr || []) {
      if (!/^(SECURITY|SPECIAL)$/.test(t.type || '')) continue;
      const [m, d, y] = String(t.creation_date || '').split('/').map(Number); if (!y) continue;
      const criada = Date.UTC(y, m - 1, d); if (agora - criada > 2.5 * 24 * H) continue;
      if (/DISNEY|STADIUM|GAME|PARADE|FIREWORK/i.test(t.description || '')) continue;
      const id = String(t.notam_id || '').replace('/', '_');
      out.push({ cat: 'espaco', sigla: 'EUA', id: `tfr-${id}`, tipo: 'espaco', nivel: 'alerta', data: new Date(criada).toISOString(), horas: 48,
        texto: `FAA cria restrição temporária de voo ${t.type === 'SECURITY' ? 'por segurança' : 'especial'} em ${String(t.description || t.state || '').split(',').slice(0, 2).join(',').trim()}`.slice(0, 160),
        nota: `NOTAM ${t.notam_id} da FAA.`, fonte: 'FAA, restrições temporárias de voo (TFR)', url: `https://tfr.faa.gov/tfr3/?page=detail_${id}` });
    }
  } catch {}
  return out;
}

// /api/espaco: na prévia, mostra o que a leitura achou (para conferir); no ar, só a lista pronta
export async function onRequestGet({ request, env }) {
  const previa = new URL(request.url).hostname.startsWith('previa.');
  let diag = null;
  if (previa && new URL(request.url).searchParams.get('debug') === '1') {
    const d = new Date(); diag = {};
    try { const r = await fetch(`https://www.fly.faa.gov/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=${iso(d)}&airflow=true&ctop=true&gStop=true&gDelay=true&route=true&other=true`, { headers: UA, signal: AbortSignal.timeout(8000) });
      const t = await r.text(); diag.status = r.status; diag.tam = t.length; diag.avisos = lista(t).length; diag.amostra = t.slice(0, 300); } catch (e) { diag.erro = String(e); }
  }
  if (diag) {
    // conferência da leitura da planilha do Gemini (26/12: /api/urgente com falha "planilha")
    const P = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
    for (const [n, u, red] of [['export', `https://docs.google.com/spreadsheets/d/${P}/export?format=csv&gid=0`, 'follow'], ['gviz', `https://docs.google.com/spreadsheets/d/${P}/gviz/tq?tqx=out:csv&gid=0`, 'manual']]) {
      const t0 = Date.now();
      try { const r = await fetch(u, { headers: UA, redirect: red, signal: AbortSignal.timeout(9000) }); const tx = await r.text();
        diag[n] = { status: r.status, tipo: r.headers.get('content-type'), ms: Date.now() - t0, tam: tx.length, loc: r.headers.get('location'), ini: tx.slice(0, 120) };
      } catch (e) { diag[n] = { erro: String(e), ms: Date.now() - t0 }; }
    }
  }
  if (diag) { try { const { planilha } = await import('./urgente.js'); const v = await planilha(env, new URL(request.url).origin, (p) => p.catch(() => {})); diag.planilha = { n: v.length, ex: v.slice(0, 2).map((x) => x.texto) }; } catch (e) { diag.planilha = { erro: String(e), pilha: String(e?.stack || '').slice(0, 900) }; } }
  const itens = await espacoAereo().catch((e) => ({ erro: String(e) }));
  return new Response(JSON.stringify({ itens, ...(diag ? { diag } : {}) }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=300' } });
}
