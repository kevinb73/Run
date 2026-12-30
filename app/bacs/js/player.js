// Extraits de 30 secondes. Leurs adresses expirent : on les demande à Deezer au moment de l'écoute.
// L'API n'autorise pas les appels directs d'un site (CORS) mais propose le JSONP, prévu pour cet usage.
let n = 0;
export function jsonp(path) {
  return new Promise((ok, ko) => {
    const cb = `__dz${++n}`, s = document.createElement('script');
    const end = (f, v) => { clearTimeout(t); globalThis[cb] = () => {}; s.remove(); f(v); };
    const t = setTimeout(() => end(ko, new Error('délai dépassé')), 10000);
    globalThis[cb] = (j) => (j.error ? end(ko, new Error(j.error.message)) : end(ok, j));
    s.onerror = () => end(ko, new Error('réseau'));
    s.src = `https://api.deezer.com${path}${path.includes('?') ? '&' : '?'}output=jsonp&callback=${cb}`;
    document.head.append(s);
  });
}

const FRESH = 10 * 60e3, cache = new Map();
export function previews(albumId) {
  const c = cache.get(albumId);
  if (c && Date.now() - c.at < FRESH) return c.p;
  const p = jsonp(`/album/${albumId}/tracks?limit=200`).then((j) => new Map(j.data.map((t) => [t.id, t.preview])));
  cache.set(albumId, { at: Date.now(), p });
  p.catch(() => cache.delete(albumId));
  return p;
}

const audio = new Audio();
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
export const now = { track: null, playing: false, loading: false, at: 0 };
let notify = () => {}, unlocked = false, turn = 0;
export const onPlayer = (f) => { notify = f; };

/** track : { id, title, artist, album (sortie) }. Retourne false si l'extrait n'existe pas. */
export async function play(track) {
  if (now.track?.id === track.id && !now.loading) { if (audio.paused) await audio.play(); else audio.pause(); return true; }
  const mine = ++turn;
  audio.pause();
  Object.assign(now, { track, playing: false, loading: true, at: 0 }); notify();
  // iOS n'accepte le son que déclenché par un geste : on « ouvre » le lecteur tout de suite, avant l'appel réseau.
  if (!unlocked) { audio.src = SILENCE; audio.play().then(() => { unlocked = true; }).catch(() => {}); }
  try {
    const map = await previews(track.album.id);
    if (mine !== turn) return true;
    const url = track.id ? map.get(track.id) : [...map.values()].find(Boolean);
    if (!url) throw new Error('pas d\'extrait');
    audio.src = url; now.loading = false;
    await audio.play();
    return true;
  } catch (e) {
    if (mine !== turn || e.name === 'AbortError') return true;
    stop(); return false;
  }
}
export function stop() { turn++; audio.pause(); Object.assign(now, { track: null, playing: false, loading: false, at: 0 }); notify(); }
audio.addEventListener('play', () => { if (!now.loading) { now.playing = true; notify(); } });
audio.addEventListener('pause', () => { if (!now.loading) { now.playing = false; notify(); } });
audio.addEventListener('ended', () => { if (!now.loading) stop(); });
audio.addEventListener('timeupdate', () => {
  if (now.loading || !audio.duration) return;
  now.at = audio.currentTime / audio.duration;
  document.querySelector('#player')?.style.setProperty('--at', now.at);
});
