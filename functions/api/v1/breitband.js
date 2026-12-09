// GET /api/v1/breitband?lat=53.55&lon=9.99  ->  Festnetz-Versorgung der 100-m-Zelle am Punkt aus dem Breitbandatlas (Anteil der Haushalte und Gewerbestandorte je Geschwindigkeit)
import { json, coords } from '../../../lib/core.js';
import { breitbandAusAssets } from '../../../lib/breitband.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await breitbandAusAssets(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Breitbanddaten sind gerade nicht verfügbar.' }, 502, 60); }
}
