// Rückfall für Wetter und Bauwetter, wenn Bright Sky nicht antwortet: unmittelbar vom Open-Data-Server des DWD (CC BY 4.0).
// Stationen aus public/data/dwd_stationen.json (tools/dwd/stationen.py), Vorhersage MOSMIX_L je Station (KMZ), Beobachtung je Station (CSV).
import { datei, massstab } from './dateien.js';
import { zipTexte } from './zip.js';

const MOSMIX = (id) => `https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/${id}/kml/MOSMIX_L_LATEST_${id}.kmz`;
const POI = (id) => `https://opendata.dwd.de/weather/weather_reports/poi/${id}-BEOB.csv`;
const CF = (s) => ({ headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': s, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });

/** Die nächsten Stationen (höchstens anzahl), optional nur solche mit Beobachtungen. */
export async function naechsteStationen(ctx, lon, lat, { anzahl = 3, beobachtung = false } = {}) {
  const r = await datei(ctx, '/data/dwd_stationen.json'); if (!r.ok) throw new Error('Stationsliste fehlt');
  const d = await r.json(), { kx, ky } = massstab(lat);
  return d.stationen.filter((s) => !beobachtung || s[5]).map((s) => ({ id: s[0], name: s[1], lat: s[2], lon: s[3], hoehe_m: s[4], entfernung_m: Math.round(Math.hypot((s[3] - lon) * kx, (s[2] - lat) * ky)) }))
    .sort((a, b) => a.entfernung_m - b.entfernung_m).slice(0, anzahl);
}

/** MOSMIX-KML in Stunden in der Form von Bright Sky: Temperatur °C, Niederschlag mm je Stunde, Wind und Böen km/h. */
export function mosmixAusKml(kml) {
  const zeiten = [...kml.matchAll(/<dwd:TimeStep>([^<]+)<\/dwd:TimeStep>/g)].map((m) => m[1]);
  const reihe = (n) => { const m = new RegExp('elementName="' + n + '">\\s*<dwd:value>([^<]*)</dwd:value>').exec(kml); return m ? m[1].trim().split(/\s+/).map((v) => (v === '-' ? null : Number(v))) : []; };
  const t = reihe('TTT'), rr = reihe('RR1c'), ff = reihe('FF'), fx = reihe('FX1'), r1 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
  if (!zeiten.length || t.length !== zeiten.length) throw new Error('MOSMIX unvollständig');
  return zeiten.map((z, i) => ({ timestamp: z, temperature: t[i] == null ? null : r1(t[i] - 273.15), precipitation: r1(rr[i]), wind_speed: ff[i] == null ? null : r1(ff[i] * 3.6), wind_gust_speed: fx[i] == null ? null : r1(fx[i] * 3.6) }));
}

/** Vorhersage der nächsten Station mit MOSMIX-Datei; versucht bis zu drei Stationen. */
export async function mosmixAm(ctx, lon, lat, holen = fetch) {
  for (const s of await naechsteStationen(ctx, lon, lat, { anzahl: 3 })) {
    try { const r = await holen(MOSMIX(s.id), CF(1800)); if (!r.ok) continue;
      const [k] = await zipTexte(await r.arrayBuffer(), (n) => /\.kml$/i.test(n)); if (!k) continue;
      return { station: s, stunden: mosmixAusKml(k.text) }; } catch (e) { /* nächste Station */ }
  }
  throw new Error('keine MOSMIX-Vorhersage erreichbar');
}

const zahl = (v) => { v = (v || '').trim(); if (!v || v === '---') return null; const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? n : null; };
/** Jüngste Beobachtung aus der CSV-Datei einer Station (Zeile 1 Kennungen, Zeile 3 Bezeichnungen, danach die jüngste Stunde zuerst). */
export function beobachtungAusCsv(text) {
  const z = text.split(/\r?\n/).filter(Boolean), k = z[0].split(';'), sp = (n) => k.indexOf(n);
  const zeile = z.slice(3).map((x) => x.split(';')).find((f) => zahl(f[sp('dry_bulb_temperature_at_2_meter_above_ground')]) != null);
  if (!zeile) throw new Error('keine Beobachtung');
  const [t, m, j] = zeile[0].split('.'), w = (n) => zahl(zeile[sp(n)]);
  return { zeit: `20${j}-${m}-${t}T${zeile[1]}:00Z`, temperatur: w('dry_bulb_temperature_at_2_meter_above_ground'), wind: w('mean_wind_speed_during last_10_min_at_10_meters_above_ground'),
    boeen: w('maximum_wind_speed_last_hour'), niederschlag: w('precipitation_amount_last_hour'), bewoelkung: w('cloud_cover_total') };
}

/** Aktuelle Beobachtung der nächsten Station mit Beobachtungsdatei. */
export async function beobachtungAm(ctx, lon, lat, holen = fetch) {
  for (const s of await naechsteStationen(ctx, lon, lat, { anzahl: 3, beobachtung: true })) {
    try { const r = await holen(POI(s.id), CF(600)); if (!r.ok) continue; return { station: s, ...beobachtungAusCsv(await r.text()) }; } catch (e) { /* nächste Station */ }
  }
  throw new Error('keine Beobachtung erreichbar');
}
