// Base do "Em alta" automático (equipe, 24/12): assuntos com os termos e as matérias dos últimos 7 dias.
// A função /api/emalta cruza isto com os alertas do Agora e com o que está em alta no Google Trends e na Wikipédia.
import { todas, link } from '../lib/noticias';
import { ASSUNTOS, EM_ALTA_FIXOS, assuntosDe } from '../lib/assuntos';
export async function GET() {
  const lista = await todas();
  const limite = Date.now() - 7 * 24 * 3600e3;
  const comPagina = new Set(lista.flatMap((n) => assuntosDe(n.data)));
  const materias = lista.filter((n) => new Date(n.data.data).getTime() >= limite).map((n) => ({
    t: new Date(n.data.data).toISOString(), u: link(n.id), ti: n.data.titulo,
    x: [n.data.titulo, n.data.chamada, n.data.linhaFina, n.data.chapeu, n.data.pais, ...(n.data.tags || [])].filter(Boolean).join(' | '),
    a: assuntosDe(n.data),
  }));
  const assuntos = ASSUNTOS.map((a) => ({ s: a.slug, n: a.nome, g: a.grupo, t: a.termos, p: comPagina.has(a.slug) }));
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), fixos: EM_ALTA_FIXOS, assuntos, materias }), { headers: { 'Content-Type': 'application/json' } });
}
