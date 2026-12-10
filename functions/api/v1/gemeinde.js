// GET /api/v1/gemeinde?lat=49.467&lon=7.167  oder  ?ags=10046117  ->  Gemeinde am Punkt mit amtlichen Kennzahlen (Einwohner, Fläche, Wohnungen, Beschäftigte, Hebesätze)
import { json, coords, asset, kreisAt } from '../../../lib/core.js';
import { gemeindeAusAssets, gemeindeNachAgs } from '../../../lib/gemeinde.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), ags = url.searchParams.get('ags');
  try {
    if (ags) {
      if (!/^\d{8}$/.test(ags)) return json({ error: 'Parameter ags: achtstelliger Gemeindeschlüssel, zum Beispiel 10046117.' }, 400, 0);
      const g = await gemeindeNachAgs(ctx, ags);
      return g ? json({ anfrage: { ags }, ...g }, 200, 86400) : json({ error: 'Unbekannter Gemeindeschlüssel.' }, 404, 3600);
    }
    const c = coords(url);
    if (c.error) return json({ error: c.error + ' Alternativ ags mit dem achtstelligen Gemeindeschlüssel.' }, 400, 0);
    const kreis = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat);
    if (!kreis) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
    return json({ anfrage: { lat: c.lat, lon: c.lon }, ...(await gemeindeAusAssets(ctx, c.lon, c.lat, kreis)) }, 200, 86400);
  } catch (e) { return json({ error: 'Die Gemeindedaten sind gerade nicht verfügbar.' }, 502, 60); }
}
