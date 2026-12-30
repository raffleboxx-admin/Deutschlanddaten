// GET /api/live/gesundheit?lat=53.55&lon=9.99  ->  Pollenflug-Gefahrenindex im Pollenflug-Teilgebiet am Punkt und UV-Index am nächsten Messort (Deutscher Wetterdienst)
// Pollen: WFS dwd:Pollenflug mit Punktfilter (Gebiet und Stufe je Pollenart für heute, morgen, übermorgen).
// Hitze: Warnkreis am Punkt aus dem WFS dwd:Warngebiete_Kreise (Kennung CCC), Stufen aus hwtrend_JJJJMMTT.json (8 Tage).
// UV: uvi.json (38 Orte nach Namen) und die Lage der Orte aus dem WFS dwd:Uv_Stationen; Bergstationen über 800 m bleiben außen vor.
import { json, coords } from '../../../lib/core.js';

const WFS = 'https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json';
const UVI = 'https://opendata.dwd.de/climate_environment/health/alerts/uvi.json';
const TAG = { cf: { cacheTtlByStatus: { '200-299': 3600, '300-599': 0 }, cacheEverything: true } };
const STAMM = { cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
export const BERG_M = 800;
// UV-Index nach der Einteilung der WHO, wie sie der DWD verwendet
export const uvStufe = (v) => (v == null ? null : v <= 2 ? 'niedrig' : v <= 5 ? 'mäßig' : v <= 7 ? 'hoch' : v <= 10 ? 'sehr hoch' : 'extrem');
const NAMEN = { Graeser: 'Gräser', Beifuss: 'Beifuß' };
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r; return Math.round(Math.hypot(x, y) * 6371 * 10) / 10; };

// Belastet heißt: Stufe nicht „keine“ (Text des DWD; die Zahl POLLENINT wird nur zum Sortieren genutzt)
export const belastet = (a) => !!a.stufe && a.stufe.trim().toLowerCase() !== 'keine';
/** Pollen aus den WFS-Merkmalen: je Tag die Arten mit Belastung, dazu alle Arten mit Stufe. */
export function pollenAus(features) {
  if (!features.length) return null;
  const tage = new Map();
  for (const f of features) {
    const p = f.properties, tag = String(p.FORECAST_DATE || '').slice(0, 10); if (!tag) continue;
    const t = tage.get(tag) || tage.set(tag, { tag, arten: [] }).get(tag);
    t.arten.push({ art: NAMEN[p.PARAMETER_NAME] || p.PARAMETER_NAME, stufe: p.PARAMETER_VALUE, index: p.POLLENINT });
  }
  const liste = [...tages(tage)].map((t) => ({ ...t, arten: t.arten.sort((a, b) => (b.index ?? 0) - (a.index ?? 0) || a.art.localeCompare(b.art)), belastet: t.arten.filter(belastet).map((a) => a.art) }));
  return { gebiet: features[0].properties.GEN, tage: liste };
}
function* tages(m) { yield* [...m.values()].sort((a, b) => a.tag.localeCompare(b.tag)); }

/** Nächster UV-Messort unterhalb von BERG_M. */
export function uvAm(uvi, stationen, lat, lon) {
  const lage = new Map(stationen.map((s) => [String(s.ALIASNAME || '').trim(), s]));
  let best = null;
  for (const c of uvi.content || []) {
    const s = lage.get(c.city); if (!s || s.STATIONSHOEHE > BERG_M) continue;
    const d = km(lat, lon, s.GEOGR_BREITE, s.GEOGR_LAENGE); if (!best || d < best.entfernung_km) best = { ort: c.city, entfernung_km: d, hoehe_m: s.STATIONSHOEHE, c };
  }
  if (!best) return null;
  const f = best.c.forecast || {}, tag = (n) => { const v = f[n]; return v == null ? null : { index: v, stufe: uvStufe(v) }; };
  return { ort: best.ort, entfernung_km: best.entfernung_km, hoehe_m: best.hoehe_m, vorhersage_fuer: uvi.forecast_day, heute: tag('today'), morgen: tag('tomorrow'), uebermorgen: tag('dayafter_to') };
}

