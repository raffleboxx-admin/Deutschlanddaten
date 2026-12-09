// GET /api/v1/gitter?lat=53.55&lon=9.99  ->  Zensus-2022-Werte der 1-km-Gitterzelle an dieser Koordinate
import { json, coords } from '../../../lib/core.js';
import { zelleAusAssets } from '../../../lib/gitter.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await zelleAusAssets(ctx, c.lon, c.lat)) }, 200, 86400);
}
