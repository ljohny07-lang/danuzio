// Matérias dos últimos 10 dias para o site reconhecer sozinho o alerta do mesmo fato (equipe, 24/12: "todas têm que
// ficar sincronizadas"). /api/urgente lê esta lista e marca em cada alerta a matéria do mesmo fato (campo "mat").
import { todas, link } from '../lib/noticias';
export async function GET() {
  const limite = Date.now() - 10 * 24 * 3600e3;
  const itens = (await todas())
    .filter((n) => new Date(n.data.data).getTime() >= limite)
    .map((n) => ({
      u: link(n.id),
      t: n.data.titulo,
      ...(n.data.chamada ? { c: n.data.chamada } : {}),
      x: [n.data.titulo, n.data.chamada, n.data.linhaFina].filter(Boolean).join(' '),
      dt: new Date(n.data.data).toISOString(),
      p: n.data.pais || '',
      ...(n.data.local ? { lat: n.data.local.lat, lon: n.data.local.lon, l: n.data.local.nome } : {}),
      ...(n.data.alertaRef ? { ref: String(n.data.alertaRef).trim().toUpperCase() } : {}),
    }));
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), itens }), { headers: { 'Content-Type': 'application/json' } });
}
