// GET /api/v1/bebauungsplan?lat=53.5505&lon=9.992  ->  Bebauungspläne am Punkt aus den offenen Diensten von neun Ländern sowie Städten und Kreisen mit eigenem Dienst (Register in lib/bebauungsplan.js) (Name, Art, in Kraft seit, Plandokument; in den Städten auch Pläne im Verfahren)
import { json, coords, nkBestaetigt } from '../../../lib/core.js';
import { bebauungsplanAm, LAENDER, STAEDTE, OHNE } from '../../../lib/bebauungsplan.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let b; try { b = await bebauungsplanAm(ctx, c.lon, c.lat, fetch, { nk: nkBestaetigt(new URL(ctx.request.url)) }); } catch (e) { return json({ error: 'Der Dienst des Landes für Bebauungspläne antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...b, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land), staedte_mit_dienst: Object.values(STAEDTE).map((l) => l.land), nicht_enthalten: Object.values(OHNE) }, 200, 86400);
}