// Biowetter: Gefahrenindex für Wetterfühlige je Biowettergebiet, je Tag Vormittag (FORECAST_TIME 0) und Nachmittag (12)
const STUFE_BIO = { 'kein Einfluss': 0, 'geringe Gefährdung': 1, 'hohe Gefährdung': 2 };
/** Biowetter aus den WFS-Merkmalen: je Tag und Tageshälfte die Beschwerden mit Gefährdung, ab heute. */
export function biowetterAus(features, heute = new Date().toISOString().slice(0, 10)) {
  if (!features.length) return null;
  const m = new Map();
  for (const f of features) {
    const p = f.properties, tag = String(p.FORECAST_DATE || '').slice(0, 10); if (!tag || tag < heute) continue;
    const k = tag + '|' + (Number(p.FORECAST_TIME) >= 12 ? 'nachmittags' : 'vormittags');
    const e = m.get(k) || m.set(k, { tag, tageszeit: k.split('|')[1], gefaehrdung: [] }).get(k);
    const st = STUFE_BIO[p.PARAMETER_VALUE]; if (st > 0) e.gefaehrdung.push({ beschwerde: p.PARAMETER_NAME, stufe: p.PARAMETER_VALUE });
  }
  const liste = [...m.values()].sort((a, b) => a.tag.localeCompare(b.tag) || (a.tageszeit === 'vormittags' ? -1 : 1) - (b.tageszeit === 'vormittags' ? -1 : 1)).map((e) => ({ ...e, gefaehrdung: e.gefaehrdung.sort((a, b) => STUFE_BIO[b.stufe] - STUFE_BIO[a.stufe] || a.beschwerde.localeCompare(b.beschwerde)) }));
  return liste.length ? { gebiet: features[0].properties.GEN, vorhersage: liste } : null;
}

