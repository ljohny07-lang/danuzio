// Notícias com local, para a página Mapa. Matéria sem "local" cai na capital do país.
import { existsSync } from 'node:fs';
import { todas, link } from '../lib/noticias';
import { EDITORIAS, hora, dia } from '../lib/site';
import { codigoBandeira } from '../lib/bandeira';
const CAPITAIS: Record<string, [string, number, number]> = {
  Brasil: ['Brasília (DF)', -15.7939, -47.8828], EUA: ['Washington (EUA)', 38.8977, -77.0365], 'Estados Unidos': ['Washington (EUA)', 38.8977, -77.0365],
  Cuba: ['Havana (Cuba)', 23.1136, -82.3666], Ucrânia: ['Kiev (Ucrânia)', 50.4501, 30.5234], Rússia: ['Moscou (Rússia)', 55.7558, 37.6173],
  Israel: ['Jerusalém (Israel)', 31.7683, 35.2137], Irã: ['Teerã (Irã)', 35.6892, 51.389], China: ['Pequim (China)', 39.9042, 116.4074],
  Taiwan: ['Taipé (Taiwan)', 25.033, 121.5654], Venezuela: ['Caracas (Venezuela)', 10.4806, -66.9036], Argentina: ['Buenos Aires (Argentina)', -34.6037, -58.3816],
  Japão: ['Tóquio (Japão)', 35.6762, 139.6503], Alemanha: ['Berlim (Alemanha)', 52.52, 13.405], 'Reino Unido': ['Londres (Reino Unido)', 51.5072, -0.1276],
  França: ['Paris (França)', 48.8566, 2.3522], Romênia: ['Bucareste (Romênia)', 44.4268, 26.1025], 'União Europeia': ['Bruxelas (Bélgica)', 50.8503, 4.3517],
  'Porto Rico': ['San Juan (Porto Rico)', 18.4655, -66.1057], México: ['Cidade do México', 19.4326, -99.1332], 'Coreia do Sul': ['Seul (Coreia do Sul)', 37.5665, 126.978],
  'Coreia do Norte': ['Pyongyang (Coreia do Norte)', 39.0392, 125.7625], Índia: ['Nova Délhi (Índia)', 28.6139, 77.209], Turquia: ['Ancara (Turquia)', 39.9334, 32.8597],
};
const mini = (img?: string) => {
  if (!img) return '';
  const m = img.replace(/\.(webp|jpe?g|png|avif)$/i, '-mini.webp');
  return m !== img && existsSync(`public${m}`) ? m : img;
};
export async function GET() {
  const itens = (await todas()).flatMap((n) => {
    const d = n.data, c = d.local ? [d.local.nome, d.local.lat, d.local.lon] : CAPITAIS[d.pais];
    if (!c) return [];
    return [{
      u: link(n.id), t: d.chamada || d.titulo, ti: d.titulo, dt: d.data.toISOString(), h: hora(d.data), d: dia(d.data),
      e: EDITORIAS[d.editoria], s: d.status, p: d.pais, f: codigoBandeira(d.bandeira), img: mini(d.imagem),
      l: c[0], lat: c[1], lon: c[2],
    }];
  });
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), itens }), { headers: { 'Content-Type': 'application/json' } });
}
