// GET /api/v1/rechenzentrum?lat=50.10&lon=8.66  ->  Vorprüfung für ein Rechenzentrum am Punkt (Umspannwerke, Ausschlüsse, Hochwasser, Klima, Glasfaser, Erdbeben, Gewerbeflächen)
import { json, coords } from '../../../lib/core.js';
import { rechenzentrumAm } from '../../../lib/rechenzentrum.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await rechenzentrumAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Vorprüfung ist gerade nicht verfügbar.' }, 502, 60); }
}
