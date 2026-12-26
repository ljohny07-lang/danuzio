// Estação Espacial Internacional vista de cima, meio deitada de lado (26/12, pedido da equipe: "pequeno iguais aos outros,
// deixe meio deitado pro lado"). Mesmo acabamento dos aviões (prata com degradê, contorno fino, sombra à parte deslocada),
// com os 8 painéis solares dourados em pares, radiadores brancos e os módulos no meio. Medidas aproximadas, em metros.
const f = (v) => +v.toFixed(2);
const PAINEIS = [-44, -30, 30, 44]; // 4 pares de asas, 2 de cada lado da treliça
function partes() {
  const p = [];
  // asas dos painéis solares: para cima e para baixo da treliça
  for (const x of PAINEIS) for (const [y0, y1] of [[-36, -3], [3, 36]]) p.push(['ouro', `M${x - 5.5} ${y0}H${x + 5.5}V${y1}H${x - 5.5}Z`, [x, y0, y1]]);
  p.push(['treli', 'M-55 -2.2H55V2.2H-55Z']);
  // radiadores brancos (perpendiculares à treliça, perto do meio)
  for (const x of [-16, 16]) p.push(['rad', `M${x - 3.5} 3H${x + 3.5}V19H${x - 3.5}Z`]);
  // módulos: laboratório americano e nós (cruz), segmento russo embaixo
  p.push(['mod', 'M-4.5 -24Q-4.5 -27 0 -27Q4.5 -27 4.5 -24V24H-4.5Z']);
  p.push(['mod', 'M-14 -15Q-14 -18.5 -11 -18.5H11Q14 -18.5 14 -15V-11.5Q14 -8.5 11 -8.5H-11Q-14 -8.5 -14 -11.5Z']);
  p.push(['mod', 'M-3.8 24H3.8V37Q3.8 40 0 40Q-3.8 40 -3.8 37Z']);
  p.push(['azul', 'M-15 32H-5V35.5H-15Z']); p.push(['azul', 'M5 32H15V35.5H5Z']);
  return p;
}
// perspectiva: girada e achatada, como se estivesse deitada de lado no espaço
const PERSP = 'rotate(-24) skewX(-16) scale(1 0.66)';
export function svgIss(caixa = 96, { sombra = false } = {}) {
  const dim = 112, alt = Math.round(caixa * 0.8), dimY = dim * 0.8, esc = caixa / dim, px = (v) => f(v / esc);
  const abre = `<svg xmlns="http://www.w3.org/2000/svg" width="${caixa}" height="${alt}" viewBox="${-dim / 2} ${-dimY / 2} ${dim} ${dimY}">`;
  const ps = partes();
  if (sombra) return `${abre}<defs><filter id="iss_s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${px(2.4)}"/></filter></defs><g transform="${PERSP}"><g fill="#000" opacity=".5" filter="url(#iss_s)">${ps.map(([, d]) => `<path d="${d}"/>`).join('')}</g></g></svg>`;
  const traco = `stroke="#4a535b" stroke-opacity=".9" stroke-width="${px(0.6)}" stroke-linejoin="round"`;
  const defs = `<defs><linearGradient id="iss_p" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#eef1f3"/><stop offset=".5" stop-color="#b8bec4"/><stop offset="1" stop-color="#767e85"/></linearGradient>
<linearGradient id="iss_m" x1="0" x2="1"><stop offset="0" stop-color="#8e969d"/><stop offset=".4" stop-color="#f4f6f7"/><stop offset="1" stop-color="#7a838b"/></linearGradient>
<linearGradient id="iss_o" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".45" stop-color="#d9a52b"/><stop offset="1" stop-color="#7d560c"/></linearGradient>
<linearGradient id="iss_a" x1="0" x2="1"><stop offset="0" stop-color="#6ea6e6"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>`;
  const corpo = ps.map(([t, d, ex]) => {
    if (t === 'ouro') { const [x, y0, y1] = ex, n = 5, linhas = Array.from({ length: n - 1 }, (_, k) => `M${x - 5.5} ${f(y0 + ((k + 1) * (y1 - y0)) / n)}H${x + 5.5}`).join('');
      return `<path d="${d}" fill="url(#iss_o)" ${traco}/><path d="${linhas}M${x} ${y0}V${y1}" stroke="#5c4006" stroke-opacity=".7" stroke-width="${px(0.45)}"/>`; }
    if (t === 'treli') return `<path d="${d}" fill="url(#iss_p)" ${traco}/><path d="${Array.from({ length: 22 }, (_, k) => `M${-55 + k * 5} -2.2L${-52.5 + k * 5} 2.2`).join('')}" stroke="#4a535b" stroke-opacity=".55" stroke-width="${px(0.35)}"/>`;
    if (t === 'rad') return `<path d="${d}" fill="#f8fafc" ${traco}/>`;
    if (t === 'azul') return `<path d="${d}" fill="url(#iss_a)" ${traco}/>`;
    return `<path d="${d}" fill="url(#iss_m)" ${traco}/>`;
  }).join('');
  return `${abre}${defs}<g transform="${PERSP}">${corpo}<circle cx="0" cy="0" r="4" fill="url(#iss_m)" ${traco}/></g></svg>`;
}
