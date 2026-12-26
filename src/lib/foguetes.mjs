// Foguetes vistos de lado, pequenos e meio inclinados (26/12, equipe: "o desenho do foguete tá feio, melhore").
// Mesmo acabamento dos aviões: degradê, contorno fino, sombra à parte deslocada. Um desenho por foguete principal, sem logos.
// Chama só quando decolou há pouco. Medidas em unidades livres, foguete em pé de y=-44 (ponta) a y=40 (base).
const f = (v) => +v.toFixed(2);
const G = { // degradês da esquerda (luz) para a direita (sombra)
  branco: ['#ffffff', '#e5e9ed', '#9aa3ab'], preto: ['#5b6168', '#2a2e33', '#111315'], prata: ['#f4f6f7', '#b9c0c6', '#6f787f'],
  cinza: ['#e6e9e4', '#c2c8bf', '#848c80'], laranja: ['#f6c48b', '#d98a3d', '#8f4f14'], escuro: ['#7d858c', '#4a5157', '#25292d'],
};
const tubo = (x, y0, y1, w, cor) => ['c', `M${f(x - w / 2)} ${y0}H${f(x + w / 2)}V${y1}H${f(x - w / 2)}Z`, cor];
const ogiva = (x, y0, y1, w, cor) => ['c', `M${f(x - w / 2)} ${y1}C${f(x - w / 2)} ${f(y0 + (y1 - y0) * 0.35)} ${f(x - w * 0.12)} ${y0} ${x} ${y0}C${f(x + w * 0.12)} ${y0} ${f(x + w / 2)} ${f(y0 + (y1 - y0) * 0.35)} ${f(x + w / 2)} ${y1}Z`, cor];
const faixa = (x, y0, y1, w, cor = 'preto') => tubo(x, y0, y1, w + 0.2, cor);
const aleta = (lado, y0, y1, x0, larg, cor = 'escuro') => ['c', `M${x0} ${y0}L${f(x0 + lado * larg)} ${y1}L${x0} ${f(y1 - 2)}Z`, cor];
const perna = (lado, x0, y) => ['l', `M${x0} ${f(y - 9)}L${f(x0 + lado * 5)} ${f(y + 2)}`];
// primeiro estágio do Falcon: lateral = propulsor do Falcon Heavy (com ogiva própria em vez do segundo estágio)
const f9Base = (x, lateral = false) => [tubo(x, lateral ? -12 : 0, 38, 4.6, 'branco'), ...(lateral ? [ogiva(x, -20, -12, 4.6, 'branco')] : [tubo(x, -4, 2, 4.6, 'preto'), tubo(x, -24, -4, 4.6, 'branco')]),
  ['g', x, lateral ? -10.5 : -2.5, 4.6], ['c', `M${f(x - 2.3)} 27H${f(x - 1.3)}V38H${f(x - 2.3)}Z`, 'preto'], ['c', `M${f(x + 1.3)} 27H${f(x + 2.3)}V38H${f(x + 1.3)}Z`, 'preto'],
  ['c', `M${f(x - 2)} 38H${f(x + 2)}L${f(x + 2.4)} 39.6H${f(x - 2.4)}Z`, 'escuro']];
const coifa = (x) => [['c', `M${f(x - 2.3)} -24L${f(x - 3)} -27V-33C${f(x - 3)} -39 ${f(x - 1)} -44 ${x} -44C${f(x + 1)} -44 ${f(x + 3)} -39 ${f(x + 3)} -33V-27L${f(x + 2.3)} -24Z`, 'branco'], ['l2', `M${f(x - 3)} -33H${f(x + 3)}`]];
const dragon = (x) => [tubo(x, -31, -24, 4.6, 'branco'), ['c', `M${f(x - 2.3)} -30H${f(x - 0.6)}V-25H${f(x - 2.3)}Z`, 'preto'],
  ['c', `M${f(x - 2.3)} -31L${f(x - 1.4)} -38H${f(x + 1.4)}L${f(x + 2.3)} -31Z`, 'branco'], ['c', `M${f(x - 1.4)} -38Q${x} -40.5 ${f(x + 1.4)} -38Z`, 'branco'], ['l2', `M${f(x - 2.3)} -31H${f(x + 2.3)}`]];
