// GET /api/v1/krankenhaus?lat=53.55&lon=9.99&radius=25000  ->  nächste Notaufnahme, Häuser mit Notfallmodul und Krankenhausstandorte im Umkreis
import { json, coords } from '../../../lib/core.js';
import { krankenhaeuserAm, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/krankenhaus.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 1000 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 1000 und ${RADIUS_MAX_M}.` }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await krankenhaeuserAm(ctx, c.lon, c.lat, Math.round(radius))) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Krankenhausdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
