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
// Andere Länder sind noch nicht eingebunden; der bundesweite Dienst des Umweltbundesamts nennt keine Lizenz.
export async function strassenlaermAusAssets(ctx, lon, lat) {
  const lade = async (p, roh) => { const r = await ctx.env.ASSETS.fetch(new URL(p, ctx.request.url)); return r.ok ? (roh ? new Uint8Array(await r.arrayBuffer()) : r.json()) : null; };
  const m = await lade('/data/laerm_hh/meta.json'); if (!m) throw new Error('Lärmdaten fehlen');
  const fuss = { quelle: m.quelle, quelle_url: m.quelle_url, lizenz: m.lizenz, stand: m.stand };
  const hh = await lade('/data/gemeinden/02000.json');
  if (!hh || !gemeindeAm(hh.gemeinden, lon, lat))
    return { abgedeckt: false, gebiet: m.gebiet, hinweis: 'Straßenlärm ist bisher nur für Hamburg eingebunden (Lärmkarte der Stadt). Der bundesweite Kartendienst des Umweltbundesamts nennt keine Lizenz und wird deshalb nicht genutzt.', ...fuss };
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
