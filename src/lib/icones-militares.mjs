// Ícones militares do Mapa no estilo da arte da equipe (25/12): vistos de cima, cinza prateado com degradê
// (claro numa asa, mais escuro na outra), contorno preto fino, cabine escura, linhas no corpo e bicos de motor.
// A sombra é um desenho à parte (só a silhueta escura e borrada): no mapa ela vai numa camada própria,
// deslocada para baixo e à direita da tela, para parecer que o avião voa alto, seja qual for o rumo.
// "simples" tira os detalhes para o mapa visto de longe. Desenho vetorial próprio, sem imagem de fora.

const UID = { n: 0 };
const grad = (id, claro = '#f7f8f9', meio = '#d6dade', escuro = '#a2a9b0') => `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">
<stop offset="0" stop-color="${claro}"/><stop offset=".5" stop-color="${meio}"/><stop offset="1" stop-color="${escuro}"/></linearGradient>`;
const svg = (w, h, defs, corpo, vx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vx} 0 ${w} ${h}"><defs>${defs}</defs>${corpo}</svg>`;
const anel = (cor) => (cor ? `<circle cx="40" cy="40" r="35" fill="none" stroke="${cor}" stroke-width="2.6" opacity=".95"/>` : '');

// ---------- aviões (bico para cima, caixa 80 x 80) ----------
const F = {
  caca: 'M40 6 C41.5 9 42.8 13 43.2 19 L43.8 28 L64 42.5 L64 47.5 L44.2 45 L44.2 52 L55 58.5 L55 62.5 L43.8 61 L43.2 65.5 L36.8 65.5 L36.2 61 L25 62.5 L25 58.5 L35.8 52 L35.8 45 L16 47.5 L16 42.5 L36.2 28 L36.8 19 C37.2 13 38.5 9 40 6 Z',
  grande: 'M40 4 C43 4 44.3 8 44.3 13 L44.3 27 L75 40.5 L75 45 L44.3 37.5 L44.1 58 L57 64 L57 67.5 L43.4 66.5 C42.8 71 41.6 73.5 40 73.5 C38.4 73.5 37.2 71 36.6 66.5 L23 67.5 L23 64 L35.9 58 L35.7 37.5 L5 45 L5 40.5 L35.7 27 L35.7 13 C35.7 8 37 4 40 4 Z',
  outro: 'M40 10 C42.4 10 43.4 13 43.4 17 L43.4 30 L66 35 L66 39 L43.4 37.5 L43 56 L52 60 L52 63 L42.6 62 C42.2 65 41.2 67 40 67 C38.8 67 37.8 65 37.4 62 L28 63 L28 60 L37 56 L36.6 37.5 L14 39 L14 35 L36.6 30 L36.6 17 C36.6 13 37.6 10 40 10 Z',
  b2: 'M40 16 L44.5 18.5 L72 46 L69.5 51.5 L60 47.5 L52 54 L46.5 49.5 L40 55.5 L33.5 49.5 L28 54 L20 47.5 L10.5 51.5 L8 46 L35.5 18.5 Z',
  drone: 'M40 12 C41.9 12 42.7 15 42.7 19 L42.6 29.5 L73 30.8 C75.5 31 75.5 36 73 36.2 L42.5 36.5 L42 55 L50.5 64 L48.6 66.2 L40 59.5 L31.4 66.2 L29.5 64 L38 55 L37.5 36.5 L7 36.2 C4.5 36 4.5 31 7 30.8 L37.4 29.5 L37.3 19 C37.3 15 38.1 12 40 12 Z',
};

