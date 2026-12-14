// GET /api/live/bauwetter?lat=&lon=  ->  Vorhersage für die nächsten sieben Tage, ausgewertet für die Arbeitszeit auf der Baustelle (DWD über Bright Sky)
import { json, coords } from '../../../lib/core.js';
import { mosmixAm } from '../../../lib/dwd.js';

export const ARBEIT_VON = 6, ARBEIT_BIS = 18, TAGE = 7;
export const MERKMALE = ['frost', 'kalt', 'nachtfrost', 'regen', 'boeen', 'sturm'];
export const SCHWELLEN = { frost_grad: 0, kalt_grad: 5, regen_mm: 5, boeen_kmh: 50, sturm_kmh: 72 };
export const HINWEIS = {
  frost: 'Frost in der Arbeitszeit',
  kalt: 'unter +5 °C in der Arbeitszeit: Für Beton- und Mauerarbeiten gelten dann besondere Regeln (unter anderem DIN EN 13670 mit DIN 1045-3).',
  nachtfrost: 'Frost in der Nacht davor oder danach',
  regen: 'ab 5 mm Niederschlag in der Arbeitszeit',
  boeen: 'Böen ab 50 km/h',
  sturm: 'Böen ab 72 km/h (20 m/s)',
};
const fmtTag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtStd = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' });
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

export function auswerten(stunden, heute, maxTage = TAGE, bis = null) {
  const tage = new Map();
  for (const s of stunden) {
    const t = new Date(s.timestamp), tag = fmtTag.format(t), h = Number(fmtStd.format(t));
    if (tag < heute || (bis && tag > bis)) continue;
    if (!tage.has(tag)) tage.set(tag, { alle: [], arbeit: [] });
    const e = tage.get(tag); e.alle.push(s); if (h >= ARBEIT_VON && h < ARBEIT_BIS) e.arbeit.push(s);
  }
  const min = (a, f) => a.reduce((m, s) => (s[f] == null ? m : m == null ? s[f] : Math.min(m, s[f])), null);
  const max = (a, f) => a.reduce((m, s) => (s[f] == null ? m : m == null ? s[f] : Math.max(m, s[f])), null);
  return [...tage.entries()].sort().slice(0, maxTage).map(([tag, e]) => {
    const a = e.arbeit, tmin = min(a, 'temperature'), nmin = min(e.alle, 'temperature'), regen = a.length ? a.reduce((s, x) => s + (x.precipitation || 0), 0) : null, boe = max(a, 'wind_gust_speed');
    const merk = [];
    if (tmin != null && tmin < SCHWELLEN.frost_grad) merk.push('frost'); else if (tmin != null && tmin < SCHWELLEN.kalt_grad) merk.push('kalt');
    if (!merk.includes('frost') && nmin != null && nmin < SCHWELLEN.frost_grad) merk.push('nachtfrost');
    if (regen != null && regen >= SCHWELLEN.regen_mm) merk.push('regen');
    if (boe != null && boe >= SCHWELLEN.sturm_kmh) merk.push('sturm'); else if (boe != null && boe >= SCHWELLEN.boeen_kmh) merk.push('boeen');
    return { tag, wochentag: new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', weekday: 'long' }).format(new Date(tag + 'T12:00:00Z')), stunden_arbeitszeit: a.length,
      temperatur_min: r1(tmin), temperatur_max: r1(max(a, 'temperature')), temperatur_min_ganzer_tag: r1(nmin),
      niederschlag_mm: r1(regen), stunden_mit_niederschlag: a.filter((x) => (x.precipitation || 0) >= 0.1).length, boeen_max_kmh: r1(boe), wind_max_kmh: r1(max(a, 'wind_speed')), merkmale: merk };
  });
}

// Sonnenauf- und -untergang (Näherung der NOAA, auf etwa eine Minute genau; Horizont ohne Gelände und Bebauung) in Ortszeit
export function sonne(tag, lat, lon) {
  const d = new Date(tag + 'T00:00:00Z'), n = Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (n - 1), r = Math.PI / 180;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dk = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const c = Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dk)) - Math.tan(lat * r) * Math.tan(dk); if (c < -1 || c > 1) return null;
  const ha = Math.acos(c) / r, uhr = (min) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date(d.getTime() + min * 60000));
  return { sonnenaufgang: uhr(720 - 4 * (lon + ha) - eq), sonnenuntergang: uhr(720 - 4 * (lon - ha) - eq), tageslicht_stunden: r1(8 * ha / 60) };
}

export async function onRequestGet(ctx, holen = fetch) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const lat = c.lat.toFixed(2), lon = c.lon.toFixed(2), jetzt = new Date(), heute = fmtTag.format(jetzt), ende = fmtTag.format(new Date(jetzt.getTime() + (TAGE + 1) * 864e5));
  const antwort = (stunden, station, entfernung, quelle) => json({
    anfrage: { lat: c.lat, lon: c.lon }, gilt_fuer: `Vorhersagepunkt des DWD in der Nähe, Arbeitszeit ${ARBEIT_VON} bis ${ARBEIT_BIS} Uhr`,
    station, entfernung_m: entfernung, tage: auswerten(stunden, heute).filter((t) => t.stunden_arbeitszeit > 0).map((t) => ({ ...t, ...(sonne(t.tag, c.lat, c.lon) || {}) })), schwellen: SCHWELLEN, merkmale: HINWEIS,
    hinweis: 'Vorhersage, kein Messwert; je weiter der Tag entfernt ist, desto unsicherer. Die Merkmale sind feste Schwellen und ersetzen keine Entscheidung vor Ort. Grenzwerte für Kran, Gerüst und Hebebühne stehen in der jeweiligen Betriebsanleitung.',
    quelle, lizenz: 'CC BY 4.0', abgerufen: jetzt.toISOString(),
  }, 200, 1800);
  try {
    const res = await holen(`https://api.brightsky.dev/weather?lat=${lat}&lon=${lon}&date=${heute}&last_date=${ende}&tz=Europe/Berlin`, { cf: { cacheTtl: 1800, cacheEverything: true } });
    if (!res.ok) throw new Error('Bright Sky ' + res.status);
    const d = await res.json(), s = (d.sources || []).find((x) => x.observation_type === 'forecast') || (d.sources || [])[0] || {};
    return antwort(d.weather || [], s.station_name || null, s.distance ?? null, 'Deutscher Wetterdienst (Vorhersage MOSMIX und Messungen) über Bright Sky');
  } catch (e) {
    // Rückfall: MOSMIX der nächsten Station unmittelbar vom Open-Data-Server des DWD
    try { const m = await mosmixAm(ctx, c.lon, c.lat, holen); return antwort(m.stunden, m.station.name, m.station.entfernung_m, 'Deutscher Wetterdienst (Vorhersage MOSMIX_L, opendata.dwd.de)'); }
    catch (e2) { return json({ error: 'Der Wetterdienst ist nicht erreichbar.' }, 502, 30); }
  }
}
