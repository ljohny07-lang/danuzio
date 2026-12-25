// Assuntos do Danuzio (pedido da equipe, 20/12): subcategorias por tema que aparecem na busca,
// no fim de cada matéria e no destaque "Em alta". Ficam fora do menu para não bagunçar o site.
// A matéria entra no assunto sozinha quando o título, a chamada, a linha fina, o chapéu, o país ou as tags
// têm um dos termos. Também dá para marcar à mão no campo "assuntos" da matéria (ex.: assuntos: ["cuba", "trump"]).
// Termo com * no fim pega o começo da palavra (terremoto* = terremoto, terremotos).

export type Assunto = { slug: string; nome: string; termos: string[]; grupo: string };

export const ASSUNTOS: Assunto[] = [
  // Em destaque
  { slug: 'eua-x-cuba', nome: 'EUA x Cuba', grupo: 'Conflitos', termos: ['cuba', 'cubano*', 'diaz canel', 'havana', 'guantanamo'] },
  { slug: 'ciberataques-ia', nome: 'Ciberataques com IA', grupo: 'Tecnologia', termos: ['ataque hacker', 'ataques hackers', 'hacker*', 'ciberataque*', 'ataque cibernetico', 'ataques ciberneticos', 'ransomware', 'vazamento de dados'] },
  // Conflitos e geopolítica
  { slug: 'conflitos', nome: 'Conflitos', grupo: 'Conflitos', termos: ['conflito*', 'guerra*', 'confronto*', 'tensao', 'invasao', 'invasor', 'bombardeio*', 'ofensiva militar'] },
  { slug: 'diplomacia', nome: 'Diplomacia', grupo: 'Conflitos', termos: ['diplomacia', 'diplomatic*', 'chanceler', 'itamaraty', 'embaixad*', 'g20', 'onu', 'cupula', 'acordo', 'negociac*', 'sancoes', 'sancao', 'departamento de estado', 'marco rubio'] },
  { slug: 'armas', nome: 'Armas', grupo: 'Conflitos', termos: ['arma', 'armas', 'armamento*', 'armado*', 'fuzil', 'fuzis', 'municao'] },
  { slug: 'arsenal', nome: 'Arsenal', grupo: 'Conflitos', termos: ['arsenal', 'arsenais', 'misseis', 'missil', 'ogiva*', 'nuclear', 'nucleares', 'bomba atomica', 'armas'] },
  { slug: 'satelites', nome: 'Satélites', grupo: 'Tecnologia', termos: ['satelite*', 'starlink', 'imagens de satelite', 'orbita'] },
  { slug: 'guerra', nome: 'Guerra', grupo: 'Conflitos', termos: ['guerra*', 'bombardeio*', 'ofensiva militar', 'tropas', 'misseis', 'missil'] },
  { slug: 'ucrania-x-russia', nome: 'Ucrânia x Rússia', grupo: 'Conflitos', termos: ['ucrania', 'ucraniano*', 'zelensky', 'putin', 'russia', 'russo', 'russa', 'kremlin', 'frota fantasma'] },
  { slug: 'israel-x-ira', nome: 'Israel x Irã', grupo: 'Conflitos', termos: ['israel', 'israelense*', 'ira', 'iraniano*', 'netanyahu', 'hamas', 'hezbollah', 'gaza', 'teera'] },
  { slug: 'estreito-de-ormuz', nome: 'Estreito de Ormuz', grupo: 'Conflitos', termos: ['ormuz', 'hormuz'] },
  { slug: 'venezuela', nome: 'Venezuela', grupo: 'Conflitos', termos: ['venezuela', 'venezuelano*', 'maduro'] },
  { slug: 'otan', nome: 'Otan', grupo: 'Conflitos', termos: ['otan', 'nato'] },
  { slug: 'brics', nome: 'Brics', grupo: 'Conflitos', termos: ['brics'] },
  { slug: 'atentados', nome: 'Atentados', grupo: 'Conflitos', termos: ['atentado*', 'terroris*', 'ataque a tiros', 'explosao'] },
  { slug: 'drones', nome: 'Drones', grupo: 'Conflitos', termos: ['drone', 'drones'] },
  // Política
  { slug: 'stf', nome: 'STF', grupo: 'Política', termos: ['stf', 'supremo', 'moraes', 'fux', 'mendonca', 'fachin', 'gilmar', 'dino', 'barroso', 'zanin', 'toffoli', 'carmen lucia', 'nunes marques'] },
  { slug: 'lula', nome: 'Lula', grupo: 'Política', termos: ['lula', 'janja', 'governo lula'] },
  { slug: 'bolsonaro', nome: 'Bolsonaro', grupo: 'Política', termos: ['bolsonaro', 'flavio bolsonaro', 'eduardo bolsonaro', 'michelle bolsonaro'] },
  { slug: 'eleicoes-2026', nome: 'Eleições 2026', grupo: 'Política', termos: ['eleicao', 'eleicoes', 'eleitoral', 'tse', 'diplomado', 'diplomacao', 'candidato*'] },
  { slug: 'congresso', nome: 'Congresso', grupo: 'Política', termos: ['congresso', 'camara', 'senado', 'alcolumbre', 'hugo motta', 'emendas', 'deputado*', 'senador*'] },
  { slug: '8-de-janeiro', nome: '8 de janeiro', grupo: 'Política', termos: ['8 de janeiro', 'lei da dosimetria', 'debora do batom', 'anistia'] },
  { slug: 'trump', nome: 'Trump', grupo: 'Política', termos: ['trump', 'casa branca', 'marco rubio', 'jd vance', 'vance'] },
  { slug: 'casa-branca', nome: 'Casa Branca', grupo: 'Política', termos: ['casa branca'] },
  { slug: 'milei', nome: 'Milei', grupo: 'Política', termos: ['milei'] },
  { slug: 'esquerda-e-direita', nome: 'Esquerda e direita', grupo: 'Política', termos: ['esquerda', 'direita', 'conservador*', 'progressista*', 'comunis*', 'socialis*'] },
  { slug: 'corrupcao', nome: 'Corrupção', grupo: 'Política', termos: ['corrupcao', 'propina', 'desvio*', 'cgu', 'lavagem de dinheiro', 'operacao'] },
  // Mundo
  { slug: 'eua', nome: 'EUA', grupo: 'Países', termos: ['eua', 'estados unidos', 'americano*', 'washington', 'pentagono', 'trump'] },
  { slug: 'america-do-sul', nome: 'América do Sul', grupo: 'Mundo', termos: ['argentina', 'venezuela', 'colombia', 'chile', 'peru', 'bolivia', 'paraguai', 'uruguai', 'equador', 'milei', 'maduro'] },
  { slug: 'america-latina', nome: 'América Latina', grupo: 'Mundo', termos: ['cuba', 'mexico', 'porto rico', 'caribe', 'nicaragua', 'america latina'] },
  { slug: 'europa', nome: 'Europa', grupo: 'Mundo', termos: ['europa', 'europeu*', 'uniao europeia', 'alemanha', 'franca', 'reino unido', 'italia', 'espanha', 'portugal', 'romenia', 'polonia', 'hungria', 'bruxelas'] },
  { slug: 'asia', nome: 'Ásia', grupo: 'Mundo', termos: ['asia', 'china', 'chines*', 'japao', 'coreia do sul', 'coreia do norte', 'kim jong un', 'india', 'taiwan', 'xi jinping'] },
  { slug: 'china', nome: 'China', grupo: 'Países', termos: ['china', 'chines*', 'xi jinping', 'pequim'] },
  { slug: 'japao', nome: 'Japão', grupo: 'Países', termos: ['japao', 'japones*', 'toquio'] },
  { slug: 'oriente-medio', nome: 'Oriente Médio', grupo: 'Mundo', termos: ['oriente medio', 'israel', 'ira', 'gaza', 'siria', 'libano', 'arabia saudita', 'iemen', 'golfo de aden'] },
  { slug: 'africa', nome: 'África', grupo: 'Mundo', termos: ['africa', 'africano*', 'nigeria', 'egito', 'sudao', 'congo'] },
  // Economia e dinheiro
  { slug: 'financas', nome: 'Finanças', grupo: 'Economia', termos: ['financas', 'investimento*', 'bolsa', 'ibovespa', 'acoes', 'dividendos', 'juros', 'selic', 'inflacao'] },
  { slug: 'dinheiro', nome: 'Dinheiro', grupo: 'Economia', termos: ['dinheiro', 'pix', 'salario*', 'imposto*', 'imposto de renda', 'receita federal', 'tarifa*', 'preco*'] },
  { slug: 'bancos', nome: 'Bancos', grupo: 'Economia', termos: ['banco', 'bancos', 'banco central', 'bancario*'] },
  { slug: 'impostos', nome: 'Impostos', grupo: 'Economia', termos: ['imposto*', 'tributaria', 'tributo*', 'taxacao', 'receita federal', 'ibs', 'cbs'] },
  { slug: 'empresas', nome: 'Empresas', grupo: 'Economia', termos: ['empresa*', 'recuperacao judicial', 'falencia', 'demissao', 'demissoes'] },
  { slug: 'bilionarios', nome: 'Bilionários', grupo: 'Economia', termos: ['bilionario*', 'elon musk', 'musk', 'bezos', 'zuckerberg', 'bill gates'] },
  { slug: 'elon-musk', nome: 'Elon Musk', grupo: 'Economia', termos: ['elon musk', 'musk', 'spacex', 'tesla', 'starlink'] },
  { slug: 'petroleo', nome: 'Petróleo', grupo: 'Economia', termos: ['petroleo', 'petroleiro*', 'petrobras', 'opep', 'brent', 'combustive*', 'gasolina', 'diesel'] },
  { slug: 'rede-eletrica', nome: 'Rede elétrica', grupo: 'Economia', termos: ['rede eletrica', 'apagao', 'apagoes', 'energia eletrica', 'falta de energia', 'conta de luz', 'aneel'] },
  { slug: 'mercado', nome: 'Mercado', grupo: 'Economia', termos: ['mercado', 'dolar', 'bitcoin', 'cripto*', 'nasdaq', 'wall street'] },
  // Tecnologia
  { slug: 'ia', nome: 'IA', grupo: 'Tecnologia', termos: ['inteligencia artificial', 'ia', 'chatgpt', 'openai', 'anthropic', 'claude', 'gemini', 'deepmind', 'nvidia'] },
  { slug: 'modelos-de-ia', nome: 'Modelos de IA', grupo: 'Tecnologia', termos: ['chatgpt', 'openai', 'anthropic', 'claude', 'gemini', 'deepmind', 'grok', 'llama', 'modelo de ia', 'modelos de ia'] },
  { slug: 'robotica', nome: 'Robótica', grupo: 'Tecnologia', termos: ['robo', 'robos', 'robotica', 'humanoide*'] },
  { slug: 'big-techs', nome: 'Big techs', grupo: 'Tecnologia', termos: ['meta', 'google', 'apple', 'microsoft', 'amazon', 'big tech*', 'x twitter'] },
  { slug: 'espaco', nome: 'Espaço', grupo: 'Tecnologia', termos: ['spacex', 'nasa', 'foguete*', 'satelite*', 'espacial', 'lua', 'marte'] },
  { slug: 'golpes', nome: 'Golpes', grupo: 'Tecnologia', termos: ['golpe*', 'fraude*', 'estelionato'] },
  // Segurança
  { slug: 'faccoes-criminosas', nome: 'Facções criminosas', grupo: 'Segurança', termos: ['faccao', 'faccoes', 'faccao criminosa', 'comando vermelho', 'pcc', 'primeiro comando da capital', 'tren de aragua', 'cv'] },
  { slug: 'espionagem', nome: 'Espionagem', grupo: 'Segurança', termos: ['espionagem', 'espiao', 'espioes', 'espia*', 'agente secreto', 'inteligencia militar', 'grampo*', 'vigilancia'] },
  { slug: 'agencias-de-espionagem', nome: 'Agências de espionagem', grupo: 'Segurança', termos: ['cia', 'mossad', 'fsb', 'kgb', 'gru', 'mi6', 'mi5', 'abin', 'nsa', 'fbi', 'servico de inteligencia', 'agencia de inteligencia', 'abin paralela'] },
  { slug: 'crime-organizado', nome: 'Crime organizado', grupo: 'Segurança', termos: ['faccao', 'faccoes', 'comando vermelho', 'pcc', 'milicia*', 'trafico', 'narcotrafico', 'cartel*'] },
  { slug: 'roubos', nome: 'Roubos', grupo: 'Segurança', termos: ['roubo*', 'furto*', 'furtada', 'furtado', 'assalto*', 'arrastao'] },
  { slug: 'prisoes', nome: 'Prisões', grupo: 'Segurança', termos: ['preso', 'presa', 'presos', 'prisao', 'presidio', 'condenado*', 'condena'] },
  // Desastres e emergências
  { slug: 'emergencias', nome: 'Emergências', grupo: 'Desastres', termos: ['emergencia*', 'defesa civil', 'resgate*', 'alerta'] },
  { slug: 'desastres', nome: 'Desastres', grupo: 'Desastres', termos: ['desastre*', 'tragedia*', 'vendaval', 'temporal', 'enchente*', 'deslizamento*', 'incendio*'] },
  { slug: 'chuvas', nome: 'Chuvas e enchentes', grupo: 'Desastres', termos: ['chuva*', 'alagamento*', 'alagad*', 'enchente*', 'inundac*', 'inundad*', 'temporal', 'tempestade*', 'vendaval', 'transbord*'] },
  { slug: 'terremotos', nome: 'Terremotos', grupo: 'Desastres', termos: ['terremoto*', 'sismo*', 'abalo sismico', 'tsunami*'] },
  { slug: 'tornados', nome: 'Tornados', grupo: 'Desastres', termos: ['tornado*'] },
  { slug: 'furacoes', nome: 'Furacões', grupo: 'Desastres', termos: ['furacao', 'furacoes', 'tufao', 'ciclone*'] },
  { slug: 'clima', nome: 'Clima', grupo: 'Desastres', termos: ['calor', 'onda de calor', 'frio', 'seca', 'el nino', 'la nina', 'clima', 'climatic*'] },
  // Saúde
  { slug: 'doencas', nome: 'Doenças', grupo: 'Saúde', termos: ['doenca*', 'mpox', 'dengue', 'covid', 'gripe', 'virus', 'cancer', 'infeccao', 'internado*', 'internada'] },
  { slug: 'epidemias', nome: 'Epidemias', grupo: 'Saúde', termos: ['epidemia*', 'pandemia*', 'surto*', 'mpox', 'dengue', 'oms'] },
  // Defesa e aviação
  { slug: 'forcas-armadas', nome: 'Forças Armadas', grupo: 'Defesa', termos: ['forcas armadas', 'exercito', 'marinha', 'fab', 'aeronautica', 'militar', 'militares'] },
  { slug: 'avioes-militares', nome: 'Aviões militares', grupo: 'Defesa', termos: ['gripen', 'f 35', 'f 16', 'c 130j', 'c 130', 'caca*', 'boeing 767', 'kc 390', 'b 52'] },
  { slug: 'aviacao-civil', nome: 'Aviação civil', grupo: 'Defesa', termos: ['aviao', 'avioes', 'voo', 'voos', 'aeroporto*', 'companhia aerea', 'latam', 'gol', 'azul', 'embraer', 'boeing', 'airbus'] },
  // Países (EUA, China, Japão e Venezuela já estão acima)
  { slug: 'brasil', nome: 'Brasil', grupo: 'Países', termos: ['brasil', 'brasileiro*'] },
  { slug: 'cuba', nome: 'Cuba', grupo: 'Países', termos: ['cuba', 'cubano*', 'havana'] },
  { slug: 'russia', nome: 'Rússia', grupo: 'Países', termos: ['russia', 'russo', 'russa', 'russos', 'kremlin', 'putin', 'moscou'] },
  { slug: 'ucrania', nome: 'Ucrânia', grupo: 'Países', termos: ['ucrania', 'ucraniano*', 'kiev', 'zelensky'] },
  { slug: 'israel', nome: 'Israel', grupo: 'Países', termos: ['israel', 'israelense*', 'netanyahu'] },
  { slug: 'ira', nome: 'Irã', grupo: 'Países', termos: ['ira', 'iraniano*', 'teera'] },
  { slug: 'argentina', nome: 'Argentina', grupo: 'Países', termos: ['argentina', 'argentino*', 'milei'] },
  { slug: 'mexico', nome: 'México', grupo: 'Países', termos: ['mexico', 'mexicano*'] },
  { slug: 'coreia-do-norte', nome: 'Coreia do Norte', grupo: 'Países', termos: ['coreia do norte', 'kim jong un', 'pyongyang'] },
  { slug: 'coreia-do-sul', nome: 'Coreia do Sul', grupo: 'Países', termos: ['coreia do sul', 'seul'] },
  { slug: 'taiwan', nome: 'Taiwan', grupo: 'Países', termos: ['taiwan'] },
  { slug: 'india', nome: 'Índia', grupo: 'Países', termos: ['india', 'indiano*'] },
  { slug: 'alemanha', nome: 'Alemanha', grupo: 'Países', termos: ['alemanha', 'alemao', 'alema', 'berlim'] },
  { slug: 'franca', nome: 'França', grupo: 'Países', termos: ['franca', 'frances', 'francesa', 'macron', 'paris'] },
  { slug: 'reino-unido', nome: 'Reino Unido', grupo: 'Países', termos: ['reino unido', 'britanico*', 'londres', 'inglaterra'] },
  { slug: 'romenia', nome: 'Romênia', grupo: 'Países', termos: ['romenia', 'romeno*'] },
  // Forças e agências (equipe, 20/12)
  { slug: 'forcas-especiais', nome: 'Forças especiais', grupo: 'Defesa', termos: ['forcas especiais', 'forca especial', 'operacoes especiais', 'navy seal*', 'delta force', 'spetsnaz', 'bope', 'core', 'gate', 'cot', 'comandos'] },
  { slug: 'policia', nome: 'Polícia', grupo: 'Segurança', termos: ['policia*', 'policial', 'policiais', 'pm', 'pc', 'pf', 'prf', 'pmerj', 'pmesp', 'rota', 'bope', 'operacao policial', 'delegado*', 'delegacia'] },
  { slug: 'policia-militar', nome: 'PM', grupo: 'Segurança', termos: ['policia militar', 'pm', 'pms', 'rota', 'bope', 'pmerj', 'pmesp'] },
  { slug: 'policia-civil', nome: 'Polícia Civil', grupo: 'Segurança', termos: ['policia civil', 'pc', 'delegado*', 'delegacia'] },
  { slug: 'policia-federal', nome: 'PF', grupo: 'Segurança', termos: ['policia federal', 'pf', 'operacao da pf'] },
  { slug: 'prf', nome: 'PRF', grupo: 'Segurança', termos: ['policia rodoviaria federal', 'prf'] },
  { slug: 'abin', nome: 'Abin', grupo: 'Segurança', termos: ['abin', 'abin paralela', 'agencia brasileira de inteligencia'] },
  { slug: 'fbi', nome: 'FBI', grupo: 'Segurança', termos: ['fbi', 'kash patel'] },
  { slug: 'cia', nome: 'CIA', grupo: 'Segurança', termos: ['cia', 'agencia central de inteligencia'] },
  { slug: 'mi6', nome: 'MI6', grupo: 'Segurança', termos: ['mi6', 'mi5'] },
  { slug: 'mossad', nome: 'Mossad', grupo: 'Segurança', termos: ['mossad', 'shin bet'] },
  // Outros assuntos procurados (pesquisa, 20/12)
  { slug: 'nuclear', nome: 'Nuclear', grupo: 'Conflitos', termos: ['nuclear', 'nucleares', 'ogiva*', 'bomba atomica', 'uranio', 'enriquecimento'] },
  { slug: 'sancoes-e-tarifas', nome: 'Sanções e tarifas', grupo: 'Economia', termos: ['sancao', 'sancoes', 'tarifa*', 'tarifaco', 'embargo*', 'bloqueio economico', 'lei magnitsky', 'magnitsky'] },
  { slug: 'imigracao', nome: 'Imigração', grupo: 'Mundo', termos: ['imigra*', 'migrante*', 'deportac*', 'deportado*', 'ice', 'refugiado*', 'fronteira*', 'asilo'] },
  { slug: 'narcotrafico', nome: 'Narcotráfico', grupo: 'Segurança', termos: ['narcotrafic*', 'trafico de drogas', 'cocaina', 'fentanil', 'cartel*', 'drogas'] },
  { slug: 'censura', nome: 'Censura', grupo: 'Sociedade', termos: ['censura', 'liberdade de expressao', 'derrubada de perfis', 'perfis suspensos', 'bloqueio do x', 'moderacao'] },
  { slug: 'redes-sociais', nome: 'Redes sociais', grupo: 'Tecnologia', termos: ['redes sociais', 'instagram', 'tiktok', 'facebook', 'whatsapp', 'telegram', 'youtube', 'x twitter', 'influenciador*'] },
  { slug: 'fake-news', nome: 'Fake news', grupo: 'Sociedade', termos: ['fake news', 'desinformac*', 'checagem', 'boato*'] },
  { slug: 'criptomoedas', nome: 'Criptomoedas', grupo: 'Economia', termos: ['bitcoin', 'cripto*', 'ethereum', 'stablecoin*', 'polymarket'] },
  { slug: 'dolar', nome: 'Dólar', grupo: 'Economia', termos: ['dolar', 'cambio'] },
  { slug: 'inss-e-aposentadoria', nome: 'INSS e aposentadoria', grupo: 'Economia', termos: ['inss', 'aposentad*', 'previdencia', 'beneficio*', 'bolsa familia'] },
  { slug: 'agro', nome: 'Agro', grupo: 'Economia', termos: ['agro', 'agronegocio', 'soja', 'milho', 'pecuaria', 'safra*', 'mst'] },
  { slug: 'amazonia', nome: 'Amazônia', grupo: 'Brasil', termos: ['amazonia', 'amazonas', 'manaus', 'yanomami', 'garimpo*', 'desmatamento', 'queimada*'] },
  { slug: 'meio-ambiente', nome: 'Meio ambiente', grupo: 'Brasil', termos: ['meio ambiente', 'ambiental', 'desmatamento', 'queimada*', 'cop30', 'cop 30', 'clima'] },
  { slug: 'vulcoes', nome: 'Vulcões', grupo: 'Desastres', termos: ['vulcao', 'vulcoes', 'erupc*'] },
  { slug: 'incendios', nome: 'Incêndios', grupo: 'Desastres', termos: ['incendio*', 'fogo', 'queimada*', 'pegar fogo'] },
  { slug: 'acidentes', nome: 'Acidentes', grupo: 'Desastres', termos: ['acidente*', 'queda de aviao', 'naufragio', 'colisao', 'descarrilamento'] },
  { slug: 'vacinas', nome: 'Vacinas', grupo: 'Saúde', termos: ['vacina*', 'vacinac*', 'imunizac*'] },
  { slug: 'sus', nome: 'SUS e saúde pública', grupo: 'Saúde', termos: ['sus', 'ministerio da saude', 'anvisa', 'hospital*', 'pronto socorro', 'fila de cirurgia'] },
  { slug: 'vaticano', nome: 'Papa e Vaticano', grupo: 'Sociedade', termos: ['papa', 'vaticano', 'leao xiv', 'igreja catolica'] },
  { slug: 'ditaduras', nome: 'Ditaduras', grupo: 'Conflitos', termos: ['ditadura*', 'ditador*', 'regime', 'presos politicos', 'preso politico'] },
  { slug: 'groenlandia', nome: 'Groenlândia', grupo: 'Países', termos: ['groenlandia'] },
  { slug: 'canal-do-panama', nome: 'Canal do Panamá', grupo: 'Conflitos', termos: ['canal do panama', 'panama'] },
  { slug: 'mar-do-sul-da-china', nome: 'Mar do Sul da China', grupo: 'Conflitos', termos: ['mar do sul da china', 'filipinas', 'taiwan'] },
  { slug: 'mar-negro', nome: 'Mar Negro', grupo: 'Conflitos', termos: ['mar negro', 'crimeia', 'odessa'] },
  { slug: 'copa-do-mundo', nome: 'Copa do Mundo 2026', grupo: 'Sociedade', termos: ['copa do mundo', 'copa 2026', 'selecao brasileira', 'ancelotti'] },
  // Outros
  { slug: 'religioes', nome: 'Religiões', grupo: 'Sociedade', termos: ['religiao', 'religioes', 'religios*', 'igreja*', 'cristao*', 'cristianismo', 'evangelic*', 'catolic*', 'papa', 'pascoa', 'missa do galo', 'culto', 'cultos', 'templo', 'templos', 'islam*', 'muculman*', 'judeu*', 'judaism*', 'pessach', 'eid'] },
  { slug: 'viagens', nome: 'Viagens', grupo: 'Sociedade', termos: ['viagem', 'viagens', 'turismo', 'turista*', 'passaporte', 'visto'] },
  { slug: 'famosos', nome: 'Famosos', grupo: 'Sociedade', termos: ['neymar', 'deolane', 'famoso*', 'celebridade*', 'influenciador*'] },
  { slug: 'direitos-humanos', nome: 'Direitos humanos', grupo: 'Sociedade', termos: ['direitos humanos', 'aborto', 'conanda', 'liberdade de expressao', 'censura'] },
  { slug: 'mapas', nome: 'Mapas', grupo: 'Formato', termos: ['mapa', 'mapas'] },
  { slug: 'graficos', nome: 'Gráficos', grupo: 'Formato', termos: ['grafico', 'graficos', 'infografico'] },
  { slug: 'osint', nome: 'OSINT', grupo: 'Formato', termos: ['osint', 'imagens de satelite', 'rastreamento', 'flightradar', 'adsb'] },
];

