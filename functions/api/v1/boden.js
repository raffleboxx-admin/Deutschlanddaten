// GET /api/v1/boden?lat=51.6&lon=8.1  ->  Bodenkarte des Landes am Punkt (Nordrhein-Westfalen, Sachsen, Bayern)
import { json, coords } from '../../../lib/core.js';
import { bodenAm, LAENDER } from '../../../lib/boden.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await bodenAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Bodenkartendienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land) }, 200, 86400);
}
