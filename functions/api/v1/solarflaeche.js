// GET /api/v1/solarflaeche?lat=52.4&lon=13.1  ->  Vorprüfung Freiflächen-Solar am Punkt: Streifen an Autobahn und Bahn, benachteiligtes Gebiet, Ausschlüsse, Schutzgebiete, Globalstrahlung, nächstes Umspannwerk
import { json, coords } from '../../../lib/core.js';
import { solarflaecheAm } from '../../../lib/solarflaeche.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await solarflaecheAm(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Flächensuche ist gerade nicht verfügbar.' }, 502, 60); }
}
