// Fotos dos modelos de avião, dos navios e da ISS nos cartões do Mapa (pedido da equipe, 22/12; ampliado em 26/12).
// Roda antes do build: pega a foto principal do artigo da Wikipédia de cada modelo e só aceita a foto se ela estiver
// no Wikimedia Commons com licença livre (domínio público, CC0, CC BY ou CC BY-SA). Grava public/camadas/fotos.json
// com o endereço da miniatura, o autor, a licença e a página do arquivo. Se algo falhar, o mapa abre os cartões sem foto.
import fs from 'node:fs';
const UA = { 'User-Agent': 'DanuzioNeto-mapa/1.0 (+https://danuzio.pages.dev)' };
const MODELOS = {
  C17: 'Boeing C-17 Globemaster III', C30J: 'Lockheed Martin C-130J Super Hercules', C130: 'Lockheed C-130 Hercules', C5M: 'Lockheed C-5 Galaxy', C5: 'Lockheed C-5 Galaxy',
  C27J: 'Alenia C-27J Spartan', A400: 'Airbus A400M Atlas', E390: 'Embraer C-390 Millennium', K35R: 'Boeing KC-135 Stratotanker', KC46: 'Boeing KC-46 Pegasus',
  KC10: 'McDonnell Douglas KC-10 Extender', R135: 'Boeing RC-135', B52: 'Boeing B-52 Stratofortress', B1: 'Rockwell B-1 Lancer', B2: 'Northrop B-2 Spirit',
  P8: 'Boeing P-8 Poseidon', E6: 'Boeing E-6 Mercury', E4: 'Boeing E-4', E3TF: 'Boeing E-3 Sentry', E3CF: 'Boeing E-3 Sentry', E7WW: 'Boeing E-7 Wedgetail', E737: 'Boeing E-7 Wedgetail',
  E2: 'Northrop Grumman E-2 Hawkeye', F16: 'General Dynamics F-16 Fighting Falcon', F15: 'McDonnell Douglas F-15 Eagle', F18H: 'Boeing F/A-18E/F Super Hornet',
  F18S: 'Boeing F/A-18E/F Super Hornet', F35: 'Lockheed Martin F-35 Lightning II', F22: 'Lockheed Martin F-22 Raptor', A10: 'Fairchild Republic A-10 Thunderbolt II',
  EUFI: 'Eurofighter Typhoon', RFAL: 'Dassault Rafale', GRIF: 'Saab JAS 39 Gripen', T38: 'Northrop T-38 Talon', Q4: 'Northrop Grumman RQ-4 Global Hawk',
  RQ4: 'Northrop Grumman RQ-4 Global Hawk', Q9: 'General Atomics MQ-9 Reaper', MQ9: 'General Atomics MQ-9 Reaper', U2: 'Lockheed U-2',
  H60: 'Sikorsky UH-60 Black Hawk', H47: 'Boeing CH-47 Chinook', H53S: 'Sikorsky CH-53E Super Stallion', H53: 'Sikorsky CH-53 Sea Stallion', H64: 'Boeing AH-64 Apache',
  EC45: 'Eurocopter UH-72 Lakota', AS65: 'Eurocopter HH-65 Dolphin', V22: 'Bell Boeing V-22 Osprey', BE20: 'Beechcraft Super King Air', LJ35: 'Learjet 35',
  C560: 'Cessna Citation V', GLF5: 'Gulfstream V', PC12: 'Pilatus PC-12', TEX2: 'Beechcraft T-6 Texan II', TUCA: 'Embraer EMB 312 Tucano', B742: 'Boeing VC-25',
  // 23/12: tipos que o teste achou sem foto e outros comuns na lista militar
  B752: 'Boeing C-32', KC2: 'Kawasaki C-2', B737: 'Boeing C-40 Clipper', C40: 'Boeing C-40 Clipper', A332: 'Airbus A330 MRTT', MRTT: 'Airbus A330 MRTT',
  C295: 'Airbus C-295', CN35: 'CASA/IPTN CN-235', IL76: 'Ilyushin Il-76', P3: 'Lockheed P-3 Orion', EP3: 'Lockheed EP-3', C2: 'Grumman C-2 Greyhound',
  E3: 'Boeing E-3 Sentry', K35E: 'Boeing KC-135 Stratotanker', C12: 'Beechcraft C-12 Huron', B350: 'Beechcraft C-12 Huron', GLF4: 'Gulfstream IV',
  GLEX: 'Bombardier Global Express', F35A: 'Lockheed Martin F-35 Lightning II', TOR: 'Panavia Tornado', HAWK: 'BAE Systems Hawk', EH10: 'AgustaWestland AW101',
  B762: 'Boeing 767', B763: 'Boeing 767', B764: 'Boeing 767', B738: 'Boeing 737 Next Generation', B739: 'Boeing 737 Next Generation', B736: 'Boeing 737 Next Generation',
  B77W: 'Boeing 777', B77L: 'Boeing 777', A333: 'Airbus A330', A359: 'Airbus A350', A310: 'Airbus A310', B748: 'Boeing 747-8', IL96: 'Ilyushin Il-96',
  A124: 'Antonov An-124 Ruslan', Y20: 'Xian Y-20', C160: 'Transall C-160', DC10: 'McDonnell Douglas KC-10 Extender',
  NH90: 'NHIndustries NH90', H1: 'Bell UH-1Y Venom', UH1: 'Bell UH-1 Iroquois', A400M: 'Airbus A400M Atlas', K35R2: 'Boeing KC-135 Stratotanker',
};
// 26/12 (equipe): foto do modelo também nos aviões ao vivo ("Todos os aviões"). Lista própria, porque alguns códigos
// têm outro avião na lista militar (A332 = MRTT, B737 = C-40, B752 = C-32). Segundo campo: o nome curto que tem de estar no
// nome do arquivo para valer como outro ângulo do mesmo modelo.
const CIVIS = {
  A318: ['Airbus A318', 'A318'], A319: ['Airbus A319', 'A319'], A320: ['Airbus A320', 'A320'], A321: ['Airbus A321', 'A321'],
  A19N: ['Airbus A319neo', 'A319neo'], A20N: ['Airbus A320neo family', 'A320neo'], A21N: ['Airbus A321neo', 'A321neo'],
  A306: ['Airbus A300', 'A300'], A310: ['Airbus A310', 'A310'], A332: ['Airbus A330', 'A330-200'], A333: ['Airbus A330', 'A330-300'],
  A338: ['Airbus A330neo', 'A330-800'], A339: ['Airbus A330neo', 'A330-900'], A343: ['Airbus A340', 'A340-300'], A346: ['Airbus A340', 'A340-600'],
  A359: ['Airbus A350', 'A350-900'], A35K: ['Airbus A350', 'A350-1000'], A388: ['Airbus A380', 'A380'], BCS1: ['Airbus A220', 'A220-100'], BCS3: ['Airbus A220', 'A220-300'],
  B712: ['Boeing 717', '717'], B736: ['Boeing 737 Next Generation', '737-600'], B737: ['Boeing 737 Next Generation', '737-700'],
  B738: ['Boeing 737 Next Generation', '737-800'], B739: ['Boeing 737 Next Generation', '737-900'], B37M: ['Boeing 737 MAX', '737 MAX 7'],
  B38M: ['Boeing 737 MAX', '737 MAX 8'], B39M: ['Boeing 737 MAX', '737 MAX 9'], B752: ['Boeing 757', '757-200'], B753: ['Boeing 757', '757-300'],
  B762: ['Boeing 767', '767-200'], B763: ['Boeing 767', '767-300'], B764: ['Boeing 767', '767-400'], B772: ['Boeing 777', '777-200'],
  B77L: ['Boeing 777', '777-200LR'], B77W: ['Boeing 777', '777-300ER'], B778: ['Boeing 777X', '777-8'], B779: ['Boeing 777X', '777-9'],
  B788: ['Boeing 787 Dreamliner', '787-8'], B789: ['Boeing 787 Dreamliner', '787-9'], B78X: ['Boeing 787 Dreamliner', '787-10'],
  B744: ['Boeing 747-400', '747-400'], B748: ['Boeing 747-8', '747-8'], MD11: ['McDonnell Douglas MD-11', 'MD-11'],
  E170: ['Embraer E-Jet family', 'E170'], E75L: ['Embraer E-Jet family', 'E175'], E75S: ['Embraer E-Jet family', 'E175'], E190: ['Embraer E-Jet family', 'E190'],
  E195: ['Embraer E-Jet family', 'E195'], E290: ['Embraer E-Jet E2 family', 'E190-E2'], E295: ['Embraer E-Jet E2 family', 'E195-E2'],
  E135: ['Embraer ERJ family', 'ERJ-135'], E145: ['Embraer ERJ family', 'ERJ-145'], E110: ['Embraer EMB 110 Bandeirante', 'Bandeirante'],
  E120: ['Embraer EMB 120 Brasilia', 'EMB-120'], E50P: ['Embraer Phenom 100', 'Phenom 100'], E55P: ['Embraer Phenom 300', 'Phenom 300'],
  E545: ['Embraer Legacy 450', 'Legacy 450'], E550: ['Embraer Legacy 500', 'Legacy 500'],
  E35L: ['Embraer Legacy 600', 'Legacy 600'], AT43: ['ATR 42', 'ATR 42'], AT45: ['ATR 42', 'ATR 42'], AT46: ['ATR 42', 'ATR 42'],
  AT72: ['ATR 72', 'ATR 72'], AT75: ['ATR 72', 'ATR 72'], AT76: ['ATR 72', 'ATR 72'], DH8D: ['De Havilland Canada Dash 8', 'Dash 8'],
  CRJ2: ['Bombardier CRJ100/200', 'CRJ-200'], CRJ7: ['Bombardier CRJ700 series', 'CRJ-700'], CRJ9: ['Bombardier CRJ700 series', 'CRJ-900'],
  SF34: ['Saab 340', 'Saab 340'], C208: ['Cessna 208 Caravan', 'Caravan'], C172: ['Cessna 172', 'Cessna 172'], C182: ['Cessna 182 Skylane', 'Cessna 182'],
  PA28: ['Piper PA-28 Cherokee', 'PA-28'], PC12: ['Pilatus PC-12', 'PC-12'], BE20: ['Beechcraft Super King Air', 'King Air'], B350: ['Beechcraft Super King Air', 'King Air 350'],
  C25A: ['Cessna CitationJet/M2', 'CJ2'], C25B: ['Cessna CitationJet/M2', 'CJ3'], C56X: ['Cessna Citation Excel', 'Citation Excel'], C68A: ['Cessna Citation Latitude', 'Latitude'],
  C680: ['Cessna Citation Sovereign', 'Sovereign'], LJ45: ['Learjet 45', 'Learjet 45'], LJ60: ['Learjet 60', 'Learjet 60'], CL60: ['Bombardier Challenger 600 series', 'Challenger'],
  CL35: ['Bombardier Challenger 300', 'Challenger 350'], GLF4: ['Gulfstream IV', 'Gulfstream IV'], GLF5: ['Gulfstream V', 'Gulfstream V'], GLF6: ['Gulfstream G650', 'G650'], GA7C: ['Gulfstream G700', 'G700'], GA8C: ['Gulfstream G800', 'G800'], GA6C: ['Gulfstream G600', 'G600'], GA5C: ['Gulfstream G500', 'G500'],
  GLEX: ['Bombardier Global Express', 'Global Express'], F2TH: ['Dassault Falcon 2000', 'Falcon 2000'], FA7X: ['Dassault Falcon 7X', 'Falcon 7X'], FA8X: ['Dassault Falcon 8X', 'Falcon 8X'],
  A139: ['AgustaWestland AW139', 'AW139'], A109: ['AgustaWestland AW109', 'AW109'], EC35: ['Eurocopter EC135', 'EC135'], EC30: ['Eurocopter EC130', 'EC130'],
  AS50: ['Eurocopter AS350 Écureuil', 'AS350'], AS55: ['Eurocopter AS355 Écureuil 2', 'AS355'], R44: ['Robinson R44', 'R44'], R66: ['Robinson R66', 'R66'],
  // 26/12: tipos vistos ao vivo sem foto na conferência
  B429: ['Bell 429 GlobalRanger', 'Bell 429'], BE58: ['Beechcraft Baron', 'Baron'], BE9L: ['Beechcraft King Air', 'King Air C90'], BE36: ['Beechcraft Bonanza', 'Bonanza'],
  C25M: ['Cessna CitationJet/M2', 'Citation M2'], C510: ['Cessna Citation Mustang', 'Citation Mustang'], C525: ['Cessna CitationJet/M2', 'CitationJet'],
  C700: ['Cessna Citation Longitude', 'Citation Longitude'], C750: ['Cessna Citation X', 'Citation X'], C152: ['Cessna 152', 'Cessna 152'], C210: ['Cessna 210 Centurion', 'Cessna 210'],
  DA62: ['Diamond DA62', 'DA62'], DA42: ['Diamond DA42 Twin Star', 'DA42'], EPIC: ['Epic E1000', 'E1000'], G280: ['Gulfstream G280', 'G280'],
  PAY1: ['Piper PA-31T Cheyenne', 'Cheyenne'], PAY2: ['Piper PA-31T Cheyenne', 'Cheyenne'], PA34: ['Piper PA-34 Seneca', 'Seneca'], P28A: ['Piper PA-28 Cherokee', 'PA-28'],
  PC24: ['Pilatus PC-24', 'PC-24'], SF50: ['Cirrus Vision SF50', 'Vision Jet'], SR22: ['Cirrus SR22', 'SR22'], SR20: ['Cirrus SR20', 'SR20'],
  A148: ['Antonov An-148', 'An-148'], A345: ['Airbus A340', 'A340-500'], AT8T: ['Air Tractor AT-802', 'AT-802'], H25B: ['Hawker 800', 'Hawker 800'],
  LJ75: ['Learjet 75', 'Learjet 75'], GL5T: ['Bombardier Global 5000', 'Global 5000'], GL7T: ['Bombardier Global 7500', 'Global 7500'], CL30: ['Bombardier Challenger 300', 'Challenger 300'],
  F900: ['Dassault Falcon 900', 'Falcon 900'], FA50: ['Dassault Falcon 50', 'Falcon 50'], A169: ['AgustaWestland AW169', 'AW169'], EC55: ['Eurocopter EC155', 'EC155'],
  EC25: ['Eurocopter EC225 Super Puma', 'EC225'], AS65: ['Eurocopter AS365 Dauphin', 'AS365'], H160: ['Airbus Helicopters H160', 'H160'],
  B505: ['Bell 505 Jet Ranger X', 'Bell 505'], B06: ['Bell 206', 'Bell 206'], B407: ['Bell 407', 'Bell 407'], S76: ['Sikorsky S-76', 'S-76'], S92: ['Sikorsky S-92', 'S-92'],
};
// navios: os do código (com o título certo da Wikipédia) e os da aba "Navios" do Gemini, achados pelo nome e pela sigla do tipo
const PLANILHA = '1j6xlUfLBIDQtB-JgS14JKsylmDU0QY-ccSfr1hi3iP4';
const SIGLA = { 'porta-avioes': ['CVN'], anfibio: ['LHA', 'LHD', 'LPD', 'LSD'], destroier: ['DDG'], cruzador: ['CG'], litoral: ['LCS'], submarino: ['SSN', 'SSBN', 'SSGN'],
  hospital: ['T-AH'], apoio: ['T-AO', 'T-AKE', 'T-ESB', 'ESB', 'T-AOE', 'AS'], 'guarda-costeira': ['WMSL', 'WHEC', 'WMEC'] };