const sino = (x, y, w) => ['c', `M${f(x - w * 0.3)} ${y}L${f(x - w / 2)} ${f(y + 3.2)}H${f(x + w / 2)}L${f(x + w * 0.3)} ${y}Z`, 'escuro'];
// cada modelo: partes de trás para a frente
const M = {
  // SpaceX (26/12, equipe: "da SpaceX no modelo deles também"): proporções reais, corpo fino, faixa preta do interestágio,
  // aletas em grade, pernas pretas recolhidas, coifa mais larga que o corpo ou a cápsula Dragon
  falcon9: () => [...f9Base(0), ...coifa(0)],
  falcon9dragon: () => [...f9Base(0), ...dragon(0)],
  falconheavy: () => [...f9Base(-4.7, true), ...f9Base(4.7, true), ...f9Base(0), ...coifa(0)],
  starship: () => [tubo(0, -2, 40, 6.4, 'prata'), ['g', 0, -0.5, 6.4], ['c', 'M-3.2 -6H3.2V-2H-3.2Z', 'escuro'], ['l2', 'M-2.4 -5V-3M-0.8 -5V-3M0.8 -5V-3M2.4 -5V-3'],
    tubo(0, -36, -6, 6.4, 'prata'), ['c', 'M-3.2 -36H-1.7V-6H-3.2Z', 'escuro'], ogiva(0, -48, -36, 6.4, 'prata'), ['c', 'M-3.2 -36Q-3.1 -41 -2.2 -43.5L-1.7 -42V-36Z', 'escuro'],
    aleta(-1, -40, -32, -2.9, 2.6, 'prata'), aleta(1, -40, -32, 2.9, 2.6, 'prata'), aleta(-1, -16, -6, -3.2, 3.6, 'prata'), aleta(1, -16, -6, 3.2, 3.6, 'prata'),
    ['c', 'M-2.6 40H2.6L3 41.6H-3Z', 'escuro']],
  electron: () => [tubo(0, -24, 36, 5.6, 'preto'), ogiva(0, -42, -24, 6.4, 'preto'), tubo(0, -24, -20, 6.4, 'preto'), sino(0, 36, 5)],
  longamarcha: () => [tubo(-6, -6, 36, 4.2, 'branco'), ogiva(-6, -12, -6, 4.2, 'branco'), tubo(6, -6, 36, 4.2, 'branco'), ogiva(6, -12, -6, 4.2, 'branco'),
    tubo(0, -26, 36, 7, 'branco'), ogiva(0, -44, -26, 8, 'branco'), tubo(0, -26, -20, 8, 'branco'), faixa(0, 4, 6, 7, 'escuro'),
    aleta(-1, 26, 36, -8.1, 3), aleta(1, 26, 36, 8.1, 3), sino(-6, 36, 3.6), sino(0, 36, 5), sino(6, 36, 3.6)],
  soyuz: () => [['c', 'M-3.6 -4L-10 30H-3.6Z', 'cinza'], ['c', 'M3.6 -4L10 30H3.6Z', 'cinza'], tubo(0, -24, 34, 7.2, 'cinza'), ogiva(0, -44, -24, 7.6, 'cinza'),
    ['c', 'M-3.6 -24L-2.4 -30H2.4L3.6 -24Z', 'escuro'], aleta(-1, 26, 32, -10, 2.5), aleta(1, 26, 32, 10, 2.5), sino(-6.5, 30, 3.4), sino(6.5, 30, 3.4), sino(0, 34, 4.6)],
  ariane6: () => [tubo(-6.2, -6, 34, 4.2, 'branco'), ogiva(-6.2, -14, -6, 4.2, 'escuro'), tubo(6.2, -6, 34, 4.2, 'branco'), ogiva(6.2, -14, -6, 4.2, 'escuro'),
    tubo(0, -26, 36, 7.6, 'branco'), ogiva(0, -44, -26, 8.4, 'branco'), faixa(0, -20, -18, 7.6, 'escuro'), sino(-6.2, 34, 3.8), sino(6.2, 34, 3.8), sino(0, 36, 5.2)],
  vulcan: () => [tubo(-6.4, -4, 34, 3.6, 'branco'), ogiva(-6.4, -11, -4, 3.6, 'branco'), tubo(6.4, -4, 34, 3.6, 'branco'), ogiva(6.4, -11, -4, 3.6, 'branco'),
    tubo(0, -24, 36, 8.4, 'laranja'), ogiva(0, -44, -24, 8.4, 'branco'), tubo(0, -24, -18, 8.4, 'branco'), sino(-6.4, 34, 3.2), sino(0, 36, 6), sino(6.4, 34, 3.2)],
  newglenn: () => [tubo(0, -24, 38, 8, 'branco'), ogiva(0, -46, -24, 9.6, 'branco'), tubo(0, -24, -20, 9.6, 'branco'), faixa(0, 4, 6, 8, 'escuro'),
    aleta(-1, -16, -8, -4, 3.5), aleta(1, -16, -8, 4, 3.5), aleta(-1, 28, 38, -4, 4.5), aleta(1, 28, 38, 4, 4.5), perna(-1, -3.8, 38), perna(1, 3.8, 38), sino(0, 38, 6.5)],
  generico: () => [tubo(0, -24, 34, 7, 'branco'), ogiva(0, -42, -24, 7, 'branco'), ['c', 'M-3.5 -32Q0 -46 3.5 -32Z', 'escuro'], faixa(0, -4, -2, 7, 'escuro'),
    aleta(-1, 24, 36, -3.5, 5, 'escuro'), aleta(1, 24, 36, 3.5, 5, 'escuro'), sino(0, 34, 5)],
};
export const FOGUETES = Object.keys(M);
export function idFoguete(nome = '', missao = '') {
  const n = String(nome);
  if (/Falcon 9/i.test(n) && /Dragon|Crew|CRS|Axiom|Ax-\d|Fram|Polaris/i.test(`${n} ${missao}`)) return 'falcon9dragon';
  if (/Falcon Heavy/i.test(n)) return 'falconheavy'; if (/Falcon 9/i.test(n)) return 'falcon9'; if (/Starship|Super Heavy/i.test(n)) return 'starship';
  if (/Electron/i.test(n)) return 'electron'; if (/Long March|Chang Zheng|CZ-/i.test(n)) return 'longamarcha'; if (/Soyuz/i.test(n)) return 'soyuz';
  if (/Ariane 6/i.test(n)) return 'ariane6'; if (/Vulcan/i.test(n)) return 'vulcan'; if (/New Glenn/i.test(n)) return 'newglenn';
  return 'generico';
}
const INCL = 'rotate(20)';
export function svgFoguete(id, { sombra = false, chama = false, caixa = 48 } = {}) {
  const ps = (M[id] || M.generico)(), cam = ps.filter(([t]) => t !== 'g'), base = Math.max(...cam.map(([, d]) => Math.max(...(String(d).match(/-?\d+(\.\d+)?/g) || []).filter((_, i) => i % 2).map(Number))));
  const abre = `<svg xmlns="http://www.w3.org/2000/svg" width="${caixa}" height="${caixa}" viewBox="-50 -50 100 100">`;
  if (sombra) return `${abre}<defs><filter id="fs" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g transform="${INCL}"><g fill="#000" stroke="#000" stroke-width="1.4" opacity=".5" filter="url(#fs)">${cam.map(([, d]) => `<path d="${d}"/>`).join('')}</g></g></svg>`;
  const usados = [...new Set(ps.filter(([t]) => t === 'c').map(([, , c]) => c))];
  const defs = usados.map((c) => `<linearGradient id="fg_${c}" x1="0" x2="1"><stop offset="0" stop-color="${G[c][0]}"/><stop offset=".45" stop-color="${G[c][1]}"/><stop offset="1" stop-color="${G[c][2]}"/></linearGradient>`).join('');
  const fogo = chama ? `<defs><radialGradient id="fg_fogo" cx=".5" cy=".15" r=".85"><stop offset="0" stop-color="#fff7d1"/><stop offset=".35" stop-color="#ffc94a"/><stop offset=".75" stop-color="#f97316" stop-opacity=".85"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient></defs><path d="M-5 ${f(base + 1)}Q0 ${f(base + 34)} 5 ${f(base + 1)}Z" fill="url(#fg_fogo)"/>` : '';
  const corpo = ps.map(([t, d, c, w]) => t === 'g' ? [-1, 1].map((l) => `<rect x="${f(l < 0 ? d - w / 2 - 1.7 : d + w / 2)}" y="${f(c - 0.9)}" width="1.7" height="1.8" fill="#2a2e33" stroke="#111" stroke-width=".25"/><path d="M${f(l < 0 ? d - w / 2 - 1.7 : d + w / 2)} ${f(c)}h1.7M${f(l < 0 ? d - w / 2 - 0.85 : d + w / 2 + 0.85)} ${f(c - 0.9)}v1.8" stroke="#8a9299" stroke-width=".25"/>`).join('')
    : t === 'l2' ? `<path d="${d}" stroke="#4a535b" stroke-opacity=".7" stroke-width=".4" fill="none"/>`
    : t === 'l' ? `<path d="${d}" stroke="#2a2e33" stroke-width="1.3" stroke-linecap="round" fill="none"/>`
    : `<path d="${d}" fill="url(#fg_${c})" stroke="#4a535b" stroke-opacity=".9" stroke-width=".55" stroke-linejoin="round"/>`).join('');
  return `${abre}<defs>${defs}</defs><g transform="${INCL}">${fogo}${corpo}</g></svg>`;
}
