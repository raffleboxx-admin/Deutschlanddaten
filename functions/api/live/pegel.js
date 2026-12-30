// GET /api/live/pegel  ->  aktuelle Wasserstände aller Pegel der Wasserstraßenverwaltung (Pegelonline)
import { json } from '../../../lib/core.js';

const URL_PEGEL = 'https://www.pegelonline.wsv.de/webservices/rest-api/v2/stations.json?includeTimeseries=true&includeCurrentMeasurement=true';

export async function onRequestGet() {
  try {
    const res = await fetch(URL_PEGEL, { signal: AbortSignal.timeout(15000), cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return json({ error: 'Pegelonline antwortet gerade nicht.', status: res.status }, 502, 30);
    const list = await res.json();
    const pegel = [];
    for (const s of list) {
      const w = (s.timeseries || []).find((t) => t.shortname === 'W'), m = w && w.currentMeasurement;
      if (!m || s.latitude == null || s.longitude == null) continue;
      pegel.push({ name: s.longname || s.shortname, gewaesser: (s.water && s.water.longname) || null, lat: s.latitude, lon: s.longitude, wert: m.value, einheit: w.unit, zeit: m.timestamp, lage: m.stateMnwMhw || null });
    }
    return json({ quelle: 'Pegelonline, Wasserstraßen- und Schifffahrtsverwaltung des Bundes', lizenz: 'dl-de/zero-2-0', abgerufen: new Date().toISOString(), anzahl: pegel.length, pegel }, 200, 300);
  } catch (e) {
    return json({ error: 'Pegelonline ist nicht erreichbar.' }, 502, 30);
  }
}
