// Hamburg am Punkt aus der OGC-API der Stadt (api.hamburg.de/datasets/v1, dl-de/by-2-0): zulässige Höchstgeschwindigkeit und Tempo-Zonen,
// Parkhäuser mit freien Plätzen, WC-Anlagen mit Trinkbrunnen, Spielplätze (Auswahl der Stadt), Kfz- und Radverkehrsstärken. Geprüft am 14. Dezember 2026.
import { massstab } from './dateien.js';

const API = 'https://api.hamburg.de/datasets/v1/';
const TAG = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const KURZ = { cacheTtlByStatus: { '200-299': 120, '300-599': 0 }, cacheEverything: true };
export const imHamburg = (lon, lat) => lon > 8.4 && lon < 10.35 && lat > 53.38 && lat < 54.0;

/** Abstand in Metern vom Punkt zu einer Punkt- oder Liniengeometrie. */
export function abstand(g, lon, lat) {
  const { kx, ky } = massstab(lat), P = (c) => [(c[0] - lon) * kx, (c[1] - lat) * ky];
  const seg = (a, b) => { const [ax, ay] = P(a), [bx, by] = P(b), dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0; return Math.hypot(ax + t * dx, ay + t * dy); };
  const linie = (cs) => (cs.length === 1 ? Math.hypot(...P(cs[0])) : Math.min(...cs.slice(1).map((c, i) => seg(cs[i], c))));
  if (!g) return Infinity;
  if (g.type === 'Point') return Math.hypot(...P(g.coordinates));
  if (g.type === 'LineString') return linie(g.coordinates);
  if (g.type === 'MultiLineString' || g.type === 'Polygon') return Math.min(...g.coordinates.map(linie));
  if (g.type === 'MultiPoint') return Math.min(...g.coordinates.map((c) => Math.hypot(...P(c))));
  return Infinity;
}

async function items(holen, pfad, lon, lat, m, cf = TAG, limit = 100) {
  const { kx, ky } = massstab(lat), dx = m / kx, dy = m / ky;
  const r = await holen(`${API}${pfad}/items?f=json&limit=${limit}&bbox=${(lon - dx).toFixed(5)},${(lat - dy).toFixed(5)},${(lon + dx).toFixed(5)},${(lat + dy).toFixed(5)}`, { cf, headers: { 'user-agent': 'opendata-client', accept: 'application/geo+json' } });
  if (!r.ok) throw new Error(pfad + ' ' + r.status);
  return ((await r.json()).features || []).map((f) => ({ p: f.properties || {}, d: Math.round(abstand(f.geometry, lon, lat)) })).filter((x) => x.d <= m).sort((a, b) => a.d - b.d);
}
const letztes = (p, vor) => { const j = Object.keys(p).map((k) => (k.match(new RegExp(`^${vor}_(\\d{4})$`)) || [])[1]).filter(Boolean).sort().pop(); return j ? { jahr: Number(j), wert: p[`${vor}_${j}`] } : null; };

