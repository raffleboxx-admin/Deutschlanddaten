import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Beschränkungen für Lkw im Umkreis aus OpenStreetMap (Durchfahrtshöhe, Gewicht, Achslast, Breite, Länge, Lkw-Verbot).
// Dateiformat siehe tools/anfahrt/build.py. Entfernungen sind Luftlinie zur Mitte des Straßenabschnitts.
export const RADIUS_STANDARD_M = 2000, RADIUS_MAX_M = 5000, HOECHSTENS = 40;
const BAUWERK = [null, 'Brücke', 'Tunnel oder Durchfahrt'];

export async function anfahrtAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => datei(ctx, p);
  const mr = await hole('/data/anfahrt/meta.json');
  if (!mr.ok) throw new Error('Anfahrtsdaten nicht gefunden');
  const m = await mr.json(), { kx, ky } = massstab(lat);
  const alle = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/anfahrt/t/', m, lon, lat, radius)) {
    for (const e of daten) { const x = bx + e[0] / 1e5, y = by + e[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d <= radius) alle.push({ art: m.arten[e[2]].id, art_name: m.arten[e[2]].name, wert: m.arten[e[2]].einheit ? e[3] : null, einheit: m.arten[e[2]].einheit || null, strasse: e[4] || null, bauwerk: BAUWERK[e[5]] || null, entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 }); }
  }
  alle.sort((a, b) => a.entfernung_m - b.entfernung_m);
  // derselbe Straßenzug ist in OpenStreetMap in Abschnitte geteilt: je Art, Wert und Straße nur der nächste Abschnitt (ohne Namen: je 150 m)
  const gesehen = new Set(), liste = [];
  for (const b of alle) { const s = b.art + '|' + b.wert + '|' + (b.strasse || Math.round(b.lat * 700) + ',' + Math.round(b.lon * 450)); if (gesehen.has(s)) continue; gesehen.add(s); liste.push(b); }
  const engste = (art) => { const l = liste.filter((b) => b.art === art); if (!l.length) return null; const w = Math.min(...l.map((b) => b.wert)); return l.find((b) => b.wert === w); };
  const arten = m.arten.map((a) => ({ id: a.id, name: a.name, einheit: a.einheit || null, anzahl_im_umkreis: liste.filter((b) => b.art === a.id).length, ...(a.einheit ? { kleinster_wert: engste(a.id) } : {}) }));
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, anzahl: liste.length, arten, beschraenkungen: liste.slice(0, HOECHSTENS), ...(liste.length > HOECHSTENS ? { gekuerzt_auf: HOECHSTENS } : {}),
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}

// Hamburg: Netz der Großraum- und Schwertransport-Routen (Behörde für Inneres und Sport, OGC-API, dl-de/by-2-0). Nächste Strecke im Umkreis.
export const GST_RADIUS_M = 1500;
const inHamburg = (lon, lat) => lon > 9.72 && lon < 10.34 && lat > 53.39 && lat < 53.75;
export function gstAusJson(j, lon, lat) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const { kx, ky } = massstab(lat); let best = null;
  for (const f of j.features) { const g = f.geometry || {}, linien = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of linien) { const P = l.map((c) => [(c[0] - lon) * kx, (c[1] - lat) * ky]);
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, s = q ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / q)) : 0, d = Math.hypot(a[0] + s * dx, a[1] + s * dy);
        if (!best || d < best.d) best = { d, p: f.properties || {} }; } } }
  const txt = (v) => { v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return v || null; };
  return best && best.d <= GST_RADIUS_M ? { entfernung_m: Math.round(best.d), strasse: txt(best.p.strassenname), wegenummer: txt(best.p.wegenummer), wegeart: txt(String(best.p.wegeart || '').replace(/\s*\(alle Straßen.*$/, '')) } : null;
}
export async function schwertransportAm(lon, lat, holen = fetch) {
  if (!inHamburg(lon, lat)) return null;
  const { kx, ky } = massstab(lat), dx = GST_RADIUS_M / kx, dy = GST_RADIUS_M / ky;
  const basis = { gilt_fuer: 'Hamburg', radius_m: GST_RADIUS_M, hinweis: 'Zusammenstellung der Stadt von Routen für Großraum- und Schwertransporte; sie unterstützt Anträge auf Ausnahmegenehmigung (VEMAGS) und ersetzt weder die Genehmigung noch die Prüfung des Fahrwegs. Entfernung in Luftlinie.', quelle: 'Freie und Hansestadt Hamburg, Behörde für Inneres und Sport: Großraum- und Schwertransport-Routen in Hamburg', lizenz: 'dl-de/by-2-0' };
  try { const a = await holen(`https://api.hamburg.de/datasets/v1/grossraum_und_schwertransport_routen/collections/grossraum_schwertransport_netz/items?f=json&limit=1000&bbox=${[lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(5)).join(',')}`, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(15000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const n = gstAusJson(await a.json(), lon, lat);
    return { ...basis, strecke_im_umkreis: !!n, naechste_strecke: n }; }
  catch (e) { return { ...basis, fehler: 'Der Dienst der Stadt antwortet gerade nicht.' }; }
}

// Lkw-Parkplätze an Bundesautobahnen (Lkw-Parken BAB Deutschland über die Mobilithek, GeoNutzV). Die nächsten in Luftlinie.
export const LKWP_RADIUS_M = 50000, LKWP_ANZAHL = 3;
export async function lkwParkenAm(ctx, lon, lat) {
  const r = await datei(ctx, '/data/lkwparken.json');
  if (!r.ok) return null;
  const d = await r.json(), { kx, ky } = massstab(lat);
  const naechste = d.plaetze.map((p) => ({ p, m: Math.hypot((p.lon - lon) * kx, (p.lat - lat) * ky) })).filter((x) => x.m <= LKWP_RADIUS_M).sort((a, b) => a.m - b.m).slice(0, LKWP_ANZAHL);
  return { gilt_fuer: `die ${LKWP_ANZAHL} nächsten im Umkreis von ${LKWP_RADIUS_M / 1000} km Luftlinie`, anzahl: naechste.length,
    plaetze: naechste.map(({ p, m }) => ({ name: p.name, autobahn: p.autobahn || null, richtung: p.richtung || null, lkw_stellplaetze: p.lkw_stellplaetze, stellplaetze_gesamt: p.stellplaetze_gesamt, gebuehrenfrei: p.gebuehrenfrei, ausstattung: p.ausstattung, lat: p.lat, lon: p.lon, entfernung_m: Math.round(m) })),
    hinweis: 'Rastanlagen und Parkplätze an Bundesautobahnen mit Stellplätzen für Lkw (bewirtschaftet und unbewirtschaftet), ohne Autohöfe und Parkplätze abseits der Autobahn. Luftlinie zum Parkplatz, nicht Fahrweg; die Fahrtrichtung steht bei „richtung“. Keine Auskunft über freie Plätze.',
    quelle: d.quelle, lizenz: d.lizenz, stand: d.stand };
}
