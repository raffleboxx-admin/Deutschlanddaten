// GET /api/v1/angebote?lat=51.51&lon=7.10&radius=5000  ->  freie Gewerbeflächen und Leerstand im Umkreis aus offenen Börsen, dazu Verweise auf Angebote des Bundes und Zwangsversteigerungen
import { json, coords } from '../../../lib/core.js';
import { angeboteAm, RADIUS_M, RADIUS_MAX_M } from '../../../lib/angebote.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const r = url.searchParams.has('radius') ? Number(url.searchParams.get('radius')) : RADIUS_M;
  if (!Number.isFinite(r) || r < 100 || r > RADIUS_MAX_M) return json({ error: `Parameter radius: Meter zwischen 100 und ${RADIUS_MAX_M}.` }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon, radius: r }, ...(await angeboteAm(ctx, c.lon, c.lat, Math.round(r))) }, 200, 3600); }
  catch (e) { return json({ error: 'Die Angebotsdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
