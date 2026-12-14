// GET /api/v1/sharing?lat=51.34&lon=12.37[&umkreis=500]  ->  Leihrad-Stationen mit freien Rädern und frei abgestellte Räder (nextbike, GBFS, CC0)
import { json, coords } from '../../../lib/core.js';
import { sharingAm } from '../../../lib/sharing.js';

export async function onRequestGet(ctx, holen = fetch) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const u = Number(url.searchParams.get('umkreis') || 500);
  if (!(u >= 100 && u <= 2000)) return json({ error: 'umkreis: 100 bis 2000 Meter.' }, 400, 0);
  try { return json(await sharingAm(ctx, c.lon, c.lat, Math.round(u), holen), 200, 60); }
  catch (e) { return json({ error: 'Die Leihrad-Daten sind gerade nicht abrufbar.' }, 502, 30); }
}
