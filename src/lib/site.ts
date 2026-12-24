// Dados gerais do portal. Ajuste aqui nome, links e editorias.
export const SITE = {
  nome: 'Danuzio Neto',
  slogan: 'OSINT, Geopolítica e Atualidades',
  descricao: 'Portal de notícias do Danuzio Neto: Brasil, mundo, geopolítica e OSINT, com atualização em tempo real.',
  breakingGrafia: 'junta' as 'separada' | 'junta',  // "DN BREAKING NEWS" ou "DNBREAKINGNEWS"
  anuncios: false,                                      // publicidade desligada por enquanto (equipe, 23/12); true religa os espaços de patrocinador
  // Patrocinadores do site antigo (ok da equipe em 20/dez). Sem link até ele mandar os endereços novos.
  patrocinadores: [
    { nome: 'Daily Talks', imagem: '/imagens/anuncios/daily-talks.webp', alt: 'Daily Talks: agende sua aula de inglês. Aprenda inglês do zero com aulas personalizadas ao seu ritmo.', largura: 1568, altura: 313, link: '' },
  ] as { nome: string; imagem: string; alt: string; largura: number; altura: number; link: string }[],
  redes: {
    telegram: 'https://t.me/profdanuzioneto',
    x: 'https://x.com/danuzioneto',
    instagram: 'https://www.instagram.com/danuzioneto/',
    threads: 'https://www.threads.com/@danuzioneto',
    facebook: 'https://www.facebook.com/danuzionetoferreira',
    youtube: 'https://www.youtube.com/@danuzioneto',
    tiktok: 'https://www.tiktok.com/@profdanuzioneto',
  },
};

export const EDITORIAS: Record<string, string> = {
  brasil: 'Brasil', mundo: 'Mundo', geopolitica: 'Geopolítica', osint: 'OSINT',
  politica: 'Política', economia: 'Economia', defesa: 'Defesa', tecnologia: 'Tecnologia',
  atualidades: 'Atualidades', videos: 'Vídeos', analises: 'Análises',
  saude: 'Saúde', justica: 'Justiça', desastres: 'Desastres', seguranca: 'Segurança', esportes: 'Esportes', aviacao: 'Aviação',
};
export const MENU = ['brasil','mundo','geopolitica','osint','politica','economia','defesa','aviacao','justica','saude','videos'];
// todas as editorias de uma matéria (a principal primeiro)
export const edsDe = (d: any): string[] => [...new Set([d.editoria, ...(d.editorias || [])])];

export const STATUS: Record<string, string> = {
  urgente: 'Urgente', desenvolvimento: 'Em desenvolvimento', confirmado: 'Confirmado', normal: '',
};

const TZ = 'America/Sao_Paulo';
export const hora = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d);
export const dia = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: 'short' }).format(d).replace('.', '');
export const diaLongo = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, dateStyle: 'long' }).format(d);
export const dataHora = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(d);
export const chaveDia = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

// Título sem quebrar palavra com hífen no fim da linha (ex.: "C-130J", "F-35"). Devolve HTML seguro.
export const semQuebra = (t: string) =>
  t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
   .replace(/(\S*\w-\w\S*)/g, '<span class="nq">$1</span>');

// Assinatura das matérias (equipe, 24/12): seis editores de IA no lugar de "Redação Danuzio Neto". O "IA" vai sempre junto do nome.
// O site escolhe o editor pela editoria principal; editorias fora da divisão usam a próxima editoria marcada que tenha editor,
// e, sem nenhuma, Esportes e Atualidades ficam com Ana, Análises com Thiago e Vídeos com Rafael.
// Matéria com outro autor preenchido (que não seja "Redação ...") mantém o autor.
export const EDITORES: Record<string, string> = {
  brasil: 'Ana, editora IA', politica: 'Ana, editora IA',
  mundo: 'Thiago, editor IA', geopolitica: 'Thiago, editor IA',
  defesa: 'Rafael, editor IA', aviacao: 'Rafael, editor IA', osint: 'Rafael, editor IA',
  economia: 'Clara, editora IA', tecnologia: 'Clara, editora IA',
  justica: 'Marina, editora IA', seguranca: 'Marina, editora IA',
  saude: 'Lucas, editor IA', desastres: 'Lucas, editor IA',
};
const EDITOR_RESTO: Record<string, string> = { esportes: 'brasil', atualidades: 'brasil', analises: 'mundo', videos: 'osint' };
export const assinatura = (d: any): string => {
  if (d.autor && !/^reda/i.test(d.autor)) return d.autor;
  const eds = edsDe(d);
  const e = eds.find((x) => EDITORES[x]) || EDITOR_RESTO[d.editoria] || 'brasil';
  return EDITORES[e];
};