const TIPO_TXT = { 'porta-avioes': 'porta-avioes', 'porta-aviões': 'porta-avioes', anfibio: 'anfibio', 'anfíbio': 'anfibio', destroier: 'destroier', 'destróier': 'destroier',
  cruzador: 'cruzador', litoral: 'litoral', submarino: 'submarino', apoio: 'apoio', hospital: 'hospital', 'guarda-costeira': 'guarda-costeira' };
const navios = JSON.parse(fs.readFileSync('public/navios-eua.json', 'utf8')).navios;
const LIVRE = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -]\d(\.\d)?|gfdl|ogl|attribution|copyrighted free use)/i; // GFDL e OGL: livres com crédito (26/12)
const limpa = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
// com nova tentativa quando a Wikipédia pede calma (429) ou falha (5xx), para a lista não sair diferente a cada deploy
const pega = async (url, n = 0) => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (r?.ok) return r.json();
  if (n < 3 && (!r || r.status === 429 || r.status >= 500)) { await new Promise((ok) => setTimeout(ok, 1500 * (n + 1))); return pega(url, n + 1); }
  throw new Error(`${r?.status || 'rede'}`);
};
const out = { atualizado: new Date().toISOString(), modelos: {}, civis: {}, navios: {}, iss: null, falhas: [] };
// nome do arquivo comparável: sem acento, hífen e espaço ("Boeing_737-800" e "737 800" batem)
const norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_\-–/.]+/g, '');
// fotos de outro ângulo e de outros anos (equipe, 26/12: "dê outros ângulos"): busca no Commons arquivos com o nome curto do
// modelo ou a sigla do navio no nome, só licença livre; descarta cabine, motor, maquete, desenho e afins
const FORA = /cockpit|cabin|interior|seat|engine|motor|model|maquete|diagram|drawing|logo|map|patch|insignia|crest|emblem|livery|render|cutaway|toy|lego|cobi|airfix|revell|wreck|crash|museum|museo|panel|galley|lavatory|wing ?tip|landing gear|tail ?fin|detail|rotor|propeller|nose|cargo hold|instrument|simulator|mock-?up|replica|stamp|coin|poster/i;
const VARIANTES = /neo|max|-e2\b/i;
// a sigla tem de aparecer inteira (E-6 não vale para E6 estrada nem E-6B vale para E-60) e o arquivo tem de ter mais uma palavra do
// título (fabricante, nome do avião ou do navio), para não pegar foto de outra coisa com a mesma sigla
const reSigla = (c) => new RegExp('(^|[^a-z0-9])' + c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-\s/]+/g, '[-_ /]?') + '(?![0-9])', 'i');
const GENERICAS = new Set(['family', 'series', 'generation', 'next', 'aircraft', 'airlines', 'the', 'and', 'class', 'lockheed', 'martin']);
const palavras = (t, c) => t.split(/[\s/()]+/).map((w) => w.toLowerCase()).filter((w) => w.length >= 4 && !GENERICAS.has(w) && !c.toLowerCase().includes(w));
async function outras(chave, titulo, n = 3) {
  try {
    const q = `"${chave}" filetype:bitmap`;
    const j = await pega(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=25&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=360`);
    const re = reSigla(chave), extras = palavras(titulo || '', chave), achou = [];
    for (const pg of Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0))) {
      const nome = String(pg.title || '').replace(/^File:/, '').replace(/_/g, ' '), ii = pg.imageinfo?.[0];
      const base = nome.replace(/\.[a-z]+$/i, '');
      if (!ii || !re.test(base) || FORA.test(base)) continue;
      if (extras.length && !extras.some((w) => base.toLowerCase().includes(w))) continue;
      if (!VARIANTES.test(chave) && VARIANTES.test(base)) continue; // A320 não pega foto do A320neo
      const m = ii.extmetadata || {}, lic = limpa(m.LicenseShortName?.value);
      const foto = String(ii.thumburl || '').split('?')[0];
      if (!LIVRE.test(lic) || !foto) continue;
      achou.push({ foto, credito: limpa(m.Artist?.value) || 'Wikimedia Commons', licenca: lic, pagina: ii.descriptionurl });
      if (achou.length >= n) break;
    }
    return achou;
  } catch { return []; }
}
// navios da aba: título do artigo achado na busca da Wikipédia, com a sigla do tipo ("USS Nimitz (CVN-68)"); se houver mais de um navio
// com o mesmo nome, vale o de número maior (o mais novo, que é o que está na ativa)
async function tituloNavio(nome, tipo) {
  const siglas = SIGLA[tipo] || [];
  try {
    const j = await pega(`https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srlimit=20&srsearch=${encodeURIComponent(`intitle:"${nome}"`)}`);
    const esc = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cands = (j.query?.search || []).map((x) => x.title).map((t) => { const m = t.match(new RegExp(`^${esc} \\(([A-Z-]+)-(\\d+)\\)$`)); return m && siglas.includes(m[1]) ? { t, n: +m[2] } : null; }).filter(Boolean);
    cands.sort((a, b) => b.n - a.n);
    return cands[0]?.t || nome; // artigo com o nome sozinho (só um navio com esse nome): a Wikipédia resolve pelo redirecionamento
  } catch (e) { out.falhas.push('busca do navio ' + nome + ': ' + String(e.message || e).slice(0, 40)); return nome; }
}
try {
  // navios da aba (lida como o site lê: sem a aba, só os do código)
  const daAba = [];
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA}/gviz/tq?tqx=out:csv&headers=1&sheet=Navios`, { headers: UA, signal: AbortSignal.timeout(20000) });
    const linhas = (await r.text()).split('\n').slice(1);
    for (const l of linhas) {
      const c = (l.match(/"([^"]*)"/g) || []).map((x) => x.slice(1, -1).trim());
      const nome = c[0] || '', tipo = TIPO_TXT[(c[1] || '').toLowerCase()];
      if (/^(USS|USNS|USCGC) [A-Za-z0-9 .'-]{2,40}$/.test(nome) && tipo && !daAba.some((x) => x.nome === nome)) daAba.push({ nome, tipo });
    }
  } catch (e) { out.falhas.push('aba Navios: ' + String(e.message || e).slice(0, 60)); }
  const listaNavios = [...navios.filter((n) => n.wiki).map((n) => ({ nome: n.nome, tipo: n.tipo, wiki: n.wiki }))];
  for (const n of daAba) {
    if (listaNavios.some((x) => x.nome === n.nome)) continue;
    const t = await tituloNavio(n.nome, n.tipo); if (t) listaNavios.push({ ...n, wiki: t }); else out.falhas.push('sem artigo: ' + n.nome);
  }
  const ISS = 'International Space Station';
  const titulos = [...new Set([...Object.values(MODELOS), ...Object.values(CIVIS).map((x) => x[0]), ...listaNavios.map((n) => n.wiki), ISS])];
  const porTitulo = {};
  for (let i = 0; i < titulos.length; i += 40) {
    const lote = titulos.slice(i, i + 40);
    const j = await pega(`https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=name&titles=${encodeURIComponent(lote.join('|'))}`);
    const ida = {}; for (const n of [...(j.query.normalized || []), ...(j.query.redirects || [])]) ida[n.from] = n.to;
    const img = {}; for (const p of Object.values(j.query.pages || {})) if (p.pageimage) img[p.title] = p.pageimage;
    for (const t of lote) { let x = t; for (let k = 0; k < 3 && ida[x]; k++) x = ida[x]; if (img[x]) porTitulo[t] = img[x]; }
  }
  const arquivos = [...new Set(Object.values(porTitulo))], info = {};
  for (let i = 0; i < arquivos.length; i += 40) {
    const lote = arquivos.slice(i, i + 40).map((a) => 'File:' + a);
    const j = await pega(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=360&titles=${encodeURIComponent(lote.join('|'))}`);
    const ida = {}; for (const n of j.query.normalized || []) ida[n.to] = n.from;
    for (const p of Object.values(j.query.pages || {})) {
      const ii = p.imageinfo?.[0]; if (!ii) continue; // arquivo só da Wikipédia (uso restrito): fica sem foto
      const m = ii.extmetadata || {}, lic = limpa(m.LicenseShortName?.value);
      if (!LIVRE.test(lic)) continue;
      info[(ida[p.title] || p.title).replace(/^File:/, '').replace(/ /g, '_')] = { foto: String(ii.thumburl || '').split('?')[0], credito: limpa(m.Artist?.value) || 'Wikimedia Commons', licenca: lic, pagina: ii.descriptionurl };
    }
  }
  const acha = (t) => { const a = porTitulo[t]; return a ? info[a.replace(/ /g, '_')] : null; };
  // nome curto do modelo militar para a busca de outros ângulos: a sigla com número ("C-17", "KC-135"); sem número, o título todo
  // outro ângulo do navio: pela sigla do casco ("CVN-73") com o nome no arquivo; sem sigla, pelo nome inteiro
  const siglaNavio = (n) => (n.wiki.match(/\(([A-Z-]+-\d+)\)/) || [])[1] || n.nome.replace(/^(USS|USNS|USCGC) /, '');
  const curtoMil = (t) => (t.match(/\b[A-Za-z]{1,4}(?:\/[A-Z])?-\d{1,4}[A-Z]?\b/) || [t])[0];
  // buscas de outros ângulos: todas de uma vez, 6 por vez, para o deploy não demorar
  const tarefas = [
    ...Object.values(MODELOS).map((t) => ({ t, chave: curtoMil(t) })),
    ...Object.values(CIVIS).map(([t, chave]) => ({ t, chave })),
    ...listaNavios.map((n) => ({ t: n.nome, chave: siglaNavio(n) })),
    { t: ISS, chave: 'International Space Station' },
  ];
  const k = (chave, t) => chave + '|' + t;
  const memo = new Map(), fila = [...new Map(tarefas.map((x) => [k(x.chave, x.t), x])).values()];
  await Promise.all(Array.from({ length: 3 }, async () => { while (fila.length) { const x = fila.shift(); memo.set(k(x.chave, x.t), await outras(x.chave, x.t)); } }));
  const comOutras = (f, chave, t) => {
    const extra = (memo.get(k(chave, t)) || []).filter((x) => x.foto !== f?.foto).slice(0, 2);
    if (!f) { const [a, ...r] = extra; return a ? { ...a, outras: r } : null; } // sem foto no artigo: a 1ª do Commons vira a principal
    return extra.length ? { ...f, outras: extra } : f;
  };
  for (const [cod, t] of Object.entries(MODELOS)) { const f = comOutras(acha(t), curtoMil(t), t); if (f) out.modelos[cod] = { ...f, modelo: t }; else out.falhas.push('sem foto: ' + cod); }
  for (const [cod, [t, curto]] of Object.entries(CIVIS)) { const f = comOutras(acha(t), curto, t); if (f) out.civis[cod] = { ...f, modelo: t }; else out.falhas.push('sem foto civil: ' + cod); }
  for (const n of listaNavios) {
    const f = comOutras(acha(n.wiki), siglaNavio(n), n.nome);
    if (f) out.navios[n.nome] = f; else out.falhas.push('sem foto: ' + n.nome);
  }
  const fi = acha(ISS); if (fi) out.iss = comOutras(fi, 'International Space Station', ISS);
} catch (e) { out.falhas.push(String(e.message || e).slice(0, 160)); }
fs.mkdirSync('public/camadas', { recursive: true });
fs.writeFileSync('public/camadas/fotos.json', JSON.stringify(out));
console.log(`fotos: ${Object.keys(out.modelos).length} de ${Object.keys(MODELOS).length} modelos militares, ${Object.keys(out.civis).length} de ${Object.keys(CIVIS).length} civis, ${Object.keys(out.navios).length} navios, ISS ${out.iss ? 'sim' : 'não'}`, out.falhas.join(' | '));
