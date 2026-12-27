// Cloudflare Pages Function: /api/oficiais
// Comunicados oficiais lidos sozinhos pelo site (27/12, equipe: "Pode começar"), marcados no Mapa como "aguardando confirmação".
// Fonte: feed RSS público do DVIDS (distribuição oficial do Departamento de Defesa dos EUA). O site do Comando Sul e o do
// Pentágono recusam leitura automática, o DVIDS publica os mesmos comunicados. Por enquanto só os ataques a barcos do
// Comando Sul, com resumo em português montado aqui (sem serviço de tradução pago). Fica no ar 72 h, como guerra/conflito.
const FONTES = [{ url: 'https://www.dvidshub.net/rss/unit/327', nome: 'Comando Sul dos EUA' }];
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const VALE = 72 * 3600e3;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const n = (s) => (s ? (/^\d+$/.test(s) ? +s : NUM[s.toLowerCase()] || 0) : 0);
// região do comunicado: ponto aproximado no meio da área (o texto oficial não dá a posição)
const REGIOES = [[/eastern pacific/i, 'no Pacífico Leste', 'Pacífico Leste', 9, -90], [/caribbean/i, 'no Caribe', 'Caribe', 15, -73]];
const tira = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const tag = (x, t) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '';

export function resume(item) {
  const txt = tira(item.desc);
  if (!/kinetic strike/i.test(item.titulo + ' ' + txt)) return null;
  const reg = REGIOES.find(([re]) => re.test(txt)); if (!reg) return null;
  const barco = /semi-?submersible/i.test(txt) ? 'barco semissubmersível' : /low-profile/i.test(txt) ? 'barco de perfil baixo' : /go-fast/i.test(txt) ? 'barco rápido (lancha)' : 'barco';
  const mortos = n((txt.match(/killed\s+(\w+)/i) || [])[1]);
  const vivos = n((txt.match(/(\w+)\s+survivors?/i) || [])[1]);
  const fim = [mortos ? `${mortos} ${mortos === 1 ? 'morto' : 'mortos'}` : '', vivos ? `${vivos} ${vivos === 1 ? 'sobrevivente' : 'sobreviventes'}` : ''].filter(Boolean).join(' e ');
  return { reg, texto: `Comando Sul dos EUA diz ter atacado ${barco} do narcotráfico ${reg[1]}${fim ? '; ' + fim : ''}`, chave: `${item.data.slice(0, 10)}|${reg[2]}|${mortos}|${barco}` };
}

export async function lista(agora = Date.now()) {
  const pontos = [], vistos = new Set(); let lidos = 0;
  for (const f of FONTES) {
    let xml = '';
    try { const r = await fetch(f.url, { headers: UA, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 600 } }); if (r.ok) xml = await r.text(); } catch {}
    for (const bruto of xml.split('<item>').slice(1)) {
      lidos++;
      const d = Date.parse(tag(bruto, 'pubDate')); if (!(d > agora - VALE)) continue;
      const item = { titulo: tira(tag(bruto, 'title')), desc: tag(bruto, 'description'), data: new Date(d).toISOString(), link: tira(tag(bruto, 'link')) };
      if (!/^https:\/\/www\.dvidshub\.net\//.test(item.link)) continue;
      const r = resume(item); if (!r || vistos.has(r.chave)) continue; vistos.add(r.chave);
      // vários ataques na mesma região não ficam um em cima do outro
      const k = pontos.filter((p) => p.local === r.reg[2]).length;
      const foto = (bruto.match(/<media:thumbnail url="(https:\/\/d1ldvf68ux039x\.cloudfront\.net\/[^"]+)"/) || [])[1];
      pontos.push({ id: 'of-' + (tag(bruto, 'guid').replace(/\D/g, '') || d), texto: r.texto, data: item.data, lat: r.reg[3] + (k % 3) * 0.9, lon: r.reg[4] + Math.floor(k / 3) * 1.2 + (k % 3) * 0.6,
        local: r.reg[2], nivel: 'alerta', cat: 'militar', oficial: true, fonte: `${f.nome} · aguardando confirmação · local aproximado`, url: item.link,
        ...(foto ? { foto: { u: foto, cred: 'DVIDS/Departamento de Defesa dos EUA' } } : {}) });
    }
  }
  return { pontos, lidos };
}

export async function onRequest() {
  // lidos: quantos itens o feed trouxe (0 = a fonte não respondeu)
  const { pontos, lidos } = await lista();
  return new Response(JSON.stringify({ pontos, lidos }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
