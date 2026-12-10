// GET /api/v1/grundwasser?lat=52.5219&lon=13.4132  ->  Flurabstand des Grundwassers am Punkt aus dem Kartendienst des Landes (Berlin, Hamburg)
import { json, coords } from '../../../lib/core.js';
import { grundwasserAm, LAENDER } from '../../../lib/grundwasser.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await grundwasserAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Grundwasserdienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land) }, 200, 86400);
}
