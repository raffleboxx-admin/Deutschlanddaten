// Bohrungen im Umkreis aus der Aufschlussdatenbank des Landes (Register LAENDER). Geprüft am 10. Dezember 2026.
// Nordrhein-Westfalen, Sachsen, Berlin und seit 11. Dezember 2026 Brandenburg und Schleswig-Holstein; genannt werden nur Stammdaten (Lage, Tiefe, Zweck), keine Schichtenverzeichnisse.
// Seit 11. Dezember 2026 für sechs weitere Länder aus dem INSPIRE-Datensatz der BGR (DATEI, public/data/bohrungen/, tools/bohrungen_gbl/build.py).
import { kreisAt, geduldig } from './core.js';
import { datei, kreiseGeo } from './dateien.js';

export const RADIUS_STANDARD_M = 300, RADIUS_MAX_M = 1000, HOECHSTENS = 10;
const t = (s) => { const v = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function hole(holen, url, alsText) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); return alsText ? a.text() : a.json(); }
const rahmen = (lon, lat, radius) => { const dy = radius / 111320, dx = dy / Math.cos(lat * Math.PI / 180); return [lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(6)).join(','); };
// Schlüsselliste codelist_drillingPurpose des Dienstes
const NW_ZWECK = { AUD: 'Altlasten, Umwelt, Deponiebau', BOD: 'Bodenkundliche Untersuchung', EE: 'Erkundung von Energierohstoffen', EM: 'Erkundung von Erzen und Industriemineralen', G: 'Geologische Untersuchung', GC: 'Geochemische Untersuchung', GTE: 'Baugrund (geotechnische Untersuchung)', GTH: 'Geothermie, Wärmesonden', GY: 'Geophysikalische Untersuchung', HY: 'Hydrogeologie, Wasserwirtschaft', RO: 'Rohstofferkundung und -gewinnung', SE: 'Erkundung von Steinen und Erden', SO: 'Sonstiger Zweck', UG: 'Erkundung von Untergrundspeichern' };
const jahr = (s) => { const m = String(s || '').match(/\b(1[89]\d\d|20\d\d)\b/); return m ? Number(m[1]) : null; };

