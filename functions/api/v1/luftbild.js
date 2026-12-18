// GET /api/v1/luftbild?lat=51.514&lon=7.466  ->  Luftbild des Landes und Satellitenbild am Punkt, in NRW die früheren Jahrgänge (Zeitreise)
import { json, coords } from '../../../lib/core.js';
import { luftbildAm } from '../../../lib/luftbild.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await luftbildAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Luftbilder sind gerade nicht verfügbar.' }, 502, 60); }
}
