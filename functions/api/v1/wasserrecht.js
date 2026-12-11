// GET /api/v1/wasserrecht?lat=51.017&lon=13.853  ->  Wasserschutzgebiet mit Schutzzone und festgesetztes Überschwemmungsgebiet am Punkt aus dem Dienst des Landes (sechs Länder)
import { json, coords } from '../../../lib/core.js';
import { wasserrechtAm, LAENDER } from '../../../lib/wasserrecht.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let d; try { d = await wasserrechtAm(ctx, c.lon, c.lat); } catch (e) { return json({ error: 'Der Wasserdienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land) }, 200, d.ausgefallen && d.ausgefallen.length ? 300 : 86400);
}
