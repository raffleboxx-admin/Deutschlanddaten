// GET /api/v1/gebaeude?lat=53.55&lon=9.99  ->  Gebäude mit Wohnraum (Zensus 2022, 100-m-Gitter) nach Heizungsart, Energieträger, Baujahr und Gebäudetyp:
// für die Zelle am Punkt und für die Umgebung aus 3 x 3 Zellen. Zählungen je Zelle, keine Angabe zu einem einzelnen Gebäude.
import { json, coords } from '../../../lib/core.js';
import { gebaeudeAusAssets } from '../../../lib/gebaeude.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await gebaeudeAusAssets(ctx, c.lon, c.lat)) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Gebäudedaten sind gerade nicht lesbar.' }, 502, 60); }
}