export async function hamburgAm(lon, lat, holen = fetch) {
  const teil = (f) => f().catch(() => ({ fehler: 'Dienst der Stadt gerade nicht erreichbar.' }));
  const [tempo, zonen, park, wc, spiel, kfz, rad] = await Promise.all([
    teil(() => items(holen, 'zulaessige_hoechstgeschwindigkeiten/collections/zulaessige_hoechstgeschwindigkeiten', lon, lat, 40)),
    teil(async () => (await Promise.all([['tempo30zonen', 'Tempo-30-Zone'], ['tempo20zonen', 'Tempo-20-Zone'], ['verkehrsberuhigte_bereiche', 'Verkehrsberuhigter Bereich']].map(async ([c, n]) => { const x = (await items(holen, 'zulaessige_hoechstgeschwindigkeiten/collections/' + c, lon, lat, 40))[0]; return x ? { zone: n, d: x.d } : null; }))).filter(Boolean).sort((a, b) => a.d - b.d)),
    teil(() => items(holen, 'parkhaeuser/collections/parkhaeuser', lon, lat, 1000, KURZ)),
    teil(() => items(holen, 'wc_mit_trinkbrunnen/collections/wc_mit_trinkbrunnen', lon, lat, 1500)),
    teil(() => items(holen, 'spielplaetze/collections/spielplaetze', lon, lat, 2000)),
    teil(() => items(holen, 'verkehrsstaerken/collections/verkehrsstaerken_dtv_dtvw', lon, lat, 500)),
    teil(() => items(holen, 'verkehrsstaerken/collections/radverkehr_dtv_dtvw', lon, lat, 1000)),
  ]);
  const t = tempo.fehler ? null : tempo[0];
  return {
    anfrage: { lat, lon }, abgedeckt: imHamburg(lon, lat),
    hoechstgeschwindigkeit: tempo.fehler ? tempo : t ? { strasse: t.p.strassenname || null, entfernung_m: t.d, in_richtung: t.p.geschwindigkeit_in || null, gegen_richtung: t.p.geschwindigkeit_gegen || null,
      sonderregelung: [t.p.sonderregelung_in, t.p.sonderregelung_gegen].filter((x) => x && x !== 'keine Sonderregelung'), zone: zonen.fehler || !zonen[0] || zonen[0].d > t.d + 3 ? null : zonen[0].zone, zone_in_40_m: zonen.fehler || !zonen[0] ? null : zonen[0].zone } : null,
    parkhaeuser: park.fehler ? park : park.slice(0, 6).map(({ p, d }) => ({ name: p.name, art: p.art || null, entfernung_m: d, stellplaetze: p.stellplaetze_gesamt ?? p.gesamt ?? null, frei: p.frei ?? null, stand: p.received || null,
      einfahrtshoehe_m: p.einfahrtshoehe_in_meter ?? null, preise: p.preise || null, oeffnungszeit: p.oeffnungszeit || null, adresse: [p.strasse, p.hausnr].filter(Boolean).join(' ') || null })),
    wc: wc.fehler ? wc : wc.slice(0, 3).map(({ p, d }) => ({ standort: p.standort, adresse: p.adresse || null, entfernung_m: d, kostenlos: p.kostenlos === 'ja', behindertengerecht: p.behindertengerecht === 'ja', wickeltisch: p.wickeltisch === 'ja' })),
    spielplaetze: spiel.fehler ? spiel : spiel.slice(0, 3).map(({ p, d }) => ({ name: p.name, beschreibung: p.beschreibung || null, entfernung_m: d, link: p.link || null })),
    kfz_verkehr: kfz.fehler ? kfz : kfz.slice(0, 3).map(({ p, d }) => ({ zaehlstelle: p.bezeichnung, entfernung_m: d, dtv: letztes(p, 'dtv'), dtv_werktag: letztes(p, 'dtvw'), schwerverkehr_prozent: letztes(p, 'sv_am_dtvw'), anmerkung: (letztes(p, 'anmerkung') || {}).wert || null })),
    rad_verkehr: rad.fehler ? rad : rad.slice(0, 3).map(({ p, d }) => ({ zaehlstelle: p.bezeichnung, entfernung_m: d, dtv: letztes(p, 'dtv'), dtv_werktag: letztes(p, 'dtvw') })),
    hinweis: 'Angaben der Freien und Hansestadt Hamburg aus der OGC-API der Stadt. Höchstgeschwindigkeit des nächsten Straßenabschnitts in 40 m, je Fahrtrichtung; Parkhäuser mit freien Plätzen, soweit gemeldet; die Spielplätze sind eine Auswahl der Stadt, nicht alle Spielplätze. Verkehrsstärken: durchschnittlicher täglicher Verkehr (dtv) und an Werktagen (dtvw) an der Zählstelle, jüngstes Jahr.',
    quelle: 'Freie und Hansestadt Hamburg (Behörde für Verkehr und Mobilitätswende, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft, LGV), OGC-API api.hamburg.de', quelle_url: API, lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
}
