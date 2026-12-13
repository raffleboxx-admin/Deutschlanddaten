// GET /api/v1/immobilienrichtwert?lat=51.21&lon=6.78  ->  Immobilienrichtwerte (€ je m² Wohnfläche) der Zone am Punkt, bisher nur Nordrhein-Westfalen
import { json, coords } from '../../../lib/core.js';
import { immobilienrichtwertAm } from '../../../lib/immobilienrichtwert.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { const b = await immobilienrichtwertAm(ctx, c.lon, c.lat); return json({ anfrage: { lat: c.lat, lon: c.lon }, ...b }, 200, b.abgedeckt ? 86400 : 3600); }
  catch (e) { return json({ error: 'Der Dienst BORIS-NRW antwortet gerade nicht.' }, 502, 60); }
}
