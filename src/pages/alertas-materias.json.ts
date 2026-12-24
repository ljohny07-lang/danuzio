// Ligação entre alerta do Agora e matéria (equipe, 24/12): a matéria guarda em "alertaRef" o código da coluna M ("Ref")
// da planilha do Gemini. O Agora e o Mapa leem esta lista: alerta com matéria abre a matéria.
import { todas, link } from '../lib/noticias';
export async function GET() {
  const itens: Record<string, { u: string; t: string }> = {};
  // a matéria mais nova sobre o alerta ganha (a lista vem da mais nova para a mais antiga)
  for (const n of await todas()) {
    const r = String(n.data.alertaRef || '').trim().toUpperCase();
    if (r && !itens[r]) itens[r] = { u: link(n.id), t: n.data.titulo };
  }
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), itens }), { headers: { 'Content-Type': 'application/json' } });
}
