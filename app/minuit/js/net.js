// Canal temps réel d'une partie : protocole Phoenix de Supabase Realtime, sans bibliothèque. Reconnexion automatique.
import { LIVE } from './config.js';

export const ready = () => !!(LIVE.url && LIVE.key);

export function connect(code, onMsg, onState) {
  if (!ready()) { onState(false); return { send() {}, close() {}, wake() {} }; }
  const topic = `realtime:minuit-${code}`;
  let ws, ref = 0, joined = false, closed = false, beat, retry, wait = 500, lastIn = 0;
  const raw = (t, event, payload) => ws?.readyState === 1 && ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref), join_ref: '1' }));
  const drop = () => { clearInterval(beat); joined = false; onState(false); };
  function open() {
    clearTimeout(retry);
    if (closed) return;
    const w = ws = new WebSocket(`${LIVE.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(LIVE.key)}&vsn=1.0.0`);
    lastIn = Date.now();
    w.onopen = () => {
      raw(topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
      beat = setInterval(() => { if (Date.now() - lastIn > 25000) w.close(); else raw('phoenix', 'heartbeat', {}); }, 10000);
    };
    w.onmessage = (e) => {
      if (w !== ws) return;
      lastIn = Date.now();
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && !joined) { if (m.payload?.status === 'ok') { joined = true; wait = 500; onState(true); } else w.close(); }
      if (m.event === 'broadcast' && m.payload?.event === 'm') onMsg(m.payload.payload);
      if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = () => { if (w !== ws) return; drop(); if (!closed) { clearTimeout(retry); retry = setTimeout(open, wait); wait = Math.min(5000, wait * 2); } };
  }
  open();
  return {
    send: (m) => { if (joined) raw(topic, 'broadcast', { type: 'broadcast', event: 'm', payload: m }); },
    wake: () => { if (!joined && !closed) { const w = ws; ws = null; try { w?.close(); } catch { /* déjà fermée */ } drop(); open(); } },
    close: () => { closed = true; clearTimeout(retry); clearInterval(beat); ws?.close(); },
  };
}
