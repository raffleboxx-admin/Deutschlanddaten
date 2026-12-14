// GET /api/v1/waerme?lat=53.5547&lon=10.0113  ->  Stand der kommunalen Wärmeplanung am Punkt (Hamburg, Berlin): Einstufung des Gebiets, vorhandene Wärmenetze
import { json, coords } from '../../../lib/core.js';
import { waermeAm, LAENDER } from '../../../lib/waerme.js';

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await waermeAm(ctx, c.lon, c.lat, holen); } catch (e) { return json({ error: 'Der Dienst der Stadt antwortet gerade nicht.', ursache: String(e && e.message || e).slice(0, 160) }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land) }, 200, d.ausgefallen && d.ausgefallen.length ? 300 : 86400);
}
