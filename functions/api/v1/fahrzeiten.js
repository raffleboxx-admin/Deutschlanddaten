// GET /api/v1/fahrzeiten?lat=51.09&lon=6.58  ->  Pkw-Fahrzeiten der Gemeinde am Punkt (Hausarzt, Apotheke, Notaufnahme, Schulen …) laut Deutschlandatlas
import { json, coords } from '../../../lib/core.js';
import { fahrzeitenAm } from '../../../lib/fahrzeiten.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await fahrzeitenAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Fahrzeiten sind gerade nicht verfügbar.' }, 502, 60); }
}
