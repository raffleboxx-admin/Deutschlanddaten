// Verkehrsmeldungen Baden-Württemberg (Landesmeldestelle, LMS-BW) aus MobiData BW im Format DATEX II, dl-de/by-2-0.
// Hamburg (seit 14. Dezember 2026): Verkehrsmeldungen der Landesmeldestelle der Polizei Hamburg und Verkehrslage in Echtzeit
// (Floating Car Data, vier Zustandsklassen) aus der OGC-API der Stadt, beide dl-de/by-2-0.
// Je Meldung Art, Text, Gültigkeit und Lage (Anfang, Ende, Anzeigepunkt). Geprüft am 14. Dezember 2026 (rund 110 Meldungen).
import { massstab } from './dateien.js';

export const URL_DATEX = 'https://api.mobidata-bw.de/datasets/traffic/incidents/incidents_lmsbw.datex2.xml';
const CACHE = { cacheTtlByStatus: { '200-299': 300, '300-599': 0 }, cacheEverything: true };
export const ARTEN = { AbnormalTraffic: 'Stau oder stockender Verkehr', MaintenanceWorks: 'Baustelle', RoadOrCarriagewayOrLaneManagement: 'Sperrung oder Fahrstreifen gesperrt', GeneralNetworkManagement: 'Verkehrslenkung',
  ReroutingManagement: 'Umleitung', PublicEvent: 'Veranstaltung', InfrastructureDamageObstruction: 'Schaden an der Straße', NonManagedCause: 'Störung', VehicleObstruction: 'Fahrzeug auf der Fahrbahn',
  EnvironmentalObstruction: 'Hindernis (Witterung oder Umwelt)', Accident: 'Unfall', PoorEnvironmentConditions: 'Witterung', AnimalPresenceObstruction: 'Tiere auf der Fahrbahn', GeneralObstruction: 'Hindernis', ConstructionWorks: 'Baustelle' };
const ent = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const eins = (s, tag) => { const m = s.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)); return m ? ent(m[1]).trim() : null; };

/** Meldungen aus DATEX II (situationRecord), aufgehobene (suspended) bleiben weg. */
export function meldungenAusDatex(xml) {
  const aus = [];
  for (const m of xml.matchAll(/<situationRecord [^>]*xsi:type="([^"]+)"[^>]*>([\s\S]*?)<\/situationRecord>/g)) {
    const [, typ, s] = m;
    if (eins(s, 'validityStatus') === 'suspended') continue;
    const texte = {};
    for (const c of s.matchAll(/<generalPublicComment>[\s\S]*?<value[^>]*>([^<]*)<\/value>[\s\S]*?<commentType>(\w+)<\/commentType>[\s\S]*?<\/generalPublicComment>/g)) texte[c[2]] = ent(c[1]).trim();
    const pkt = [...s.matchAll(/<latitude>([\d.]+)<\/latitude><longitude>([\d.]+)<\/longitude>/g)].map((p) => [Number(p[2]), Number(p[1])]);
    if (!pkt.length) continue;
    const text = texte.description || texte.locationDescriptor || null;
    aus.push({ art: ARTEN[typ] || typ, typ, ueberschrift: text ? text.split('\n')[0] : null, text, ort: texte.locationDescriptor || null,
      von: eins(s, 'overallStartTime'), bis: eins(s, 'overallEndTime'), beide_richtungen: eins(s, 'bothDirections') === 'true', punkte: pkt });
  }
  return aus;
}

