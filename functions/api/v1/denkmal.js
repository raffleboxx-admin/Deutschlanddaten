// GET /api/v1/denkmal?lat=53.5504&lon=9.9925  ->  Denkmäler am Punkt aus der Denkmalkarte des Landes (Register LAENDER und STAEDTE in lib/denkmal.js)
import { json, coords, nkBestaetigt } from '../../../lib/core.js';
import { denkmalAm, LAENDER, STAEDTE, OHNE } from '../../../lib/denkmal.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await denkmalAm(ctx, c.lon, c.lat, fetch, { nk: nkBestaetigt(new URL(ctx.request.url)) }); } catch (e) { return json({ error: 'Der Denkmaldienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land), staedte_mit_dienst: Object.values(STAEDTE).filter((l) => !l.ohne).map((l) => l.stadt || l.kreis), nicht_enthalten: Object.values(OHNE) }, 200, 86400);
}
