// GET /api/v1/gruen?lat=52.52&lon=13.41  ->  Grün und Hitze am Punkt: nächste Grünfläche und nächster Wald ab 1 ha, Anteil Grün im Umkreis
// von 500 m (OpenStreetMap, 100-m-Raster), Empfehlung der WHO (Grünfläche ab 1 ha in 300 m), heiße Tage und Sommertage 1991–2020 (DWD)
import { json, coords } from '../../../lib/core.js';
import { hitzeUndGruen } from '../../../lib/gruen.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await hitzeUndGruen(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Daten zu Grün und Hitze sind gerade nicht verfügbar.' }, 502, 60); }
}
