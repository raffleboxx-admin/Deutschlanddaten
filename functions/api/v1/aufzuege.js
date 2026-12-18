// GET /api/v1/aufzuege?lat=53.553&lon=10.006  ->  Aufzüge und Rolltreppen an DB-Bahnhöfen im Umkreis mit Zustand (FaSta, braucht DB_CLIENT_ID und DB_API_KEY)
import { json, coords } from '../../../lib/core.js';
import { aufzuegeAm } from '../../../lib/aufzuege.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { const d = await aufzuegeAm(ctx, c.lon, c.lat); return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d }, 200, d.eingerichtet ? 300 : 3600); }
  catch (e) { return json({ error: 'Der Dienst der DB ist gerade nicht erreichbar.' }, 502, 60); }
}