export async function bwAm(lon, lat, umkreis_km = 10, holen = fetch) {
  const r = await holen(URL_DATEX, { cf: CACHE, headers: { 'user-agent': 'opendata-client' } });
  if (!r.ok) throw new Error('DATEX ' + r.status);
  const alle = meldungenAusDatex(await r.text()), { kx, ky } = massstab(lat);
  const naechst = (p) => Math.min(...p.map(([x, y]) => Math.hypot((x - lon) * kx, (y - lat) * ky)));
  const je = new Map();
  for (const x of alle.map((x) => ({ ...x, entfernung_km: Math.round(naechst(x.punkte) / 100) / 10 })).filter((x) => x.entfernung_km <= umkreis_km).sort((a, b) => a.entfernung_km - b.entfernung_km)) {
    const k = x.text || x.ort || x.punkte.join(); if (je.has(k)) { const y = je.get(k); if (!y.arten.includes(x.art)) y.arten.push(x.art); continue; }
    const { punkte, typ, art, ...rest } = x; je.set(k, { art, arten: [art], ...rest, lat: punkte[0][1], lon: punkte[0][0] });
  }
  const liste = [...je.values()];
  return { anfrage: { lat, lon, umkreis_km }, abgedeckt: lon > 7.4 && lon < 10.6 && lat > 47.5 && lat < 49.8, anzahl: liste.length, gesamt_im_land: alle.length, meldungen: liste.slice(0, 20),
    hinweis: 'Aktuelle Verkehrsmeldungen der Landesmeldestelle Baden-Württemberg (Staus, Unfälle, Sperrungen, Baustellen) aus MobiData BW. Die Entfernung ist die Luftlinie zum nächsten Punkt der Meldung (Anfang, Ende oder Anzeigepunkt). Nur Baden-Württemberg; aufgehobene Meldungen fehlen.',
    quelle: 'Landesmeldestelle Baden-Württemberg über MobiData BW, Verkehrsmeldungen (DATEX II)', quelle_url: 'https://www.mobidata-bw.de/dataset/meldung', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
}

// Hamburg: OGC-API api.hamburg.de, Datensätze „verkehrsinformation“ (Sammlung hauptmeldungen_aktuell) und „verkehrslage“
const HH = 'https://api.hamburg.de/datasets/v1';
export const IN_HH_LAGE = (lon, lat) => lon > 8.35 && lon < 12.16 && lat > 52.41 && lat < 54.53;  // Ausdehnung der Verkehrslage laut Dienst
export const IN_HH = (lon, lat) => lon > 9.7 && lon < 10.35 && lat > 53.39 && lat < 53.97;          // Meldungen der Polizei Hamburg
export const KLASSEN = { fliessend: 'fließender Verkehr', dicht: 'dichter Verkehr', 'zäh': 'zäher Verkehr', gestaut: 'gestauter Verkehr' };
const RANG = { fliessend: 1, dicht: 2, 'zäh': 3, gestaut: 4 };
const box = (lon, lat, m) => { const { kx, ky } = massstab(lat); return [lon - m / kx, lat - m / ky, lon + m / kx, lat + m / ky].map((v) => v.toFixed(5)).join(','); };
const linien = (g) => (!g ? [] : g.type === 'Point' ? [[g.coordinates]] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'MultiPoint' ? g.coordinates.map((c) => [c]) : []);
/** Abstand in Metern vom Punkt zur Geometrie (Punkte und Strecken, eben gerechnet). */
export function abstandM(g, lon, lat) {
  const { kx, ky } = massstab(lat); let best = Infinity;
  for (const l of linien(g)) for (let i = 0; i < l.length; i++) {
    const ax = (l[i][0] - lon) * kx, ay = (l[i][1] - lat) * ky; best = Math.min(best, Math.hypot(ax, ay));
    if (i + 1 < l.length) { const bx = (l[i + 1][0] - lon) * kx, by = (l[i + 1][1] - lat) * ky, dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy;
      const s = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0; best = Math.min(best, Math.hypot(ax + s * dx, ay + s * dy)); }
  }
  return best;
}
/** Verkehrslage im Umkreis: Zahl der Abschnitte je Zustandsklasse, der nächste Abschnitt und die Abschnitte mit zähem oder gestautem Verkehr. */
export function lageAus(features, lon, lat, umkreis_m) {
  const ab = features.map((f) => ({ klasse: f.properties.zustandsklasse, strassenklasse: f.properties.strassenklasse && f.properties.strassenklasse !== 'unbekannt' ? f.properties.strassenklasse : null, zeit: f.properties.zeitstempel, m: abstandM(f.geometry, lon, lat), g: f.geometry })).filter((a) => a.m <= umkreis_m && RANG[a.klasse]);
  const je = {}; for (const a of ab) je[a.klasse] = (je[a.klasse] || 0) + 1;
  const n = ab.slice().sort((a, b) => a.m - b.m)[0];
  const stoer = ab.filter((a) => RANG[a.klasse] >= 3).sort((a, b) => RANG[b.klasse] - RANG[a.klasse] || a.m - b.m).slice(0, 10)
    .map((a) => { const c = linien(a.g)[0] || []; const mid = c[Math.floor(c.length / 2)] || []; return { klasse: a.klasse, text: KLASSEN[a.klasse], strassenklasse: a.strassenklasse, entfernung_m: Math.round(a.m), lon: mid[0], lat: mid[1] }; });
  const zeit = ab.map((a) => a.zeit).filter(Boolean).sort().pop() || null;
  return { umkreis_m, abschnitte: ab.length, je_klasse: je, naechster: n ? { klasse: n.klasse, text: KLASSEN[n.klasse], strassenklasse: n.strassenklasse, entfernung_m: Math.round(n.m) } : null, zaeh_oder_gestaut: stoer, stand: zeit };
}
/** Meldungen der Polizei Hamburg: abgelaufene fallen weg, Text in Überschrift und Rest geteilt. */
export function hhMeldungenAus(features, lon, lat, umkreis_km, jetzt = new Date()) {
  const n = jetzt.toISOString().replace('T', ' ').slice(0, 19);
  return features.map((f) => { const p = f.properties || {}, text = (p.description || '').trim(), z = text.split('\n'), c = (linien(f.geometry)[0] || [])[0] || [];
    return { art: ARTEN[p.art] || p.art || 'Meldung', arten: [ARTEN[p.art] || p.art || 'Meldung'], status: p.status || null, ueberschrift: z[0] || null, text, ort: z.slice(1).join(' ') || null, von: p.start || null, bis: p.end || null, entfernung_km: Math.round(abstandM(f.geometry, lon, lat) / 100) / 10, lat: c[1], lon: c[0] }; })
    .filter((m) => m.entfernung_km <= umkreis_km && (!m.bis || m.bis >= n)).sort((a, b) => a.entfernung_km - b.entfernung_km);
}
export async function hamburgAm(lon, lat, umkreis_km = 10, holen = fetch) {
  const kurz = { cf: { cacheTtlByStatus: { '200-299': 240, '300-599': 0 }, cacheEverything: true }, headers: { 'user-agent': 'opendata-client' } };
  const lm = Math.min(umkreis_km * 1000, 2000);
  const [M, L] = await Promise.all([
    IN_HH(lon, lat) ? holen(`${HH}/verkehrsinformation/collections/hauptmeldungen_aktuell/items?f=json&limit=500&bbox=${box(lon, lat, umkreis_km * 1000)}`, kurz).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null,
    holen(`${HH}/verkehrslage/collections/verkehrslage/items?f=json&limit=5000&bbox=${box(lon, lat, lm)}`, kurz).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  if (!M && !L) throw new Error('Hamburg antwortet nicht');
  const liste = M ? hhMeldungenAus(M.features || [], lon, lat, umkreis_km) : [];
  return { anfrage: { lat, lon, umkreis_km }, abgedeckt: true, gebiet: IN_HH(lon, lat) ? 'Hamburg' : 'Hamburger Umland (nur Verkehrslage)', anzahl: liste.length, meldungen: liste.slice(0, 20),
    meldungen_fehler: IN_HH(lon, lat) && !M ? 'Die Meldungen der Polizei Hamburg sind gerade nicht abrufbar.' : undefined,
    verkehrslage: L ? lageAus(L.features || [], lon, lat, lm) : { fehler: 'Die Verkehrslage ist gerade nicht abrufbar.' },
    hinweis: 'Hamburg: Verkehrsmeldungen der Landesmeldestelle der Polizei Hamburg (Verkehrswarndienst; abgelaufene Meldungen fehlen, Dauermeldungen bleiben bis zu ihrem Ende) und Verkehrslage in Echtzeit (alle 5 Minuten) auf dem Hamburger Straßennetz, größeren Straßen im Umland und den Autobahnen bis Lüneburg, Hannover, Bremen, Itzehoe, Flensburg und Lübeck. Zustandsklassen nach dem Geschwindigkeitsindex (aktuelle durch freie Geschwindigkeit): fließend über 0,7, dicht ab 0,4, zäh ab 0,2, gestaut darunter; Grundlage sind Floating-Car-Daten von INRIX über die TraffGo Road GmbH. Abschnitte ohne Daten fehlen. Die Verkehrslage wird höchstens im Umkreis von 2 km ausgewertet.',
    quelle: 'Freie und Hansestadt Hamburg: Verkehrsinformationen (Landesmeldestelle der Polizei Hamburg) und Verkehrslage (OGC-API api.hamburg.de)', quelle_url: 'https://api.hamburg.de/datasets/v1/verkehrslage', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
}
export const IN_BW = (lon, lat) => lon > 7.4 && lon < 10.6 && lat > 47.5 && lat < 49.8;
/** Verkehrsmeldungen am Punkt: Baden-Württemberg oder Hamburg mit Umland, sonst nicht abgedeckt. */
export async function meldungenAm(lon, lat, umkreis_km = 10, holen = fetch) {
  if (IN_HH_LAGE(lon, lat)) return hamburgAm(lon, lat, umkreis_km, holen);
  if (IN_BW(lon, lat)) return bwAm(lon, lat, umkreis_km, holen);
  return { anfrage: { lat, lon, umkreis_km }, abgedeckt: false, grund: 'Verkehrsmeldungen gibt es bisher für Baden-Württemberg und Hamburg (dort mit Verkehrslage, auch im Umland).' };
}
