// GET /api/v1/parken?lat=47.999&lon=7.843[&umkreis=1000]  ->  Parkhäuser, Parkplätze und Fahrradabstellanlagen mit freien Plätzen (ParkAPI MobiData BW, nur offene Lizenzen)
import { json, coords } from '../../../lib/core.js';
import { parkenAm } from '../../../lib/parken.js';

export async function onRequestGet(ctx, holen = fetch) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const u = Number(url.searchParams.get('umkreis') || 1000);
  if (!(u >= 100 && u <= 3000)) return json({ error: 'umkreis: 100 bis 3000 Meter.' }, 400, 0);
  try { return json(await parkenAm(c.lon, c.lat, Math.round(u), holen), 200, 120); }
  catch (e) { return json({ error: 'ParkAPI von MobiData BW ist gerade nicht abrufbar.' }, 502, 30); }
}
