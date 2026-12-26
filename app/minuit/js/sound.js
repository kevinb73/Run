// Sons fabriqués sur place (aucun fichier). iOS exige un premier toucher avant de laisser passer le son.
let ctx, muted = localStorage.getItem('minuit.mute') === '1';
export const isMuted = () => muted;
export const toggle = () => { muted = !muted; localStorage.setItem('minuit.mute', muted ? '1' : '0'); };
export function unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { /* sans son */ } }
function tone(f, d, { type = 'sine', to = f, v = 0.2, at = 0 } = {}) {
  if (muted || ctx?.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
}
export const tick = () => tone(1100, 0.05, { type: 'square', v: 0.07 });
export const good = () => { tone(660, 0.12); tone(990, 0.2, { at: 0.1 }); };
export const bad = () => tone(200, 0.35, { type: 'sawtooth', to: 90, v: 0.13 });
export const got = () => { tone(440, 0.1, { type: 'square', v: 0.1 }); tone(330, 0.15, { type: 'square', v: 0.1, at: 0.1 }); };
export const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { at: i * 0.13, type: 'triangle' }));
export function boom() {
  navigator.vibrate?.([300, 60, 500]);
  if (muted || ctx?.state !== 'running') return;
  const n = ctx.sampleRate * 1.3, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; l.type = 'lowpass'; l.frequency.value = 700; g.gain.value = 0.9;
  s.connect(l).connect(g).connect(ctx.destination); s.start();
  tone(120, 0.9, { to: 30, v: 0.5 });
}
