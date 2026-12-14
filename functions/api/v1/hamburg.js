// GET /api/v1/hamburg?lat=53.55&lon=9.99  ->  Höchstgeschwindigkeit, Parkhäuser, WC, Spielplätze und Verkehrsstärken aus der OGC-API der Stadt Hamburg
import { json, coords } from '../../../lib/core.js';
import { hamburgAm, imHamburg } from '../../../lib/hamburg.js';

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  if (!imHamburg(c.lon, c.lat)) return json({ anfrage: { lat: c.lat, lon: c.lon }, abgedeckt: false, grund: 'Nur in Hamburg.' }, 200, 86400);
  return json(await hamburgAm(c.lon, c.lat, holen), 200, 120);
}
