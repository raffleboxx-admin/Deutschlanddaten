// Bodenkarte am Punkt: je Land der offene Kartendienst der Bodenkarte in großem Maßstab (Register LAENDER). Geprüft am 10. Dezember 2026.
// Nordrhein-Westfalen (BK50, mit Grundwasser, Staunässe, Versickerung, Verdichtung), Sachsen (BK50), Bayern (ÜBK25),
// Hessen (BFD50, ArcGIS-REST), Rheinland-Pfalz (BFD50), Berlin (Bodengesellschaften des Umweltatlas, WMS 1.3.0),
// seit 11. Dezember 2026 Niedersachsen (BK50 des LBEG mit mittleren Grundwasserständen und den Karten sulfatsaurer Böden, Feld sulfatsauer).
import { kreisAt, geduldig, wmsPunkt } from './core.js';
import { kreiseGeo } from './dateien.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
const gfi = (basis, ebene, format) => (lon, lat) => wmsPunkt(basis, ebene, lon, lat, { version: '1.1.1', format, d: 0.0002, anzahl: 1 });
const props = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return (j.features[0] || {}).properties || null; };
const M = (name, wert) => (wert ? { name, wert } : null);

// Schlüssel der BK50 Nordrhein-Westfalen. Die Texte stammen aus den Legenden des Dienstes; die Zuordnung der Schlüssel wurde am
// 10. Dezember 2026 an Stichproben über die Kartenfarbe belegt (Versickerung, Verdichtung, Staunässe 0, 2, 3) und über das Feld GW_TIEFE (Grundwasser).
export const NW_GRUNDWASSER = { 0: 'grundwasserfrei', 1: 'Grundwasser in 0 bis 4 dm Tiefe', 2: 'Grundwasser in 4 bis 8 dm Tiefe', 3: 'Grundwasser in 8 bis 13 dm Tiefe', 4: 'Grundwasser in 13 bis 20 dm Tiefe', 5: 'Grundwasser in über 20 dm Tiefe', 6: 'Grundwasser in über 20 dm Tiefe' };
export const NW_STAUNAESSE = { 0: 'ohne Staunässe', 1: 'sehr schwache Staunässe', 2: 'schwache Staunässe', 3: 'mittlere Staunässe', 4: 'starke Staunässe', 5: 'sehr starke Staunässe' };
export const NW_VERSICKERUNG = { sic_1: 'grundnass', sic_2: 'staunass', sic_4: 'ungeeignet', sic_6: 'bedingt geeignet', sic_8: 'geeignet' };
export const NW_VERDICHTUNG = { 5: 'gering', 6: 'mittel', 7: 'mittel', 8: 'hoch', 9: 'hoch', 10: 'sehr hoch', 12: 'extrem hoch' };
export function nrwAusJson(s) {
  const p = props(s); if (!p || !t(p.TYP_TEXT)) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  const jahr = Number(p.KJAHR) > 1900 ? String(p.KJAHR) : null;
  return { kartiert: true, bodeneinheit: t(p.EIN_TEXT) || t(p.TYP_TEXT), stand: jahr, merkmale: [
    M('Bodentyp', t(p.TYP_TEXT)), M('Bodenart der obersten Schicht', t(p.ART_TEXT)), M('Bodenart (Bodenkundliche Kartieranleitung)', t(p.SBDA_TXT)), M('Hauptbodenart nach Bodenschutzverordnung', t(p.BBODSCHV)),
    M('Grundwasser', NW_GRUNDWASSER[Number(p.GW_STUFE)]), M('Staunässe', /^S[WH]\d/.test(p.SW_CODE || '') ? NW_STAUNAESSE[Number(p.SW_STUFE)] : null),
    M('Eignung für Versickerung', NW_VERSICKERUNG[String(p.SIC || '').trim()]), M('Verdichtungsempfindlichkeit', NW_VERDICHTUNG[Number(p.VER_KLA)]), M('Kartierjahr', jahr)].filter(Boolean) };
}
export function sachsenAusJson(s) {
  const p = props(s); if (!p || !t(p.LEG_TXT) || /^nicht kartiert/i.test(t(p.LEG_TXT))) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  return { kartiert: true, bodeneinheit: t(p.LEG_TXT), stand: null, merkmale: [M('Leitbodenassoziation', t(p.LBA_TXT)), M('Substrat', t(p.SME_TXT)), M('Begleitböden', t(p.BEGLEITBOD))].filter(Boolean) };
}
export function bayernAusXml(s) {
  s = String(s || ''); if (!/FeatureInfoResponse/.test(s)) throw new Error('unerwartete Antwort');
  const m = s.match(/<FIELDS\b[^>]*>/), b = m && t((m[0].match(/\bBoden="([^"]*)"/) || [])[1]), j = m && t((m[0].match(/\bRedaktionsstand="([^"]*)"/) || [])[1]);
  if (!b) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  return { kartiert: true, bodeneinheit: b.replace(/^\S+:\s*/, ''), stand: j, merkmale: [M('Kartiereinheit', t((m[0].match(/\bKurzname="([^"]*)"/) || [])[1])), M('Redaktionsstand', j)].filter(Boolean) };
}
const LEER = { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
export function hessenAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.results)) throw new Error('unerwartete Antwort');
  const a = (j.results.find((r) => r.attributes && t(r.attributes.BODENEINHEIT) && r.attributes.BODENEINHEIT !== 'Null') || {}).attributes; if (!a) return LEER;
  const ohne = (v) => (t(v) && v !== 'Null' ? t(v).replace(/^[\d.]+\s+/, '') : null);
  return { kartiert: true, bodeneinheit: [t(a.BODENEINHEIT), ohne(a.SUBSTRAT)].filter(Boolean).join(' '), stand: null, merkmale: [M('Gruppe', ohne(a.GRUPPE)), M('Untergruppe', ohne(a.UNTERGRUPPE)), M('Lage im Gelände', ohne(a.MORPHOLOGIE))].filter(Boolean) };
}
export function rlpAusGml(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const f = (n) => t((s.match(new RegExp('<' + n + '>([^<]*)</' + n + '>')) || [])[1]); if (!f('EINHEIT')) return LEER;
  return { kartiert: true, bodeneinheit: f('EINHEIT'), stand: null, merkmale: [M('Hauptgruppe', (f('HAUPTGRUPPE') || '').replace(/^\d+\s*\|\s*/, '') || null), M('Gruppe', f('GRUPPE')), M('Untergruppe', f('UNTERGRUPPE'))].filter(Boolean) };
}
export function berlinAusJson(s) {
  const p = props(s), b = p && t(p['Bodengesellschaft (Bezeichnung)']); if (!b) return LEER;
  const last = t(p['Bodengesellschaft potentiell/real schadstoffbelastet (Bezeichnung)']), vs = Number(p['Versiegelungsgrad [%]']);
  return { kartiert: true, bodeneinheit: b, stand: '2020', merkmale: [M('Ausgangsmaterial', t(p['Ausgangsmaterial (Bezeichnung)'])), M('Nutzung und Entstehung', t(p['Nutzung/Genese (Bezeichnung)']) !== t(p['Ausgangsmaterial (Bezeichnung)']) ? t(p['Nutzung/Genese (Bezeichnung)']) : null),
    M('Hauptbodenart Oberboden (0 bis 10 cm)', t(p['Hauptbodenart Oberboden (0-10 cm) (Bezeichnung)'])), M('Hauptbodenart Unterboden (10 bis 100 cm)', t(p['Hauptbodenart Unterboden (10-100 cm) (Bezeichnung)'])),
    M('Vom Menschen geprägt', t(p['Bodengesellschaft anthropogen (Bezeichnung)'])), M('Einstufung „potenziell oder real schadstoffbelastet“ im Umweltatlas', last && !/^keine/i.test(last) ? last : null),
    M('Versiegelungsgrad der Fläche', Number.isFinite(vs) && p['Versiegelungsgrad [%]'] !== '' ? String(Math.round(vs)) + ' %' : null)].filter(Boolean) };
}
// Niedersachsen: Felder laut BK50-Erläuterungen Teil 4 (LBEG), MHGW/MNGW in dm unter Geländeoberfläche
const dm = (v) => (Number.isFinite(v) && v >= 0 ? String(Math.round(v) / 10).replace('.', ',') + ' m unter Gelände' : null);
export function niAusJson(s) {
  const p = props(s); if (!p) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  const typ = t(p.BOTYP_KLARTEXT), sonst = t(String(p.PSONST || '').replace(/\bMHGW\b/g, 'Mittlerer Grundwasserhochstand').replace(/\bMNGW\b/g, 'Mittlerer Grundwasserniedrigstand'));
  return { kartiert: !!typ, bodeneinheit: typ, stand: null, merkmale: typ || sonst ? [M('Bodentyp', typ), M('Mittlerer Grundwasserhochstand', dm(p.MHGW)), M('Mittlerer Grundwasserniedrigstand', dm(p.MNGW)), M('Hinweis der Karte', sonst)].filter(Boolean) : [] };
}
export function niSulfat(s, tiefe) {
  const p = props(s); if (!p || !t(p.INHALT)) return null;
  return { tiefe, klasse: t(p.SSB_KLASSE), inhalt: t(p.INHALT), beschreibung: t(p.KURZTEXT), erkundung: t(p.MASSNAHME) };
}
const NIBIS = 'https://nibis.lbeg.de/net3/public/ogc.ashx?PkgId=24';
const niUrl = (ebene) => (lon, lat) => gfi(NIBIS, ebene, 'application/geo%2Bjson')(lon, lat).replace('?SERVICE', '&SERVICE');
// Ingenieurgeologische Karten des LBEG (PkgId=25): Bodenklassen nach DIN 18300:2012-09 und setzungs- und hebungsempfindlicher Baugrund (ISHB50), eine Abfrage für vier Ebenen
const loes = (s) => t(String(s || '').replace(/oesbar/g, 'ösbar').replace(/iessend/g, 'ießend').replace(/^./, (c) => c.toLowerCase()));
const klasse = (n, txt) => (t(n) && loes(txt) ? 'Klasse ' + t(n) + ' (' + loes(txt) + ')' : null);
export function niIngAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const p = Object.assign({}, ...j.features.map((f) => f.properties || {}));
  return [M('Bodenklasse nach DIN 18300:2012 (alt), höchste in 0 bis 1 m', klasse(p.H_BOKLA_0M_1M, p.H_BOKLA_0M_1M_TEXT)), M('Bodenklasse nach DIN 18300:2012 (alt), höchste in 1 bis 2 m', klasse(p.H_BOKLA_1M_2M, p.H_BOKLA_1M_2M_TEXT)),
    M('Bodenklasse nach DIN 18300:2012 (alt), vorherrschend in 0 bis 2 m', klasse(p.V_BOKLA_0M_2M, p.V_BOKLA_0M_2M_TEXT)), M('Setzungs- und Hebungsempfindlichkeit bis 2 m', t(p.ISHB50_LEGENDE) && (t(p.ISHB50_LEGENDE).replace(/\buns\b/, 'und') + (t(p.ISHB50_BESCHREIBUNG) ? ': ' + t(p.ISHB50_BESCHREIBUNG) : '')))].filter(Boolean);
}
const NI_ING = ['L366', 'L368', 'L527', 'L817'];
const niIngUrl = (lon, lat) => gfi('https://nibis.lbeg.de/net3/public/ogc.ashx?PkgId=25', NI_ING.join(','), 'application/geo%2Bjson')(lon, lat).replace('?SERVICE', '&SERVICE').replace('FEATURE_COUNT=1', 'FEATURE_COUNT=10');
async function niHole(holen, lon, lat) {
  const [bk, ...sf] = await Promise.allSettled([text(holen, niUrl('L816')(lon, lat)), text(holen, niUrl('L476')(lon, lat)), text(holen, niUrl('L477')(lon, lat)), text(holen, niIngUrl(lon, lat))]);
  const ing = sf.pop();
  if (bk.status !== 'fulfilled') throw bk.reason;
  const d = niAusJson(bk.value), ausgefallen = [];
  d.sulfatsauer = sf.map((x, i) => { const tf = i ? 'unterhalb von 2 m' : '0 bis 2 m'; if (x.status !== 'fulfilled') { ausgefallen.push('Sulfatsaure Böden ' + tf); return null; } return niSulfat(x.value, tf); }).filter(Boolean);
  if (ing.status === 'fulfilled') { try { d.merkmale.push(...niIngAusJson(ing.value)); } catch (e) { ausgefallen.push('Ingenieurgeologische Karten'); } } else ausgefallen.push('Ingenieurgeologische Karten');
  d.ausgefallen = ausgefallen;
  return d;
}
const d3 = 0.0003;
// Baden-Württemberg: BK50 des LGRB (GeoLa, dl-de/by-2-0 laut Metadaten). Der Dienst antwortet erst ab Bildpunkten von etwa 3 m (ScaleHint), deshalb ein Ausschnitt von 0,004 Grad.
// Übernommen werden Legendentext und Kartiereinheit mit dem Verweis auf deren Beschreibung; die Klassenwerte der Auswertungskarten (Durchlässigkeit, Grabbarkeit) nennt der Dienst nur als Zahl ohne Legende und bleiben weg.
export function bwAusGml(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const f = s.match(/<geola_bod_ke_feature>([\s\S]*?)<\/geola_bod_ke_feature>/), feld = (n) => f && t((f[1].match(new RegExp('<' + n + '>([^<]*)<')) || [])[1]);
  const leg = feld('Legendentext'), ke = feld('Kartiereinheit'), link = feld('Link');
  if (!leg || /^(Siedlung|Gewässer|Abbaufläche|nicht kartiert)/i.test(leg)) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null, ...(leg ? { flaeche: leg } : {}) };
  return { kartiert: true, bodeneinheit: leg, stand: null, merkmale: [M('Kartiereinheit', ke)].filter(Boolean), verweis: /^https:\/\/media\.lgrb-bw\.de\//.test(link || '') ? link : null };
}
export const LAENDER = {
  '08': { land: 'Baden-Württemberg', url: (lon, lat) => wmsPunkt('https://services.lgrb-bw.de/ms/lgrb_geola_bod', 'geola_bod_ke', lon, lat, { version: '1.1.1', format: encodeURIComponent('application/vnd.ogc.gml'), d: 0.002, anzahl: 1 }), lies: bwAusGml, massstab: '1:50.000', quelle: 'Datenquelle: Regierungspräsidium Freiburg - LGRB, Bodenkarte 1:50.000 (GeoLa BK50)', lizenz: 'dl-de/by-2-0' },
  '03': { land: 'Niedersachsen', hole: niHole, massstab: '1:50.000', quelle: () => `NIBIS® Kartenserver (${new Date().getFullYear()}): Bodenkarte von Niedersachsen 1:50.000 (BK50) und Sulfatsaure Böden in niedersächsischen Küstengebieten – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover`, lizenz: 'CC BY 4.0' },
  '06': { land: 'Hessen', url: (lon, lat) => `https://geodienste-umwelt.hessen.de/arcgis/rest/services/inspire/boden/MapServer/identify?f=json&geometry=${lon.toFixed(5)},${lat.toFixed(5)}&geometryType=esriGeometryPoint&sr=4326&layers=all:4,5&tolerance=1&mapExtent=${(lon - d3).toFixed(5)},${(lat - d3).toFixed(5)},${(lon + d3).toFixed(5)},${(lat + d3).toFixed(5)}&imageDisplay=101,101,96&returnGeometry=false`, lies: hessenAusJson, massstab: '1:50.000', quelle: 'Darstellung auf der Grundlage von Daten des Hessischen Landesamtes für Naturschutz, Umwelt und Geologie (HLNUG), Bodenflächendaten 1:50.000', lizenz: 'CC BY 4.0' },
  '07': { land: 'Rheinland-Pfalz', url: gfi('https://mapserver.lgb-rlp.de/cgi-bin/in_bfd50', 'BODENHAUPTGRUPPE', 'application/vnd.ogc.gml'), lies: rlpAusGml, massstab: '1:50.000', quelle: () => `©LGB-RLP (${new Date().getFullYear()}), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet], Bodenflächendaten 1:50.000`, lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', url: (lon, lat) => `https://gdi.berlin.de/services/wms/ua_bodengesellschaften_2020?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d3).toFixed(5)},${(lon - d3).toFixed(5)},${(lat + d3).toFixed(5)},${(lon + d3).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=1&LAYERS=bodengesellschaften2020&QUERY_LAYERS=bodengesellschaften2020&INFO_FORMAT=application/json`, lies: berlinAusJson, massstab: 'Blockkarte des Umweltatlas', quelle: 'Geoportal Berlin, Umweltatlas: Bodengesellschaften 2020', lizenz: 'dl-de/zero-2-0' },
  '05': { land: 'Nordrhein-Westfalen', url: gfi('https://www.wms.nrw.de/gd/bk050', 'Bodentyp', 'application/geo%2Bjson'), lies: nrwAusJson, massstab: '1:50.000', quelle: 'Geologischer Dienst NRW, IS BK50 Bodenkarte von Nordrhein-Westfalen 1:50.000', lizenz: 'dl-de/by-2-0' },
  '09': { land: 'Bayern', url: gfi('https://www.lfu.bayern.de/gdi/wms/boden/uebk25', 'kartiereinheiten_uebk25', 'text/xml'), lies: bayernAusXml, massstab: '1:25.000', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de (Übersichtsbodenkarte 1:25.000)', lizenz: 'CC BY 4.0' },
  14: { land: 'Sachsen', url: gfi('https://luis.sachsen.de/arcgis/services/boden/bk50/MapServer/WMSServer', '1', 'application/geo%2Bjson'), lies: sachsenAusJson, massstab: '1:50.000', quelle: 'Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie (LfULG), Bodenkarte 1:50.000', lizenz: 'dl-de/by-2-0' },
};
export const OHNE = 'Für dieses Land ist keine offene Bodenkarte in großem Maßstab eingebunden; die bundesweite Übersicht 1:200.000 steht im Standort-Check. Geprüft: Brandenburg (die Bodengeologische Karte 1:50.000 antwortete an acht Punkten ohne Wert).';
export const HINWEIS = 'Bodenkarte aus der Kartierung des Landes; sie beschreibt die oberen rund zwei Meter und gilt für die Fläche der Kartiereinheit, nicht für das einzelne Grundstück. In bebauten Gebieten ist der Boden oft verändert oder gar nicht kartiert. Kein Ersatz für Baugrundgutachten und Versickerungsversuch.';

export async function bodenAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = L.hole ? await L.hole(holen, lon, lat) : L.lies(await text(holen, L.url(lon, lat)));
  return { abgedeckt: true, land: L.land, ...d, massstab: L.massstab, hinweis: HINWEIS, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
