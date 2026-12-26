// Dessins du jeu : cadran, coupes, pictogrammes, gerbes d'étincelles. Tout est en SVG ou en canvas, sans image.
import qrcode from './qrcode.js';

const ticks = (r1, r5, r2) => [...Array(60).keys()].map((i) => {
  const a = (i * Math.PI) / 30, r = i % 5 ? r1 : r5, s = Math.sin(a), c = -Math.cos(a);
  return `<path class="${i % 5 ? '' : 'h'}" d="M${(200 + r * s).toFixed(1)} ${(200 + r * c).toFixed(1)}L${(200 + r2 * s).toFixed(1)} ${(200 + r2 * c).toFixed(1)}"/>`;
}).join('');
const FACE = `<circle cx="200" cy="200" r="197" class="rim"/><g class="ticks">${ticks(182, 172, 190)}</g>`;
const hand = (cls, len, w) => `<path class="hand ${cls}" d="M200 ${200 + len * 0.16}L${200 - w} ${200 - len * 0.12}L200 ${200 - len}L${200 + w} ${200 - len * 0.12}Z"/>`;

/** Cadran réglé sur 23 h `min` (60 = minuit). */
export function clock(min, cls = '') {
  const h = -30 + min / 2;
  return `<svg class="dial ${cls}" viewBox="0 0 400 400" aria-hidden="true">${FACE}
  <g class="nums"><text x="200" y="76">12</text><text x="341" y="214">3</text><text x="200" y="352">6</text><text x="59" y="214">9</text></g>
  <g style="transform:rotate(${h}deg)" class="turn">${hand('', 100, 8)}</g><g style="transform:rotate(${min * 6}deg)" class="turn min">${hand('', 152, 6)}</g>
  <g class="turn sec"><path d="M200 236V38" class="s"/></g><circle cx="200" cy="200" r="8" class="hub"/></svg>`;
}
/** Cadran de table : l'aiguille (#needle) désigne la personne qui tient la bombe. */
export const table = () => `<svg class="dial" viewBox="0 0 400 400" aria-hidden="true">${FACE}<g class="turn" id="needle"><path class="hand red" d="M200 200L191 176L200 104L209 176Z"/></g></svg>`;

export const bombe = () => `<svg class="bombe" viewBox="0 0 120 140" aria-hidden="true"><path d="M74 38C78 20 92 14 102 22" class="wick"/><rect x="58" y="32" width="26" height="16" rx="3" transform="rotate(18 71 40)" class="cap"/><circle cx="56" cy="86" r="46" class="ball"/><path d="M26 74A34 34 0 0 1 48 54" class="shine"/><g class="spark"><path d="M102 8V36M88 22H116M92 12L112 32M112 12L92 32"/></g></svg>`;

/** Emblème de chaque manche. */
const EMBLEM = [
  () => bombe(),
  () => `<svg viewBox="0 0 160 110" aria-hidden="true">${[42, 118].map((x) => `<path class="iv" d="M${x - 38} 55Q${x} 6 ${x + 38} 55Q${x} 104 ${x - 38} 55Z"/><circle class="gr" cx="${x + 8}" cy="55" r="19"/><circle class="ch" cx="${x + 13}" cy="49" r="6"/>`).join('')}</svg>`,
  () => '<svg viewBox="0 0 160 110" aria-hidden="true"><path class="iv" d="M6 26C34 12 60 16 80 28C100 16 126 12 154 26C156 62 138 90 112 90C96 90 90 74 80 74S64 90 48 90C22 90 4 62 6 26Z"/><path class="gr" d="M28 48C42 36 58 40 66 54C52 64 36 62 28 48ZM132 48C118 36 102 40 94 54C108 64 124 62 132 48Z"/><path class="ln" d="M80 28V10M80 28L62 8M80 28L98 8"/></svg>',
  () => '<svg viewBox="0 0 160 110" aria-hidden="true"><path class="ln" fill="none" d="M8 92C28 60 40 104 58 84S84 66 92 88"/><g transform="rotate(42 112 48)"><path class="iv" d="M100 -6H124V70L112 92L100 70Z"/><path class="ch" d="M100 -6H124V10H100Z"/><path class="gr" d="M108.500 84L112 92L115.500 84Z"/></g></svg>',
  () => `<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="iv" cx="60" cy="60" r="56"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path class="gr" d="M48 5H72L69 21H51Z" transform="rotate(${a} 60 60)"/>`).join('')}<circle class="gr" cx="60" cy="60" r="34"/><path class="ch" d="M60 36L78 60L60 84L42 60Z"/></svg>`,
  () => clock(59),
];
export const emblem = (i) => `<div class="emblem e${i}">${EMBLEM[i]()}</div>`;

/** QR code en noir sur ivoire, avec la marge blanche que les appareils photo exigent. */
export function qr(url) {
  const c = qrcode(0, 'M'); c.addData(url); c.make();
  const n = c.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code pour rejoindre la partie"><path d="${d}"/></svg>`;
}

