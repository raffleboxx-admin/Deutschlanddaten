// GET /api/live/verkehrsmeldungen?lat=48.78&lon=9.18[&umkreis=10]  ->  Verkehrsmeldungen der Landesmeldestelle Baden-Württemberg im Umkreis (km)
import { json, coords } from '../../../lib/core.js';
import { meldungenAm } from '../../../lib/verkehrsmeldungen.js';

export async function onRequestGet(ctx, holen = fetch) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const u = Number(url.searchParams.get('umkreis') || 10);
  if (!(u >= 1 && u <= 100)) return json({ error: 'umkreis: 1 bis 100 Kilometer.' }, 400, 0);
  try { return json(await meldungenAm(c.lon, c.lat, u, holen), 200, 300); }
  catch (e) { return json({ error: 'Die Verkehrsmeldungen aus MobiData BW sind gerade nicht abrufbar.' }, 502, 60); }
}
