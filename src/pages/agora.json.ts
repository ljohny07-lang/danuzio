// Lista do DN BREAKING NEWS em JSON, lida pela capa e pelo /agora para atualizar sem recarregar
import { breaking, link } from '../lib/noticias';
import { hora, dia, EDITORIAS } from '../lib/site';
import { codigoBandeira } from '../lib/bandeira';
export async function GET() {
  const itens = (await breaking()).slice(0, 50).map((n) => ({
    id: n.id, u: link(n.id), dt: n.data.data.toISOString(), h: hora(n.data.data), d: dia(n.data.data), b: n.data.bandeira, f: codigoBandeira(n.data.bandeira),
    t: n.data.chamada || n.data.titulo, e: EDITORIAS[n.data.editoria], s: n.data.status, p: n.data.pais, k: !!n.data.breaking,
  }));
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), itens }), { headers: { 'Content-Type': 'application/json' } });
}
