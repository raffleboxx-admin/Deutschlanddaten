// GET /api/v1/wetterrueckblick?lat=&lon=&von=JJJJ-MM-TT&bis=JJJJ-MM-TT[&format=csv]
//   ->  Gemessenes Wetter vergangener Tage an der nächsten DWD-Station, je Tag ausgewertet für die Arbeitszeit 6 bis 18 Uhr mit denselben Schwellen wie das Bauwetter.
//       Gedacht als Beleg für Bautagebuch und Behinderungsanzeige; kein amtliches Gutachten.
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { auswerten, SCHWELLEN, HINWEIS, MERKMALE, ARBEIT_VON, ARBEIT_BIS } from '../live/bauwetter.js';

export const MAX_TAGE = 92, STANDARD_TAGE = 30, FRUEHESTENS = '2010-01-01';
const tagUtc = (s) => new Date(s + 'T12:00:00Z'), plus = (s, n) => { const d = tagUtc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const gueltig = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(tagUtc(s).getTime()) && tagUtc(s).toISOString().slice(0, 10) === s;
const fmtTag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });

// Zeitraum aus den Parametern: höchstens MAX_TAGE, spätestens gestern (für heute gibt es noch keine vollständigen Messungen)
export function zeitraum(von, bis, heute) {
  const gestern = plus(heute, -1);
  if (bis == null || bis === '') bis = gestern;
  if (von == null || von === '') von = plus(bis, -(STANDARD_TAGE - 1));
  if (!gueltig(von) || !gueltig(bis)) return { error: 'Parameter von und bis: Datum als JJJJ-MM-TT.' };
  if (von > bis) return { error: 'Parameter von liegt nach bis.' };
  if (bis > gestern) return { error: 'Parameter bis: spätestens gestern (' + gestern + '). Für heute und die nächsten Tage gibt es /api/live/bauwetter.' };
  if (von < FRUEHESTENS) return { error: 'Parameter von: frühestens ' + FRUEHESTENS + '.' };
  const tage = Math.round((tagUtc(bis) - tagUtc(von)) / 864e5) + 1;
  if (tage > MAX_TAGE) return { error: 'Zeitraum höchstens ' + MAX_TAGE + ' Tage je Abfrage.' };
  return { von, bis, tage };
}
export function zusammenfassen(tage) {
  const werktag = (t) => { const w = tagUtc(t.tag).getUTCDay(); return w >= 1 && w <= 5; };
  const z = { tage: tage.length, werktage_mo_bis_fr: tage.filter(werktag).length, tage_mit_luecken: tage.filter((t) => t.lueckenhaft).length, je_merkmal: {} };
  for (const m of MERKMALE) { const mit = tage.filter((t) => t.merkmale.includes(m)); z.je_merkmal[m] = { tage: mit.length, werktage_mo_bis_fr: mit.filter(werktag).length }; }
  const eines = tage.filter((t) => t.merkmale.some((m) => m === 'frost' || m === 'regen' || m === 'sturm'));
  z.tage_mit_frost_regen_oder_sturm = { tage: eines.length, werktage_mo_bis_fr: eines.filter(werktag).length };
  return z;
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url), format = formatVon(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  if (!format || format === 'geojson') return json({ error: 'Parameter format: json oder csv.' }, 400, 0);
  const jetzt = new Date(), z = zeitraum(url.searchParams.get('von'), url.searchParams.get('bis'), fmtTag.format(jetzt));
  if (z.error) return json({ error: z.error }, 400, 0);
  const lat = c.lat.toFixed(2), lon = c.lon.toFixed(2);
  try {
    const res = await fetch(`https://api.brightsky.dev/weather?lat=${lat}&lon=${lon}&date=${z.von}&last_date=${plus(z.bis, 1)}&tz=Europe/Berlin`, { signal: AbortSignal.timeout(15000), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } });
    if (!res.ok) return json({ error: 'Der Wetterdienst antwortet gerade nicht.', status: res.status }, 502, 30);
    const d = await res.json(), soll = ARBEIT_BIS - ARBEIT_VON;
    const tage = auswerten(d.weather || [], z.von, MAX_TAGE, z.bis).map((t) => ({ ...t, lueckenhaft: t.stunden_arbeitszeit < soll || t.temperatur_min == null || t.niederschlag_mm == null }));
    const stationen = (d.sources || []).map((s) => ({ name: s.station_name || null, dwd_kennung: s.dwd_station_id || null, entfernung_m: s.distance ?? null, hoehe_m: s.height ?? null, art: s.observation_type === 'historical' ? 'geprüfte Messung' : s.observation_type === 'forecast' ? 'Vorhersage' : 'aktuelle Messung' }));
    const kopf = {
      gilt_fuer: `Messungen der nächstgelegenen DWD-Stationen, Arbeitszeit ${ARBEIT_VON} bis ${ARBEIT_BIS} Uhr`, zeitraum: { von: z.von, bis: z.bis, tage: z.tage },
      hinweis: 'Gemessen an den genannten Stationen, nicht auf der Baustelle; Regen und Böen können wenige Kilometer weiter deutlich anders gewesen sein. Fehlen Stunden oder Messgrößen, ist der Tag als lückenhaft gekennzeichnet. Die Merkmale sind feste Schwellen dieser Seite und keine rechtliche Bewertung. Für Streitfälle erstellt der Deutsche Wetterdienst amtliche Gutachten.',
      quelle: 'Deutscher Wetterdienst (Stationsmessungen) über Bright Sky', lizenz: 'CC BY 4.0', abgerufen: jetzt.toISOString() };
    if (format === 'csv') return ausgabe('csv', null, tage.map((t) => ({ ...t, merkmale: t.merkmale.join(', '), lueckenhaft: t.lueckenhaft ? 'ja' : '' })), { quelle: kopf.quelle, lizenz: kopf.lizenz, stationen: stationen.map((s) => `${s.name} (${s.entfernung_m} m, ${s.art})`).join('; '), ort: lat + ', ' + lon, schwellen: JSON.stringify(SCHWELLEN), hinweis: kopf.hinweis }, 86400, `wetterrueckblick_${z.von}_${z.bis}`);
    return json({ anfrage: { lat: c.lat, lon: c.lon }, ...kopf, stationen, zusammenfassung: zusammenfassen(tage), tage, schwellen: SCHWELLEN, merkmale: HINWEIS }, 200, 86400);
  } catch (e) {
    return json({ error: 'Der Wetterdienst ist nicht erreichbar.' }, 502, 30);
  }
}
