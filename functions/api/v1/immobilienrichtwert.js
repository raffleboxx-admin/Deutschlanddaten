// GET /api/v1/immobilienrichtwert?lat=51.21&lon=6.78  ->  Immobilienrichtwerte (€ je m² Wohnfläche) der Zone am Punkt und Grundstücksmarktdaten der Gemeinde, bisher nur Nordrhein-Westfalen
import { json, coords } from '../../../lib/core.js';
import { immobilienrichtwertAm, marktdatenNrw } from '../../../lib/immobilienrichtwert.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const [b, m] = await Promise.allSettled([immobilienrichtwertAm(ctx, c.lon, c.lat), marktdatenNrw(ctx, c.lon, c.lat)]);
  const markt = m.status === 'fulfilled' ? m.value : null;
  if (b.status === 'rejected') return markt ? json({ anfrage: { lat: c.lat, lon: c.lon }, abgedeckt: true, fehler: 'Der Dienst BORIS-NRW antwortet gerade nicht.', marktdaten_gemeinde: markt }, 200, 60) : json({ error: 'Der Dienst BORIS-NRW antwortet gerade nicht.' }, 502, 60);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, ...b.value, marktdaten_gemeinde: markt }, 200, b.value.abgedeckt ? 86400 : 3600);
}
