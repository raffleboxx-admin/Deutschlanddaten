import { wmsPunkt, inPolygon } from './core.js';
// Bodenrichtwerte am Punkt aus den offenen Diensten der Länder. Jedes Land hat ein eigenes Schema, deshalb ein Adapter je Land.
// Geprüft am 9. Dezember 2026, Einzelheiten und Lizenzfundstellen in docs/recherche/quellen-2.md. Länder ohne offenen Dienst stehen in OHNE.
const zahl = (s) => { if (s == null) return null; const t = String(s).trim().replace(/\s/g, ''); if (!t) return null; const n = Number(/,\d/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) ? n : null; };
const datum = (s) => { const t = String(s || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(t); return m ? `${m[3]}-${m[2]}-${m[1]}` : (/^\d{4}$/.test(t) ? t + '-01-01' : null); };
// Schlüsselliste BR_Art_Nutzung der AdV (registry.gdi-de.org/codelist/de.adv-online.gid/BR_Art_Nutzung), Anlage 5 zur ImmoWertV
const NUTZ = {"1100": "Wohnbaufläche (W)", "1110": "Kleinsiedlungsgebiet (WS)", "1120": "reines Wohngebiet (WR)", "1130": "allgemeines Wohngebiet (WA)", "1140": "besonderes Wohngebiet (WB)", "1200": "gemischte Baufläche (M)", "1210": "Dorfgebiet (MD)", "1220": "Dörfliches Wohngebiet (MDW)", "1230": "Mischgebiet (MI)", "1240": "Kerngebiet (MK)", "1250": "Urbanes Gebiet (MU)", "1300": "gewerbliche Baufläche (G)", "1310": "Gewerbegebiet (GE)", "1320": "Industriegebiet (GI)", "1400": "Sonderbaufläche (S)", "1410": "Sondergebiet für Erholung (SE)", "1420": "sonstige Sondergebiete (SO)", "1500": "Baufläche für Gemeinbedarf (GB)", "2000": "landwirtschaftliche Fläche (L)", "2100": "Acker (A)", "2200": "Grünland (GR)", "2300": "Erwerbsgartenbaufläche (EGA)", "2400": "Anbaufläche für Sonderkulturen (SK)", "2500": "Weingarten (WG)", "2600": "Kurzumtriebsplantagen, Agroforst (KUP)", "2700": "Unland, Geringstland, Bergweide, Moor (UN)", "2800": "forstwirtschaftliche Fläche (F)", "3010": "private Grünfläche (PG)", "3020": "Kleingartenfläche (Bundeskleingartengesetz) (KGA)", "3030": "Freizeitgartenfläche (FGA)", "3040": "Campingplatz (CA)", "3050": "Sportfläche (u.a. Golfplatz) (SPO)", "3060": "sonstige private Fläche (SG)", "3070": "Friedhof (FH)", "3080": "Wasserfläche (WF)", "3090": "Flughafen, Flugplätze usw. (FP)", "3100": "private Parkplätze, Stellplatzfläche (PP)", "3110": "Lagerfläche (LG)", "3120": "Abbauland (AB)", "3130": "Gemeinbedarfsfläche (kein Bauland) (GF)", "3140": "Sondernutzungsfläche (SN)", "9998": "Nach Quellenlage nicht zu spezifizieren"};
// Zahlenschlüssel des AdV-Schemas: 1000 und 4000 sind an Brandenburger Zonen gegengeprüft, die übrigen bleiben als Schlüssel stehen
const NUTZ_KURZ = Object.fromEntries(Object.values(NUTZ).map((n) => [(/\(([A-Z]+)\)$/.exec(n) || [])[1], n]).filter((x) => x[0]));
const ENTW = { 1000: 'baureifes Land', 4000: 'Fläche der Land- oder Forstwirtschaft', B: 'baureifes Land', R: 'Rohbauland', E: 'Bauerwartungsland', LF: 'Fläche der Land- oder Forstwirtschaft', SF: 'sonstige Fläche' };
// Lesen ohne XML-Parser: Wert eines Elements unabhängig vom Namensraum-Kürzel
const feld = (xml, name) => { const m = new RegExp('<(?:[\\w.-]+:)?' + name + '(?:\\s[^>]*)?>([^<]*)</', 'i').exec(xml); return m ? m[1].trim() : null; };
const teile = (xml, name) => xml.split(new RegExp('<(?:[\\w.-]+:)?' + name + '[\\s>]', 'i')).slice(1);

// WGS 84 -> ETRS89/UTM Zone 32N (EPSG:25832), auf Zentimeter genau genug für eine Punktabfrage
export function utm32(lon, lat) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), r = Math.PI / 180, p = lat * r, l = (lon - 9) * r;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = l * Math.cos(p);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  return [500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120),
    k0 * (M + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))];
}
const kasten4326 = (lon, lat, d = 0.00005) => `${lat - d},${lon - d},${lat + d},${lon + d},urn:ogc:def:crs:EPSG::4326`;
const kastenUtm = (lon, lat, d = 1) => { const [x, y] = utm32(lon, lat); return `${(x - d).toFixed(1)},${(y - d).toFixed(1)},${(x + d).toFixed(1)},${(y + d).toFixed(1)},urn:ogc:def:crs:EPSG::25832`; };
const gfi = (basis, ebenen, lon, lat, format, mehr = '') => wmsPunkt(basis, ebenen, lon, lat, { format: encodeURIComponent(format), d: 0.0005, anzahl: 20, mehr });
const wfs = (basis, typ, bbox, mehr = '') => `${basis}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${typ}&COUNT=30&BBOX=${bbox}${mehr}`;
// gemeinsames Schema der AdV (BR_BodenrichtwertZonal): Niedersachsen, Hessen, Brandenburg, Thüringen (Großschreibung), Sachsen-Anhalt
const adv = (xml, element) => teile(xml, element).map((t) => ({ wert: zahl(feld(t, 'bodenrichtwert')), stichtag: datum(feld(t, 'stichtag')), nutzung: feld(t, 'nutzung_art') || feld(t, 'art') || feld(t, 'nutzungsart') || (NUTZ[(/BR_Art_Nutzung\/(\d+)/.exec(t) || [])[1]] || null), entw: feld(t, 'entwicklungszustand'), zone: feld(t, 'bodenrichtwertzoneName') || feld(t, 'bodenrichtwertzonename'), gfz: zahl(feld(t, 'geschossflaechenzahl')), gemeinde: feld(t, 'gemeindename') }));

