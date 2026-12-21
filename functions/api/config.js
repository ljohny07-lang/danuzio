// Cloudflare Pages Function: /api/config
// Chave pública da Esri para o "Satélite nítido" do Mapa. A equipe põe a chave direto no Cloudflare (variável ESRI_KEY),
// restrita ao endereço do site. Sem chave, o botão fica esperando.
export function onRequestGet({ env }) {
  return new Response(JSON.stringify({ esri: env.ESRI_KEY || '' }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' },
  });
}
