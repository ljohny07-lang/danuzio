// Fotos dos modelos de avião e dos navios da camada Militar (pedido da equipe, 22/12).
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
const navios = JSON.parse(fs.readFileSync('public/navios-eua.json', 'utf8')).navios;
const titulos = [...new Set([...Object.values(MODELOS), ...navios.map((n) => n.wiki).filter(Boolean)])];
const LIVRE = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -]\d(\.\d)?)/i;
const limpa = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
const pega = (url) => fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); });
const out = { atualizado: new Date().toISOString(), modelos: {}, navios: {}, falhas: [] };
try {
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
  for (const [cod, t] of Object.entries(MODELOS)) { const f = acha(t); if (f) out.modelos[cod] = { ...f, modelo: t }; }
  for (const n of navios) { const f = n.wiki && acha(n.wiki); if (f) out.navios[n.nome] = f; }
} catch (e) { out.falhas.push(String(e.message || e).slice(0, 160)); }
fs.mkdirSync('public/camadas', { recursive: true });
fs.writeFileSync('public/camadas/fotos.json', JSON.stringify(out));
console.log(`fotos: ${Object.keys(out.modelos).length} de ${Object.keys(MODELOS).length} modelos, ${Object.keys(out.navios).length} de ${navios.length} navios`, out.falhas.join(' '));