const ent = (s) => String(s).replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&([a-z])uml;/gi, (m, c) => ({ a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' }[c] || m)).replace(/&szlig;/g, 'ß').replace(/&sup2;/g, '²').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();
export function rpHtml(t) {
  if (!/<td/i.test(t)) return [];
  return String(t).split(/Wertermittlungsstichtag/i).slice(1).map((b) => {
    const zellen = [...b.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => ent(m[1].replace(/<[^>]+>/g, '')));
    const g = (k) => { const i = zellen.findIndex((z) => z.toLowerCase() === k.toLowerCase()); return i >= 0 && zellen[i + 1] ? zellen[i + 1] : null; };
    const st = (/(\d{2}\.\d{2}\.\d{4})/.exec(b) || [])[1];
    return { wert: zahl((g('Bodenrichtwert') || '').replace(/[^\d,.]/g, '')), stichtag: datum(st), nutzung: g('Nutzungsart'), entw: g('Entwicklungszustand'), beitrag: g('Beitragsrechtlicher Zustand'), gemeinde: [g('Gemeinde'), g('Gemarkung') !== g('Gemeinde') ? g('Gemarkung') : null].filter(Boolean).join(', ') || null, zone: g('Nummer der Bodenrichtwertzone') };
  });
}

export const LAENDER = {
  '11': { land: 'Berlin', quelle: 'Gutachterausschuss für Grundstückswerte in Berlin, Geoportal Berlin', lizenz: 'dl-de/zero-2-0', quelle_url: 'https://daten.berlin.de/datensaetze/bodenrichtwerte-01-01-2026-wfs-0933be9c',
    url: (lon, lat) => wfs('https://gdi.berlin.de/services/wfs/brw2026', 'brw2026:brw2026_vector', kasten4326(lon, lat), '&OUTPUTFORMAT=application/json'),
    lies: (t) => JSON.parse(t).features.map((f) => f.properties).map((p) => ({ wert: zahl(p.brw), stichtag: datum(p.stichtag), nutzung: p.nutzung, gfz: zahl(p.gfz), beitrag: p.beitragszustand, gemeinde: p.bezirk, zone: p.brwid })) },
  '05': { land: 'Nordrhein-Westfalen', quelle: 'Oberer Gutachterausschuss für Grundstückswerte im Land Nordrhein-Westfalen, BORIS-NRW', lizenz: 'dl-de/zero-2-0', quelle_url: 'https://www.boris.nrw.de',
    url: (lon, lat) => gfi('https://www.wms.nrw.de/boris/wms_nw_brw', '2,5,8,11,14,17,20', lon, lat, 'application/geo+json'),
    lies: (t) => JSON.parse(t).features.map((f) => f.properties).map((p) => ({ wert: zahl(p.BRW), stichtag: datum(p.STAG), nutzung: [p.NUTA, p.FREI].map((x) => String(x || '').trim()).filter(Boolean).join(', ') || null, entw: String(p.ENTW || '').trim() || null, gfz: zahl(p.GFZ), geschosse: String(p.GEZ || '').trim() || null, gemeinde: [p.GENA, p.ORTST].map((x) => String(x || '').trim()).filter(Boolean).join(', ') || null, zone: p.BRWZNR })) },
  '12': { land: 'Brandenburg', quelle: 'GeoBasis-DE/LGB, Gutachterausschüsse für Grundstückswerte im Land Brandenburg', lizenz: 'dl-de/by-2-0', quelle_url: 'https://isk.geobasis-bb.de/ows/boris_wms',
    url: (lon, lat) => gfi('https://isk.geobasis-bb.de/ows/boris_wms', 'bbv_pg_zobau_2026,bbv_pg_zolf_2026', lon, lat, 'text/xml;subtype=gml/3.2.1'),
    lies: (t) => adv(t, 'BR_Bodenrichtwert') },
  '03': { land: 'Niedersachsen', quelle: '© GDI-NI, Gutachterausschüsse für Grundstückswerte in Niedersachsen', lizenz: 'dl-de/by-2-0', quelle_url: 'https://opendata.lgln.niedersachsen.de',
    url: (lon, lat) => wfs('https://opendata.lgln.niedersachsen.de/doorman/noauth/boris_wfs', 'boris:BR_BodenrichtwertZonal', kastenUtm(lon, lat)),
    lies: (t) => adv(t, 'BR_BodenrichtwertZonal') },
  '06': { land: 'Hessen', quelle: 'Hessische Verwaltung für Bodenmanagement und Geoinformation, Gutachterausschüsse für Immobilienwerte', lizenz: 'Nutzung ohne Einschränkung oder Bedingung erlaubt (Angabe des Dienstes)', quelle_url: 'https://www.gds.hessen.de',
    url: (lon, lat) => wfs('https://www.gds.hessen.de/wfs2/boris/cgi-bin/brw/2024/wfs', 'boris:BR_BodenrichtwertZonal', kastenUtm(lon, lat)),
    lies: (t) => adv(t, 'BR_BodenrichtwertZonal') },
  '16': { land: 'Thüringen', quelle: '© GDI-Th, Gutachterausschüsse für Grundstückswerte in Thüringen', lizenz: 'CC BY 4.0', quelle_url: 'https://www.geoportal-th.de',
    url: (lon, lat) => wfs('https://www.geoproxy.geoportal-th.de/geoproxy/services/boris/boris_wfs', 'boris:bodenrichtwertzone', kastenUtm(lon, lat)),
    lies: (t) => adv(t, 'bodenrichtwertzone') },
  '13': { land: 'Mecklenburg-Vorpommern', quelle: '© GeoBasis-DE/M-V, Gutachterausschüsse für Grundstückswerte in Mecklenburg-Vorpommern', lizenz: 'CC BY 4.0', quelle_url: 'https://www.geodaten-mv.de',
    urls: (lon, lat) => ['wohnbauflaeche', 'gemischte_bauflaeche', 'gewerbliche_bauflaeche', 'sonderbauflaeche', 'bebaute_flaeche_im_aussenbereich'].map((c) => `https://www.geodaten-mv.de/api/geobasis/wertermittlung/ogcapi/collections/${c}/items?f=json&limit=10&bbox=${lon - 0.00005},${lat - 0.00005},${lon + 0.00005},${lat + 0.00005}`),
    lies: (t) => (JSON.parse(t).features || []).map((f) => f.properties).map((p) => ({ wert: zahl(p.brwkon ?? p.brw), stichtag: datum(p.stag), nutzung: p.anukuerzel || p.anu || null, entw: p.ewzkuerzel || null, gemeinde: [p.gas_name, p.otn].filter(Boolean).join(', ') || null, zone: p.brwznr || p.wnum || null })) },
  '14': { land: 'Sachsen', quelle: 'GeoSN, Gutachterausschüsse für Grundstückswerte im Freistaat Sachsen', lizenz: 'dl-de/by-2-0', quelle_url: 'https://www.boris.sachsen.de',
    url: (lon, lat) => gfi('https://www.landesvermessung.sachsen.de/fp/httpproxy/svcdep/wms/boris_aktuell', 'brw_akt', lon, lat, 'text/plain'),
    lies: (t) => t.split(/\n\s*Feature \d+:/).slice(1).map((b) => { const g = (k) => { const m = new RegExp('^\\s*' + k + " = '([^']*)'", 'm').exec(b); return m && m[1].trim() ? m[1].trim() : null; }; return { wert: zahl(g('BODENRICHTWERT_TEXT')), stichtag: datum(g('STICHTAG_TXT')), nutzung: g('NUTZUNG_TEXT'), entw: g('ENTWICKLUNGSZUSTAND_K'), geschosse: g('GESCHOSSZAHL'), zone: g('BODENRICHTWERTNUMMER') }; }) },
  // Hamburg: Übersichtskarte der normierten Bodenrichtwerte (1.000 m² bzw. WGFZ 1,0), niedrigster und höchster Wert im Baublock je Nutzung;
  // Lizenz dl-de/by-2-0 laut Transparenzportal Hamburg (geprüft am 14. Dezember 2026). Die Sammlungen tragen den Schwerpunkt als Punkt, den Block in properties.geom.
  '02': { land: 'Hamburg', quelle: 'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung, Gutachterausschuss für Grundstückswerte: Übersichtskarte über normierte Bodenrichtwerte', lizenz: 'dl-de/by-2-0', quelle_url: 'https://api.hamburg.de/datasets/v1/uek_normierte_bodenrichtwerte',
    normiert: 'Normierte Bodenrichtwerte: umgerechnet auf ein Grundstück von 1.000 m² (Ein- und Zweifamilienhäuser) oder eine wertrelevante Geschossflächenzahl von 1,0; je Nutzung der niedrigste und der höchste Wert im Baublock. Nur zur Übersicht, nicht zur Wertermittlung; den Wert für ein bestimmtes Grundstück rechnet BORIS.HH um.',
    urls: (lon, lat) => ['efh', 'mfh', 'gh', 'bh', 'pl'].map((c) => `https://api.hamburg.de/datasets/v1/uek_normierte_bodenrichtwerte/collections/lgv_brw_uek_${c}/items?f=json&limit=50&bbox=${(lon - 0.006).toFixed(5)},${(lat - 0.004).toFixed(5)},${(lon + 0.006).toFixed(5)},${(lat + 0.004).toFixed(5)}`),
    liesPunkt: (t, lon, lat, u) => (JSON.parse(t).features || []).map((f) => f.properties || {}).filter((p) => p.geom && (p.geom.type === 'Polygon' ? inPolygon(p.geom.coordinates, lon, lat) : p.geom.type === 'MultiPolygon' && p.geom.coordinates.some((q) => inPolygon(q, lon, lat))))
      .map((p) => ({ wert: zahl(p.minimaler_normierter_brw), bis: zahl(p.maximaler_normierter_brw), stichtag: datum(p.stichtag), nutzung: p.nutzung || { gh: 'Läden', bh: 'Bürohäuser', pl: 'Produktion und Logistik', efh: 'Ein- und Zweifamilienhäuser', mfh: 'Mehrfamilienhäuser' }[(/lgv_brw_uek_(\w+)\//.exec(u || '') || [])[1]] || null, zone: p.baublock ? 'Baublock ' + p.baublock : null })) },
  '15': { land: 'Sachsen-Anhalt', quelle: '© GeoBasis-DE / LVermGeo ST, Gutachterausschüsse für Grundstückswerte in Sachsen-Anhalt', lizenz: 'dl-de/by-2-0', quelle_url: 'https://www.lvermgeo.sachsen-anhalt.de/de/nutzungsbedingungen.html',
    url: (lon, lat) => gfi('https://www.geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026', 'Bauland,Landwirtschaft', lon, lat, 'text/xml;subtype=gml/3.2.1'),
    lies: (t) => adv(t, 'BR_Bodenrichtwert') },
  // Rheinland-Pfalz (VBORIS RLP, freie Daten): Merkmale stehen nur in der HTML-Antwort als Tabelle Bezeichnung | Wert
  '07': { land: 'Rheinland-Pfalz', quelle: 'Gutachterausschüsse für Grundstückswerte in Rheinland-Pfalz, VBORIS RLP (freie Geodaten), ©GeoBasis-DE/LVermGeoRP', lizenz: 'dl-de/by-2-0', quelle_url: 'https://www.geoportal.rlp.de',
    url: (lon, lat) => gfi('https://geo5.service24.rlp.de/wms/RLP_VBORISFREE2026.fcgi', 'RLP_1', lon, lat, 'text/html'),
    lies: rpHtml },
};
export const OHNE = {
  '09': ['Bayern', 'Der Dienst des Landes gibt den Wert nur gegen Gebühr aus und erlaubt nur private Nutzung.'],
  '04': ['Bremen', 'Kein offener Dienst gefunden.'], '01': ['Schleswig-Holstein', 'Kein offener Dienst mit Lizenz gefunden.'],
  '08': ['Baden-Württemberg', 'Nur als Kartenportal (BORIS-BW); der Kartendienst des Landes verlangt eine Anmeldung, der Dienst der Stadt Freiburg erlaubt nur das Ansehen.'], '10': ['Saarland', 'Der Dienst des Landes untersagt das Einbinden in andere Anwendungen.'],
};

export async function bodenrichtwertAm(lon, lat, ags, holen = fetch) {
  const k = String(ags || '').slice(0, 2), L = LAENDER[k];
  if (!L) { const o = OHNE[k]; return { abgedeckt: false, land: o ? o[0] : null, grund: o ? o[1] : 'Für dieses Land ist keine Quelle hinterlegt.', laender_mit_daten: Object.values(LAENDER).map((x) => x.land).sort() }; }
  const adressen = L.urls ? L.urls(lon, lat) : [L.url(lon, lat)];
  // ein zweiter Versuch: einzelne Dienste antworten gelegentlich mit 503
  const einmal = async (u) => { const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); };
  const antworten = await Promise.all(adressen.map((u) => einmal(u).catch(() => einmal(u))));
  let werte = antworten.flatMap((t, i) => (/ServiceException|ExceptionReport/.test(t.slice(0, 600)) ? (() => { throw new Error('Dienst meldet einen Fehler'); })()   : (L.liesPunkt ? L.liesPunkt(t, lon, lat, adressen[i]) : L.lies(t)))).filter((w) => w.wert != null && w.wert > 0.05); // 0,01 steht in manchen Diensten als Platzhalter für „kein Wert“
  // je Nutzung nur den jüngsten Stichtag; Doppelte entfernen
  const neu = werte.reduce((m, w) => (w.stichtag && w.stichtag > m ? w.stichtag : m), '');
  if (neu) werte = werte.filter((w) => !w.stichtag || w.stichtag === neu);
  const gesehen = new Set(); werte = werte.filter((w) => { const s = [w.wert, w.bis, w.nutzung, w.entw, w.zone].join('|'); if (gesehen.has(s)) return false; gesehen.add(s); return true; });
  werte.sort((a, b) => b.wert - a.wert);
  return { abgedeckt: true, land: L.land, gilt_fuer: 'Bodenrichtwertzone, in der der Punkt liegt', stichtag: neu || null,
    werte: werte.slice(0, 12).map((w) => ({ wert_eur_je_m2: w.wert, wert_bis_eur_je_m2: w.bis ?? undefined, nutzung: (w.nutzung && NUTZ_KURZ[w.nutzung]) || w.nutzung || undefined, entwicklungszustand: w.entw ? (ENTW[w.entw] || (/^\d+$/.test(w.entw) ? 'Schlüssel ' + w.entw : w.entw)) : undefined, geschossflaechenzahl: w.gfz ?? undefined, geschosse: w.geschosse || undefined, beitragszustand: w.beitrag || undefined, zone: w.zone ? String(w.zone) : undefined, ort: w.gemeinde || undefined, stichtag: w.stichtag || undefined })),
    hinweis: 'Durchschnittlicher Lagewert des Bodens für ein Grundstück mit den genannten Merkmalen, ermittelt vom Gutachterausschuss aus Kaufpreisen. Kein Wert des einzelnen Grundstücks und kein Preis für Gebäude. In einer Zone können mehrere Werte für verschiedene Nutzungen gelten. Keine amtliche Auskunft; maßgeblich ist die Auskunft des Gutachterausschusses.' + (werte.length ? '' : ' Für diesen Punkt nennt der Dienst keinen Wert.'),
    ...(L.normiert ? { normiert: L.normiert, gilt_fuer: 'Baublock, in dem der Punkt liegt (normierte Werte)' } : {}), quelle: L.quelle, quelle_url: L.quelle_url, lizenz: L.lizenz, abgerufen: new Date().toISOString() };
}
