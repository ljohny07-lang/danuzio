// Cloudflare Pages Function: /api/rios
// Nível dos principais rios do Sul, de MS e do Pantanal, medido pelas estações telemétricas da ANA
// (Agência Nacional de Águas), dado aberto e sem chave. Guardado 15 minutos; a atualização roda em segundo plano.
// Obs.: o serviço antigo da ANA (telemetriaws1) não pede cadastro; se a ANA desligá-lo, a API nova pede
// cadastro com CPF ou CNPJ (passo da equipe) e este arquivo troca de endereço.
const ESTACOES = [
  // código ANA, rio, lugar, UF, lat, lon
  [67100000, 'Rio Paraguai', 'Porto Murtinho', 'MS', -21.7003, -57.8911],
  [66825000, 'Rio Paraguai', 'Ladário', 'MS', -19.0017, -57.5942],
  [66960008, 'Rio Paraguai', 'Corumbá', 'MS', -19.6006, -57.4372],
  [66910000, 'Rio Miranda', 'Miranda', 'MS', -20.2408, -56.3992],
  [66900000, 'Rio Miranda', 'Bonito', 'MS', -20.7619, -56.0911],
  [66945000, 'Rio Aquidauana', 'Aquidauana', 'MS', -20.4783, -55.8014],
  [66870000, 'Rio Taquari', 'Coxim', 'MS', -18.5078, -54.7619],
  [63970000, 'Rio Pardo', 'Bataguassu', 'MS', -21.6633, -52.8675],
  [64608900, 'Rio Dourados', 'Dourados', 'MS', -22.3986, -54.7933],
  [64618500, 'Rio Paraná', 'Naviraí', 'MS', -23.2669, -53.7128],
  [64838000, 'Rio Paraná', 'Guaíra', 'PR', -24.0425, -54.2342],
  [65992500, 'Rio Iguaçu', 'Foz do Iguaçu', 'PR', -25.6831, -54.4406],
  [65310001, 'Rio Iguaçu', 'União da Vitória', 'PR', -26.2281, -51.0803],
  [65060001, 'Rio Iguaçu', 'São Mateus do Sul', 'PR', -25.8756, -50.3894],
  [64831000, 'Rio Piquiri', 'Palotina', 'PR', -24.1906, -53.7436],
  [64506000, 'Rio Tibagi', 'Jataizinho', 'PR', -23.3119, -50.9953],
  [64278500, 'Rio Paranapanema', 'Ourinhos', 'SP', -23.0714, -49.8464],
  [81683000, 'Rio Ribeira de Iguape', 'Registro', 'SP', -24.49, -47.8367],
  [83800002, 'Rio Itajaí-Açu', 'Blumenau', 'SC', -26.9186, -49.0656],
  [83500000, 'Rio Itajaí-Açu', 'Apiúna', 'SC', -27.0375, -49.3919],
  [83300200, 'Rio Itajaí-Açu', 'Rio do Sul', 'SC', -27.2078, -49.6292],
  [72849000, 'Rio do Peixe', 'Joaçaba', 'SC', -27.1594, -51.4811],
  [74329000, 'Rio Uruguai', 'Itapiranga', 'SC', -27.1717, -53.7097],
  [74720000, 'Rio Uruguai', 'Porto Mauá', 'RS', -27.5781, -54.6831],
  [75780000, 'Rio Uruguai', 'São Borja', 'RS', -28.6244, -56.0369],
  [75900000, 'Rio Uruguai', 'Itaqui', 'RS', -29.1175, -56.5544],
  [77150000, 'Rio Uruguai', 'Uruguaiana', 'RS', -29.7486, -57.0886],
  [76750000, 'Rio Ibirapuitã', 'Alegrete', 'RS', -29.7683, -55.7875],
  [86510000, 'Rio Taquari', 'Muçum', 'RS', -29.1672, -51.8686],
  [86720000, 'Rio Taquari', 'Encantado', 'RS', -29.2433, -51.8614],
  [86879300, 'Rio Taquari', 'Lajeado', 'RS', -29.4717, -51.965],
  [87170000, 'Rio Caí', 'São Sebastião do Caí', 'RS', -29.59, -51.3833],
  [87270000, 'Rio Caí', 'Montenegro', 'RS', -29.7011, -51.4411],
  [85642000, 'Rio Jacuí', 'Cachoeira do Sul', 'RS', -30.0078, -53.0156],
  [87382000, 'Rio dos Sinos', 'São Leopoldo', 'RS', -29.7589, -51.1483],
  [87450020, 'Guaíba', 'Porto Alegre', 'RS', -30.0347, -51.2419],
];
const ANA = 'https://telemetriaws1.ana.gov.br/ServiceANA.asmx/DadosHidrometeorologicos';
const dmy = (d) => d.toISOString().slice(0, 10).split('-').reverse().join('/');
const json = (o) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });

