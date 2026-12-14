// GET /api/v1/emissionen?lat=51.5&lon=7.0&radius=5000  ->  Industriebetriebe mit gemeldeten Schadstofffreisetzungen im Umkreis (PRTR, thru.de)
import { json, coords } from '../../../lib/core.js';
import { emissionenAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/emissionen.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 500 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 500 und ${RADIUS_MAX_M}.` }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await emissionenAusAssets(ctx, c.lon, c.lat, Math.round(radius))) }, 200, 86400); }
  catch (e) { return json({ error: 'Die PRTR-Daten sind gerade nicht verfügbar.' }, 502, 60); }
}