export function nrwAusJson(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return { gesamt: Number.isFinite(j.numberMatched) ? j.numberMatched : null, liste: j.features.filter((f) => f.geometry && f.geometry.type === 'Point').map((f) => { const p = f.properties || {}, z = t(p['zweck.title']);
    return { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], kennung: t(p.bnum), tiefe_m: Number.isFinite(Number(p.laenge)) && p.laenge !== null && p.laenge !== '' ? Number(p.laenge) : null, jahr: jahr(p.datum), zweck: z ? NW_ZWECK[z] || null : null, schichtdaten: /^Schichtdaten freigegeben/.test(p.status || '') ? 'freigegeben' : 'nicht freigegeben', verweis: null }; }) };
}
// LEGEND_SYMBOL: erste Ziffer 1 = zugriffsbeschränkt, zweite Ziffer 1 = Fachdaten vorhanden (Legende des Dienstes)
export function sachsenAusJson(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return { gesamt: j.exceededTransferLimit ? null : j.features.length, liste: j.features.filter((f) => f.geometry && Number.isFinite(f.geometry.x)).map((f) => { const a = f.attributes || {}, s = String(a.LEGEND_SYMBOL || '');
    return { lon: f.geometry.x, lat: f.geometry.y, kennung: a.IDENT != null ? String(a.IDENT) : null, tiefe_m: Number.isFinite(a.ENDTEUFE) && a.ENDTEUFE > 0 ? a.ENDTEUFE : null, jahr: jahr(String(a.AKBEZ || '').slice(-4)), zweck: null, schichtdaten: s.length === 2 ? (s[1] === '1' ? (s[0] === '1' ? 'vorhanden, Zugriff beschränkt' : 'vorhanden, frei') : 'keine') : null, verweis: link(a.URL) }; }) };
}
export function berlinAusJson(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return { gesamt: Number.isFinite(j.numberMatched) ? j.numberMatched : null, liste: j.features.filter((f) => f.geometry && f.geometry.type === 'Point').map((f) => { const p = f.properties || {}, v = link(p.profil);
    return { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], kennung: t(p.langname) || t(p.schluessel), tiefe_m: Number.isFinite(Number(p.endteufe)) && Number(p.endteufe) > 0 ? Number(p.endteufe) : null, jahr: jahr(p.bohrbeginn), zweck: null, schichtdaten: v ? 'als Profilbild verlinkt' : null, verweis: v }; }) };
}
// Brandenburg: zwei Sammlungen (mit und ohne digitales Schichtenverzeichnis), Punkte als MultiPoint
export function brandenburgAusJson(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const pt = (g) => (g && g.type === 'Point' ? g.coordinates : g && g.type === 'MultiPoint' && g.coordinates.length ? g.coordinates[0] : null);
  return { gesamt: Number.isFinite(j.numberMatched) ? j.numberMatched : null, liste: j.features.filter((f) => pt(f.geometry)).map((f) => { const p = f.properties || {}, [lon, lat] = pt(f.geometry), v = link(p.Schichtenverzeichnis_grafisch);
    return { lon, lat, kennung: t(p.Bohrungsname) || (p.Bohrungs_ID != null ? String(p.Bohrungs_ID) : null), tiefe_m: Number.isFinite(p.Teufe_in_m) && p.Teufe_in_m > 0 ? p.Teufe_in_m : null, jahr: null, zweck: null, schichtdaten: Number(p.Schichtenverzeichnis) === 1 ? (v ? 'als Profilbild verlinkt' : 'digital erfasst') : 'nicht digital erfasst', verweis: v }; }) };
}
// Schleswig-Holstein: WFS liefert nur GML; Archivfachbereich wie „B: Baugrund“, Lage als „Breite Länge“
export function shAusGml(xml, angefragt) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const feld = (b, n) => { const m = b.match(new RegExp('<app:' + n + '>([^<]*)</app:' + n + '>')); return m ? m[1].replace(/&amp;/g, '&') : null; };
  const liste = [];
  for (const m of xml.matchAll(/<app:bohrpunkte\b[\s\S]*?<\/app:bohrpunkte>/g)) { const b = m[0], pos = b.match(/<gml:pos>\s*([-\d.]+)\s+([-\d.]+)\s*<\/gml:pos>/); if (!pos) continue;
    const tf = Number(feld(b, 'Endtiefe-m')), fb = t(feld(b, 'Archivfachbereich')), fr = t(feld(b, 'Freigabestatus'));
    liste.push({ lon: Number(pos[2]), lat: Number(pos[1]), kennung: t(feld(b, 'Bohrungsname')) || t(feld(b, 'Archivnummer')), tiefe_m: Number.isFinite(tf) && tf > 0 ? tf : null, jahr: jahr(feld(b, 'Bohrbeginn')), zweck: fb ? fb.replace(/^[A-Z]{1,3}:\s*/, '') : null, schichtdaten: /^frei/i.test(fr || '') ? 'frei verfügbar' : /nicht/i.test(fr || '') ? 'nicht freigegeben' : null, verweis: link(feld(b, 'LinkzurProfilsäulendarstellung')) }); }
  return { gesamt: liste.length < angefragt ? liste.length : null, liste };
}
// Niedersachsen: Bohrdatenbank des LBEG (NIBIS, CC BY 4.0), je Fachbereich eine WFS-Ebene; ZCOORDE ist die Endteufe in m (−1 = unbekannt, an Tiefbohrungen geprüft).
// Übernommen werden nur Kennung (BID), Endteufe, Jahr, Fachbereich, ob Schichtdaten vorliegen, und der Verweis auf die Bohrsäule; keine Namen von Personen oder Firmen.
const NI_HOECHSTENS = 300;
const NI_EBENEN = [['449', 'L360', 'Baugrund (Ingenieurgeologie)'], ['492', 'L399', 'Hydrogeologie, Grundwasser'], ['434', 'L347', 'Geologische Erkundung']];
export function niAusGml(xml, angefragt, zweck) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const feld = (b, n) => { const m = b.match(new RegExp('<cls:' + n + '>([^<]*)</cls:' + n + '>')); return m ? m[1].replace(/&amp;/g, '&') : null; };
  const liste = [];
  for (const m of xml.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)) { const b = m[1], pos = b.match(/<gml:pos>\s*([-\d.]+)\s+([-\d.]+)/); if (!pos) continue;
    const tf = Number(feld(b, 'ZCOORDE'));
    liste.push({ lon: Number(pos[2]), lat: Number(pos[1]), kennung: t(feld(b, 'BID')), tiefe_m: Number.isFinite(tf) && tf > 0 ? tf : null, jahr: jahr(feld(b, 'BZEITA')), zweck, schichtdaten: feld(b, 'SCHICHTDAT') === '1' ? 'vorhanden' : null, verweis: link(feld(b, 'LINK')) }); }
  return { gesamt: liste.length < angefragt ? liste.length : null, liste };
}
const SH_HOECHSTENS = 1000;
const rahmenLatLon = (lon, lat, r) => { const [a, b, c, d] = rahmen(lon, lat, r).split(','); return [b, a, d, c].join(','); };
// Rheinland-Pfalz: Nachweisdaten nach Geologiedatengesetz des LGB (WFS, nur GML, dl-de/by-2-0); Endteufe BPKT_ENDT in m mit Dezimalkomma; keine Namen von Personen oder Firmen im Dienst
const RP_HOECHSTENS = 1000;
export function rpAusGml(xml, angefragt) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const feld = (b, n) => { const m = b.match(new RegExp('<ms:' + n + '>([^<]*)</ms:' + n + '>')); return m ? m[1].replace(/&amp;/g, '&') : null; };
  const liste = [];
  for (const m of xml.matchAll(/<ms:Nachweisdaten\b[\s\S]*?<\/ms:Nachweisdaten>/g)) { const b = m[0], pos = b.match(/<gml:pos>\s*([-\d.]+)\s+([-\d.]+)/); if (!pos) continue;
    const tf = Number(String(feld(b, 'BPKT_ENDT') || '').replace(',', '.')), verf = t(feld(b, 'BPKT_BVF'));
    liste.push({ lon: Number(pos[2]), lat: Number(pos[1]), kennung: null, tiefe_m: Number.isFinite(tf) && tf > 0 ? tf : null, jahr: jahr(feld(b, 'UNT_ANFANG')), zweck: [t(feld(b, 'ZWECK')), verf].filter(Boolean).join('; ') || null, schichtdaten: null, verweis: null }); }
  return { gesamt: liste.length < angefragt ? liste.length : null, liste };
}
export const LAENDER = {
  '03': { land: 'Niedersachsen', url: (lon, lat, r) => NI_EBENEN.map(([node, ebene]) => `https://nibis.lbeg.de/net3/public/ogc.ashx?NodeId=${node}&Service=WFS&Version=2.0.0&Request=GetFeature&TypeNames=cls:${ebene}&Count=${NI_HOECHSTENS}&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${rahmenLatLon(lon, lat, r)},urn:ogc:def:crs:EPSG::4326`), text: true, lies: (x, u) => niAusGml(x, NI_HOECHSTENS, (NI_EBENEN.find((e) => u.includes('cls:' + e[1] + '&')) || [])[2] || null), auskunft: 'Zweck ist der Fachbereich der Bohrdatenbank (Baugrund, Grundwasser, geologische Erkundung); die Bohrsäule ist je Bohrung verlinkt. Bohrungen anderer Fachbereiche (Steine und Erden, Tiefbohrungen) sind nicht abgefragt.', quelle: () => `NIBIS® Kartenserver (${new Date().getFullYear()}): Bohrungen (Bohrdatenbank Niedersachsen) – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover`, lizenz: 'CC BY 4.0' },
  11: { land: 'Berlin', url: (lon, lat, r) => `https://gdi.berlin.de/services/wfs/bohrdaten?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=bohrdaten:bohrpunkte&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=1000&BBOX=${rahmenLatLon(lon, lat, r)},urn:ogc:def:crs:EPSG::4326`, lies: berlinAusJson, auskunft: 'Je Bohrung ist das Schichtprofil als Bild verlinkt, soweit der Dienst es führt.', quelle: 'Geoportal Berlin, Geologische Bohrdaten', lizenz: 'dl-de/zero-2-0' },
  '05': { land: 'Nordrhein-Westfalen', url: (lon, lat, r) => `https://ogc-api.nrw.de/brgnrw/v1/collections/Bohrungen/items?f=json&limit=300&bbox=${rahmen(lon, lat, r)}`, lies: nrwAusJson, auskunft: 'Schichtenverzeichnisse gibt der Geologische Dienst NRW über das Portal „Bohrungen in NRW“ heraus.', quelle: 'Geologischer Dienst NRW, Bohrungen in NRW (Datenbank Aufschlüsse und Bohrungen, DABO)', lizenz: 'dl-de/by-2-0' },
  12: { land: 'Brandenburg', url: (lon, lat, r) => ['bpk_m_sch', 'bpk_o_sch'].map((c) => `https://ogc-api.geobasis-bb.de/datasets/bpk/collections/${c}/items?f=json&limit=500&bbox=${rahmen(lon, lat, r)}`), lies: brandenburgAusJson, auskunft: 'Wo ein digitales Schichtenverzeichnis vorliegt, ist es als Profilbild verlinkt. Einen Zweck der Bohrung nennt der Dienst nicht.', quelle: 'Landesamt für Bergbau, Geologie und Rohstoffe Brandenburg (LBGR), Bohrpunktkarte Brandenburg', lizenz: 'dl-de/by-2-0' },
  '01': { land: 'Schleswig-Holstein', url: (lon, lat, r) => `https://umweltgeodienste.schleswig-holstein.de/WFS_UWAT?service=WFS&version=2.0.0&request=GetFeature&typeNames=app:bohrpunkte&count=${SH_HOECHSTENS}&srsName=urn:ogc:def:crs:EPSG::4326&BBOX=${rahmenLatLon(lon, lat, r)},urn:ogc:def:crs:EPSG::4326`, text: true, lies: (x) => shAusGml(x, SH_HOECHSTENS), auskunft: 'Der Zweck folgt dem Fachbereich des Bohrarchivs; das Schichtprofil ist je Bohrung verlinkt, soweit freigegeben.', quelle: 'Landesamt für Umwelt des Landes Schleswig-Holstein (LfU), Abteilung Geologie und Boden, Bohrungen in Schleswig-Holstein', lizenz: 'CC BY 4.0' },
  '07': { land: 'Rheinland-Pfalz', url: (lon, lat, r) => `https://mapserver.lgb-rlp.de/cgi-bin/mc_geoldg?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:Nachweisdaten&COUNT=${RP_HOECHSTENS}&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${rahmenLatLon(lon, lat, r)},urn:ogc:def:crs:EPSG::4326`, text: true, lies: (x) => rpAusGml(x, RP_HOECHSTENS), auskunft: 'Enthalten sind die Bohrungen, die seit dem Geologiedatengesetz (2020) beim Landesamt angezeigt wurden; ältere Bohrungen fehlen. Schichtdaten gibt das Landesamt für Geologie und Bergbau auf Anfrage heraus.', quelle: '©LGB-RLP, Nachweisdaten nach Geologiedatengesetz (GeolDG), https://www.lgb-rlp.de', lizenz: 'dl-de/by-2-0' },
  14: { land: 'Sachsen', url: (lon, lat, r) => `https://luis.sachsen.de/arcgis/rest/services/geologie/bohrungen/MapServer/0/query?f=json&geometry=${rahmen(lon, lat, r)}&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=IDENT,AKBEZ,ENDTEUFE,URL,LEGEND_SYMBOL&resultRecordCount=1000`, lies: sachsenAusJson, auskunft: 'Das Datenblatt je Bohrung ist verlinkt; weitere Fachdaten hängen laut Dienst von den Rechten der Dateneigentümer ab.', quelle: 'Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie (LfULG), Aufschlussdaten', lizenz: 'dl-de/by-2-0' },
};
export const OHNE = 'Für dieses Land sind keine offenen Bohrdaten eingebunden. Der bundesweite Datensatz der BGR (INSPIRE German Borehole Locations) enthält Hessen, das Saarland und Bremen nicht, und einen offenen Dienst des Landes wurde nicht gefunden.';
// Länder ohne eigenen offenen Dienst: Bohrpunkte aus dem INSPIRE-Datensatz der BGR, als Blöcke von 0,1 Grad in public/data/bohrungen/<Land>/
export const DATEI = { '02': 'Hamburg', '08': 'Baden-Württemberg', '09': 'Bayern', 13: 'Mecklenburg-Vorpommern', 15: 'Sachsen-Anhalt', 16: 'Thüringen' };
// Codeliste BoreholePurposeValue der GDI-DE
const GBL_ZWECK = { geotechnicalSurvey: 'Baugrund (geotechnische Untersuchung)', geothermalEnergy: 'Geothermie', hydrogeologicalSurvey: 'Hydrogeologie, Wasserwirtschaft', geologicalSurvey: 'Geologische Untersuchung', pedologicalSurvey: 'Bodenkundliche Untersuchung', explorationExploitationEnergyResources: 'Erkundung von Energierohstoffen', explorationExploitationRawMaterial: 'Rohstofferkundung und -gewinnung', geophysicalSurvey: 'Geophysikalische Untersuchung', explorationExploitationNonmetallicMineralDeposits: 'Erkundung von Steinen und Erden, Industriemineralen', explorationNaturalUndergroundStorage: 'Erkundung von Untergrundspeichern' };
const GBL = { quelle: 'Staatliche Geologische Dienste der Länder, bereitgestellt von der Bundesanstalt für Geowissenschaften und Rohstoffe (BGR): INSPIRE German Borehole Locations (GBL)', lizenz: 'GeoNutzV', auskunft: 'Die Lagen stammen aus dem bundesweiten INSPIRE-Datensatz der BGR, den die Geologischen Dienste der Länder unregelmäßig zuliefern (Stand siehe Feld stand); Jahr und Schichtdaten nennt er nicht. Schichtenverzeichnisse gibt der Geologische Dienst des Landes heraus.' };
async function asset(ctx, pfad) { const r = await datei(ctx, pfad); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); const s = await r.text(); return /^\s*[[{]/.test(s) ? JSON.parse(s) : null; }
export async function ausDatei(ctx, ls, lon, lat, radius) {
  const meta = await asset(ctx, '/data/bohrungen/meta.json'); if (!meta) throw new Error('Bohrpunkte fehlen');
  const B = meta.block_grad, [a, b, c, d] = rahmen(lon, lat, radius).split(',').map(Number), wege = [];
  for (let x = Math.floor(a / B); x <= Math.floor(c / B); x++) for (let y = Math.floor(b / B); y <= Math.floor(d / B); y++) wege.push(`/data/bohrungen/${ls}/${x}_${y}.json`);
  const liste = (await Promise.all(wege.map((w) => asset(ctx, w)))).flatMap((v) => v || []).filter((p) => p[0] >= a && p[0] <= c && p[1] >= b && p[1] <= d)
    .map(([x, y, tf, z]) => ({ lon: x, lat: y, kennung: null, tiefe_m: tf, jahr: null, zweck: z != null ? GBL_ZWECK[meta.zwecke[z]] || null : null, schichtdaten: null, verweis: null }));
  return { gesamt: liste.length, liste, stand: (meta.laender[ls] || {}).stand_datei || null };
}
export const HINWEIS = 'Stammdaten vorhandener Bohrungen aus der Datenbank des Landes: Lage, Tiefe, Jahr, Zweck. Nicht jede Bohrung ist gemeldet, alte Lagen sind ungenau. Eine Bohrung in der Nähe ersetzt keine Baugrunduntersuchung auf dem Grundstück.';

export async function bohrungenAm(ctx, lon, lat, radius = RADIUS_STANDARD_M, holen = fetch) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  const ls = ags.slice(0, 2), Q = L || (DATEI[ls] ? { land: DATEI[ls], ...GBL } : null);
  if (!Q) return { abgedeckt: false, grund: OHNE };
  const teile = L ? await Promise.all([].concat(L.url(lon, lat, radius)).map(async (u) => L.lies(await hole(holen, u, L.text), u))) : [await ausDatei(ctx, ls, lon, lat, radius)];
  const d = { gesamt: teile.every((x) => x.gesamt != null) ? teile.reduce((a, x) => a + x.gesamt, 0) : null, liste: teile.flatMap((x) => x.liste) }, rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const alle = d.liste.map((b) => ({ entfernung_m: Math.round(Math.hypot((b.lon - lon) * kx, (b.lat - lat) * ky)), ...b, lon: Math.round(b.lon * 1e5) / 1e5, lat: Math.round(b.lat * 1e5) / 1e5 })).filter((b) => b.entfernung_m <= radius).sort((a, b) => a.entfernung_m - b.entfernung_m);
  const tiefen = alle.map((b) => b.tiefe_m).filter((v) => v != null);
  return { abgedeckt: true, land: Q.land, radius_m: radius, anzahl: alle.length, unvollstaendig: d.gesamt == null || d.gesamt > d.liste.length, groesste_tiefe_m: tiefen.length ? Math.max(...tiefen) : null, bohrungen: alle.slice(0, HOECHSTENS), stand: L ? null : teile[0].stand, hinweis: HINWEIS + ' ' + Q.auskunft, quelle: typeof Q.quelle === 'function' ? Q.quelle() : Q.quelle, lizenz: Q.lizenz };
}
