// Situações de emergência e calamidade (pasta src/content/emergencias), para o Mapa.
// O site é estático: o Mapa esconde sozinho as que já passaram da data "fim".
import { getCollection } from 'astro:content';
export async function GET() {
  const itens = (await getCollection('emergencias')).map((e) => ({
    id: e.id, titulo: e.data.titulo, nivel: e.data.nivel, local: e.data.local, resumo: e.data.resumo,
    inicio: e.data.inicio.toISOString(), fim: e.data.fim.toISOString(), fonte: e.data.fonte, url: e.data.url || '', pontos: e.data.pontos,
  }));
  return new Response(JSON.stringify({ itens }), { headers: { 'Content-Type': 'application/json' } });
}
