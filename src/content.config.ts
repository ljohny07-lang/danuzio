// Formato de cada notícia (um arquivo .md em src/content/noticias)
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
const EDS = ['brasil','mundo','geopolitica','osint','politica','economia','defesa','tecnologia','atualidades','videos','analises','saude','justica','desastres','seguranca','esportes'] as const;

const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/noticias' }),
  schema: z.object({
    titulo: z.string(),                       // headline
    chamada: z.string().optional(),           // frase curta da faixa DN BREAKING NEWS (65 a 95 caracteres)
    chapeu: z.string().optional(),            // ex.: "CÂMARA APROVA:"
    linhaFina: z.string().optional(),
    data: z.coerce.date(),
    atualizado: z.coerce.date().optional(),
    editoria: z.enum(EDS),
    editorias: z.array(z.enum(EDS)).default([]),
    pais: z.string().default('Brasil'),
    bandeira: z.string().default('🇧🇷'),
    status: z.enum(['urgente','desenvolvimento','confirmado','normal']).default('normal'),
    breaking: z.boolean().default(false),     // entra na faixa e no /agora
    destaque: z.boolean().default(false),     // manchete da capa
    imagem: z.string().optional(),            // URL (R2) da foto em WebP
    imagemCredito: z.string().optional(),     // ex.: "Imagem: Reprodução/Agência Brasil"
    video: z.string().optional(),
    autor: z.string().default('Redação Danuzio Neto'),
    telegram: z.string().url().optional(),    // link do post no Telegram do Danuzio
    fontes: z.array(z.object({ nome: z.string(), url: z.string().url().optional() })).default([]),
    atualizacoes: z.array(z.object({ hora: z.coerce.date(), texto: z.string() })).default([]),
    tags: z.array(z.string()).default([]),
    exemplo: z.boolean().default(false),      // notícia de exemplo, apagar antes de lançar
  }),
});

export const collections = { noticias };
