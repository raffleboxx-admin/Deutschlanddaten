// GET /api/live/wetter?lat=&lon=  ->  aktuelles Wetter der nächsten DWD-Station (über Bright Sky; fällt es aus, unmittelbar vom DWD)
import { json, coords } from '../../../lib/core.js';
import { beobachtungAm } from '../../../lib/dwd.js';

const ZUSTAND = { dry: 'trocken', fog: 'Nebel', rain: 'Regen', sleet: 'Schneeregen', snow: 'Schnee', hail: 'Hagel', thunderstorm: 'Gewitter' };

// Rückfall: jüngste Beobachtung der nächsten DWD-Station mit Beobachtungsdatei (ohne Wetterzustand)
async function vomDwd(ctx, c, holen) {
  try { const b = await beobachtungAm(ctx, c.lon, c.lat, holen);
    return json({ temperatur: b.temperatur, wind: b.wind, boeen: b.boeen, niederschlag: b.niederschlag, bewoelkung: b.bewoelkung, zustand: null, zeit: b.zeit, station: b.station.name, entfernung_m: b.station.entfernung_m,
      quelle: 'Deutscher Wetterdienst (Beobachtungen, opendata.dwd.de)', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() }, 200, 600); }
  catch (e) { return json({ error: 'Der Wetterdienst antwortet gerade nicht.' }, 502, 30); }
}

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const lat = c.lat.toFixed(2), lon = c.lon.toFixed(2); // gerundet, damit der Cache greift
  try {
    const res = await holen(`https://api.brightsky.dev/current_weather?lat=${lat}&lon=${lon}`, { cf: { cacheTtl: 600, cacheEverything: true } });
    if (!res.ok) return vomDwd(ctx, c, holen);
    const d = await res.json(), w = d.weather || {}, s = (d.sources || [])[0] || {};
    return json({
      temperatur: w.temperature ?? null, wind: w.wind_speed_10 ?? null, boeen: w.wind_gust_speed_10 ?? null,
      niederschlag: w.precipitation_60 ?? null, bewoelkung: w.cloud_cover ?? null, zustand: ZUSTAND[w.condition] || null,
      zeit: w.timestamp || null, station: s.station_name || null, entfernung_m: s.distance ?? null,
      quelle: 'Deutscher Wetterdienst über Bright Sky', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString(),
    }, 200, 600);
  } catch (e) {
    return vomDwd(ctx, c, holen);
  }
}
