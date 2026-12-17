// GET /api/v1/solarkachel?z=9&x=272&y=170  ->  Kartenkachel der Solar-Flächenkulisse (PNG, Web-Mercator, z5–z11), aus den Paketen unter /data/solarflaeche/k/
import { datei } from '../../../lib/dateien.js';

export async function onRequestGet(ctx) {
  const u = new URL(ctx.request.url), [z, x, y] = ['z', 'x', 'y'].map((k) => Number(u.searchParams.get(k)));
  if (![z, x, y].every(Number.isInteger) || z < 5 || z > 11 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return new Response('z 5–11, x und y ganze Zahlen', { status: 400 });
  const leer = () => new Response(null, { status: 204, headers: { 'cache-control': 'public, max-age=86400' } });
  const r = await datei(ctx, `/data/solarflaeche/k/${z}_${x}_${y}.png`); if (!r.ok) return leer();
  const b = new Uint8Array(await r.arrayBuffer()); if (b[0] !== 0x89 || b[1] !== 0x50) return leer(); // keine PNG (z. B. Ersatzseite statt Kachel)
  return new Response(b, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
}
