// GET /api/v1/mietenstufe?lat=50.94&lon=6.96  ->  Wohngeld-Mietenstufe (I bis VII) der Gemeinde am Punkt, geltend seit 2023 und laut Entwurf ab 2027
import { json, coords } from '../../../lib/core.js';
import { mietenstufeAm } from '../../../lib/wohngeld.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await mietenstufeAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Mietenstufen sind gerade nicht verfügbar.' }, 502, 60); }
}
