// GET /api/v1/gitter?lat=53.55&lon=9.99  ->  Zensus-2022-Werte der 1-km-Gitterzelle an dieser Koordinate, dazu im Block zelle_100m die der 100-m-Zelle
import { json, coords } from '../../../lib/core.js';
import { zelleAusAssets, zelle100AusAssets } from '../../../lib/gitter.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const z100 = await zelle100AusAssets(ctx, c.lon, c.lat).catch((e) => ({ fehler: 'Das 100-m-Gitter ist gerade nicht lesbar.' }));
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await zelleAusAssets(ctx, c.lon, c.lat)), zelle_100m: z100 }, 200, 86400);
}