async function le(cod, ini, fim) {
  const xml = await fetch(`${ANA}?codEstacao=${cod}&dataInicio=${ini}&dataFim=${fim}`, { signal: AbortSignal.timeout(15000) }).then((r) => r.text());
  const lidos = [];
  for (const m of xml.matchAll(/<DataHora>([^<]+)<\/DataHora>[\s\S]*?<Nivel>([^<]*)<\/Nivel>/g)) {
    const n = parseFloat(m[2]);
    if (Number.isFinite(n)) lidos.push({ t: Date.parse(m[1].replace(' ', 'T') + '-03:00'), n });
  }
  return lidos.sort((a, b) => b.t - a.t);
}

// O serviço da ANA é lento e às vezes falha. Por isso cada visita atualiza só as estações mais antigas,
// poucas de cada vez e em segundo plano, e o mapa mostra a última leitura boa de cada uma.
const LOTE = 6, DE_NOVO = 15 * 6e4;
function ponto(i, lidos) {
  const [cod, rio, lugar, uf, lat, lon] = ESTACOES[i];
  const ult = lidos[0];
  if (!ult) return null;
  const antes = lidos.find((x) => ult.t - x.t >= 23 * 36e5) || lidos[lidos.length - 1];
  const dif = antes && antes !== ult ? ult.n - antes.n : 0; // cm em ~24 h
  return { cod, rio, lugar, uf, lat, lon, cm: ult.n, t: ult.t, dif: Math.round(dif), tend: dif >= 5 ? 'sobe' : dif <= -5 ? 'desce' : 'estavel' };
}
async function atualiza(est) {
  const ini = dmy(new Date(Date.now() - 2 * 864e5)), fim = dmy(new Date(Date.now() + 864e5));
  const fila = ESTACOES.map((e, i) => i).sort((a, b) => (est.tentado[ESTACOES[a][0]] || 0) - (est.tentado[ESTACOES[b][0]] || 0))
    .filter((i) => Date.now() - (est.tentado[ESTACOES[i][0]] || 0) > DE_NOVO).slice(0, LOTE);
  for (let k = 0; k < fila.length; k += 3) {
    await Promise.all(fila.slice(k, k + 3).map(async (i) => {
      const cod = ESTACOES[i][0];
      est.tentado[cod] = Date.now();
      for (let t = 0; t < 2; t++) {
        try { const p = ponto(i, await le(cod, ini, fim)); if (p) est.pontos[cod] = p; return; }
        catch { await new Promise((r) => setTimeout(r, 1500)); }
      }
    }));
  }
  est.atualizado = Date.now();
  return est;
}
const lista = (est) => ({ atualizado: est.atualizado, fonte: 'ANA, Hidrotelemetria',
  pontos: Object.values(est.pontos).filter((p) => Date.now() - p.t < 2 * 864e5) }); // sem leitura nas últimas 48 h: não mostra

export async function onRequestGet({ request, waitUntil }) {
  const chave = new Request(new URL('/api/rios?v=2', request.url).toString());
  const salvo = await caches.default.match(chave);
  const guarda = (d) => caches.default.put(chave, new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=2592000' } }));
  const est = salvo ? await salvo.json() : { atualizado: 0, pontos: {}, tentado: {} };
  if (!salvo) { await atualiza(est); waitUntil(guarda(est)); return json(lista(est)); }
  if (Object.keys(est.tentado).length < ESTACOES.length || Object.values(est.tentado).some((t) => Date.now() - t > DE_NOVO))
    waitUntil(atualiza(est).then(guarda).catch(() => {}));
  return json(lista(est));
}
