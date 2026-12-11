// GET /api/v1/satzungen?lat=52.548&lon=13.3577  ->  Sanierungs-, Erhaltungs- und Entwicklungsgebiete am Punkt (Berlin, Hamburg), in Berlin mit Aufgrabeverboten im Umkreis
import { json, coords } from '../../../lib/core.js';
import { satzungenAm, LAENDER } from '../../../lib/satzungen.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await satzungenAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Dienst der Stadt antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land) }, 200, d.ausgefallen && d.ausgefallen.length ? 300 : 86400);
}
