// GET /api/v1/wahl?lat=50.94&lon=6.96  ->  Bundestagswahl 2025: Ergebnis der Gemeinde, des Kreises, des Landes und des Bundes
import { json, coords } from '../../../lib/core.js';
import { wahlAm } from '../../../lib/wahl.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await wahlAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Wahlergebnisse sind gerade nicht verfügbar.' }, 502, 60); }
}