// Destaque "Em alta". Os da lista fixa vêm primeiro (EUA x Cuba na frente, pedido da equipe);
// depois entram sozinhos os assuntos com mais matérias nas últimas 72 horas.
export const EM_ALTA_FIXOS = ['eua-x-cuba', 'ciberataques-ia', 'chuvas'];  // Chuvas e enchentes fixo a pedido da equipe (20/12)

const norm = (v: string) => ' ' + v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const casa = (texto: string, termo: string) => {
  if (termo.endsWith('*')) return texto.includes(' ' + norm(termo.slice(0, -1)).trim());
  return texto.includes(norm(termo));
};

export const assuntosDe = (d: any): string[] => {
  const manual = (Array.isArray(d.assuntos) ? d.assuntos : []).map((s: string) => norm(s).trim().replace(/ /g, '-'));
  const texto = norm([d.titulo, d.chamada, d.linhaFina, d.chapeu, d.pais, ...(d.tags || [])].filter(Boolean).join(' | '));
  const auto = ASSUNTOS.filter((a) => a.termos.some((t) => casa(texto, t))).map((a) => a.slug);
  return [...new Set([...manual, ...auto])].filter((s) => ASSUNTOS.some((a) => a.slug === s));
};

export const nomeAssunto = (slug: string) => ASSUNTOS.find((a) => a.slug === slug)?.nome || slug;

export const emAlta = (lista: any[], max = 8) => {
  const limite = Date.now() - 72 * 3600 * 1000;
  const conta = new Map<string, number>();
  for (const n of lista) {
    if (new Date(n.data.data).getTime() < limite) continue;
    for (const s of assuntosDe(n.data)) conta.set(s, (conta.get(s) || 0) + 1);
  }
  // países e assuntos muito largos não entram sozinhos no destaque
  const fora = new Set([...EM_ALTA_FIXOS, 'america-latina', 'america-do-sul', 'cuba', ...ASSUNTOS.filter((a) => a.grupo === 'Países').map((a) => a.slug)]);
  const auto = [...conta.entries()].filter(([s, c]) => c >= 2 && !fora.has(s)).sort((a, b) => b[1] - a[1]).map(([s]) => s);
  return [...EM_ALTA_FIXOS, ...auto].slice(0, max).map((s) => ({ slug: s, nome: nomeAssunto(s), destaque: s === EM_ALTA_FIXOS[0] }));
};
