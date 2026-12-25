// Desenhos de cima dos principais modelos militares dos EUA (25/12), no acabamento da arte da equipe:
// degradê prateado, contorno fino e suave, detalhes escuros e sombra à parte. Desenho vetorial próprio, feito
// com as medidas reais (comprimento, envergadura, enflechamento, motores) em metros; o nariz aponta para cima.

const PRATA = ['#eceff1', '#b8bfc5', '#78818a'];
const CINZA_ESC = ['#a7aeb4', '#7f878e', '#575e65'], CINZA_MED = ['#c0c6cb', '#979ea5', '#6c737a'], CINZA_AV = ['#cbd0d5', '#a2a9af', '#767e85'];
const CLARO = ['#e2e5e8', '#c1c6cb', '#8f969d'], OLIVA = ['#76805f', '#59623f', '#3b422b'];
const ESCURO = ['#7c838a', '#565c63', '#33383d'];
const BRANCO = ['#ffffff', '#f1f3f5', '#d3d8dc'];
const VERDE = '#2c4532';

const f = (n) => +n.toFixed(2);
const P = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join(' ') + ' Z';
// meia silhueta (x >= 0) do nariz até a cauda, espelhada
const espelho = (pts) => P([...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])]);
const par = (pts) => P(pts) + ' ' + P(pts.map(([x, y]) => [-x, y]));
// fuselagem: nariz curvo, corpo reto e cauda afinando
function fus(L, w, nariz, cauda, wc, y0 = -L / 2, redondo = false) {
  const h = w / 2, k = redondo ? 0.9 : 0.55;
  return `M0 ${f(y0)} C${f(h * k)} ${f(y0)} ${f(h)} ${f(y0 + nariz * (redondo ? 0.25 : 0.45))} ${f(h)} ${f(y0 + nariz)} L${f(h)} ${f(y0 + L - cauda)} L${f(wc / 2)} ${f(y0 + L)} L${f(-wc / 2)} ${f(y0 + L)} L${f(-h)} ${f(y0 + L - cauda)} L${f(-h)} ${f(y0 + nariz)} C${f(-h)} ${f(y0 + nariz * (redondo ? 0.25 : 0.45))} ${f(-h * k)} ${f(y0)} 0 ${f(y0)} Z`;
}
// ponta do nariz (fração k do comprimento do nariz), para pintar o cone
function nariz(w, n, y0, k) { const h = w / 2, yk = y0 + n * k; return `M0 ${f(y0)} C${f(h * 0.55)} ${f(y0)} ${f(h * 0.85)} ${f(y0 + n * k * 0.5)} ${f(h * 0.92)} ${f(yk)} L${f(-h * 0.92)} ${f(yk)} C${f(-h * 0.85)} ${f(y0 + n * k * 0.5)} ${f(-h * 0.55)} ${f(y0)} 0 ${f(y0)} Z`; }
// asa (ou estabilizador) trapezoidal: raiz em xr com bordo de ataque em y, ponta em xt
const asa = (xr, y, rc, xt, enfl, tc, dy = 0) => { const yt = y + (xt - xr) * Math.tan((enfl * Math.PI) / 180) + dy; return par([[xr, y], [xt, yt], [xt, yt + tc], [xr, y + rc]]); };
const elipse = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)} Z`;
const pods = (xs, yAt, len, w) => xs.flatMap((x) => [x, -x]).map((x) => elipse(x, yAt(Math.abs(x)) + len / 2 - len * 0.35, w / 2, len / 2)).join(' ');

const ret = (x1, y1, x2, y2) => P([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
// cada modelo: partes em ordem de desenho. tipo: 'p' parte com degradê; 'e' escuro; 'b' branco; 'l' linha escura; 'd' disco do rotor; 'pa' pás
function aviao({ corMotor = null, L, S, fw, nariz = 5, cauda = 9, wc = 1, wy, rc, tc, enfl, mot = [], mLen = 4, mW = 1.6, mAhead = 3, est, cor = PRATA, redondo = false, extra = [], ttail = false, det = null }) {
  const y0 = -L / 2, ly = (x) => wy + (x - fw / 2) * Math.tan((enfl * Math.PI) / 180);
  const partes = [];
  partes.push(['p', asa(fw / 2, wy, rc, S / 2, enfl, tc)]);
  { const t = Math.tan((enfl * Math.PI) / 180), a = fw / 2 + 0.6, b = S / 2 - 0.6; partes.push(['ln', `M${f(a)} ${f(wy + rc * 0.78 + (a - fw / 2) * t)} L${f(b)} ${f(wy + (b - fw / 2) * t + tc * 0.72)} M${f(-a)} ${f(wy + rc * 0.78 + (a - fw / 2) * t)} L${f(-b)} ${f(wy + (b - fw / 2) * t + tc * 0.72)}`]); }
  if (est && !ttail) partes.push(['p', asa(fw * 0.3, est.y, est.rc, est.s / 2, est.enfl, est.tc)]);
  if (mot.length) partes.push(['m', mot.flatMap((x) => [x, -x]).map((x) => elipse(x, ly(Math.abs(x)) - mAhead + mLen / 2, mW / 2, mLen / 2)).join(' ')]);
  partes.push(['p', fus(L, fw, nariz, cauda, wc, y0, redondo)]);
  if (est && ttail) partes.push(['p', asa(0.3, est.y, est.rc, est.s / 2, est.enfl, est.tc)]);
  partes.push(['l', `M0 ${f(y0 + L - cauda * 0.9)} L0 ${f(y0 + L)}`]);
  partes.push(['c', elipse(0, y0 + Math.min(nariz * 0.55, 3.5), fw * 0.26, Math.min(nariz * 0.22, 1.1))]);
  if (det) {
    const t = Math.tan((enfl * Math.PI) / 180), lyTE = (x) => wy + rc + (x - fw / 2) * (t + (tc - rc) / (S / 2 - fw / 2));
    // janelas da cabine: vidros separados
    const yj = y0 + nariz * 0.42, wj = fw * 0.36;
    partes.push(['c', [-2, -1, 0, 1, 2].map((i) => P([[i * wj / 2.5 - wj / 5.6, yj], [i * wj / 2.5 + wj / 5.6, yj], [i * wj / 2.5 + wj / 6.4, yj + nariz * 0.08], [i * wj / 2.5 - wj / 6.4, yj + nariz * 0.08]])).join(' ')]);
    // flaps e ailerons: divisões e trilhos
    const xs = Array.from({ length: det.flaps || 4 }, (_, i) => fw / 2 + 1 + ((S / 2 - fw / 2 - 2) * (i + 1)) / ((det.flaps || 4) + 1));
    partes.push(['ln', xs.flatMap((x) => [x, -x]).map((x) => { const ax = Math.abs(x), yte = lyTE(ax); return `M${f(x)} ${f(yte - (rc - (rc - tc) * (ax - fw / 2) / (S / 2 - fw / 2)) * 0.28)} L${f(x)} ${f(yte)}`; }).join(' ')]);
    partes.push(['trilho', xs.slice(0, -1).flatMap((x) => [x, -x]).map((x) => { const yte = lyTE(Math.abs(x)); return elipse(x, yte + 0.35, Math.max(0.18, fw * 0.035), 0.9); }).join(' ')]);
    // linhas da fuselagem e portas
    partes.push(['ln', `M${f(fw * 0.32)} ${f(y0 + nariz)} L${f(fw * 0.32)} ${f(y0 + L - cauda)} M${f(-fw * 0.32)} ${f(y0 + nariz)} L${f(-fw * 0.32)} ${f(y0 + L - cauda)}`]);
    partes.push(['porta', ret(-fw / 2 + 0.15, y0 + nariz + 0.6, -fw / 2 + fw * 0.12, y0 + nariz + 0.6 + fw * 0.3) + ' ' + ret(fw / 2 - fw * 0.12, y0 + L - cauda - fw * 0.5, fw / 2 - 0.15, y0 + L - cauda - fw * 0.2)]);
    // motores: bocal escuro atrás e sombra embaixo da asa
    if (mot.length) {
      partes.splice(2, 0, ['sombraMot', mot.flatMap((x) => [x, -x]).map((x) => elipse(x + mW * 0.35, ly(Math.abs(x)) - mAhead + mLen * 0.8, mW * 0.6, mLen * 0.55)).join(' ')]);
      partes.push(['e', mot.flatMap((x) => [x, -x]).map((x) => elipse(x, ly(Math.abs(x)) - mAhead + mLen - mLen * 0.04, mW * 0.3, mLen * 0.08)).join(' ')]);
      partes.push(['anel', mot.flatMap((x) => [x, -x]).map((x) => elipse(x, ly(Math.abs(x)) - mAhead + mLen * 0.06, mW * 0.42, mLen * 0.06)).join(' ')]);
    }
    if (det.trem) partes.push(['p', elipse(fw / 2, wy + rc * 0.55, fw * 0.16, rc * 0.55) + ' ' + elipse(-fw / 2, wy + rc * 0.55, fw * 0.16, rc * 0.55)]);
    if (det.lanca) partes.push(['lanca', `M0 ${f(y0 + L - 0.4)} L0 ${f(y0 + L + det.lanca)}`, [0, y0 + L + det.lanca]]);
    if (det.helices) partes.push(['helice', mot.flatMap((x) => [x, -x]).map((x) => { const cx = x, cy = ly(Math.abs(x)) - mAhead - 0.15; return Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + 0.25; return `M${f(cx)} ${f(cy)} L${f(cx + Math.cos(a) * 2.05)} ${f(cy + Math.sin(a) * 0.55)}`; }).join(' '); }).join(' ')]);
    // insígnia discreta na asa esquerda
    if (det.insignia !== false) { const xi = -(fw / 2 + (S / 2 - fw / 2) * 0.72), yi = ly(-xi) + rc * 0.42 - (rc - tc) * 0.3, r = Math.max(0.7, S * 0.022); partes.push(['insignia', [xi, yi, r]]); }
  }
  return { partes: partes.concat(extra), S, L, cor, corMotor };
}
function heli({ L, D, cw, cl, bw = 0.7, est = 3, pas = 4, rotores, cor = PRATA, teto = null, extra = [] }) {
  const y0 = -L / 2, partes = [];
  rotores = rotores || [[0, y0 + cl * 0.55]];
  for (const [x, y] of rotores) partes.push(['d', elipse(x, y, D / 2, D / 2)]);
  const cabine = `M0 ${f(y0)} C${f(cw * 0.5)} ${f(y0)} ${f(cw / 2)} ${f(y0 + cl * 0.2)} ${f(cw / 2)} ${f(y0 + cl * 0.45)} C${f(cw / 2)} ${f(y0 + cl * 0.85)} ${f(bw * 0.8)} ${f(y0 + cl)} ${f(bw / 2)} ${f(y0 + cl + 0.6)} L${f(bw * 0.3)} ${f(y0 + L)} L${f(-bw * 0.3)} ${f(y0 + L)} L${f(-bw / 2)} ${f(y0 + cl + 0.6)} C${f(-bw * 0.8)} ${f(y0 + cl)} ${f(-cw / 2)} ${f(y0 + cl * 0.85)} ${f(-cw / 2)} ${f(y0 + cl * 0.45)} C${f(-cw / 2)} ${f(y0 + cl * 0.2)} ${f(-cw * 0.5)} ${f(y0)} 0 ${f(y0)} Z`;
  if (est) partes.push(['p', P([[-est / 2, y0 + L - 1.6], [est / 2, y0 + L - 1.6], [est / 2, y0 + L - 0.9], [-est / 2, y0 + L - 0.9]])]);
  partes.push([teto ? 'v' : 'p', cabine]);
  const bandeiraHeli = teto ? [['bandeira', [0, y0 + cl * 1.05, cw * 0.36, cw * 0.24]]] : [];
  if (teto) partes.push(['b', `M0 ${f(y0 + 0.9)} C${f(cw * 0.2)} ${f(y0 + 0.9)} ${f(cw * 0.22)} ${f(y0 + cl * 0.3)} ${f(cw * 0.22)} ${f(y0 + cl * 0.5)} C${f(cw * 0.22)} ${f(y0 + cl * 0.8)} ${f(cw * 0.12)} ${f(y0 + cl * 0.95)} 0 ${f(y0 + cl * 0.98)} C${f(-cw * 0.12)} ${f(y0 + cl * 0.95)} ${f(-cw * 0.22)} ${f(y0 + cl * 0.8)} ${f(-cw * 0.22)} ${f(y0 + cl * 0.5)} C${f(-cw * 0.22)} ${f(y0 + cl * 0.3)} ${f(-cw * 0.2)} ${f(y0 + 0.9)} 0 ${f(y0 + 0.9)} Z`]);
  partes.push(['c', `M0 ${f(y0 + 0.25)} C${f(cw * 0.42)} ${f(y0 + 0.25)} ${f(cw * 0.44)} ${f(y0 + 1.6)} ${f(cw * 0.4)} ${f(y0 + 2.2)} L${f(-cw * 0.4)} ${f(y0 + 2.2)} C${f(-cw * 0.44)} ${f(y0 + 1.6)} ${f(-cw * 0.42)} ${f(y0 + 0.25)} 0 ${f(y0 + 0.25)} Z`]);
  partes.push(['l', `M${f(bw * 0.4)} ${f(y0 + L - 2.2)} L${f(bw * 0.4)} ${f(y0 + L - 0.2)}`]);
  for (const [x, y] of rotores) partes.push(['pa', Array.from({ length: pas }, (_, i) => { const a = (i * 2 * Math.PI) / pas + 0.5; return `M${f(x)} ${f(y)} L${f(x + Math.cos(a) * D / 2)} ${f(y + Math.sin(a) * D / 2)}`; }).join(' '), [x, y]]);
  partes.push(...bandeiraHeli);
  const topo = Math.min(y0, rotores[0][1] - D / 2), fundo = Math.max(y0 + L, rotores.at(-1)[1] + D / 2);
  return { partes: partes.concat(extra), S: Math.max(D, cw), L: fundo - topo, oy: -(topo + fundo) / 2, cor, heli: true };
}

// medidas reais aproximadas em metros (comprimento L, envergadura S)
export const MODELOS = {
  // ---------- caças ----------
  f35: { nome: 'F-35 Lightning II', cat: 'Caça', ...{ L: 15.7, S: 10.7, cor: CINZA_ESC, partes: [
    ['p', espelho([[0, -7.85], [0.45, -6.3], [0.8, -4.7], [1.6, -3.2], [1.75, -1.3], [5.35, 1.9], [5.35, 2.9], [2.4, 3.9], [2.0, 3.9], [2.0, 4.5], [3.4, 6.5], [3.4, 7.2], [1.4, 7.4], [0.6, 7.85], [0, 7.85]])],
    ['ln', 'M2.6 3.55 L5.3 2.65 M-2.6 3.55 L-5.3 2.65 M2.1 6.4 L3.35 6.85 M-2.1 6.4 L-3.35 6.85 M0.85 -4.5 L1.55 -2.6 L1.6 0.4 M-0.85 -4.5 L-1.55 -2.6 L-1.6 0.4 M0.55 0.8 L0.55 6.4 M-0.55 0.8 L-0.55 6.4'],
    ['fin', par([[1.15, 3.0], [1.6, 2.8], [2.35, 6.1], [2.05, 6.45]])],
    ['c', elipse(0, -4.55, 0.46, 1.3)], ['brilho', elipse(-0.13, -4.9, 0.1, 0.55)], ['e', elipse(0, 7.5, 0.62, 0.5)], ['anel', elipse(0, 7.5, 0.38, 0.3)]] } },
  f22: { nome: 'F-22 Raptor', cat: 'Caça', ...{ L: 18.9, S: 13.56, cor: CINZA_ESC, partes: [
    ['p', espelho([[0, -9.45], [0.45, -7.8], [0.75, -6.2], [1.15, -4.6], [1.95, -3.4], [2.05, -1.8], [6.78, 2.6], [6.78, 3.6], [3.0, 5.3], [2.4, 5.3], [2.4, 5.7], [4.4, 7.9], [4.4, 8.7], [1.5, 8.7], [1.4, 9.45], [0, 9.45]])],
    ['ln', 'M3.0 4.7 L6.7 3.15 M-3.0 4.7 L-6.7 3.15 M2.5 7.5 L4.35 8.2 M-2.5 7.5 L-4.35 8.2 M1.2 -4.4 L1.95 -3.3 M-1.2 -4.4 L-1.95 -3.3'],
    ['serra', 'M-1.5 -0.9 L-1.1 -0.5 L-0.7 -0.9 L-0.3 -0.5 L0.1 -0.9 L0.5 -0.5 L0.9 -0.9 L1.3 -0.5 L1.5 -0.9 M-1.5 2.6 L-1.1 3.0 L-0.7 2.6 L-0.3 3.0 L0.1 2.6 L0.5 3.0 L0.9 2.6 L1.3 3.0 L1.5 2.6 M1.95 -1.9 L2.35 -1.3 L2.05 -0.7 L2.4 -0.1 M-1.95 -1.9 L-2.35 -1.3 L-2.05 -0.7 L-2.4 -0.1'],
    ['fin', par([[1.55, 3.3], [2.1, 3.05], [3.15, 7.2], [2.75, 7.6]])],
    ['c', elipse(0, -5.8, 0.5, 1.75)], ['brilho', elipse(-0.14, -6.3, 0.11, 0.7)], ['e', P([[0.25, 8.85], [1.35, 8.85], [1.35, 9.45], [0.25, 9.45]]) + ' ' + P([[-0.25, 8.85], [-1.35, 8.85], [-1.35, 9.45], [-0.25, 9.45]])]] } },
  f16: { nome: 'F-16 Fighting Falcon', cat: 'Caça', ...{ L: 15.0, S: 9.96, cor: PRATA, partes: [
    ['p', espelho([[0, -7.5], [0.35, -6.2], [0.55, -4.8], [0.6, -3.2], [1.3, -1.0], [1.6, 0.2], [4.7, 2.9], [4.98, 2.95], [4.98, 4.3], [4.7, 4.3], [1.55, 4.4], [1.5, 5.1], [3.0, 6.4], [3.0, 7.1], [0.9, 6.9], [0.55, 7.5], [0, 7.5]])],
    ['ln', 'M1.6 3.75 L4.6 3.75 M-1.6 3.75 L-4.6 3.75 M0.6 -3.0 C1.0 -2.0 1.4 -0.8 1.6 0.2 M-0.6 -3.0 C-1.0 -2.0 -1.4 -0.8 -1.6 0.2 M0.62 -2.6 L0.62 3.0 M-0.62 -2.6 L-0.62 3.0 M1.6 6.4 L2.95 6.9 M-1.6 6.4 L-2.95 6.9'],
    ['fin', P([[-0.22, 2.9], [0.22, 2.9], [0.12, 7.05], [-0.12, 7.05]])],
    ['missil', 'M4.98 2.1 L4.98 4.7 M-4.98 2.1 L-4.98 4.7'],
    ['c', elipse(0, -4.15, 0.42, 1.45)], ['brilho', elipse(-0.12, -4.6, 0.09, 0.6)], ['e', elipse(0, 7.35, 0.5, 0.38)], ['anel', elipse(0, 7.35, 0.3, 0.22)]] } },
  f15: { nome: 'F-15 Eagle', cat: 'Caça', ...{ L: 19.4, S: 13.05, cor: CINZA_MED, partes: [
    ['p', espelho([[0, -9.7], [0.35, -8.3], [0.6, -6.5], [0.65, -4.8], [1.65, -3.6], [1.7, -1.2], [6.5, 2.6], [6.52, 3.6], [5.6, 4.0], [1.75, 4.6], [1.7, 5.6], [4.3, 7.6], [4.3, 8.6], [1.6, 8.5], [1.2, 9.7], [0, 9.7]])],
    ['e', P([[0.75, -3.6], [1.65, -3.6], [1.65, -2.7], [0.75, -2.9]]) + ' ' + P([[-0.75, -3.6], [-1.65, -3.6], [-1.65, -2.7], [-0.75, -2.9]])],
    ['ln', 'M1.8 4.1 L5.55 3.55 M-1.8 4.1 L-5.55 3.55 M2.0 7.6 L4.25 8.05 M-2.0 7.6 L-4.25 8.05 M0.6 -2.5 L0.6 7.6 M-0.6 -2.5 L-0.6 7.6'],
    ['fin', P([[1.45, 4.5], [1.8, 4.5], [1.8, 9.0], [1.5, 9.0]]) + ' ' + P([[-1.45, 4.5], [-1.8, 4.5], [-1.8, 9.0], [-1.5, 9.0]])],
    ['c', elipse(0, -5.7, 0.45, 1.55)], ['brilho', elipse(-0.13, -6.2, 0.1, 0.6)], ['e', elipse(0.68, 9.5, 0.45, 0.3) + ' ' + elipse(-0.68, 9.5, 0.45, 0.3)]] } },
  f18: { nome: 'F/A-18E/F Super Hornet', cat: 'Caça (Marinha)', ...{ L: 18.3, S: 13.62, cor: CLARO, partes: [
    ['p', espelho([[0, -9.15], [0.35, -7.8], [0.6, -6], [0.7, -4.6], [1.2, -2.8], [1.9, -0.8], [2.0, 0.2], [6.3, 2.9], [6.8, 2.95], [6.8, 4.3], [6.3, 4.3], [2.1, 4.6], [2.0, 5.4], [4.1, 7.2], [4.1, 8.2], [1.3, 8.1], [0.9, 9.15], [0, 9.15]])],
    ['ln', 'M2.1 3.85 L6.25 3.6 M-2.1 3.85 L-6.25 3.6 M0.72 -4.4 C1.2 -2.8 1.7 -1.2 2.0 0.2 M-0.72 -4.4 C-1.2 -2.8 -1.7 -1.2 -2.0 0.2 M2.2 7.2 L4.05 7.6 M-2.2 7.2 L-4.05 7.6'],
    ['fin', par([[1.05, 2.2], [1.5, 2.1], [2.15, 6.8], [1.85, 7.05]])],
    ['missil', 'M6.8 2.1 L6.8 4.8 M-6.8 2.1 L-6.8 4.8'],
    ['c', elipse(0, -5.2, 0.42, 1.7)], ['brilho', elipse(-0.12, -5.7, 0.1, 0.65)], ['e', elipse(0.52, 8.95, 0.4, 0.3) + ' ' + elipse(-0.52, 8.95, 0.4, 0.3)]] } },
  a10: { nome: 'A-10 Thunderbolt II', cat: 'Ataque ao solo', ...{ L: 16.3, S: 17.5, cor: CINZA_MED, partes: [
    ['p', asa(0.7, -1.2, 3.2, 8.75, 1.5, 1.9)], ['p', asa(0.3, 6.5, 1.6, 2.9, 0, 1.5)],
    ['m', elipse(1.6, 4.3, 0.65, 1.9) + ' ' + elipse(-1.6, 4.3, 0.65, 1.9)], ['p', fus(16.3, 1.45, 2.6, 4.0, 0.6)],
    ['p', P([[2.75, 5.9], [3.1, 5.9], [3.1, 8.1], [2.75, 8.1]]) + ' ' + P([[-2.75, 5.9], [-3.1, 5.9], [-3.1, 8.1], [-2.75, 8.1]])],
    ['ln', 'M0.8 1.2 L8.6 0.9 M-0.8 1.2 L-8.6 0.9'], ['c', elipse(0, -5.4, 0.42, 0.9)], ['e', elipse(1.6, 2.55, 0.5, 0.25) + ' ' + elipse(-1.6, 2.55, 0.5, 0.25)]] } },
  // ---------- bombardeiros ----------
  b2: { nome: 'B-2 Spirit', cat: 'Bombardeiro', ...{ L: 21.0, S: 52.4, cor: ESCURO, partes: [
    ['p', espelho([[0, -10.5], [26.2, 6.5], [25.7, 7.5], [20.0, 10.5], [13.4, 6.3], [6.6, 10.5], [0, 7.4]])],
    ['ln', 'M20.6 9.6 L25.6 6.6 M-20.6 9.6 L-25.6 6.6 M14.2 6.9 L19.2 9.9 M-14.2 6.9 L-19.2 9.9 M7.4 9.9 L12.6 6.9 M-7.4 9.9 L-12.6 6.9'], ['c', P([[-1.0, -8.3], [1.0, -8.3], [1.3, -7.3], [-1.3, -7.3]])], ['serra', 'M1.8 -4.4 L2.4 -5.0 L3.0 -4.4 L3.6 -5.0 L4.2 -4.4 M-1.8 -4.4 L-2.4 -5.0 L-3.0 -4.4 L-3.6 -5.0 L-4.2 -4.4'], ['e', P([[2.0, 3.6], [5.0, 4.4], [5.0, 5.0], [2.0, 4.2]]) + ' ' + P([[-2.0, 3.6], [-5.0, 4.4], [-5.0, 5.0], [-2.0, 4.2]])]] } },
  b52: { nome: 'B-52 Stratofortress', cat: 'Bombardeiro', ...aviao({ det: { flaps: 4, insignia: false },  L: 48.5, S: 56.4, fw: 2.9, nariz: 4.5, cauda: 11, wc: 0.8, wy: -5.5, rc: 10, tc: 3.4, enfl: 35, mot: [8.5, 16.5], mLen: 5, mW: 2.0, mAhead: 3.2, est: { y: 16.5, rc: 6, tc: 2.3, s: 15.5, enfl: 35 }, cor: CINZA_MED,
    extra: [['m', elipse(23.4, 13.8, 0.55, 4.4) + ' ' + elipse(-23.4, 13.8, 0.55, 4.4)]] }) },
  b1: { nome: 'B-1B Lancer', cat: 'Bombardeiro', ...{ L: 44.5, S: 24.0, cor: CINZA_ESC, partes: [
    ['p', espelho([[0, -22.25], [0.9, -19], [1.3, -15], [1.6, -10], [3.4, -6], [4.9, -2.6], [12.0, 13.6], [11.4, 15.2], [4.4, 5.4], [2.6, 7.0], [2.2, 15.8], [7.0, 19.6], [7.0, 20.9], [1.2, 20.6], [0.7, 22.25], [0, 22.25]])],
    ['m', elipse(2.4, 9.8, 0.85, 3.0) + ' ' + elipse(-2.4, 9.8, 0.85, 3.0)], ['c', elipse(0, -17.3, 0.8, 1.6)], ['l', 'M0 14.5 L0 22']] } },
  // ---------- presidência ----------
  vc25a: { nome: 'VC-25A (Força Aérea Um)', cat: 'Presidente', ...aviao({ L: 70.7, S: 59.6, fw: 6.5, nariz: 9, cauda: 15, wc: 1.2, wy: -9.3, rc: 16, tc: 4, enfl: 37.5, mot: [12, 21], mLen: 7, mW: 2.6, mAhead: 4.5, est: { y: 24.5, rc: 8, tc: 3, s: 22, enfl: 37 }, cor: PRATA,
    corMotor: '#5fb4ea', extra: [['cor', fus(70.7, 8.2, 9, 15, 1.4), '#5fb4ea'], ['cor', fus(70.7, 5.4, 9, 15, 1.0), '#173f7a'], ['cor', fus(70.7, 4.6, 9, 15, 0.8), '#d4a72c'], ['cor', fus(70.7, 4.2, 9, 15, 0.6), '#ffffff'],
      ['cor', nariz(8.2, 9, -35.35, 0.75), '#5fb4ea'], ['cor', 'M-3.3 -29.6 L3.3 -29.6 L3.0 -27.4 L-3.0 -27.4 Z', '#173f7a'], ['c', 'M-1.8 -29.2 L1.8 -29.2 L1.7 -28.4 L-1.7 -28.4 Z'], ['bandeira', [0, 27.6, 3.4, 2.2]]] }) },
  vc25b: { nome: 'VC-25B (747-8, nova pintura)', cat: 'Presidente', ...aviao({ L: 76.3, S: 68.4, fw: 6.5, nariz: 9.5, cauda: 16, wc: 1.2, wy: -9.6, rc: 17, tc: 3, enfl: 37.5, mot: [13, 23], mLen: 7.5, mW: 3.0, mAhead: 4.8, est: { y: 27, rc: 8.5, tc: 3, s: 23, enfl: 37 }, cor: PRATA,
    corMotor: '#14234a', extra: [['cor', fus(76.3, 8.2, 9.5, 16, 1.4), '#14234a'], ['cor', fus(76.3, 6.2, 9.5, 16, 1.1), '#c8102e'], ['cor', fus(76.3, 4.4, 9.5, 16, 0.8), '#d4a72c'], ['cor', fus(76.3, 4.0, 9.5, 16, 0.6), '#ffffff'],
      ['cor', 'M-3.6 -32.0 L3.6 -32.0 L3.4 -29.6 L-3.4 -29.6 Z', '#14234a'], ['c', 'M-1.8 -31.6 L1.8 -31.6 L1.7 -30.8 L-1.7 -30.8 Z'], ['bandeira', [0, 30.0, 3.6, 2.3]]] }) },
  vh3d: { nome: 'VH-3D Sea King (Marine One)', cat: 'Presidente', ...heli({ L: 16.7, D: 18.9, cw: 4.6, cl: 10.5, bw: 0.9, est: 3.2, pas: 5, cor: PRATA, teto: VERDE }) },
  vh60n: { nome: 'VH-60N (Marine One)', cat: 'Presidente', ...heli({ L: 15.3, D: 16.36, cw: 3.3, cl: 8, bw: 1.0, est: 4.4, pas: 4, cor: PRATA, teto: VERDE }) },
  vh92: { nome: 'VH-92A (Marine One)', cat: 'Presidente', ...heli({ L: 17.1, D: 17.17, cw: 4.2, cl: 10, bw: 0.85, est: 4.0, pas: 4, cor: PRATA, teto: VERDE }) },
  // ---------- rotor basculante ----------
  v22: { nome: 'V-22 Osprey', cat: 'Rotor basculante', ...{ L: 17.5, S: 25.8, cor: PRATA, partes: [
    ['d', elipse(7.0, -3.4, 5.8, 5.8) + ' ' + elipse(-7.0, -3.4, 5.8, 5.8)],
    ['p', asa(1.0, -1.2, 2.6, 7.0, -6, 2.4)], ['p', P([[-2.8, 6.4], [2.8, 6.4], [2.8, 7.8], [-2.8, 7.8]])],
    ['p', P([[2.6, 5.8], [3.0, 5.8], [3.0, 8.4], [2.6, 8.4]]) + ' ' + P([[-2.6, 5.8], [-3.0, 5.8], [-3.0, 8.4], [-2.6, 8.4]])],
    ['p', fus(17.5, 2.3, 2.6, 4.5, 0.9)], ['m', elipse(7.0, -1.6, 0.7, 2.6) + ' ' + elipse(-7.0, -1.6, 0.7, 2.6)],
    ['c', elipse(0, -7.4, 0.8, 0.8)], ['e', elipse(7.0, 0.95, 0.45, 0.35) + ' ' + elipse(-7.0, 0.95, 0.45, 0.35)], ['ln', 'M0.6 -6 L0.6 5 M-0.6 -6 L-0.6 5 M1.5 -1.2 L6.6 -1.75 M-1.5 -1.2 L-6.6 -1.75'], ['porta', ret(-1.05, -5.8, -0.45, -4.3)],
    ['pa', [0, 1, 2].map((i) => { const a = (i * 2 * Math.PI) / 3 + 0.3; return `M7 -3.4 L${f(7 + Math.cos(a) * 5.8)} ${f(-3.4 + Math.sin(a) * 5.8)} M-7 -3.4 L${f(-7 + Math.cos(-a + Math.PI) * 5.8)} ${f(-3.4 + Math.sin(-a + Math.PI) * 5.8)}`; }).join(' '), null]] } },
  // ---------- transporte e reabastecimento ----------
  c17: { nome: 'C-17 Globemaster III', cat: 'Transporte', ...aviao({ det: { flaps: 4, trem: true },  cor: CINZA_AV, L: 53, S: 51.75, fw: 6.8, nariz: 7, cauda: 15, wc: 2.4, wy: -10, rc: 10, tc: 3.2, enfl: 25, mot: [7.6, 14.8], mLen: 5.5, mW: 2.3, mAhead: 4, est: { y: 20.6, rc: 5.5, tc: 3, s: 20, enfl: 30 }, ttail: true, redondo: true }) },
  c5: { nome: 'C-5M Super Galaxy', cat: 'Transporte', ...aviao({ det: { flaps: 4, trem: true },  cor: CINZA_AV, L: 75.3, S: 67.9, fw: 7.2, nariz: 9, cauda: 19, wc: 2.2, wy: -13, rc: 13, tc: 4, enfl: 25, mot: [13, 22], mLen: 7, mW: 2.8, mAhead: 5, est: { y: 29, rc: 7, tc: 3.5, s: 21, enfl: 30 }, ttail: true, redondo: true }) },
  c130: { nome: 'C-130 Hercules', cat: 'Transporte', ...aviao({ det: { flaps: 3, helices: true, trem: true },  cor: CINZA_AV, L: 29.8, S: 40.4, fw: 4.3, nariz: 3.5, cauda: 9, wc: 1.4, wy: -4.6, rc: 4.9, tc: 2.6, enfl: 3, mot: [5.2, 10.3], mLen: 4.2, mW: 1.2, mAhead: 3.2, est: { y: 9.6, rc: 3.2, tc: 2.0, s: 15.9, enfl: 8 }, redondo: true,
 }) },
  kc135: { nome: 'KC-135 Stratotanker', cat: 'Reabastecimento', ...aviao({ det: { flaps: 3, lanca: 6 },  cor: CINZA_AV, L: 41.5, S: 39.9, fw: 3.8, nariz: 5, cauda: 9, wc: 1.0, wy: -6, rc: 8.5, tc: 2.6, enfl: 35, mot: [7.6, 13.0], mLen: 4.0, mW: 2.0, mAhead: 3, est: { y: 12.7, rc: 4.5, tc: 1.8, s: 13.4, enfl: 35 },
    }) },
  kc46: { nome: 'KC-46 Pegasus (767)', cat: 'Reabastecimento', ...aviao({ det: { flaps: 3, lanca: 7 },  cor: CINZA_AV, L: 50.5, S: 48.1, fw: 5.0, nariz: 6, cauda: 11, wc: 1.0, wy: -5.8, rc: 11, tc: 2.6, enfl: 31.5, mot: [8.5], mLen: 5, mW: 2.7, mAhead: 3.6, est: { y: 16, rc: 6, tc: 2.3, s: 18.6, enfl: 37 },
    extra: [['m', elipse(19.5, 7.0, 0.35, 1.3) + ' ' + elipse(-19.5, 7.0, 0.35, 1.3)]] }) },
  // ---------- vigilância ----------
  e3: { nome: 'E-3 Sentry (AWACS)', cat: 'Vigilância (radar)', ...aviao({ det: { flaps: 3 },  cor: CINZA_AV, L: 46.6, S: 44.4, fw: 3.8, nariz: 5, cauda: 9.5, wc: 1.0, wy: -7, rc: 9, tc: 2.8, enfl: 35, mot: [8.2, 14.4], mLen: 4.2, mW: 1.4, mAhead: 3, est: { y: 14.5, rc: 4.7, tc: 1.9, s: 14, enfl: 35 },
    extra: [['m', elipse(0, 7.8, 4.55, 4.55)], ['b', P([[-4.4, 7.35], [4.4, 7.35], [4.4, 8.25], [-4.4, 8.25]])]] }) },
  rc135: { nome: 'RC-135 Rivet Joint', cat: 'Espionagem eletrônica', ...aviao({ det: { flaps: 3 },  cor: CINZA_AV, L: 41.5, S: 39.9, fw: 3.8, nariz: 5.5, cauda: 9, wc: 1.0, wy: -6, rc: 8.5, tc: 2.6, enfl: 35, mot: [7.6, 13.0], mLen: 4.0, mW: 2.0, mAhead: 3, est: { y: 12.7, rc: 4.5, tc: 1.8, s: 13.4, enfl: 35 },
    extra: [['e', P([[1.75, -16], [2.35, -16], [2.35, -7], [1.75, -7]]) + ' ' + P([[-1.75, -16], [-2.35, -16], [-2.35, -7], [-1.75, -7]])], ['e', elipse(0, -19.9, 1.0, 1.0)]] }) },
  p8: { nome: 'P-8 Poseidon', cat: 'Patrulha marítima', ...aviao({ det: { flaps: 3 },  cor: CINZA_AV, L: 39.5, S: 37.6, fw: 3.8, nariz: 4.5, cauda: 8, wc: 0.9, wy: -5.2, rc: 7.5, tc: 1.6, enfl: 25, mot: [5.0], mLen: 4.3, mW: 2.0, mAhead: 2.6, est: { y: 12.5, rc: 4.2, tc: 1.6, s: 14.4, enfl: 30 } }) },
  u2: { nome: 'U-2 Dragon Lady', cat: 'Espionagem', ...aviao({ L: 19.2, S: 31.4, fw: 1.3, nariz: 2.5, cauda: 4.5, wc: 0.4, wy: -1.4, rc: 2.6, tc: 1.0, enfl: 2, est: { y: 7.2, rc: 1.3, tc: 0.8, s: 6.7, enfl: 8 }, cor: ESCURO }) },
  e4b: { nome: 'E-4B Nightwatch', cat: 'Comando (juízo final)', ...aviao({ L: 70.5, S: 59.6, fw: 6.5, nariz: 9, cauda: 15, wc: 1.2, wy: -9.3, rc: 16, tc: 4, enfl: 37.5, mot: [12, 21], mLen: 7, mW: 2.4, mAhead: 4.5, est: { y: 24.5, rc: 8, tc: 3, s: 22, enfl: 37 },
    extra: [['cor', fus(70.5, 6.5, 9, 15, 1.2), '#8fb6d8'], ['cor', fus(70.5, 4.4, 9, 15, 0.9), '#2a4f7c'], ['cor', fus(70.5, 3.5, 9, 15, 0.6), '#ffffff'], ['m', elipse(0, -21, 1.2, 4.5)]] }) },
  // ---------- drones ----------
  mq9: { nome: 'MQ-9 Reaper', cat: 'Drone', ...aviao({ L: 11, S: 20, fw: 0.95, nariz: 1.4, cauda: 3, wc: 0.3, wy: -0.4, rc: 1.3, tc: 0.6, enfl: 0, redondo: true,
    extra: [['p', P([[0.25, 3.6], [0.55, 3.6], [2.3, 5.2], [2.0, 5.5]]) + ' ' + P([[-0.25, 3.6], [-0.55, 3.6], [-2.3, 5.2], [-2.0, 5.5]])], ['l', 'M-1.2 5.6 L1.2 5.6']] }) },
  rq4: { nome: 'RQ-4 Global Hawk', cat: 'Drone', ...aviao({ L: 14.5, S: 39.9, fw: 1.6, nariz: 2.8, cauda: 4, wc: 0.4, wy: -0.8, rc: 2.4, tc: 0.7, enfl: 3, redondo: true,
    extra: [['m', elipse(0, 3.3, 0.75, 2.3)], ['p', P([[0.3, 5.0], [0.6, 5.0], [2.6, 7.0], [2.3, 7.3]]) + ' ' + P([[-0.3, 5.0], [-0.6, 5.0], [-2.6, 7.0], [-2.3, 7.3]])]] }) },
  // ---------- helicópteros ----------
  uh60: { nome: 'UH-60 Black Hawk', cat: 'Helicóptero', ...heli({ L: 15.3, D: 16.36, cw: 2.4, cl: 8, bw: 0.7, est: 4.4, pas: 4, cor: OLIVA, extra: [['porta', ret(-1.2, -4.4, -0.55, -2.6) + ' ' + ret(0.55, -4.4, 1.2, -2.6)], ['e', elipse(0.75, -1.4, 0.28, 0.7) + ' ' + elipse(-0.75, -1.4, 0.28, 0.7)], ['ln', 'M0 -6.6 L0 -0.6 M0.6 -0.4 L0.25 6.2 M-0.6 -0.4 L-0.25 6.2']] }) },
  ah64: { nome: 'AH-64 Apache', cat: 'Helicóptero de ataque', ...heli({ L: 15.5, D: 14.63, cw: 1.9, cl: 8.5, bw: 0.6, est: 3.4, pas: 4, cor: OLIVA,
    extra: [['p', P([[0.8, -1.4], [2.6, -1.4], [2.6, -0.2], [0.8, -0.2]]) + ' ' + P([[-0.8, -1.4], [-2.6, -1.4], [-2.6, -0.2], [-0.8, -0.2]])], ['e', elipse(1.6, -0.8, 0.28, 0.9) + ' ' + elipse(2.35, -0.8, 0.28, 0.9) + ' ' + elipse(-1.6, -0.8, 0.28, 0.9) + ' ' + elipse(-2.35, -0.8, 0.28, 0.9)]] }) },
  ch47: { nome: 'CH-47 Chinook', cat: 'Helicóptero de carga', ...heli({ L: 15.9, D: 18.3, cw: 3.8, cl: 15.3, bw: 3.2, est: 0, pas: 3, cor: OLIVA, rotores: [[0, -6.9], [0, 6.6]] }) },
};


// ---------- navios (proa para cima; y conta a partir da proa, em metros; rastro longo e translúcido atrás) ----------
const CINZA_N = ['#c9ced3', '#a9b0b6', '#7f878e'], DECK = ['#8d949a', '#6d747a', '#50565c'], SUB = ['#4d545a', '#33383d', '#1c2024'];
const JT = (x, y, r = 0, k = 4) => `M${f(x)} ${f(y - k)} L${f(x + k * 0.22)} ${f(y - k * 0.3)} L${f(x + k)} ${f(y + k * 0.25)} L${f(x + k)} ${f(y + k * 0.5)} L${f(x + k * 0.2)} ${f(y + k * 0.3)} L${f(x + k * 0.5)} ${f(y + k)} L${f(x - k * 0.5)} ${f(y + k)} L${f(x - k * 0.2)} ${f(y + k * 0.3)} L${f(x - k)} ${f(y + k * 0.5)} L${f(x - k)} ${f(y + k * 0.25)} L${f(x - k * 0.22)} ${f(y - k * 0.3)} Z`;
const circ = (x, y, r) => elipse(x, y, r, r);
// casco simétrico: proa em ponta, maior largura em yMax, popa reta com largura popa
const casco = (L, B, yMax, popa, ponta = 0) => espelho([[0, 0], [ponta, 0], [B * 0.32, yMax * 0.35], [B * 0.47, yMax * 0.75], [B / 2, yMax], [B / 2, L * 0.86], [popa / 2, L], [0, L]]);
function navio({ L, B, rastro = 0.9, cor = CINZA_N, hull, partes, sub = false }) {
  const T = L * (1 + rastro), S = rastro > 0.3 ? B * 2.6 : B * 1.3;
  const w = rastro ? [['w', P([[B * 0.36, L - 2], [B * 0.8, T], [-B * 0.8, T], [-B * 0.36, L - 2]]), [L, T]]] : [];
  if (rastro > 0.3) w.push(['kel', `M${f(B * 0.3)} ${f(L * 0.06)} L${f(B * 1.3)} ${f(T * 0.95)} M${f(-B * 0.3)} ${f(L * 0.06)} L${f(-B * 1.3)} ${f(T * 0.95)}`]);
  return { L: T, S, cor, navio: true, oy: -T / 2, gx: B / 2, partes: [...w, ['p', hull], ...partes], sub };
}
const linhaTr = (x1, y1, x2, y2) => `M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}`;
Object.assign(MODELOS, {
  ford: { nome: 'Classe Ford', cat: 'Porta-aviões', ...navio({ L: 333, B: 78, cor: DECK,
    hull: P([[-17, 0], [19, 0], [29, 18], [34, 60], [34, 292], [31, 333], [-22, 333], [-27, 302], [-44, 168], [-44, 142], [-31, 108], [-23, 58], [-19, 16]]),
    partes: [['tr', linhaTr(-6, 328, -40, 152) + ' ' + linhaTr(6, 290, 6, 30)], ['bl', linhaTr(-14, 330, -44, 172) + ' ' + linhaTr(1, 328, -34, 150) + ' ' + linhaTr(-8, 2, -12, 80) + ' ' + linhaTr(8, 2, 12, 80)],
      ['jt', [0, 1, 2, 3, 4, 5].map((i) => JT(24, 110 + i * 14, 0, 5.5)).join(' ') + ' ' + [0, 1, 2, 3].map((i) => JT(-22 + i * 9, 300, 0, 4.5)).join(' ')],
      ['b', ret(27, 222, 34, 240)], ['e', ret(28.5, 226, 32.5, 231)]] }) },
  nimitz: { nome: 'Classe Nimitz', cat: 'Porta-aviões', ...navio({ L: 333, B: 77, cor: DECK,
    hull: P([[-17, 0], [19, 0], [29, 18], [34, 60], [34, 292], [31, 333], [-22, 333], [-27, 302], [-44, 168], [-44, 142], [-31, 108], [-23, 58], [-19, 16]]),
    partes: [['tr', linhaTr(-6, 328, -40, 152) + ' ' + linhaTr(6, 290, 6, 30)], ['bl', linhaTr(-14, 330, -44, 172) + ' ' + linhaTr(1, 328, -34, 150) + ' ' + linhaTr(-8, 2, -12, 80) + ' ' + linhaTr(8, 2, 12, 80)],
      ['jt', [0, 1, 2, 3, 4].map((i) => JT(24, 40 + i * 14, 0, 5.5)).join(' ') + ' ' + [0, 1, 2, 3, 4].map((i) => JT(24, 200 + i * 14, 0, 5.5)).join(' ')],
      ['b', ret(25, 140, 33, 172)], ['e', ret(27, 146, 31, 154)]] }) },
  america: { nome: 'America / Wasp', cat: 'Navio de assalto anfíbio', ...navio({ L: 257, B: 32, cor: DECK,
    hull: espelho([[0, 0], [9, 2], [14, 14], [16, 32], [16, 257], [0, 257]]),
    partes: [['tr', linhaTr(-4, 250, -4, 20)], ['ci', [40, 80, 120, 160, 200, 235].map((y) => circ(-7, y, 4.2)).join(' ')], ['b', ret(9, 95, 16, 150)], ['e', ret(10.5, 105, 14.5, 112) + ' ' + ret(10.5, 128, 14.5, 136)], ['jt', JT(6, 210, 0, 4) + ' ' + JT(6, 225, 0, 4)]] }) },
  sanantonio: { nome: 'San Antonio', cat: 'Navio de desembarque anfíbio', ...navio({ L: 208, B: 32,
    hull: casco(208, 32, 60, 30),
    partes: [['b', P([[-10, 40], [10, 40], [13, 60], [13, 140], [-13, 140], [-13, 60]])], ['e', `${circ(0, 52, 4.5)} ${circ(0, 122, 4.5)}`], ['dk', ret(-15, 150, 15, 205)], ['ci', circ(0, 178, 8)]] }) },
  burke: { nome: 'Arleigh Burke', cat: 'Contratorpedeiro', ...navio({ L: 155, B: 20,
    hull: casco(155, 20, 70, 15),
    partes: [['e', circ(0, 18, 2.3)], ['g', ret(-4, 26, 4, 38) + ' ' + ret(-4, 112, 4, 122)], ['b', P([[-5, 45], [5, 45], [7.5, 58], [7.5, 98], [-7.5, 98], [-7.5, 58]])], ['e', elipse(0, 74, 2.3, 4) + ' ' + elipse(0, 90, 2.3, 4)], ['dk', ret(-7.5, 128, 7.5, 153)], ['ci', circ(0, 140, 5)]] }) },
  tico: { nome: 'Ticonderoga', cat: 'Cruzador', ...navio({ L: 173, B: 16.8,
    hull: casco(173, 16.8, 75, 13),
    partes: [['e', circ(0, 14, 2.1) + ' ' + circ(0, 158, 2.1)], ['g', ret(-3.6, 22, 3.6, 34) + ' ' + ret(-3.6, 140, 3.6, 152)], ['b', ret(-6.5, 40, 6.5, 75) + ' ' + ret(-6, 88, 6, 120)], ['e', elipse(0, 78, 2, 4) + ' ' + elipse(0, 112, 2, 4)], ['dk', ret(-6.5, 123, 6.5, 137)]] }) },
  zumwalt: { nome: 'Zumwalt', cat: 'Contratorpedeiro', ...navio({ L: 190, B: 24.6, cor: ['#9aa1a7', '#7c838a', '#5c6369'],
    hull: espelho([[0, 0], [4, 30], [9, 60], [12.3, 90], [12.3, 170], [10.5, 190], [0, 190]]),
    partes: [['e', circ(0, 42, 2.6) + ' ' + circ(0, 58, 2.6)], ['p', P([[-6, 92], [6, 92], [9.5, 108], [9.5, 150], [-9.5, 150], [-9.5, 108]])], ['dk', ret(-10.5, 158, 10.5, 186)], ['ci', circ(0, 172, 5.5)]] }) },
  lcs: { nome: 'LCS', cat: 'Navio de combate litorâneo', ...navio({ L: 127, B: 31.6,
    hull: espelho([[0, 0], [2.5, 18], [6, 40], [12, 62], [15.8, 78], [15.8, 127], [0, 127]]),
    partes: [['b', P([[-4, 34], [4, 34], [8, 52], [8, 76], [-8, 76], [-8, 52]])], ['e', circ(0, 26, 1.8)], ['dk', ret(-15, 82, 15, 124)], ['ci', circ(0, 103, 8)]] }) },
  ohio: { nome: 'Classe Ohio', cat: 'Submarino', ...navio({ L: 170, B: 12.8, rastro: 0.15, cor: SUB,
    hull: espelho([[0, 0], [3.8, 3], [6, 12], [6.4, 30], [6.4, 130], [4.5, 158], [1.2, 170], [0, 170]]),
    partes: [['sail', elipse(0, 44, 1.6, 7.5)], ['g', Array.from({ length: 12 }, (_, i) => ret(-3.6, 58 + i * 4.2, -0.6, 60.8 + i * 4.2) + ' ' + ret(0.6, 58 + i * 4.2, 3.6, 60.8 + i * 4.2)).join(' ')]] }) },
  virginia: { nome: 'Virginia / Los Angeles', cat: 'Submarino', ...navio({ L: 115, B: 10.4, rastro: 0.15, cor: SUB,
    hull: espelho([[0, 0], [3.2, 2.5], [5, 10], [5.2, 25], [5.2, 80], [3.6, 100], [1, 115], [0, 115]]),
    partes: [['sail', elipse(0, 30, 1.4, 6)], ['l', 'M0 104 L0 115']] }) },
  mercy: { nome: 'Mercy / Comfort', cat: 'Navio-hospital', ...navio({ L: 272, B: 32, cor: BRANCO,
    hull: casco(272, 32, 70, 26),
    partes: [['b', ret(-13, 50, 13, 110)], ['e', [0, 1, 2, 3].map((i) => ret(-11, 58 + i * 12, 11, 61 + i * 12)).join(' ')], ['vm', ret(-3, 150, 3, 182) + ' ' + ret(-14, 163, 14, 169)], ['dk', ret(-14, 205, 14, 245)], ['e', elipse(0, 255, 4, 6)]] }) },
  cutter: { nome: 'Cúter classe Legend', cat: 'Guarda Costeira', ...navio({ L: 127, B: 16.4, cor: BRANCO,
    hull: casco(127, 16.4, 55, 13),
    partes: [['lj', P([[3.2, 16], [5.6, 16], [7.0, 26], [4.6, 26]]) + ' ' + P([[-3.2, 16], [-5.6, 16], [-7.0, 26], [-4.6, 26]])], ['az', P([[5.9, 16], [6.5, 16], [7.9, 26], [7.3, 26]]) + ' ' + P([[-5.9, 16], [-6.5, 16], [-7.9, 26], [-7.3, 26]])],
      ['e', circ(0, 12, 1.6)], ['b2', ret(-6, 32, 6, 72)], ['e', ret(-4.5, 36, 4.5, 39)], ['dk', ret(-7, 88, 7, 120)], ['ci', circ(0, 104, 4.5)]] }) },
  suprimento: { nome: 'Navio de abastecimento', cat: 'USNS, da Marinha', ...navio({ L: 227, B: 32,
    hull: casco(227, 32, 60, 28),
    partes: [['kp', [50, 85, 120, 155].map((y) => `M-12 ${y} L12 ${y} M0 ${y - 4} L0 ${y + 4}`).join(' ')], ['b', ret(-14, 168, 14, 196)], ['e', ret(-11, 172, 11, 175) + ' ' + elipse(0, 186, 3, 4)], ['dk', ret(-14, 200, 14, 224)]] }) },
});

// tamanho no mapa (px de tela): cresce com o tamanho real, com piso e teto para continuar legível
export const tamanhoMapa = (m) => m.navio ? Math.round(Math.max(30, Math.min(64, 18 + 0.11 * m.L))) : Math.round(Math.max(26, Math.min(54, 14 + 0.55 * Math.max(m.L, m.S))));

// desenha o modelo numa caixa quadrada de "caixa" px; "sombra" devolve só a silhueta escura e borrada
export function svgModelo(id, caixa = 80, { sombra = false } = {}) {
  const m = MODELOS[id], dim = (m.navio ? m.L : Math.max(m.L, m.S)) * 1.04, esc = caixa / dim, px = (v) => f(v / esc), gx = m.gx || m.S / 2;
  const g0 = m.navio ? `<g transform="rotate(90) translate(0 ${f(m.oy)})">` : m.oy !== undefined ? `<g transform="translate(0 ${f(m.oy)})">` : '<g>';
  const alt = m.navio ? Math.max(10, Math.ceil(m.S * 1.15 * esc)) : caixa, dimY = alt / esc;
  const u = `m${id}${sombra ? 's' : ''}${caixa}`, [c1, c2, c3] = m.cor;
  const traco = `stroke="#4a535b" stroke-opacity=".85" stroke-width="${px(0.6)}" stroke-linejoin="round"`;
  const vb = `${f(-dim / 2)} ${f(-dimY / 2)} ${f(dim)} ${f(dimY)}`;
  const abre = `<svg xmlns="http://www.w3.org/2000/svg" width="${caixa}" height="${alt}" viewBox="${vb}">`;
  if (sombra) {
    const corpo = m.partes.filter(([t]) => !['d', 'pa', 'l', 'c', 'ouro', 'w', 'tr', 'bl', 'jt', 'ci', 'kp', 'kel', 'cor', 'ln', 'serra', 'missil', 'brilho', 'anel', 'trilho', 'porta', 'sombraMot', 'helice', 'lanca', 'insignia', 'bandeira'].includes(t)).map(([, d]) => `<path d="${d}"/>`).join('');
    return `${abre}<defs><filter id="${u}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${px(2.6)}"/></filter></defs>${g0}<g fill="#000" opacity=".55" filter="url(#${u}f)">${corpo}</g></g></svg>`;
  }
  const defs = `<linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="${f(-gx)}" x2="${f(gx)}" y1="0" y2="0"><stop offset="0" stop-color="${c1}"/><stop offset=".5" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
