// GET /api/live/radar            -> jüngstes gemessenes Radarbild (Niederschlag, 1-km-Raster) für die Karte
// GET /api/live/radar?lat=&lon=  -> Niederschlag an einer Koordinate: letzte Messungen und Vorhersage bis zwei Stunden
import { json, coords } from '../../../lib/core.js';

const QUELLE = { quelle: 'Deutscher Wetterdienst, Radarkomposit RV (Messung und Kurzfristvorhersage), über Bright Sky', lizenz: 'CC BY 4.0' };
const iso = (d) => d.toISOString().slice(0, 16);
const gemessen = (r) => r.source && r.source.endsWith(r.timestamp); // Vorhersagen tragen den Zeitstempel ihres Ausgangsbilds

// Bright Sky liefert das Raster als base64-kodierten zlib-Strom aus Uint16; für einen Punkt zählt nur die erste Zelle
async function ersterWert(b64) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  return buf.byteLength >= 2 ? new DataView(buf).getUint16(0, true) : 0;
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), punkt = url.searchParams.has('lat') || url.searchParams.has('lon');
  try {
    if (punkt) {
      const c = coords(url); if (c.error) return json({ error: c.error }, 400, 0);
      const res = await fetch(`https://api.brightsky.dev/radar?tz=UTC&format=compressed&distance=0&lat=${c.lat.toFixed(3)}&lon=${c.lon.toFixed(3)}`, { signal: AbortSignal.timeout(15000), cf: { cacheTtl: 300, cacheEverything: true } });
      if (!res.ok) return json({ error: 'Der Radardienst antwortet gerade nicht.', status: res.status }, 502, 60);
      const d = await res.json();
      const reihe = [];
      for (const r of d.radar || []) reihe.push({ zeit: r.timestamp, mm_je_stunde: Math.round((await ersterWert(r.precipitation_5)) * 0.12 * 100) / 100, art: gemessen(r) ? 'Messung' : 'Vorhersage' });
      if (!reihe.length) return json({ error: 'Für diese Koordinate liegen gerade keine Radardaten vor.' }, 502, 60);
      return json({ anfrage: { lat: c.lat, lon: c.lon }, ...QUELLE, einheit: 'mm je Stunde, hochgerechnet aus fünf Minuten', abgerufen: new Date().toISOString(),
        hinweis: 'Radar misst Niederschlag in der Luft, nicht am Boden. Vorhersagen reichen bis zwei Stunden und werden mit der Zeit unsicherer.', reihe }, 200, 300);
    }
    const jetzt = Date.now(), res = await fetch(`https://api.brightsky.dev/radar?tz=UTC&format=compressed&date=${iso(new Date(jetzt - 25 * 60000))}&last_date=${iso(new Date(jetzt + 60000))}`, { signal: AbortSignal.timeout(15000), cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return json({ error: 'Der Radardienst antwortet gerade nicht.', status: res.status }, 502, 60);
    const d = await res.json(), bild = (d.radar || []).filter(gemessen).pop();
    if (!bild) return json({ error: 'Gerade liegt kein gemessenes Radarbild vor.' }, 502, 60);
    return json({ ...QUELLE, zeit: bild.timestamp, abgerufen: new Date().toISOString(),
      raster: { spalten: 1100, zeilen: 1200, zelle_m: 1000, ursprung: 'links oben', projektion: '+proj=stere +lat_0=90 +lat_ts=60 +lon_0=10 +a=6378137 +b=6356752.3142451802 +x_0=543196.83521776402 +y_0=3622588.8619310018' },
      kodierung: 'base64, zlib, Uint16 Little Endian, Wert in 0,01 mm je fünf Minuten', hinweis: 'Radar misst Niederschlag in der Luft, nicht am Boden.', daten: bild.precipitation_5 }, 200, 300);
  } catch (e) {
    return json({ error: 'Der Radardienst ist nicht erreichbar.' }, 502, 30);
  }
}
