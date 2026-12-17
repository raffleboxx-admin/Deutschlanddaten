// GET /api/v1/abgeordnete?lat=53.55&lon=9.99  ->  Bundestagswahlkreis am Punkt, Abgeordnete aus dem Wahlkreis und ihre Stimmen bei den letzten namentlichen Abstimmungen
import { json, coords } from '../../../lib/core.js';
import { abgeordneteAm } from '../../../lib/abgeordnete.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await abgeordneteAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Angaben zu den Abgeordneten sind gerade nicht verfügbar.' }, 502, 60); }
}
