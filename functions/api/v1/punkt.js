// GET /api/v1/punkt?lat=53.55&lon=9.99  ->  Kreis und alle Ebenen für eine Koordinate
import { json, coords, asset, kreisAt, profile } from '../../../lib/core.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const [geo, meta, kreise] = await Promise.all([asset(ctx, '/data/kreise_geo.json'), asset(ctx, '/data/ebenen.json'), asset(ctx, '/data/kreise.json')]);
  const ags = kreisAt(geo, c.lon, c.lat);
  if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...profile(meta, kreise, ags) }, 200, 86400);
}
