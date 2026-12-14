// GET /api/v1/zwangsversteigerung?lat=53.59&lon=9.98  ->  Verweise auf das zuständige Versteigerungsgericht und die Terminsuche der Justiz (keine Termindaten)
import { json, coords } from '../../../lib/core.js';
import { zwangsversteigerungAm } from '../../../lib/zwangsversteigerung.js';

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await zwangsversteigerungAm(ctx, c.lon, c.lat, holen)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Verweise konnten nicht ermittelt werden.', ursache: String(e && e.message || e).slice(0, 160) }, 502, 60); }
}
