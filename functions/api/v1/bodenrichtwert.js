// GET /api/v1/bodenrichtwert?lat=52.52&lon=13.405  ->  Bodenrichtwerte der Zone am Punkt aus dem offenen Dienst des Landes (acht Länder; sonst abgedeckt: false mit Grund)
import { json, coords, asset, kreisAt } from '../../../lib/core.js';
import { bodenrichtwertAm } from '../../../lib/bodenrichtwert.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let ags; try { ags = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat); } catch (e) { return json({ error: 'Die Kreisgrenzen sind gerade nicht verfügbar.' }, 502, 60); }
  if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
  const anfrage = { lat: c.lat, lon: c.lon };
  try { const b = await bodenrichtwertAm(c.lon, c.lat, ags); return json({ anfrage, ...b }, 200, b.abgedeckt ? 86400 : 3600); }
  catch (e) { return json({ error: 'Der Bodenrichtwert-Dienst des Landes antwortet gerade nicht.' }, 502, 60); }
}
