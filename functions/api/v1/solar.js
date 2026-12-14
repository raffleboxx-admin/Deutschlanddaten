// GET /api/v1/solar?lat=53.5517&lon=9.9905  ->  Solarpotenzial des Gebäudes am Punkt (bisher Hamburg)
import { json, coords } from '../../../lib/core.js';
import { solarAm } from '../../../lib/solar.js';

export async function onRequestGet(ctx, holen = fetch) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await solarAm(ctx, c.lon, c.lat, holen)) }, 200, 86400); }
  catch (e) { return json({ error: 'Der Dienst der Solarpotenzialanalyse ist gerade nicht erreichbar.' }, 502, 60); }
}
