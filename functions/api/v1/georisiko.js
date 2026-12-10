// GET /api/v1/georisiko?lat=50.917&lon=13.344  ->  Bergbau- und Georisiko-Hinweise am Punkt aus dem offenen Dienst des Landes (fünf Länder)
import { json, coords } from '../../../lib/core.js';
import { georisikoAm, LAENDER, OHNE } from '../../../lib/georisiko.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await georisikoAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Dienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => ({ land: l.land, themen: l.geprueft })), nicht_enthalten: Object.values(OHNE) }, 200, 86400);
}
