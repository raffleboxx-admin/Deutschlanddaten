// GET /api/v1/fahrraddiebstahl?lat=52.507&lon=13.332  ->  angezeigte Fahrraddiebstähle im Berliner Planungsraum am Punkt (letzte 365 Tage)
import { json, coords } from '../../../lib/core.js';
import { fahrradAm } from '../../../lib/fahrrad.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await fahrradAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Angaben zu Fahrraddiebstählen sind gerade nicht verfügbar.' }, 502, 60); }
}
