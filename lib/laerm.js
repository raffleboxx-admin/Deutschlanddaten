import { utm32 } from './bodenrichtwert.js';
import { gemeindeAm } from './gemeinde.js';
import { kreisAt, geduldig, inPolygon, gfiXml, wmsPunkt } from './core.js';
import { datei } from './dateien.js';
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
  const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } });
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
// Weitere Länder über ihre Kartendienste, siehe LAENDER_STRASSE. Der bundesweite Dienst des Umweltbundesamts nennt keine Lizenz.
const BE_WMS = 'https://gdi.berlin.de/services/wms/ua_stratlaerm_2022', BE_EBENEN = ['bb_strasse_gesamt_den2022', 'cb_strasse_gesamt_n2022'];
// Weitere Länder: Abfrage am Punkt beim Kartendienst des Landes (WMS GetFeatureInfo), Lärmkartierung 2022.
// Je Land: Dienste (Adresse, Ebenen, Antwortformat), Lesefunktion für die Antworten und die Lizenz, wie Dienst oder amtlicher Metadatensatz sie nennen.
// Klassen als [von, bis]; bis null heißt „ab“. band() bildet aus einem Pegel die übliche 5-dB-Klasse (ab 75 über 24 Stunden, ab 70 nachts).
const band = (p, oben) => { const r = Math.round(p); if (r >= oben) return [oben, null]; const v = Math.floor(r / 5) * 5; return [v, v + 4]; };
const hoch = (a, b) => (!a || (b && b[0] > a[0]) ? b : a);
const teile = (s) => String(s).split('@').slice(1);
// Rasterdienst mit Pegel in dB(A) je Ebene (Hessen; dieselbe Form hat der bayerische Dienst): „@Ebene Classify.Pixel…; 77.180000;7;“ oder „NoData“
export function pegelAusText(s, istNacht) {
  let lden = null, lnight = null, pd = null, pn = null, karte = false;
  for (const x of teile(s)) {
    const nacht = istNacht.test(x.split(/\s/)[0]), m = /;\s*(\d+(?:\.\d+)?)\s*;/.exec(x); karte = karte || /Classify/.test(x);
    if (!m) continue; const p = Number(m[1]);
    if (nacht) { if (pn == null || p > pn) pn = p; } else if (pd == null || p > pd) pd = p;
  }
  if (pd != null) lden = band(pd, 75); if (pn != null) lnight = band(pn, 70);
  return { lden, lnight, pegel: { lden: pd == null ? null : Math.round(pd * 10) / 10, lnight: pn == null ? null : Math.round(pn * 10) / 10 }, karte };
}
// NRW: Der Pixelwert beginnt mit der Untergrenze der Klasse (75111000 = ab 75). Die Legende des Dienstes beginnt bei 55 (24 Stunden) und 50 (nachts);
// Werte darunter (Klasse 0 mit 49… oder 50…) stehen nicht in der Legende und gelten hier als „unter der Schwelle“.
export function nrwAusText(s) {
  let lden = null, lnight = null, karte = false;
  for (const x of teile(s)) {
    karte = karte || /Classify/.test(x); const m = /;(\d{8});\d+;/.exec(x); if (!m) continue;
    const v = Math.floor(Number(m[1]) / 1e6), nacht = /ngt/i.test(x.split(/Classify/)[0]);
    if (nacht) { if (v >= 50) lnight = hoch(lnight, v >= 70 ? [70, null] : [v, v + 4]); } else if (v >= 55) lden = hoch(lden, v >= 75 ? [75, null] : [v, v + 4]);
  }
  return { lden, lnight, karte };
}
// Niedersachsen, Sachsen: Merkmal category mit Namen wie Lden6064, LdenAb75, Lnight5559; an Klassengrenzen mehrere Treffer, die höchste Klasse gilt
export function kategorienAusText(s) {
  let lden = null, lnight = null;
  for (const m of String(s).matchAll(/L(den|night)[A-Za-z]*?(\d\d)(\d\d)?(?!\d)/g)) { const k = [Number(m[2]), m[3] ? Number(m[3]) : null]; if (m[1] === 'den') lden = hoch(lden, k); else lnight = hoch(lnight, k); }
  return { lden, lnight, karte: /category/i.test(s) };
}
// Brandenburg: „Layer 'bb_strasse_lden2022' Feature 3: index = '70 - 74'“, in Potsdam zusätzlich „index = 'LDEN ab 70 bis 74 dB(A)'“, oberste Klasse „> 75“ oder „ab 75“
export function brandenburgAusText(s) {
  let lden = null, lnight = null;
  for (const m of String(s).matchAll(/Layer '(\w+)'[^:]*:\s*index = '([^']*)'/g)) {
    const z = /(\d\d)(?:\s*(?:-|bis)\s*(\d\d))?/.exec(m[2]); if (!z) continue;
    const k = [Number(z[1]), z[2] ? Number(z[2]) : null]; if (/night/.test(m[1])) lnight = hoch(lnight, k); else lden = hoch(lden, k);
  }
  return { lden, lnight, karte: /index =/.test(s) };
}
// Thüringen: GML mit <laermindex_tan> und <laermindex_n>, Merkmal Wert = Untergrenze der Klasse laut Legende des Dienstes („über 60 bis 64 dB(A)“, „ab 75“, nachts „ab 70“)
export function thueringenAusGml(s) {
  let lden = null, lnight = null;
  for (const m of String(s).matchAll(/<(?:\w+:)?laermindex_(tan|n)[\s>][\s\S]*?Wert>(\d+)(?:\.\d+)?</g)) {
    const v = Number(m[2]); if (m[1] === 'tan') lden = hoch(lden, v >= 75 ? [75, null] : [v, v + 4]); else lnight = hoch(lnight, v >= 70 ? [70, null] : [v, v + 4]);
  }
  return { lden, lnight, karte: /laermindex_/.test(s) };
}
// Saarland: WFS (ArcGIS), Merkmal Pegelwerte wie „ab 60 bis 64 dB(A)“ oder „ab 75 dB(A)“; je Typ eine Anfrage, nur mit PROPERTYNAME (sonst Flächen mit vielen MB)
export function saarlandAusGml(texte) {
  let lden = null, lnight = null;
  texte.forEach((s, i) => { for (const m of String(s).matchAll(/Pegelwerte>[^<\d]*(\d\d)(?:\s*(?:-|bis)\s*(\d\d))?/g)) { const k = [Number(m[1]), m[2] ? Number(m[2]) : null]; if (i === 1) lnight = hoch(lnight, k); else lden = hoch(lden, k); } });
  return { lden, lnight, karte: true };
}
const SL_WFS = (art) => (lon, lat) => { const d = 0.00001; return `https://geoportal.saarland.de/arcgis/services/Internet/Laerm2022_WFS/MapServer/WFSServer?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=Laerm2022_WFS:Laermpegel_MRoad_${art}_2022&PROPERTYNAME=OBJECTID,Pegelwerte&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)},urn:ogc:def:crs:EPSG::4326`; };
// Bremerhaven (geodienste.bremen.de, CC BY ohne Versionsangabe): Klassen als Untergrenze in ganzen dB („lden 65“ = 65 bis 69); WMS 1.1.1,
// weil der Dienst bei 1.3.0 die Achsen entgegen der Norm erwartet. Stadt Bremen: Lärmkarte 2022 nur als Download, nicht am Punkt abfragbar.
const BHV_URL = (lon, lat) => wmsPunkt('https://geodienste.bremen.de/wms_laerm_strasse_bhv', 'laermkartierung_strasse_tag,laermkartierung_strasse_nacht', lon, lat, { version: '1.1.1', format: 'text/xml', d: 0.00005, anzahl: 5 });
export function bremerhavenAusXml(s) {
  let lden = null, lnight = null;
  for (const p of gfiXml(s)) { if (p.lden) { const v = Number(p.lden); lden = hoch(lden, v >= 75 ? [75, null] : [v, v + 4]); } if (p.lngt) { const v = Number(p.lngt); lnight = hoch(lnight, v >= 70 ? [70, null] : [v, v + 4]); } }
  return { lden, lnight, karte: true };
}
const NETZ = 'Kartiert sind Hauptverkehrsstraßen mit mehr als drei Millionen Kraftfahrzeugen im Jahr';
export const LAENDER_STRASSE = {
  '04': { land: 'Bremerhaven', nur_kreise: ['04012'], ohne_text: 'Für die Stadt Bremen liegt die Lärmkarte 2022 nur als Download vor und ist nicht am Punkt abfragbar; eingebunden ist Bremerhaven.', quelle: 'Magistrat der Stadt Bremerhaven, Stadtplanungsamt: Lärmkartierung Straßenlärm', lizenz: 'CC BY (ohne Versionsangabe)',
    dienste: [[BHV_URL]], lesen: (a) => bremerhavenAusXml(a[0]), ok: /FeatureCollection/, netz: 'Kartiert sind die Straßen der Lärmkartierung Bremerhavens.', stand: 'Lärmkartierung Straßenlärm Bremerhaven (Jahr nennt der Dienst nicht)', quelle_url: 'https://geodienste.bremen.de/wms_laerm_strasse_bhv?SERVICE=WMS&REQUEST=GetCapabilities' },
  '05': { land: 'Nordrhein-Westfalen', quelle: 'Land NRW, Landesamt für Natur, Umwelt und Verbraucherschutz: Umgebungslärmkartierung 2022 (Runde 4)', lizenz: 'dl-de/by-2-0',
    dienste: [['https://www.wms.nrw.de/umwelt/laerm_stufe4', 'STR_DEN,STR_NGT', 'text/plain']], lesen: (a) => nrwAusText(a[0]), ok: /Classify/,
    netz: NETZ + ', in Ballungsräumen über 100.000 Einwohner auch weitere lärmrelevante Straßen.' },
  // Bayern: Der Dienst antwortet am selben Punkt in etwa jeder vierten Abfrage zufällig mit „NoData“ (geprüft am 10. und 13. Dezember 2026,
  // München und Nürnberg). Deshalb je Dienst drei Abrufe, der höchste Pegel gilt; es bleibt ein Rest von wenigen Prozent ohne Wert (steht im Hinweis).
  '09': { land: 'Bayern', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de (Lärmkartierung 2022: Ballungsräume und Hauptverkehrsstraßen)', lizenz: 'CC BY 4.0',
    dienste: [['https://www.lfu.bayern.de/gdi/wms/laerm/ballungsraeume', 'aggroadlden2022,aggroadln2022', 'text/plain', { leer400: true, versuche: 3 }], ['https://www.lfu.bayern.de/gdi/wms/laerm/hauptverkehrsstrassen', 'mroadbylden2022,mroadbyln2022', 'text/plain', { versuche: 3 }]],
    lesen: (a) => pegelAusText(a.join('\n'), /ln2022$/), ok: /Classify/, pegel: true,
    netz: NETZ + ', in den Ballungsräumen über 100.000 Einwohner alle Straßen der Kartierung. Der Dienst des Landes antwortet gelegentlich ohne Wert, obwohl einer vorliegt; die Seite fragt deshalb mehrfach, ganz ausschließen lässt sich eine fehlende Angabe nicht.' },
  '03': { land: 'Niedersachsen', quelle: 'Staatliches Gewerbeaufsichtsamt Hildesheim, Umweltkarten Niedersachsen: Straßenlärm 2022 (EU-Pflicht)', lizenz: 'dl-de/by-2-0',
    dienste: [['https://www.umweltkarten-niedersachsen.de/arcgis/services/GAV_wms/MapServer/WMSServer', encodeURIComponent('Straßenlärm_Lden_20228123') + ',' + encodeURIComponent('Straßenlärm_Lnight_202258072'), 'text/plain']],
    lesen: (a) => kategorienAusText(a[0]), ok: /category|No features found/,
    netz: NETZ + '. Die Ballungsräume Hannover, Hildesheim, Braunschweig, Osnabrück, Oldenburg und Göttingen kartieren selbst und fehlen in diesem Dienst.' },
  '06': { land: 'Hessen', quelle: 'Darstellung auf der Grundlage von Daten des Hessischen Landesamtes für Naturschutz, Umwelt und Geologie (Lärmkartierung 2022, erweiterte Straßenauswahl „PLUS“)', lizenz: 'CC BY 4.0',
    dienste: [['https://geodienste-umwelt.hessen.de/arcgis/services/laerm/laerm_oden/MapServer/WMSServer', 'Hessen_2022_Laerm_PLUS_Strassen_LDEN,Hessen_2022_Laerm_PLUS_Strassen_LNight', 'text/plain']],
    lesen: (a) => pegelAusText(a[0], /LNight/), ok: /Classify/, pegel: true,
    netz: 'Kartiert ist eine erweiterte Auswahl an Straßen, mehr als die Pflicht der EU-Richtlinie, aber nicht jede Straße.' },
  '14': { land: 'Sachsen', quelle: 'Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie: Lärmkartierung 2022, Hauptverkehrsstraßen', lizenz: 'dl-de/by-2-0',
    dienste: [['https://www.luis.sachsen.de/arcgis/services/laerm/laermkartierung/MapServer/WMSServer', '9,8', 'text/plain']], lesen: (a) => kategorienAusText(a[0]), ok: /CATEGORY|No features found/, netz: NETZ + '.' },
  '12': { land: 'Brandenburg', quelle: '© Landesamt für Umwelt Brandenburg: Lärmkartierung 2022', lizenz: 'dl-de/by-2-0',
    dienste: [['https://inspire.brandenburg.de/services/laerm_wms', 'bb_strasse_lden2022,bb_strasse_lnight2022,pdm_strasse_lden2022,pdm_strasse_lnight2022', 'text/plain']], lesen: (a) => brandenburgAusText(a[0]), ok: /GetFeatureInfo results/,
    netz: NETZ + ', dazu der Ballungsraum Potsdam.' },
  '16': { land: 'Thüringen', quelle: '© GDI-Th, Thüringer Landesamt für Umwelt, Bergbau und Naturschutz: Lärmkataster Straßenverkehr 2022', lizenz: 'CC BY 4.0',
    dienste: [['https://www.geoproxy.geoportal-th.de/geoproxy/services/LAERM', 'laermindex_tan,laermindex_n', 'application/vnd.ogc.gml']], lesen: (a) => thueringenAusGml(a[0]), ok: /FeatureCollection/, netz: NETZ + '.' },
  '10': { land: 'Saarland', quelle: '© GDI-SL (2022), Geoportal Saarland: Lärmkartierung 2022, Lärmpegel an Hauptverkehrsstraßen (LDEN und LNight)', lizenz: 'CC BY 4.0',
    dienste: [[SL_WFS('LDEN')], [SL_WFS('LNight')]], lesen: saarlandAusGml, ok: /FeatureCollection/, netz: NETZ + '.', quelle_url: 'https://geoportal.saarland.de/arcgis/services/Internet/Laerm2022_WFS/MapServer/WFSServer?SERVICE=WFS&REQUEST=GetCapabilities' },
};
export const GEBIETE = ['Hamburg', 'Berlin', ...Object.values(LAENDER_STRASSE).map((l) => l.land)];
async function land(L, lon, lat, holen) {
  const d = 0.00005, bbox = `${lat - d},${lon - d},${lat + d},${lon + d}`;
  // versuche: Der Dienst fällt zufällig auf „NoData“ (Bayern); mehrere Abrufe mit eigenem Zusatz, der höchste Pegel gilt. „NoData“ ergibt nie einen Wert.
  const auftraege = L.dienste.flatMap((d) => Array.from({ length: (d[3] && d[3].versuche) || 1 }, (_, v) => [...d.slice(0, 4), v]));
  const antworten = await Promise.all(auftraege.map(async ([basis, ebenen, format, opt, v]) => {
    const u = typeof basis === 'function' ? basis(lon, lat) : `${basis}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&STYLES=&CRS=EPSG:4326&BBOX=${bbox}&WIDTH=3&HEIGHT=3&I=1&J=1&INFO_FORMAT=${format}&FEATURE_COUNT=8${v ? '&_v=' + v : ''}`;
    const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(25000) });
    if (r.status === 400 && opt && opt.leer400) return ''; // Ballungsräume Bayern: außerhalb des Rasters antwortet der Dienst mit 400
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const s = await r.text(); if (!L.ok.test(s) || /ServiceException/.test(s)) throw new Error('unerwartete Antwort');
    return s;
  }));
  const a = L.lesen(antworten), kl = (k) => (k ? { von_db: k[0], bis_db: k[1], text: text(k) } : null);
  return { abgedeckt: true, gebiet: L.land, gilt_fuer: 'Punkt in der Lärmkarte des Landes', nur_kartiertes_netz: true, ueber_kartierschwelle: !!(a.lden || a.lnight), lden: kl(a.lden), lnight: kl(a.lnight),
    ...(L.pegel ? { pegel_db: a.pegel } : {}),
    erklaerung: { lden: 'Tag-Abend-Nacht-Lärmindex über 24 Stunden', lnight: 'Nacht-Lärmindex von 22 bis 6 Uhr' + (L.pegel ? '; pegel_db ist der berechnete Pegel, den der Dienst am Punkt nennt, die Klasse daraus in 5-dB-Schritten gebildet' : '') },
    hinweis: 'Berechnete Pegel der ' + (L.stand || 'Lärmkartierung 2022') + ' nach der EU-Umgebungslärmrichtlinie, keine Messung am Haus. ' + L.netz + ' Steht hier keine Klasse, liegt der berechnete Pegel unter der Kartierschwelle oder die Straße am Punkt wurde nicht kartiert; leise ist es deshalb nicht zwingend. Lärm von Schiene, Flugzeugen, Gewerbe und Nachbarn ist nicht enthalten.',
    quelle: L.quelle, quelle_url: L.quelle_url || L.dienste[0][0] + '?SERVICE=WMS&REQUEST=GetCapabilities', lizenz: L.lizenz, stand: L.stand || 'Lärmkartierung 2022', abgerufen: new Date().toISOString() };
}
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
  const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const roh = await r.text(); if (!/FeatureCollection/.test(roh)) throw new Error('unerwartete Antwort');
  const a = berlinAusAntwort(roh);
  return { abgedeckt: true, gebiet: 'Berlin', gilt_fuer: 'Punkt in der Rasterkarte des Landes', in_der_karte: !!(a.den || a.n), ueber_kartierschwelle: !!(a.lden || a.lnight), lden: a.lden, lnight: a.lnight,
    erklaerung: { lden: 'Tag-Abend-Nacht-Lärmindex über 24 Stunden; unter 55 dB(A) nennt der Dienst keine Klasse', lnight: 'Nacht-Lärmindex von 22 bis 6 Uhr; unter 45 dB(A) nennt der Dienst keine Klasse' },
    hinweis: 'Berechnete Pegel der Strategischen Lärmkarten 2022 nach der EU-Umgebungslärmrichtlinie, keine Messung am Haus. Nur Straßenverkehr auf dem untersuchten Straßennetz; Lärm von Schiene, Flugzeugen, Gewerbe und Nachbarn ist hier nicht enthalten. Die Klassengrenzen stehen so da, wie der Dienst sie nennt.',
    quelle: 'Land Berlin, Umweltatlas: Strategische Lärmkarten 2022 (Geoportal Berlin)', quelle_url: 'https://gdi.berlin.de/services/wms/ua_stratlaerm_2022?SERVICE=WMS&REQUEST=GetCapabilities', lizenz: 'dl-de/zero-2-0', stand: 'Strategische Lärmkarten 2022', abgerufen: new Date().toISOString() };
}
export async function strassenlaermAusAssets(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const lade = async (p, roh) => { const r = await datei(ctx, p); return r.ok ? (roh ? new Uint8Array(await r.arrayBuffer()) : r.json()) : null; };
  const m = await lade('/data/laerm_hh/meta.json'); if (!m) throw new Error('Lärmdaten fehlen');
  const fuss = { quelle: m.quelle, quelle_url: m.quelle_url, lizenz: m.lizenz, stand: m.stand };
  // Stadtgebiet über die Gemeindegrenzen; die Dateien werden nur geladen, wenn der Punkt in der Nähe liegt
  const inStadt = async (kreis, b) => { if (lon < b[0] || lat < b[1] || lon > b[2] || lat > b[3]) return false; const g = await lade(`/data/gemeinden/${kreis}.json`); return !!(g && gemeindeAm(g.gemeinden, lon, lat)); };
  if (await inStadt('11000', [13.0, 52.3, 13.8, 52.7])) return berlin(lon, lat, holen);
  if (!(await inStadt('02000', [8.3, 53.3, 10.4, 54.0]))) {
    const geo = await lade('/data/kreise_geo.json'), ags = geo ? kreisAt(geo, lon, lat) : null, L = ags && LAENDER_STRASSE[ags.slice(0, 2)];
    if (L && L.nur_kreise && !L.nur_kreise.includes(ags)) return { abgedeckt: false, gebiete: GEBIETE, hinweis: L.ohne_text };
    if (L) return land(L, lon, lat, holen);
    return { abgedeckt: false, gebiete: GEBIETE, hinweis: 'Straßenlärm ist für ' + GEBIETE.length + ' Länder eingebunden (' + GEBIETE.join(', ') + '). In den übrigen Ländern fand sich kein offener, am Punkt abfragbarer und verlässlich antwortender Dienst mit ausdrücklich genannter offener Lizenz; der bundesweite Kartendienst des Umweltbundesamts nennt keine Lizenz und wird deshalb nicht genutzt.' };
  }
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

// Fluglärm: Lärmschutzbereich des Flughafens Hamburg nach dem Fluglärmgesetz (Tag-Schutzzone 1 und 2, Nacht-Schutzzone),
// OGC-API der Stadt, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft, dl-de/by-2-0. Andere Flughäfen: kein offener Dienst eingebunden.
const FLUG_ZONEN = [['tsz1_area', 'Tag-Schutzzone 1'], ['tsz2_area', 'Tag-Schutzzone 2'], ['nsz_area', 'Nacht-Schutzzone']];
const imHamburgerUmland = (lon, lat) => lon > 9.6 && lon < 10.3 && lat > 53.45 && lat < 53.85;
export const FLUG_HINWEIS = 'Lärmschutzbereich nach dem Gesetz zum Schutz gegen Fluglärm, festgesetzt für den Flughafen Hamburg. Im Lärmschutzbereich gelten Bauverbote für schutzbedürftige Einrichtungen wie Krankenhäuser, Schulen und Kindergärten sowie in Teilen für Wohnungen, und es gelten Anforderungen an den baulichen Schallschutz (§§ 5 und 6 des Gesetzes); verbindlich ist die Auskunft der Bauaufsicht. Andere Flughäfen sind nicht eingebunden.';
async function hamburgAm(lon, lat, holen) {
  const d = 0.0005, bbox = [lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(5)).join(',');
  const zonen = [];
  await Promise.all(FLUG_ZONEN.map(async ([id, name]) => {
    const r = await holen(`https://api.hamburg.de/datasets/v1/fluglaermschutzzonen/collections/${id}/items?f=json&limit=20&bbox=${bbox}`, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
    for (const f of j.features) { const g = f.geometry || {}, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      if (polys.some((p) => inPolygon(p, lon, lat))) { zonen.push(name); break; } }
  }));
  return { flughafen: 'Hamburg', zonen, quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Lärmschutzbereich Flughafen Hamburg', quelle_url: 'https://api.hamburg.de/datasets/v1/fluglaermschutzzonen', lizenz: 'dl-de/by-2-0' };
}
// Weitere Flughäfen aus public/data/fluglaerm.json (tools/fluglaerm/build.py): BER (Brandenburg, dl-de/by-2-0), Münster/Osnabrück (NRW, dl-de/zero-2-0).
// Beantwortet wird, wer innerhalb von 5 km um den Rahmen der Zonen eines Flughafens liegt.
async function ausDatei(ctx, lon, lat) {
  const r = ctx && await datei(ctx, '/data/fluglaerm.json'); if (!r || !r.ok) return null;
  const d = await r.json(), rand = 0.07, je = new Map();
  for (const z of d.zonen) { const [x0, y0, x1, y1] = z.rahmen; if (lon < x0 - rand || lon > x1 + rand || lat < y0 - rand * 0.6 || lat > y1 + rand * 0.6) continue;
    const e = je.get(z.flughafen) || { flughafen: z.flughafen, zonen: [], kriterien: {}, quelle: z.quelle, lizenz: z.lizenz }; je.set(z.flughafen, e);
    if (z.polygone.some((p) => inPolygon(p, lon, lat))) { e.zonen.push(z.zone); if (z.kriterium) e.kriterien[z.zone] = z.kriterium; } }
  const l = [...je.values()]; return l.find((e) => e.zonen.length) || l[0] || null;
}
export async function fluglaermAm(lon, lat, holen = fetch, ctx = null) {
  const e = imHamburgerUmland(lon, lat) ? await hamburgAm(lon, lat, holen) : await ausDatei(ctx, lon, lat);
  if (!e) return null;
  e.zonen.sort((a, b) => FLUG_ZONEN.findIndex((z) => z[1] === a) - FLUG_ZONEN.findIndex((z) => z[1] === b));
  return { ...e, im_laermschutzbereich: e.zonen.length > 0, hinweis: FLUG_HINWEIS.replace('festgesetzt für den Flughafen Hamburg', 'festgesetzt für den Flughafen ' + e.flughafen).replace('Andere Flughäfen sind nicht eingebunden.', 'Eingebunden sind bisher Hamburg, Berlin Brandenburg (BER) und Münster/Osnabrück.') };
}
