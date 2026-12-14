// GET /api/v1/radzaehlung?lat=47.66&lon=9.17[&umkreis=10]  ->  Fahrradzählstellen im Umkreis mit Radverkehr je Tag (Baden-Württemberg)
import { json, coords } from '../../../lib/core.js';
import { radzaehlungAm } from '../../../lib/radzaehl.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const u = Number(url.searchParams.get('umkreis') || 10);
  if (!(u >= 1 && u <= 50)) return json({ error: 'umkreis: 1 bis 50 Kilometer.' }, 400, 0);
  try { return json(await radzaehlungAm(ctx, c.lon, c.lat, u), 200, 86400); }
  catch (e) { return json({ error: 'Daten der Fahrradzählstellen nicht lesbar.' }, 500, 60); }
}