function detalhes(forma, id) {
  const motor = (x, y, w = 4, h = 8.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.8" fill="url(#${id}e)" stroke="#0d0f11" stroke-width=".7"/>`;
  if (forma === 'caca') return `<path d="M38.6 24 L38.6 59 M41.4 24 L41.4 59" stroke="#3b434a" stroke-width=".9" fill="none"/>
<path d="M40 10.5 C41.5 13 41.9 16.5 41.5 20.5 C41.2 22.6 40.7 23.6 40 23.6 C39.3 23.6 38.8 22.6 38.5 20.5 C38.1 16.5 38.5 13 40 10.5 Z" fill="#141d26"/>
<ellipse cx="39.4" cy="15" rx=".6" ry="2.4" fill="#9fb3c4" opacity=".85"/>
<path d="M27 46.2 L35.8 44.4 M53 46.2 L44.2 44.4" stroke="#6c757d" stroke-width=".7"/>
<rect x="37.1" y="63.2" width="2.5" height="4.2" rx=".7" fill="#0b0c0d"/><rect x="40.4" y="63.2" width="2.5" height="4.2" rx=".7" fill="#0b0c0d"/>`;
  if (forma === 'grande' || forma === 'radar') return `<path d="M38.5 20 L38.5 62 M41.5 20 L41.5 62" stroke="#59626b" stroke-width=".8" fill="none"/>
<path d="M37.4 8.2 Q40 6.2 42.6 8.2 L42.2 10.4 Q40 9.4 37.8 10.4 Z" fill="#141d26"/>
${motor(52.5, 32.5)}${motor(63, 37)}${motor(23.5, 32.5)}${motor(13, 37)}
${forma === 'radar' ? `<circle cx="40" cy="45" r="9" fill="url(#${id}e)" stroke="#0d0f11" stroke-width=".9"/><path d="M31.5 45 H48.5" stroke="#c9ced3" stroke-width=".8"/>` : ''}`;
  if (forma === 'outro') return `<path d="M39 20 L39 56 M41 20 L41 56" stroke="#59626b" stroke-width=".7" fill="none"/>
<path d="M38 12.6 Q40 11 42 12.6 L41.7 14.4 Q40 13.6 38.3 14.4 Z" fill="#141d26"/>${motor(48, 30.5, 3.6, 7.5)}${motor(28.4, 30.5, 3.6, 7.5)}`;
  if (forma === 'b2') return `<path d="M40 19.5 L40 50" stroke="#59626b" stroke-width=".7"/><path d="M38.4 22 Q40 20.4 41.6 22 L41.3 24.5 L38.7 24.5 Z" fill="#141d26"/>
<path d="M34 30 L37 33.5 M46 30 L43 33.5" stroke="#0d0f11" stroke-width="1.6" stroke-linecap="round"/>`;
  if (forma === 'drone') return `<path d="M39.2 20 L39.2 54 M40.8 20 L40.8 54" stroke="#59626b" stroke-width=".6" fill="none"/>
<ellipse cx="40" cy="17" rx="1.7" ry="2.8" fill="#2f3840"/><path d="M36.6 60.8 L43.4 60.8" stroke="#0d0f11" stroke-width="1.5" stroke-linecap="round"/>`;
  return '';
}

function aviao(forma, { simples = false, cor = '', sombra = false } = {}) {
  const d = F[forma === 'radar' ? 'grande' : forma] || F.outro;
  if (sombra) return svg(80, 80, '<filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>',
    `<path d="${d}" fill="#000" opacity=".55" filter="url(#s)"/>`);
  const id = `a${++UID.n}`;
  const defs = grad(`${id}m`) + `<linearGradient id="${id}e" x1="0" x2="1"><stop offset="0" stop-color="#7a838b"/><stop offset="1" stop-color="#2f363c"/></linearGradient>`;
  return svg(80, 80, defs, `${anel(cor)}<path d="${d}" fill="url(#${id}m)" stroke="#4a535b" stroke-opacity=".85" stroke-width=".6" stroke-linejoin="round"/>${simples ? '' : detalhes(forma, id)}`);
}

// ---------- helicóptero (bico para cima) ----------
const HELI = 'M40 13 C45 13 46.6 18.5 46.6 25 C46.6 31.5 44 36 41.5 37.2 L41.4 60 L38.6 60 L38.5 37.2 C36 36 33.4 31.5 33.4 25 C33.4 18.5 35 13 40 13 Z';
function heli({ simples = false, cor = '', sombra = false } = {}) {
  if (sombra) return svg(80, 80, '<filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>',
    `<g filter="url(#s)" opacity=".6"><path d="${HELI}" fill="#000"/><circle cx="40" cy="28" r="24" fill="#000" opacity=".35"/></g>`);
  const id = `h${++UID.n}`;
  const pas = [28, 118].map((a) => `<path d="M40 4 L40 52" transform="rotate(${a} 40 28)" stroke="#060708" stroke-width="2.2" stroke-linecap="round"/>`).join('');
  return svg(80, 80, grad(`${id}m`, '#d9dee3', '#9aa3ab', '#5f6870'), `${anel(cor)}
<circle cx="40" cy="28" r="26" fill="#eef3f7" opacity=".24" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>
<path d="${HELI}" fill="url(#${id}m)" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>
${simples ? '' : '<path d="M40 14.6 C43.3 14.6 44.6 17.4 44.6 20.6 C42.2 22 37.8 22 35.4 20.6 C35.4 17.4 36.7 14.6 40 14.6 Z" fill="#141d26"/>'}
<rect x="35.5" y="57.8" width="9" height="3" rx="1.2" fill="#c3cad0" stroke="#fff" stroke-width=".7"/>
${pas}<circle cx="40" cy="28" r="2.7" fill="#fff"/>`);
}

// ---------- navios (deitados, proa à direita, caixa 160 x 60, rastro claro atrás) ----------
const JATO = (x, y, r = 0) => `<path d="M0 -3.2 L.7 -1 L3.2 .8 L3.2 1.6 L.7 1 L.6 2.4 L1.6 3.2 L-1.6 3.2 L-.6 2.4 L-.7 1 L-3.2 1.6 L-3.2 .8 L-.7 -1 Z" transform="translate(${x} ${y}) rotate(${r})" fill="#eef1f3"/>`;
const CASCO = {
  'porta-avioes': 'M20 25 L26 18.5 L58 18.5 L66 14 L130 14 L149 25 L149 32 L130 42 L26 42 L20 36 Z',
  anfibio: 'M24 23 L112 22 L148 30 L112 38 L24 37 Z',
};
function navio(tipo, { simples = false, sombra = false } = {}) {
  const d = CASCO[tipo] || CASCO.anfibio;
  if (sombra) return svg(320, 60, '<filter id="s" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="2.2"/></filter>',
    `<path d="${d}" fill="#000" opacity=".6" filter="url(#s)"/>`, -80);
  const id = `n${++UID.n}`;
  const defs = `<linearGradient id="${id}r" x1="1" x2="0"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="${id}d" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9aa0a6"/><stop offset=".55" stop-color="#7c8389"/><stop offset="1" stop-color="#5d646a"/></linearGradient>
<linearGradient id="${id}c" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ced3d8"/><stop offset="1" stop-color="#99a1a8"/></linearGradient>`;
  const rastro = `<path d="M22 25 L-70 8 L-70 52 L22 36 Z" fill="url(#${id}r)" opacity=".55"/>`;
  if (tipo === 'porta-avioes') {
    const det = simples ? '' : `<path d="M28 37 L80 16.5 M32 40 L84 19.5" stroke="#f3f5f7" stroke-width="1"/><path d="M30 38.5 L82 18" stroke="#f3f5f7" stroke-width=".8" stroke-dasharray="3.5 2.6"/>
<path d="M92 30 L144 30" stroke="#f3f5f7" stroke-width=".8" stroke-dasharray="4 2.6"/><path d="M92 26.5 L140 26.5" stroke="#f3f5f7" stroke-width=".7"/>
${[0, 1, 2, 3, 4].map((i) => JATO(44 + i * 7, 37.5, -60)).join('')}${[0, 1, 2, 3].map((i) => JATO(96 + i * 7, 18.5, -100)).join('')}${JATO(128, 26.5, 90)}`;
    return svg(320, 60, defs, `${rastro}<path d="${d}" fill="url(#${id}d)" stroke="#4a535b" stroke-opacity=".85" stroke-width=".6"/>${det}
<rect x="102" y="34.5" width="14" height="6" rx="1" fill="#f4f6f8" stroke="#4a535b" stroke-width=".5"/>${simples ? '' : '<rect x="105" y="36" width="5" height="3" fill="#3d444a"/>'}`, -80);
  }
  return svg(320, 60, defs, `${rastro}<path d="${d}" fill="url(#${id}c)" stroke="#4a535b" stroke-opacity=".85" stroke-width=".6"/>
<path d="M64 25.5 L104 25.5 L106 30 L104 34.5 L64 34.5 Z" fill="#f4f6f8" stroke="#4a535b" stroke-width=".5"/>
${simples ? '' : '<rect x="70" y="27.5" width="6" height="5" fill="#3d444a"/><rect x="80" y="27" width="4.5" height="6" fill="#59626b"/><rect x="88" y="27.5" width="8" height="5" fill="#3d444a"/><circle cx="122" cy="30" r="2.4" fill="#3d444a"/>'}
<circle cx="38" cy="30" r="5.4" fill="none" stroke="#f4f6f8" stroke-width="1.1"/>`, -80);
}

// forma do mapa: caca, grande, radar, b2, heli, drone, outro
export const svgMilitar = (forma, opc = {}) => (forma === 'heli' ? heli(opc) : aviao(forma, opc));
export const svgNavio = navio;
export const FORMAS = ['caca', 'grande', 'radar', 'b2', 'heli', 'drone', 'outro'];
export const NAVIOS = ['porta-avioes', 'anfibio'];
