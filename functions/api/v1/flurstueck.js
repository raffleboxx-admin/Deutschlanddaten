// GET /api/v1/flurstueck?lat=50.9375&lon=6.9603  ->  Flurstück am Punkt aus dem Liegenschaftskataster des Landes (Gemarkung, Flur, Nummer, Fläche, Nutzung; ohne Eigentümer)
import { json, coords } from '../../../lib/core.js';
import { flurstueckAm, LAENDER, OHNE } from '../../../lib/flurstueck.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let f; try { f = await flurstueckAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Katasterdienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...f, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land), nicht_enthalten: Object.values(OHNE) }, 200, 86400);
}