// Hitzewarnung und Hitzetrend: Stufen laut Datensatzbeschreibung des DWD (Stand 21.03.2025); 3 wird nicht mehr verwendet
export const HITZE = { 0: null, 1: 'Warnung vor starker Wärmebelastung', 2: 'Warnung vor extremer Wärmebelastung', 3: 'Hitzetrend: Warnung möglich', 4: 'Hitzetrend: Warnung vor starker Wärmebelastung gering wahrscheinlich', 5: 'Hitzetrend: Warnung vor starker Wärmebelastung wahrscheinlich', 6: 'Hitzetrend: Warnung vor extremer Wärmebelastung gering wahrscheinlich', 7: 'Hitzetrend: Warnung vor extremer Wärmebelastung wahrscheinlich' };
const plusTage = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** Hitzetrend für einen Warnkreis: je Tag ab dem Datum der Datei Stufe und Text; Tage vor heute fallen weg. */
export function hitzeAus(trend, ccc, dateitag, heute = dateitag) {
  const e = trend && trend[ccc]; if (!e || !Array.isArray(e.Trend)) return null;
  const tage = e.Trend.map((s, i) => ({ tag: plusTage(dateitag, i), stufe: s, art: s === 1 || s === 2 ? 'warnung' : s >= 3 ? 'trend' : null, text: HITZE[s] ?? null })).filter((t) => t.tag >= heute);
  return { warnkreis: e.Name, kennung: ccc, stand: dateitag, tage, warnung_heute: tage[0] && tage[0].tag === heute ? tage[0].art === 'warnung' : null, tage_mit_hinweis: tage.filter((t) => t.stufe > 0).length };
}
const berlinTag = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(d);

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const lat = Math.round(c.lat * 100) / 100, lon = Math.round(c.lon * 100) / 100;  // Gebiete sind groß; gerundet trifft der Cache öfter
  const pUrl = `${WFS}&typeNames=dwd:Pollenflug&propertyName=PARAMETER_NAME,PARAMETER_VALUE,POLLENINT,FORECAST_DATE,GEN&CQL_FILTER=${encodeURIComponent(`INTERSECTS(THE_GEOM,POINT(${lat} ${lon}))`)}`;
  const bUrl = `${WFS}&typeNames=dwd:Biowettervorhersage&propertyName=PARAMETER_NAME,PARAMETER_VALUE,FORECAST_DATE,FORECAST_TIME,GEN&CQL_FILTER=${encodeURIComponent(`INTERSECTS(THE_GEOM,POINT(${lat} ${lon}))`)}`;
  const sUrl = `${WFS}&typeNames=dwd:Uv_Stationen&propertyName=ALIASNAME,STATIONSHOEHE,GEOGR_BREITE,GEOGR_LAENGE&CQL_FILTER=${encodeURIComponent("ALPHA3_COD='DEU'")}`;
  const kUrl = `${WFS}&typeNames=dwd:Warngebiete_Kreise&propertyName=NAME,CCC&CQL_FILTER=${encodeURIComponent(`INTERSECTS(SHAPE,POINT(${lat} ${lon}))`)}`;
  const holen = async (u, o) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(15000), ...o, headers: { 'user-agent': 'opendata-client' } }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const heute = berlinTag(), gestern = plusTage(heute, -1), HW = (d) => `https://opendata.dwd.de/climate_environment/health/forecasts/heat/hwtrend_${d.replace(/-/g, '')}.json`;
  const [P, U, S, B, K, H0, H1] = await Promise.all([holen(pUrl, TAG), holen(UVI, TAG), holen(sUrl, STAMM), holen(bUrl, TAG), holen(kUrl, STAMM), holen(HW(heute), TAG), holen(HW(gestern), TAG)]);
  const ccc = K && K.features && K.features[0] ? K.features[0].properties.CCC : null;
  const hitze = !K ? { fehler: 'Die Warnkreise des DWD sind gerade nicht abrufbar.' } : !ccc ? { hinweis: 'Der Punkt liegt in keinem Warnkreis des DWD.' } : !(H0 || H1) ? { fehler: 'Der Hitzetrend ist gerade nicht abrufbar.' } : (hitzeAus(H0 || H1, ccc, H0 ? heute : gestern, heute) || { hinweis: 'Für diesen Warnkreis liegt kein Hitzetrend vor.' });
  if (!P && !U) return json({ error: 'Der Deutsche Wetterdienst antwortet gerade nicht.' }, 502, 60);
  const pollen = P ? pollenAus(P.features || []) : null, uv = U && S ? uvAm(U, (S.features || []).map((f) => f.properties), c.lat, c.lon) : null;
  return json({
    anfrage: { lat: c.lat, lon: c.lon },
    pollen: P ? (pollen || { hinweis: 'Der Punkt liegt in keinem Pollenflug-Gebiet des DWD.' }) : { fehler: 'Der Pollenflug-Dienst antwortet gerade nicht.' },
    uv: U && S ? (uv || { hinweis: 'Kein UV-Messort gefunden.' }) : { fehler: 'Der UV-Index ist gerade nicht abrufbar.' },
    hitze,
    biowetter: B ? (biowetterAus(B.features || []) || { hinweis: 'Für diesen Punkt liegt keine aktuelle Biowetter-Vorhersage vor.' }) : { fehler: 'Das Biowetter ist gerade nicht abrufbar.' },
    quelle: 'Deutscher Wetterdienst, Medizin-Meteorologie: Pollenflug-Gefahrenindex, UV-Gefahrenindex und Gefahrenindex für Wetterfühlige (Biowetter), Hitzewarnungen und Hitzetrend je Warnkreis; Gebietsgrenzen: Geobasisdaten © Bundesamt für Kartographie und Geodäsie', lizenz: 'CC BY 4.0',
    hinweis: `Pollen: Stufe je Pollenart für das Pollenflug-Teilgebiet, in dem der Punkt liegt, einmal täglich gegen 11 Uhr. UV: Vorhersage des Tageshöchstwerts am nächsten Messort unter ${BERG_M} m Höhe, bei wolkenlosem Himmel nicht höher; Stufen nach WHO (0–2 niedrig, 3–5 mäßig, 6–7 hoch, 8–10 sehr hoch, ab 11 extrem). Keine medizinische Beratung. Biowetter: Gefahrenindex des DWD für Wetterfühlige im Biowettergebiet, je Tag vormittags und nachmittags; aufgeführt sind Beschwerdebilder mit geringer oder hoher Gefährdung. Hitze: amtliche Hitzewarnung des DWD für heute und morgen, ab dem dritten Tag Hitzetrendvorhersage, je Warnkreis des DWD (nicht immer identisch mit dem Verwaltungskreis); laut DWD nicht für Aussagen über langjährige Entwicklungen geeignet.`,
    abgerufen: new Date().toISOString(),
  }, 200, 1800);
}
