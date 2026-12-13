// GET /api/v1/wirtschaft?lat=50.94&lon=6.96  oder  ?kreis=05315  ->  Arbeit und Wirtschaft im Kreis: Arbeitslose, Beschäftigte, Pendlersaldo, Betriebe, Gewerbeanzeigen, Insolvenzen
import { json, coords, asset, kreisAt } from '../../../lib/core.js';
import { wirtschaftNachKreis } from '../../../lib/wirtschaft.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), kreis = url.searchParams.get('kreis');
  try {
    let ags = kreis, anfrage = { kreis };
    if (kreis) { if (!/^\d{5}$/.test(kreis)) return json({ error: 'Parameter kreis: fünfstelliger Kreisschlüssel, zum Beispiel 05315.' }, 400, 0); }
    else {
      const c = coords(url); if (c.error) return json({ error: c.error + ' Alternativ kreis mit dem fünfstelligen Kreisschlüssel.' }, 400, 0);
      ags = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat); anfrage = { lat: c.lat, lon: c.lon };
      if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
    }
    const w = await wirtschaftNachKreis(ctx, ags);
    return w ? json({ anfrage, ...w }, 200, 86400) : json({ error: 'Unbekannter Kreisschlüssel.' }, 404, 3600);
  } catch (e) { return json({ error: 'Die Wirtschaftsdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
