// GET /api/v1/wohnlage?lat=52.5385&lon=13.4205  ->  Wohnlage nach Mietspiegel an der nächsten Adresse (Berlin, Hamburg, Wuppertal, Bielefeld, Dortmund)
import { json, coords } from '../../../lib/core.js';
import { wohnlageAm } from '../../../lib/wohnlage.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { const w = await wohnlageAm(ctx, c.lon, c.lat); return json({ anfrage: { lat: c.lat, lon: c.lon }, ...w }, 200, w.abgedeckt ? 86400 : 3600); }
  catch (e) { return json({ error: 'Der Dienst für die Wohnlage antwortet gerade nicht.' }, 502, 60); }
}
