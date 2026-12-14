// GET /api/v1/klima?lat=53.55&lon=9.99  ->  Klimamittel 1991–2020 der 1-km-Zelle und jüngste Bodenwerte (Frost, Temperatur) der nächsten DWD-Station
import { json, coords } from '../../../lib/core.js';
import { klimaAm, bodenAm } from '../../../lib/klima.js';

export async function onRequestGet(ctx, holen = fetch) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const [k, b] = await Promise.allSettled([klimaAm(ctx, c.lon, c.lat), bodenAm(ctx, c.lon, c.lat, holen)]);
  if (k.status === 'rejected' && b.status === 'rejected') return json({ error: 'Die Klimadaten sind gerade nicht verfügbar.' }, 502, 60);
  return json({ anfrage: { lat: c.lat, lon: c.lon },
    klima_1991_2020: k.status === 'fulfilled' ? k.value : { fehler: 'Klimamittel gerade nicht verfügbar.' },
    boden_aktuell: b.status === 'fulfilled' ? b.value : { fehler: 'Tageswerte des DWD gerade nicht erreichbar.' } }, 200, b.status === 'fulfilled' ? 21600 : 300);
}