<linearGradient id="${u}f" x1="0" x2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
<linearGradient id="${u}v" gradientUnits="userSpaceOnUse" x1="${f(-gx * 0.3)}" x2="${f(gx * 0.3)}"><stop offset="0" stop-color="#4f8a5c"/><stop offset=".45" stop-color="#2f5a3a"/><stop offset="1" stop-color="#173022"/></linearGradient>
<linearGradient id="${u}e" x1="0" x2="1"><stop offset="0" stop-color="#7a838b"/><stop offset="1" stop-color="#2f363c"/></linearGradient>
<linearGradient id="${u}b" gradientUnits="userSpaceOnUse" x1="${f(-gx)}" x2="${f(gx)}"><stop offset="0" stop-color="${BRANCO[0]}"/><stop offset="1" stop-color="${BRANCO[2]}"/></linearGradient>`;
  const w = m.partes.find(([t]) => t === 'w');
  const defsN = w ? `<linearGradient id="${u}w" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f(w[2][0])}" y2="${f(w[2][1])}"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` : '';
  const corpo = m.partes.map(([t, d, extra]) => {
    if (t === 'w') return `<path d="${d}" fill="url(#${u}w)"/>`;
    if (t === 'trilho') return `<path d="${d}" fill="url(#${u}f)" stroke="#4a535b" stroke-opacity=".6" stroke-width="${px(0.35)}"/>`;
    if (t === 'porta') return `<path d="${d}" fill="none" stroke="#2f363c" stroke-opacity=".5" stroke-width="${px(0.4)}"/>`;
    if (t === 'sombraMot') return `<path d="${d}" fill="#000" fill-opacity=".22"/>`;
    if (t === 'helice') return `<path d="${d}" stroke="#15191d" stroke-width="${px(0.8)}" stroke-linecap="round"/>`;
    if (t === 'lanca') return `<path d="${d}" stroke="#4a535b" stroke-width="${px(1.6)}" stroke-linecap="round"/><path d="M${f(extra[0] - 1.1)} ${f(extra[1] - 0.6)} L${f(extra[0])} ${f(extra[1] - 1.3)} L${f(extra[0] + 1.1)} ${f(extra[1] - 0.6)}" stroke="#4a535b" stroke-width="${px(1.1)}" fill="none"/>`;
    if (t === 'insignia') { const [x, y, r] = d; const st = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.38 : r * 0.92; return `${i ? 'L' : 'M'}${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}`; }).join(' ') + ' Z';
      return `<g opacity=".75"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#2b3f66"/><path d="${st}" fill="#e9ecef"/></g>`; }
    if (t === 'bandeira') { const [x, y, w, h] = d, fx = x - w / 2, fy = y - h / 2, n = 7, faixas = Array.from({ length: n }, (_, k) => k % 2 ? '' : `<rect x="${f(fx)}" y="${f(fy + (k * h) / n)}" width="${f(w)}" height="${f(h / n)}" fill="#c8102e"/>`).join('');
      return `<g><rect x="${f(fx)}" y="${f(fy)}" width="${f(w)}" height="${f(h)}" fill="#fff"/>${faixas}<rect x="${f(fx)}" y="${f(fy)}" width="${f(w * 0.42)}" height="${f(h * 0.57)}" fill="#14234a"/></g>`; }
    if (t === 'kel') return `<path d="${d}" stroke="#fff" stroke-opacity=".28" stroke-width="${px(0.7)}" fill="none"/>`;
    if (t === 'cor') return `<path d="${d}" fill="${extra}"/>`;
    if (t === 'fin') return `<path d="${d}" fill="url(#${u}f)" ${traco}/>`;
    if (t === 'ln') return `<path d="${d}" stroke="#2f363c" stroke-opacity=".55" stroke-width="${px(0.45)}" fill="none"/>`;
    if (t === 'serra') return `<path d="${d}" stroke="#2f363c" stroke-opacity=".75" stroke-width="${px(0.5)}" fill="none" stroke-linejoin="miter"/>`;
    if (t === 'missil') return `<path d="${d}" stroke="#f4f6f8" stroke-width="${px(1.1)}" stroke-linecap="round"/>`;
    if (t === 'brilho') return `<path d="${d}" fill="#a9c2d6" fill-opacity=".8"/>`;
    if (t === 'anel') return `<path d="${d}" fill="none" stroke="#5a636b" stroke-width="${px(0.4)}"/>`;
    if (t === 'tr') return `<path d="${d}" stroke="#f3f5f7" stroke-width="${px(0.8)}" stroke-dasharray="${px(3)} ${px(2.2)}" fill="none"/>`;
    if (t === 'bl') return `<path d="${d}" stroke="#f3f5f7" stroke-width="${px(0.8)}" fill="none"/>`;
    if (t === 'jt') return `<path d="${d}" fill="#eef1f3"/>`;
    if (t === 'ci') return `<path d="${d}" stroke="#f3f5f7" stroke-width="${px(0.8)}" fill="none"/>`;
    if (t === 'dk') return `<path d="${d}" fill="#6a7178" ${traco}/>`;
    if (t === 'g') return `<path d="${d}" fill="#3e464d"/>`;
    if (t === 'sail') return `<path d="${d}" fill="#0f1215" stroke="#5a636b" stroke-width="${px(0.5)}"/>`;
    if (t === 'vm') return `<path d="${d}" fill="#d42a2a"/>`;
    if (t === 'lj') return `<path d="${d}" fill="#f26b21"/>`;
    if (t === 'az') return `<path d="${d}" fill="#1f4e8c"/>`;
    if (t === 'b2') return `<path d="${d}" fill="url(#${u}b)" ${traco}/>`;
    if (t === 'kp') return `<path d="${d}" stroke="#2b3238" stroke-width="${px(1.3)}" fill="none"/>`;
    if (t === 'p') return `<path d="${d}" fill="url(#${u}g)" ${traco}/>`;
    if (t === 'v') return `<path d="${d}" fill="url(#${u}v)" ${traco}/>`;
    if (t === 'b') return m.navio || m.heli ? `<path d="${d}" fill="url(#${u}b)" stroke="#1d2e22" stroke-opacity=".6" stroke-width="${px(0.35)}"/>` : `<path d="${d}" fill="url(#${u}b)"/>`;
    if (t === 'pres') return `<path d="${d}" fill="${extra[1]}" stroke="${extra[0]}" stroke-width="${px(1.6)}"/>`;
    if (t === 'ouro') return `<path d="${d}" stroke="#d4a72c" stroke-width="${px(1.6)}" fill="none"/>`;
    if (t === 'm') return `<path d="${d}" fill="${m.corMotor || `url(#${u}e)`}" ${traco}/>`;
    if (t === 'e') return `<path d="${d}" fill="#1a2128"/>`;
    if (t === 'c') return `<path d="${d}" fill="#141d26"/>`;
    if (t === 'l') return `<path d="${d}" stroke="#3b434a" stroke-width="${px(0.9)}" fill="none"/>`;
    if (t === 'd') return `<path d="${d}" fill="#eef3f7" fill-opacity=".24" stroke="#fff" stroke-opacity=".45" stroke-width="${px(0.8)}"/>`;
    if (t === 'pa') return `<path d="${d}" stroke="#060708" stroke-width="${px(2.0)}" stroke-linecap="round"/>${extra ? `<circle cx="${extra[0]}" cy="${extra[1]}" r="${px(2.4)}" fill="#fff"/>` : ''}`;
    return '';
  }).join('');
  return `${abre}<defs>${defs}${defsN}</defs>${g0}${corpo}</g></svg>`;
}

