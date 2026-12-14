// GET /api/v1/georisiko?lat=50.917&lon=13.344  ->  Bergbau- und Georisiko-Hinweise am Punkt aus dem offenen Dienst des Landes (fünf Länder)
import { json, coords } from '../../../lib/core.js';
import { georisikoAm, LAENDER, OHNE } from '../../../lib/georisiko.js';
import { erdbebenAm } from '../../../lib/erdbeben.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const eb = erdbebenAm(ctx, c.lon, c.lat).catch(() => null);
  let d; try { d = await georisikoAm(ctx, c.lon, c.lat); } catch (e) { const e2 = await eb; return e2 ? json({ anfrage: { lat: c.lat, lon: c.lon }, fehler: 'Der Dienst des Landes antwortet gerade nicht.', erdbeben: e2 }, 200, 60) : json({ error: 'Der Dienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => ({ land: l.land, themen: l.geprueft })), nicht_enthalten: Object.values(OHNE), erdbeben: await eb }, 200, 86400);
}
