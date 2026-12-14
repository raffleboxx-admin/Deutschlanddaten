// GET /api/live/waldbrand?lat=52.4&lon=13.1  ->  Waldbrand-Gefahrenindex und Graslandfeuerindex des DWD an der nächsten Station, heute und sechs Tage
import { json, coords } from '../../../lib/core.js';
import { waldbrandAm } from '../../../lib/waldbrand.js';

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await waldbrandAm(c.lon, c.lat, holen)) }, 200, 1800); }
  catch (e) { return json({ error: 'Der Waldbrandindex des DWD ist gerade nicht abrufbar.' }, 502, 60); }
}
