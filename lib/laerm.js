import { utm32 } from './bodenrichtwert.js';
import { gemeindeAm } from './gemeinde.js';
// Schienenlärm am Punkt: Umgebungslärmkartierung des Eisenbahn-Bundesamts, Runde 4 (WFS, dl-de/by-2-0, © Eisenbahn-Bundesamt).
// Kodierung laut „Stylevorgaben_Isophonenbaender.pdf“ des EBA: Isophonenart 1/3/5 = LDEN, 2/4/6 = LNight (Hauptstrecken, Ballungsraum, Eisenbahnen des Bundes);
// Isophonenklasse 1..8 siehe KLASSEN. Kartiert wird LDEN ab 55 dB(A) und LNight ab 45 dB(A).
const WFS = 'https://geoinformation.eisenbahn-bundesamt.de/wfs/eba/services/wfs';
export const KLASSEN = { 1: [45, 49], 2: [50, 54], 3: [55, 59], 4: [60, 64], 5: [65, 69], 6: [70, null], 7: [70, 74], 8: [75, null] };
const text = (k) => (k ? (k[1] == null ? `ab ${k[0]} dB(A)` : `${k[0]} bis ${k[1]} dB(A)`) : null);

export function laermAusGml(xml) {
  let lden = 0, lnight = 0;
  for (const t of xml.split(/<(?:[\w.-]+:)?Isophonenbaender_EK[\s>]/).slice(1)) {
    const art = Number((/isophonenart_id>(\d+)</.exec(t) || [])[1]), kl = Number((/isophonenklasse_id>(\d+)</.exec(t) || [])[1]);
    if (!KLASSEN[kl]) continue;
    // Klasse 6 (LNight ab 70) und 7/8 (LDEN) nach Pegel vergleichen, nicht nach Nummer
    const besser = (a, b) => (!a || KLASSEN[b][0] > KLASSEN[a][0] || (KLASSEN[b][0] === KLASSEN[a][0] && b > a) ? b : a);
    if (art % 2 === 1) lden = besser(lden, kl); else lnight = besser(lnight, kl);
  }
  return { lden, lnight };
}
export async function schienenlaermAm(lon, lat, holen = fetch) {
  const d = 0.00005, u = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=app:Isophonenbaender_EK&propertyName=app:hh_measure,app:isophonenart_id,app:isophonenklasse_id&bbox=${lat - d},${lon - d},${lat + d},${lon + d},urn:ogc:def:crs:EPSG::4326`;
  const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const xml = await r.text(); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const { lden, lnight } = laermAusGml(xml);
  return { gilt_fuer: 'Punkt, berechnete Lärmbänder entlang der Strecken der Eisenbahnen des Bundes', im_laermband: !!(lden || lnight),
    lden: lden ? { von_db: KLASSEN[lden][0], bis_db: KLASSEN[lden][1], text: text(KLASSEN[lden]) } : null,
    lnight: lnight ? { von_db: KLASSEN[lnight][0], bis_db: KLASSEN[lnight][1], text: text(KLASSEN[lnight]) } : null,
    erklaerung: { lden: 'Tag-Abend-Nacht-Lärmindex über 24 Stunden, kartiert ab 55 dB(A)', lnight: 'Nacht-Lärmindex von 22 bis 6 Uhr, kartiert ab 45 dB(A)' },
    hinweis: 'Berechnete Werte der Umgebungslärmkartierung (Runde 4, Verkehr des Jahres 2021) in 4 m Höhe, keine Messung am Haus. Nur Schienenwege des Bundes; Straßenbahnen, U-Bahnen und andere Bahnen fehlen. Liegt der Punkt in keinem Band, ist der berechnete Pegel niedriger als die Kartierschwelle oder die Strecke wurde nicht kartiert.',
    quelle: '© Eisenbahn-Bundesamt, Umgebungslärmkartierung an Schienenwegen des Bundes, Runde 4', quelle_url: 'https://www.eba.bund.de/DE/Themen/Laerm_an_Schienenwegen/Laermkartierung/laermkartierung_node.html', lizenz: 'dl-de/by-2-0', stand: 'Runde 4, veröffentlicht 2022 (Verkehr 2021)', abgerufen: new Date().toISOString() };
}

// Straßenlärm am Punkt aus der Lärmkarte 2022 der Stadt Hamburg (10-m-Raster, dl-de/by-2-0). Dateiformat siehe tools/laerm_hh/build.py.
// Berlin: Strategische Lärmkarten 2022 des Umweltatlas, Abfrage am Punkt über den WMS des Geoportals (dl-de/zero-2-0).
// Andere Länder sind noch nicht eingebunden; der bundesweite Dienst des Umweltbundesamts nennt keine Lizenz.
const BE_WMS = 'https://gdi.berlin.de/services/wms/ua_stratlaerm_2022', BE_EBENEN = ['bb_strasse_gesamt_den2022', 'cb_strasse_gesamt_n2022'];
export const GEBIETE = ['Hamburg', 'Berlin'];
// Klassenbezeichnung des Berliner Dienstes, etwa „ab 64 - 69 dB(A)“, „ab 75 dB(A)“ oder „bis 55 dB(A)“ (unter der Kartierschwelle).
// Die Grenzen werden so übernommen, wie der Dienst sie nennt (auch 59 - 64 und 64 - 69).
export function berlinKlasse(s) {
  const t = String(s || '').trim(), m = /^ab\s+(\d+)(?:\s*-\s*(\d+))?\s*dB/.exec(t);
  if (!m) return null;
  const von = Number(m[1]), bis = m[2] ? Number(m[2]) : null;
  return { von_db: von, bis_db: bis, text: text([von, bis]), klasse_laut_dienst: t };
}
export function berlinAusAntwort(roh) {
  // Der Dienst hängt bei zwei Ebenen zwei JSON-Dokumente mit Komma aneinander; deshalb die Werte je Merkmal herauslesen
  const wert = (name) => { const m = new RegExp('"' + name + '[^"]*"\\s*:\\s*"([^"]*)"').exec(roh); return m ? m[1] : null; };
  const den = wert('Lärmindex L DEN'), n = wert('Lärmindex L N');
  return { den, n, lden: berlinKlasse(den), lnight: berlinKlasse(n) };
}
async function berlin(lon, lat, holen) {
  const d = 0.00005, u = `${BE_WMS}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${BE_EBENEN}&QUERY_LAYERS=${BE_EBENEN}&STYLES=,&CRS=EPSG:4326&BBOX=${lat - d},${lon - d},${lat + d},${lon + d}&WIDTH=3&HEIGHT=3&I=1&J=1&INFO_FORMAT=application/json&FEATURE_COUNT=3`;
  const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const roh = await r.text(); if (!/FeatureCollection/.test(roh)) throw new Error('unerwartete Antwort');
  const a = berlinAusAntwort(roh);
  return { abgedeckt: true, gebiet: 'Berlin', gilt_fuer: 'Punkt in der Rasterkarte des Landes', in_der_karte: !!(a.den || a.n), ueber_kartierschwelle: !!(a.lden || a.lnight), lden: a.lden, lnight: a.lnight,
    erklaerung: { lden: 'Tag-Abend-Nacht-Lärmindex über 24 Stunden; unter 55 dB(A) nennt der Dienst keine Klasse', lnight: 'Nacht-Lärmindex von 22 bis 6 Uhr; unter 45 dB(A) nennt der Dienst keine Klasse' },
    hinweis: 'Berechnete Pegel der Strategischen Lärmkarten 2022 nach der EU-Umgebungslärmrichtlinie, keine Messung am Haus. Nur Straßenverkehr auf dem untersuchten Straßennetz; Lärm von Schiene, Flugzeugen, Gewerbe und Nachbarn ist hier nicht enthalten. Die Klassengrenzen stehen so da, wie der Dienst sie nennt.',
    quelle: 'Land Berlin, Umweltatlas: Strategische Lärmkarten 2022 (Geoportal Berlin)', quelle_url: 'https://gdi.berlin.de/services/wms/ua_stratlaerm_2022?SERVICE=WMS&REQUEST=GetCapabilities', lizenz: 'dl-de/zero-2-0', stand: 'Strategische Lärmkarten 2022', abgerufen: new Date().toISOString() };
}
export async function strassenlaermAusAssets(ctx, lon, lat, holen = fetch) {
  const lade = async (p, roh) => { const r = await ctx.env.ASSETS.fetch(new URL(p, ctx.request.url)); return r.ok ? (roh ? new Uint8Array(await r.arrayBuffer()) : r.json()) : null; };
  const m = await lade('/data/laerm_hh/meta.json'); if (!m) throw new Error('Lärmdaten fehlen');
  const fuss = { quelle: m.quelle, quelle_url: m.quelle_url, lizenz: m.lizenz, stand: m.stand };
  // Stadtgebiet über die Gemeindegrenzen; die Dateien werden nur geladen, wenn der Punkt in der Nähe liegt
  const inStadt = async (kreis, b) => { if (lon < b[0] || lat < b[1] || lon > b[2] || lat > b[3]) return false; const g = await lade(`/data/gemeinden/${kreis}.json`); return !!(g && gemeindeAm(g.gemeinden, lon, lat)); };
  if (await inStadt('11000', [13.0, 52.3, 13.8, 52.7])) return berlin(lon, lat, holen);
  if (!(await inStadt('02000', [8.3, 53.3, 10.4, 54.0])))
    return { abgedeckt: false, gebiete: GEBIETE, hinweis: 'Straßenlärm ist bisher nur für Hamburg und Berlin eingebunden (Lärmkarten der beiden Länder). Der bundesweite Kartendienst des Umweltbundesamts nennt keine Lizenz und wird deshalb nicht genutzt.' };
  const R = m.raster, [x, y] = utm32(lon, lat), gx = Math.floor((x - R.versatz_m) / R.zelle_m), gy = Math.floor((y - R.versatz_m) / R.zelle_m), n = R.zellen_je_block;
  const bx = Math.floor(gx / n), by = Math.floor(gy / n), name = bx + '_' + by;
  let v = 0;
  if (m.bloecke.includes(name)) { const b = await lade('/data/laerm_hh/b/' + name + '.bin', true); if (!b || b.length !== n * n) throw new Error('Block unlesbar'); v = b[(gy - by * n) * n + (gx - bx * n)]; }
  const kl = (liste, i) => { const k = liste[i]; return k ? { von_db: k.von_db, bis_db: k.bis_db, text: text([k.von_db, k.bis_db]) } : null; };
  const lden = kl(m.klassen.lden, v & 15), lnight = kl(m.klassen.lnight, v >> 4);
  return { abgedeckt: true, gebiet: m.gebiet, gilt_fuer: `Rasterzelle von ${R.zelle_m} m, in der der Punkt liegt`, ueber_kartierschwelle: !!(lden || lnight), lden, lnight,
    erklaerung: { lden: 'Tag-Abend-Nacht-Lärmindex über 24 Stunden, kartiert ab 55 dB(A)', lnight: 'Nacht-Lärmindex von 22 bis 6 Uhr, kartiert ab 50 dB(A)' },
    hinweis: m.hinweis, ...fuss };
}
