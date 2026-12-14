// GET /api/v1/regionalplan?lat=49.30&lon=12.40  ->  Festlegungen der Regionalpläne am Punkt (bisher Bayern): Vorrang- und Vorbehaltsgebiete
import { json, coords } from '../../../lib/core.js';
import { regionalplanAm } from '../../../lib/regionalplan.js';

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await regionalplanAm(ctx, c.lon, c.lat, holen)) }, 200, 86400); }
  catch (e) { return json({ error: 'Der Dienst der Regionalplanung antwortet gerade nicht.', ursache: String(e && e.message || e).slice(0, 160) }, 502, 60); }
}
