// Flâne : boîte aux lettres des voyages partagés. Ne voit que du contenu chiffré ; l'accès dépend d'un secret contenu dans le lien.
// N'appelle qu'une seule fonction de la base (public.flane_sync) et ne touche à aucune autre donnée du projet.
const ORIGIN = 'https://kevinb73.github.io';
const MAX = 130_000;
const headers = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const url = `${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/flane_sync`;

/** Adresse de l'appelant, brouillée : elle ne sert qu'à limiter le nombre d'écritures par jour. */
async function caller(req: Request) {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}|flane|${ip}`));
  return btoa(String.fromCharCode(...new Uint8Array(sum)));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply({ s: 'bad' }, 405);
  try {
    if (Number(req.headers.get('content-length') ?? 0) > MAX) return reply({ s: 'bad' }, 413);
    const text = await req.text();
    if (text.length > MAX) return reply({ s: 'bad' }, 413);
    const b = JSON.parse(text);
    const str = (v: unknown) => (typeof v === 'string' ? v : null);
    const res = await fetch(url, {
      method: 'POST',
      headers: { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_op: str(b?.op), p_id: str(b?.id), p_auth: str(b?.auth), p_rev: Number.isInteger(b?.rev) && b.rev >= 0 && b.rev < 2e9 ? b.rev : null, p_data: str(b?.data), p_who: await caller(req) }),
    });
    if (!res.ok) { console.error('flane_sync', res.status); return reply({ s: 'error' }, 502); }
    return reply(await res.json());
  } catch {
    return reply({ s: 'bad' }, 400);
  }
});