const cup = (full) => `<svg viewBox="0 0 20 24" class="${full ? 'full' : 'empty'}" aria-hidden="true"><path class="w" d="M3.4 6H16.6C16 10 13.4 11.6 10 11.6S4 10 3.4 6Z"/><path d="M2.5 2.5C2.5 9 5 12 10 12S17.5 9 17.5 2.5ZM10 12V21M5.5 21.5H14.5"/></svg>`;
export const cups = (n) => `<span class="cups" role="img" aria-label="${n ? `${n} vie${n > 1 ? 's' : ''}` : 'fantôme, plus de vie'}">${[...Array(Math.max(3, n)).keys()].map((i) => cup(i < n)).join('')}</span>`;

const ICON = {
  pause: 'M8 5V19M16 5V19', play: 'M7 4.5L19 12L7 19.5Z', skip: 'M5 5L14 12L5 19ZM18.5 5V19', back: 'M14.5 5L7.5 12L14.5 19',
  sound: 'M4 9.5V14.5H7.5L12 18.5V5.5L7.5 9.5ZM15.5 9A4.5 4.5 0 0 1 15.5 15M18 6.5A8 8 0 0 1 18 17.5', mute: 'M4 9.5V14.5H7.5L12 18.5V5.5L7.5 9.5ZM16 9.5L21 14.5M21 9.5L16 14.5', close: 'M6 6L18 18M18 6L6 18',
};
export const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* Étincelles : braises pour l'explosion, feu d'artifice pour minuit. */
let parts = [], raf = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export function burst(kind) {
  const c = document.querySelector('#fx'), g = c.getContext('2d');
  if (calm.matches) return;
  const W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio || 1);
  c.width = W * k; c.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
  const shoot = (x, y, n, v, cols, at) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (0.25 + Math.random()); parts.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, l: 1, d: 0.008 + Math.random() * 0.012, c: cols[i % cols.length], at }); } };
  if (kind === 'boom') shoot(W / 2, H * 0.3, 130, 9, ['#fff6e0', '#ffcf7a', '#ff8a4c'], 0);
  else for (let i = 0; i < 7; i++) shoot(W * (0.15 + Math.random() * 0.7), H * (0.1 + Math.random() * 0.35), 60, 4.5, [['#f3dba8', '#fffaf0'], ['#ff7a5c', '#f3dba8'], ['#a9d8c4', '#fffaf0']][i % 3], i * 26);
  cancelAnimationFrame(raf);
  (function step() {
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      if (p.at-- > 0) continue;
      g.globalAlpha = Math.max(0, p.l); g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y);
      p.x += p.dx; p.y += p.dy; p.dx *= 0.965; p.dy = p.dy * 0.965 + 0.06; p.l -= p.d;
      g.lineTo(p.x + p.dx * 1.6, p.y + p.dy * 1.6); g.stroke();
    }
    parts = parts.filter((p) => p.l > 0);
    if (parts.length) raf = requestAnimationFrame(step); else g.clearRect(0, 0, W, H);
  })();
}

export const INKS = ['#1d1712', '#d9331a', '#1f63c4', '#2f8f4e'];
/** Un dessin de joueur, en vectoriel. Les nombres sont reconvertis : rien de reçu n'est inséré tel quel. */
export const sketch = (d) => `<svg class="sheet" viewBox="0 0 300 300" role="img" aria-label="Dessin">${(d ?? []).map(([c, ...p]) => `<polyline stroke="${INKS[+c] ?? INKS[0]}" points="${p.map(Number).join(' ')}"/>`).join('')}</svg>`;
