// Formato de cada notícia (um arquivo .md em src/content/noticias)
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
const EDS = ['brasil','mundo','geopolitica','osint','politica','economia','defesa','tecnologia','atualidades','videos','analises','saude','justica','desastres','seguranca','esportes','aviacao'] as const;

// Normaliza o que vem dos agentes e do painel, para a matéria nunca sumir das listas:
// "Geopolítica" -> "geopolitica", "mundo, osint" -> ["mundo","osint"], data sem fuso -> horário de Brasília.
const semAcento = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const ed = z.preprocess((v) => (typeof v === 'string' ? semAcento(v) : v), z.enum(EDS, { errorMap: () => ({ message: `editoria inválida. Use uma destas: ${EDS.join(', ')}` }) }));
const lista = (v: unknown) => (v == null || v === '' ? [] : typeof v === 'string' ? v.split(',') : v);
const dataBR = z.preprocess((v) => {
  if (typeof v === 'string') { const t = v.trim().replace(' ', 'T'); return /([zZ]|[+-]\d\d:?\d\d)$/.test(t) ? t : `${t.length === 16 ? t + ':00' : t}-03:00`; }
  return v;
}, z.coerce.date({ errorMap: () => ({ message: 'data inválida. Use 2026-12-19T16:03:00-03:00' }) }));

const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/noticias' }),
  schema: z.object({
    titulo: z.string().min(5, 'falta o título'),  // headline
    chamada: z.string().optional(),           // frase curta da faixa DN BREAKING NEWS (65 a 95 caracteres)
    chapeu: z.string().optional(),            // ex.: "CÂMARA APROVA:"
    linhaFina: z.string().optional(),
    data: dataBR,
    atualizado: dataBR.optional(),
    editoria: ed,
    editorias: z.preprocess(lista, z.array(ed)).default([]),
    pais: z.string().default('Brasil'),
    bandeira: z.string().default('🇧🇷'),
    local: z.object({ nome: z.string(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(), // onde aconteceu, para a página Mapa
    status: z.enum(['urgente','desenvolvimento','confirmado','normal']).default('normal'),
    breaking: z.boolean().default(false),     // true só para fato grande e recente: entra na faixa DN BREAKING NEWS (Agora e listas recebem todas)
    destaque: z.boolean().default(false),     // manchete da capa
    alerta: z.boolean().default(false),       // true = manda alerta no celular de quem ativou (uma vez só; só urgência real)
    imagem: z.string().optional(),            // URL (R2) da foto em WebP
    imagemCredito: z.string().optional(),     // ex.: "Imagem: Reprodução/Agência Brasil"
    video: z.string().optional(),
    autor: z.string().optional(),            // deixe vazio: o site assina com o editor de IA da editoria (lib/site.ts)
    telegram: z.string().url().optional(),    // link do post no Telegram do Danuzio
    fontes: z.array(z.object({ nome: z.string(), url: z.string().url().optional() })).default([]),
    atualizacoes: z.array(z.object({ hora: z.coerce.date(), texto: z.string() })).default([]),
    tags: z.preprocess(lista, z.array(z.string())).default([]),
    fato: z.string().optional(),              // mesmo texto em matérias sobre o mesmo fato (ex.: "ataque-russo-ucrania-23-12"): na faixa e no alto da capa fica só a mais nova
    alertaRef: z.string().optional(),         // código do alerta do Agora que originou a matéria (coluna "Ref" da planilha do Gemini)
    assuntos: z.preprocess(lista, z.array(z.string())).default([]), // assuntos marcados à mão (além dos automáticos), ex.: ["eua-x-cuba"]
    exemplo: z.boolean().default(false),      // notícia de exemplo, apagar antes de lançar
  }),
});

// Alertas curtos do Agora escritos pela equipe (sem matéria). Somem sozinhos depois de "horas".
const urgentes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/urgentes' }),
  schema: z.object({
    texto: z.string().min(10).max(160, 'alerta curto: até 160 caracteres'),
    nivel: z.enum(['extremo', 'alerta']).default('alerta'),
    data: dataBR,
    horas: z.number().min(1).max(72).default(12),
    fonte: z.string().min(2, 'diga a fonte oficial'),
    url: z.string().url().optional(),
    local: z.object({ nome: z.string(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(),
  }),
});

// Situação de emergência e calamidade (decretos), para o Mapa. Saem sozinhas depois de "fim".
const emergencias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/emergencias' }),
  schema: z.object({
    titulo: z.string().min(5),
    nivel: z.enum(['emergencia', 'calamidade']).default('emergencia'),
    local: z.string(),
    resumo: z.string().max(600),
    inicio: dataBR,
    fim: dataBR,
    fonte: z.string().min(2, 'diga a fonte oficial'),
    url: z.string().url().optional(),
    pontos: z.array(z.object({ nome: z.string(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })).min(1),
  }),
});

export const collections = { noticias, urgentes, emergencias };
