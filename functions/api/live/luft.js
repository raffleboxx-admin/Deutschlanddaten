// GET /api/live/luft  ->  Luftqualitätsindex und Messwerte der jüngsten Stunde je Messstation (Umweltbundesamt, API v4)
import { json } from '../../../lib/core.js';

const BASE = 'https://luftdaten.umweltbundesamt.de/api/air-data/v4';
const H = 3600e3;
const STOFF = { 1: 'pm10', 3: 'o3', 4: 'so2', 5: 'no2', 9: 'pm25' };
export const KLASSEN = ['sehr gut', 'gut', 'mäßig', 'schlecht', 'sehr schlecht'];

/** Abfragefenster der letzten vier Messstunden. Das UBA rechnet ganzjährig in MEZ (auch im Sommer, geprüft an den Umstellungstagen 2026, docs/betrieb.md)
 *  und zählt Stunden 1 bis 24 nach ihrem Ende. */
export function fenster(jetzt) {
  const ende = Math.floor((jetzt + H) / H) * H; // Uhr in MEZ, als UTC gerechnet
  const f = (t) => { const h = new Date(t).getUTCHours(); return h === 0 ? { d: new Date(t - H).toISOString().slice(0, 10), h: 24 } : { d: new Date(t).toISOString().slice(0, 10), h }; };
  const a = f(ende - 3 * H), b = f(ende);
  return `date_from=${a.d}&time_from=${a.h}&date_to=${b.d}&time_to=${b.h}`;
}
const iso = (mez) => new Date(mez.replace(' ', 'T') + '+01:00').toISOString();

export async function onRequestGet() {
  try {
    const q = fenster(Date.now()), opt = { cf: { cacheTtl: 900, cacheEverything: true } };
    const [rw, rs] = await Promise.all([fetch(`${BASE}/airquality/json?${q}`, opt), fetch(`${BASE}/stations/json?use=airquality&lang=de&${q}`, opt)]);
    if (!rw.ok || !rs.ok) return json({ error: 'Das Umweltbundesamt antwortet gerade nicht.', status: rw.ok ? rs.status : rw.status }, 502, 60);
    const werte = (await rw.json()).data || {}, stamm = (await rs.json()).data || {};
    const stationen = [];
    for (const [id, stunden] of Object.entries(werte)) {
      const m = stamm[id], beginn = Object.keys(stunden).sort().pop();
      if (!m || !beginn) continue;
      const [, index, unvollstaendig, ...teile] = stunden[beginn], lon = Number(m[7]), lat = Number(m[8]);
      if (!Number.isInteger(index) || index < 0 || index > 4 || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const w = {};
      for (const t of teile) if (Array.isArray(t) && STOFF[t[0]]) w[STOFF[t[0]]] = t[1];
      stationen.push({ id: m[1], name: m[2], ort: m[3], art: m[16] || null, lage: m[14] || null, lat, lon, index, klasse: KLASSEN[index], unvollstaendig: unvollstaendig === 1, stunde_ab: iso(beginn), werte: w });
    }
    if (!stationen.length) return json({ error: 'Das Umweltbundesamt liefert gerade keine Werte.' }, 502, 60);
    return json({
      quelle: 'Umweltbundesamt mit Daten der Messnetze der Länder und des Bundes', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString(),
      einheit: 'µg/m³, Stundenmittel', klassen: KLASSEN, juengste_stunde_ab: stationen.map((s) => s.stunde_ab).sort().pop(),
      hinweis: 'Ungeprüfte Werte des laufenden Jahres, rund zwei Stunden verzögert. Der Index ist die schlechteste Klasse der gemessenen Stoffe; die Klassennamen folgen dem Luftqualitätsindex des Umweltbundesamts. Eine Station steht für ihren Standort, nicht für den ganzen Kreis.',
      anzahl: stationen.length, stationen,
    }, 200, 600);
  } catch (e) {
    return json({ error: 'Das Umweltbundesamt ist nicht erreichbar.' }, 502, 30);
  }
}
