// GET /api/v1/schulen?lat=51.34&lon=12.37  oder  ?kreis=14713  ->  Schulen im Umkreis (OpenStreetMap), Schulen und Schüler je Schulart
// und Abschlüsse im Kreis (Regionalstatistik), Schüler je Klasse und je Lehrkraft im Land (KMK)
import { json, coords, asset, kreisAt } from '../../../lib/core.js';
import { schulenAm } from '../../../lib/schulen.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), kreis = url.searchParams.get('kreis');
  try {
    let ags = kreis, anfrage = { kreis }, c = null;
    if (kreis) { if (!/^\d{5}$/.test(kreis)) return json({ error: 'Parameter kreis: fünfstelliger Kreisschlüssel, zum Beispiel 14713.' }, 400, 0); }
    else {
      c = coords(url); if (c.error) return json({ error: c.error + ' Alternativ kreis mit dem fünfstelligen Kreisschlüssel.' }, 400, 0);
      ags = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat); anfrage = { lat: c.lat, lon: c.lon };
      if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
    }
    const s = await schulenAm(ctx, ags, c && c.lon, c && c.lat);
    return s ? json({ anfrage, ...s }, 200, 86400) : json({ error: 'Unbekannter Kreisschlüssel.' }, 404, 3600);
  } catch (e) { return json({ error: 'Die Schuldaten sind gerade nicht verfügbar.' }, 502, 60); }
}