// código ICAO do tipo (campo "t" da fonte ao vivo) -> desenho. Só para militares dos EUA; os outros países
// continuam com o desenho geral do tipo. Avião e helicóptero do presidente: só pelo grupo "pres" (matrícula/indicativo),
// nunca pelo tipo sozinho; "Força Aérea Um" só com o presidente a bordo (indicativo AF1), senão "avião presidencial".
export const POR_ICAO = {
  F35: 'f35', F22: 'f22', F16: 'f16', F15: 'f15', F18S: 'f18', F18H: 'f18', F18: 'f18', A10: 'a10',
  B2: 'b2', B52: 'b52', B1: 'b1', V22: 'v22', C17: 'c17', C5M: 'c5', C5: 'c5', C130: 'c130', C30J: 'c130', H30J: 'c130',
  K35R: 'kc135', K35E: 'kc135', K35T: 'kc135', C135: 'kc135', KC46: 'kc46', R135: 'rc135', E3TF: 'e3', E3CF: 'e3', P8: 'p8', U2: 'u2',
  E4B: 'e4b', E4: 'e4b', Q9: 'mq9', MQ9: 'mq9', Q4: 'rq4', GLHK: 'rq4', H60: 'uh60', UH60: 'uh60', H64: 'ah64', H47: 'ch47',
};
export const PRESIDENTE = { B742: 'vc25a', B748: 'vc25b', S61: 'vh3d', H3: 'vh3d', H60: 'vh60n', S92: 'vh92', H92: 'vh92' };
export function modeloDe(a) {
  const t = (a.tipo || '').toUpperCase();
  if (a.grupo === 'pres' && a.pais === 'EUA') return PRESIDENTE[t] || null;
  if (a.pais !== 'EUA') return null;
  // o KC-46 vem como B762 nesta fonte (25/12: DECOR70, matrícula 22-46100): vale pela descrição ou pela matrícula 'AA-46NNN'
  if (t === 'B762' && (/KC-46|reabaste/i.test(a.desc || '') || /^\d{2}-46\d{3}$/.test(a.reg || ''))) return 'kc46';
  if (t === 'B742') return 'e4b';
  return POR_ICAO[t] || null;
}
