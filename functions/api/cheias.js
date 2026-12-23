// Água perto das estradas em MS, da planilha que o Cheias MS (cheias.com.br) oferece à imprensa (equipe, 23/12:
// "Pode fazer sem autorização por enquanto"). Uso com crédito visível "Cheias MS (cheias.com.br)" e link para o site deles.
// É indício visto em imagem de satélite, não interdição: o cartão do mapa diz isso e mostra a data da imagem.
// Leitura espaçada: no máximo 1 vez por hora por data center (cópia guardada, com a validade dentro do corpo).
const FONTE = 'https://cheias.com.br/api/estado/trechos.csv';
const HORA = 3600;
const CHAVE = new Request('https://danuzio.pages.dev/api/cheias?v=1');
const num = (t) => { const n = parseFloat(String(t || '').replace(/\./g, (m, i, s) => (s.indexOf(',') > -1 ? '' : m)).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const dia = (t) => { const m = String(t || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
const limpa = (t, n = 200) => String(t || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export function le(texto) {
  const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ',';
  const cab = linhas[0].split(sep).map((c) => c.trim().toLowerCase());
  const col = (nome) => cab.findIndex((c) => c.startsWith(nome));
  const I = {
    estrada: col('estrada'), tipo: col('tipo'), rev: col('revestimento'), km: col('quilômetro'), trecho: col('trecho oficial'),
    mun: col('município'), sit: col('situação vista'), ext: col('extensão'), area: col('área'), lat: col('latitude'), lon: col('longitude'),
    data: col('data da imagem'), ponto: col('ponto monitorado'), sitPonto: col('situação daquele'), dist: col('distância'),
  };
  if (I.estrada < 0 || I.lat < 0 || I.lon < 0 || I.sit < 0) throw new Error('cabeçalho da planilha mudou');
  const itens = [];
  for (const l of linhas.slice(1)) {
    const c = l.split(sep);
    const lat = num(c[I.lat]), lon = num(c[I.lon]);
    if (lat == null || lon == null || lat < -25 || lat > -17 || lon < -59 || lon > -50) continue; // só MS
    itens.push({
      estrada: limpa(c[I.estrada], 40), tipo: limpa(c[I.tipo], 40), rev: limpa(c[I.rev], 30), km: limpa(c[I.km], 40),
      trecho: limpa(c[I.trecho], 160), mun: limpa(c[I.mun], 60), sit: limpa(c[I.sit], 60),
      ext: num(c[I.ext]), area: num(c[I.area]), lat: +lat.toFixed(5), lon: +lon.toFixed(5), data: dia(c[I.data]),
      ponto: limpa(c[I.ponto], 80), sitPonto: limpa(c[I.sitPonto], 80), dist: num(c[I.dist]),
    });
  }
  return itens;
}

const resp = (corpo) => new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });

export async function onRequestGet({ waitUntil }) {
  const cache = caches.default;
  const salvo = await cache.match(CHAVE);
  const g = salvo ? await salvo.json().catch(() => null) : null;
  if (g && g.ate > Date.now()) { delete g.ate; return resp(g); }
  try {
    const r = await fetch(FONTE, { headers: { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`Cheias MS respondeu ${r.status}`);
    const itens = le(await r.text());
    const corpo = { atualizado: new Date().toISOString(), credito: 'Cheias MS (cheias.com.br)', link: 'https://cheias.com.br/', itens };
    waitUntil(cache.put(CHAVE, new Response(JSON.stringify({ ...corpo, ate: Date.now() + HORA * 1000 }), { headers: { 'Cache-Control': `public, max-age=${6 * HORA}` } })));
    return resp(corpo);
  } catch (e) {
    // sem resposta: usa a última cópia por até 6 horas
    if (g) { delete g.ate; return resp({ ...g, falha: String(e?.message || e).slice(0, 100) }); }
    return resp({ itens: [], falha: String(e?.message || e).slice(0, 100), credito: 'Cheias MS (cheias.com.br)', link: 'https://cheias.com.br/' });
  }
}
