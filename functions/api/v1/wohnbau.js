// GET /api/v1/wohnbau?lat=54.542&lon=9.816  ->  Vorprüfung für Wohnbau am Punkt (Bebauungsplan, Flächennutzungsplan, Lage, Lärm, Altlasten, Bodenrichtwert, Fahrzeiten)
import { json, coords } from '../../../lib/core.js';
import { wohnbauAm } from '../../../lib/wohnbau.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await wohnbauAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Vorprüfung ist gerade nicht verfügbar.' }, 502, 60); }
}
