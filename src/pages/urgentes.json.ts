// Alertas escritos pela equipe (src/content/urgentes), lidos por /api/urgente junto com os automáticos
import { getCollection } from 'astro:content';
export async function GET() {
  const itens = (await getCollection('urgentes')).map((u) => ({
    id: 'eq-' + u.id, tipo: 'equipe', nivel: u.data.nivel, data: u.data.data.toISOString(), horas: u.data.horas,
    texto: u.data.texto, nota: '', fonte: u.data.fonte, url: u.data.url || '',
    ...(u.data.local ? { lat: u.data.local.lat, lon: u.data.local.lon, local: u.data.local.nome } : {}),
  }));
  return new Response(JSON.stringify({ itens }), { headers: { 'Content-Type': 'application/json' } });
}
