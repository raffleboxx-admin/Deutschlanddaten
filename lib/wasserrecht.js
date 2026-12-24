// Wasserschutzgebiete mit Schutzzone und festgesetzte Überschwemmungsgebiete am Punkt aus den Diensten der Länder (Register LAENDER).
// Geprüft am 11. Dezember 2026. Der bundesweite Block wasserschutz in v1/standort nennt keine Zone; hier steht sie, wo das Land sie führt.
import { kreisAt, geduldig, inPolygon, wmsPunkt, NK, nkAngabe, gfiXml } from './core.js';
import { kreiseGeo, datei, bloeckeImUmkreis } from './dateien.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v && v !== 'Null' ? v : null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
const d3 = 0.0003, f5 = (v) => v.toFixed(5);
const rahmen = (lon, lat, d = d3) => [lon - d, lat - d, lon + d, lat + d].map(f5).join(',');
const wms111 = (basis, ebene, format) => (lon, lat) => wmsPunkt(basis, ebene, lon, lat, { version: '1.1.1', format });
const arc = (basis, ebenen) => (lon, lat) => `${basis}/identify?f=json&geometry=${f5(lon)},${f5(lat)}&geometryType=esriGeometryPoint&sr=4326&layers=all:${ebenen}&tolerance=1&mapExtent=${rahmen(lon, lat)}&imageDisplay=101,101,96&returnGeometry=false`;
const hhApi = (satz, sammlung) => (lon, lat) => `https://api.hamburg.de/datasets/v1/${satz}/collections/${sammlung}/items?f=json&limit=10&bbox=${rahmen(lon, lat, 0.00003)}`;
const merkmale = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.properties || {}); };
const treffer = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.results)) throw new Error('unerwartete Antwort'); return j.results; };
const felder = (s) => { s = String(s || ''); if (!/FeatureInfoResponse/.test(s)) throw new Error('unerwartete Antwort'); return [...s.matchAll(/<FIELDS\b([^>]*)>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/([^\s="]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]))); };
const zone = (s) => { const v = t(s); return v ? v.replace(/^(geplante\s+)?Schutzzone\s+/i, '').replace(/^Zone\s+/i, '') : null; };
const WSG = 'Wasserschutzgebiet', HQS = 'Heilquellenschutzgebiet', UESG = 'Überschwemmungsgebiet';
const G = (art, name, o = {}) => ({ art, name: t(name), zone: o.zone || null, status: t(o.status), verordnung: t(o.verordnung), datum: t(o.datum), verweis: link(o.verweis) });
const einmal = (l) => l.filter((g, i) => l.findIndex((x) => x.art === g.art && x.name === g.name && x.zone === g.zone) === i);

// Bremen (geodienste.bremen.de, CC BY ohne Versionsangabe): Zonen uneinheitlich geschrieben („III a“, „IIIa“, „Zone IIIa“); Verordnung steht in Bemerkung („VO vom 30.03.2023“).
// Hochwassergefährdete Gebiete an der Tideweser sind keine festgesetzten Überschwemmungsgebiete und zählen nicht für in_ueberschwemmungsgebiet.
const HB_ZONE = (z) => { const v = zone(z); return v ? v.replace(/^([IV]+)\s*([ab])$/i, (m, a, b) => a.toUpperCase() + ' ' + b.toLowerCase()) : null; };
export const bremenWsg = (s) => einmal(gfiXml(s).filter((a) => t(a.Schutzgebiet)).map((a) => G(WSG, a.Schutzgebiet + (t(a.Wasserwerk) ? ' (Wasserwerk ' + t(a.Wasserwerk) + ')' : ''), { zone: HB_ZONE(a.Schutzzone), verordnung: a.Bemerkung })));
export const HB_HWG = 'Hochwassergefährdetes Gebiet';
export const bremenUesg = (s) => gfiXml(s).filter((a) => t(a.gewaesser)).map((a) => G(/HOCHWASSERGEFAEHRDET/i.test(a._ebene) ? HB_HWG : UESG, a.gewaesser, { status: /HOCHWASSERGEFAEHRDET/i.test(a._ebene) ? t(a.art) : /SONDERFLAECHEN/i.test(a._ebene) ? 'Sonderfläche' : 'festgesetzt', verordnung: t(a.verordnung) ? 'Verordnung vom ' + t(a.verordnung) : null, verweis: a.link }));
// der WMS liefert die Felder unter ihren Anzeigenamen (der WFS desselben Datensatzes unter Kurznamen)
export const berlinWsg = (s) => merkmale(s).filter((p) => t(p.Wasserwerk)).map((p) => G(WSG, 'Wasserwerk ' + t(p.Wasserwerk), { zone: zone(p.Schutzzone), verordnung: [t(p.Verordnung), t(p['Gesetz- und Verordnungsblatt'])].filter(Boolean).join(', '), datum: p.Erlass, verweis: p['Link zur Verordnung'] }));
export const hamburgWsg = (s) => merkmale(s).filter((p) => t(p.gebietsname)).map((p) => G(WSG, p.gebietsname, { zone: zone(p.schutzzone), status: /geplant/i.test(p.schutzzone || '') || /noch nicht/i.test(p.rechtsgrundlage || '') ? 'geplant, noch nicht ausgewiesen' : 'ausgewiesen', verordnung: p.rechtsgrundlage, datum: /^\d/.test(p.ausweisung || '') ? p.ausweisung : null, verweis: p.info }));
export const hamburgUesg = (s) => merkmale(s).filter((p) => t(p.name)).map((p) => G(UESG, p.name, { status: p.status, datum: p.verordnung, verweis: p.info }));
export const sachsenWsg = (s) => einmal(treffer(s).map((r) => { const a = r.attributes || {}; return G(r.layerId === 3 ? HQS : WSG, a.NAME, { zone: zone(a.ZONE), status: a.STATUS, verordnung: a.RECHT, verweis: a.RECHT_URL }); }).filter((g) => g.name));
export const sachsenUesg = (s) => treffer(s).map((r) => { const a = r.attributes || {}; return G(UESG, a.Name, { status: a.Status, verordnung: a.Art_des_UEG, datum: a['Rechtswirksamkeit ab'] }); }).filter((g) => g.name);
export const hessenWsg = (s) => einmal(treffer(s).map((r) => { const a = r.attributes || {}; return G(/Heilquell/i.test(a.WSG_ART || '') ? HQS : WSG, a.WSG_KURZNAME, { zone: zone(a.ZONE), status: a.STATUS_RPU, verordnung: t(a.STAATSANZEIGER) ? 'Staatsanzeiger ' + t(a.STAATSANZEIGER) : null, datum: a.VERORDNUNGDATUM }); }).filter((g) => g.name));
export const hessenUesg = (s) => treffer(s).map((r) => { const a = r.attributes || {}; return G(UESG, a.NAME, { status: a.STATUS }); }).filter((g) => g.name);
export const bayernWsg = (s) => felder(s).filter((a) => t(a.Gebietsname)).map((a) => G(WSG, a.Gebietsname, { status: a.Status, verordnung: a.Rechtsgrundlage, datum: a.Festsetzungsdatum }));
// Wassertiefen der Hochwassergefahrenkarten (LfU): je Szenario eine Klasse; „nicht ermittelt“ bleibt als Wortlaut stehen
const BY_SZ = { wt_hqhaeufig: 'häufiges Hochwasser', wt_hq100: 'hundertjährliches Hochwasser', wt_hqextrem: 'Extremhochwasser' };
// an einer Klassengrenze nennt der Dienst zwei Klassen desselben Szenarios: zu einer Zeile zusammenfassen
const grenze = (aus, x) => { const v = aus.find((y) => y.szenario === x.szenario && y.gewaesser === x.gewaesser); if (!v) aus.push({ ...x }); else if (!v.tiefe.split(' / ').includes(x.tiefe)) { v.tiefe += ' / ' + x.tiefe; v.klassengrenze = true; } return aus; };
export function bayernTiefen(s) { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => { const p = f.properties || {}, sz = BY_SZ[f.layerName]; return sz && t(p['Überflutungstiefe']) ? { szenario: sz + (t(p['Jährlichkeit']) ? ' (' + t(p['Jährlichkeit']) + ')' : ''), tiefe: t(p['Überflutungstiefe']), gewaesser: t(p['Gewässername']), ermittelt: t(p.Ermittlungsdatum) } : null; }).filter(Boolean)
    .reduce(grenze, []); }
// Rheinland-Pfalz (HWGK, GeoServer): Rasterwert GRAY_INDEX ist die Tiefe in Zentimetern (an Stichproben gegen die Legende des Dienstes geprüft); 32767 und 65535 heißen „kein Wert“
const RP_SZ = { HQ10_akt_Land_utm32: 'häufiges Hochwasser (HQ10)', HQ100_akt_Land_utm32: 'hundertjährliches Hochwasser (HQ100)', HQext_akt_Land_utm32: 'Extremhochwasser' };
export const rpKlasse = (cm) => (cm <= 50 ? 'bis 0,5 m' : cm <= 100 ? '0,5 bis 1 m' : cm <= 200 ? '1 bis 2 m' : cm <= 300 ? '2 bis 3 m' : cm <= 400 ? '3 bis 4 m' : 'über 4 m');
export function rpTiefen(s) { s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  return [...s.matchAll(/<HWGK:(\w+)[^>]*>\s*<HWGK:GRAY_INDEX>([^<]+)</g)].map((m) => { const v = Number(m[2]); return RP_SZ[m[1]] && Number.isFinite(v) && v >= 0 && v < 32767 ? { szenario: RP_SZ[m[1]], tiefe: rpKlasse(v), gewaesser: null, ermittelt: null } : null; }).filter(Boolean)
    .sort((a, b) => Object.values(RP_SZ).indexOf(a.szenario) - Object.values(RP_SZ).indexOf(b.szenario)); }
// Saarland (ArcGIS-WMS): Klasse als Text, etwa „0 - 0,5 m“; kein häufiges Hochwasser
const SL_SZ = { Wassertiefe_HQ_100: 'hundertjährliches Hochwasser (HQ100)', Wassertiefe_HQ_Extrem: 'Extremhochwasser' };
export const slKlasse = (s) => s.replace(/\s*-\s*/, ' bis ').replace(/^(>|mehr als)\s*/i, 'über ').replace(/(\d)\s*m$/, '$1 m');
export function slTiefen(s) { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => { const p = f.properties || {}, sz = SL_SZ[f.layerName], ti = t(p.TIEFE); return sz && ti ? { szenario: sz, tiefe: slKlasse(ti), gewaesser: t(p.GEWAESSER), ermittelt: /^\d{4}$/.test(t(p.JAHR) || '') ? t(p.JAHR) : null } : null; }).filter(Boolean)
    .sort((a, b) => Object.values(SL_SZ).indexOf(a.szenario) - Object.values(SL_SZ).indexOf(b.szenario)).reduce(grenze, []); }
export const bayernUesg = (s) => felder(s).filter((a) => t(a['Gewässername'])).map((a) => G(UESG, a['Gewässername'], { status: a.Status, datum: a.DatumderFestsetzung, verweis: a.Amtsblatt1 }));
// Niedersachsen: ArcGIS-REST; Wasserschutzgebiete mit Anzeigenamen als Feldnamen, Überschwemmungsgebiete mit Kurznamen in Groß- oder Kleinschreibung
export const niedersachsenWsg = (s) => einmal(treffer(s).map((r) => { const a = r.attributes || {}; return G(/Heilquell/i.test(a.Funktion || r.layerName || '') ? HQS : WSG, a.Gebietsname, { zone: zone(a.Schutzzone), status: a.Zustand, verordnung: a.Rechtsquelle, datum: a['Gültig ab'], verweis: a['RQ Fundstelle'] }); }).filter((g) => g.name));
export const niedersachsenUesg = (s) => einmal(treffer(s).map((r) => { const a = Object.fromEntries(Object.entries(r.attributes || {}).map(([k, v]) => [k.toUpperCase(), v])); return G(UESG, a.UESG_GN, { status: r.layerId === 39 ? 'vorläufig gesichert' : 'festgesetzt (Verordnungsfläche)', verordnung: a.RQ, datum: /^\d\d\.\d\d\.\d{4}$/.test(a.VON_DATUM || '') ? a.VON_DATUM : null }); }).filter((g) => g.name));
// Schleswig-Holstein: der WFS liefert ganze Flächen, die Lage des Punkts wird hier geprüft
const inGeo = (g, x, y) => { const P = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return P.some((p) => inPolygon(p, x, y)); };
export const shWsg = (s, lon, lat) => { const j = JSON.parse(s); if (!j || j.type !== 'FeatureCollection') throw new Error('unerwartete Antwort'); return einmal((j.features || []).filter((f) => inGeo(f.geometry, lon, lat)).map((f) => { const p = f.properties || {}; return G(WSG, p.wsg_name, { zone: zone(p.wsg_zone), status: p.gebstatus, datum: p.vo_dat, verweis: p.url }); }).filter((g) => g.name)); };
export const brandenburgWsg = (s) => einmal(felder(s).filter((a) => t(a.KLARNAME)).map((a) => G(WSG, a.KLARNAME, { zone: zone(a.SCHUTZZONE), status: 'festgesetzt', verordnung: a.FUNDSTELLE, datum: a.WSG_VOM, verweis: a.VO_TEXT })));
// Nordrhein-Westfalen (LANUV-WMS, Ebenen 1 bis 4: Heilquellen geplant/festgesetzt, Trinkwasser geplant/festgesetzt); Status F = festgesetzt
const NRW_EB = { 'Heilquellen geplant': [HQS, 'geplant'], 'Heilquellen fest': [HQS, 'festgesetzt'], 'Trinkwasser geplant': [WSG, 'geplant'], 'Trinkwasser festgesetzt': [WSG, 'festgesetzt'] };
export const nrwWsg = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return einmal(j.features.map((f) => { const p = f.properties || {}, e = NRW_EB[t(f.layerName)] || [/Heil/i.test(f.layerName || '') ? HQS : WSG, null]; return G(e[0], p.name, { zone: zone(p.zone_roemisch) || zone(p.zone_), status: e[1] || (p.status === 'F' ? 'festgesetzt' : t(p.status)), datum: p.datum_verordnung }); }).filter((g) => g.name)); };
// Thüringen (geoproxy, GML der GetFeatureInfo): Wasser- und Heilquellenschutzgebiete mit Zone; Überschwemmungsgebiete mit Status-Kürzel
const gmlTeile = (s, typ) => { s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort'); return [...s.matchAll(new RegExp('<(\\w+):(' + typ + ')\\b[^>]*>([\\s\\S]*?)</\\1:\\2>', 'g'))].map((m) => ({ typ: m[2], f: Object.fromEntries([...m[3].matchAll(/<\w+:([^\s>]+)>([^<]*)</g)].map((x) => [x[1], x[2]])) })); };
const TH_UESG = { RVO: 'festgesetzt (Rechtsverordnung)', VS: 'vorläufig gesichert' };
export const thueringenWsg = (s) => einmal(gmlTeile(s, 'wsg_hqsg').map(({ f }) => G(/HQSG|Heil/i.test(f.WSG_HQSG || '') ? HQS : WSG, f.Name, { zone: zone(f.Zone), status: f.Rechtsstatus, datum: f.Stand ? 'Stand ' + f.Stand : null, verweis: f.URL })).filter((g) => g.name));
export const thueringenUesg = (s) => einmal(gmlTeile(s, 'uesg').map(({ f }) => G(UESG, [t(f.Gewaesser), t(f.Gewaesserabschnitt_von)].filter(Boolean).join(' '), { status: TH_UESG[t(f.Status)] || (t(f.Status) ? 'Status „' + t(f.Status) + '“ laut Dienst' : null), verordnung: f.Bemerkung_zum_Erlass, datum: /^\d{4}-\d\d-\d\d$/.test(t(f.Datum_des_Erlasses) || '') ? f.Datum_des_Erlasses : null })).filter((g) => g.name));
// Saarland (ArcGIS-WMS, GeoJSON): festgesetzte und geplante Wasserschutzgebiete, festgesetzte Überschwemmungsgebiete
export const saarlandWsg = (s) => einmal(merkmale(s).map((p) => p).filter((p) => t(p.NAME)).map((p) => G(/H/.test(p.SCHUTZ_TYP || '') ? HQS : WSG, p.NAME, { zone: zone(p.SCHUTZZONE), status: /geplant/i.test(p.__ebene || '') ? 'geplant' : 'festgesetzt', verordnung: p.RECHTSGRUNDLAGE, datum: p.VERORDNUNG, verweis: p.URL })));
const slMitEbene = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return JSON.stringify({ features: j.features.map((f) => ({ properties: { ...(f.properties || {}), __ebene: f.layerName } })) }); };
export const saarlandWasser = (s) => { const x = slMitEbene(s), alle = merkmale(x); return [...saarlandWsg(JSON.stringify({ features: alle.filter((p) => /WSG/.test(p.__ebene || '')).map((p) => ({ properties: p })) })), ...alle.filter((p) => /Ueberschwemmung/.test(p.__ebene || '') && t(p.GEWAESSER)).map((p) => G(UESG, p.GEWAESSER, { status: 'festgesetzt', verordnung: p.RECHTSGR }))]; };
// Rheinland-Pfalz (GeoServer-WMS, GML): Trinkwasser- und Heilquellenschutzgebiete nach Rechtsverordnung, im Verfahren und fachlich abgegrenzt
const RP_ST = { rvo: 'festgesetzt (Rechtsverordnung)', verfahren: 'im Verfahren', abgegrenzt: 'fachlich abgegrenzt, nicht festgesetzt' };
export const rpWsg = (s) => einmal(gmlTeile(s, '(?:twsg|hqsg)_\\w+').map(({ typ, f }) => G(/^h/.test(typ) ? HQS : WSG, f.WSG_BEZ, { zone: zone(f.SCHUTZZONE_BEZ), status: RP_ST[typ.split('_')[1]] || t(f.GEOMSTATUS_BEZ) })).filter((g) => g.name));
export const nrwUesg = (s) => merkmale(s).filter((p) => t(p.name)).map((p) => G(UESG, p.name, { status: 'festgesetzt', datum: p.datum }));

const be13 = (lon, lat) => wmsPunkt('https://gdi.berlin.de/services/wms/wsg', 'wsg', lon, lat, { anzahl: 5 });
const wms130 = (basis, ebene, format) => (lon, lat) => wmsPunkt(basis, ebene, lon, lat, { format });
const shWfs = (lon, lat) => `https://umweltgeodienste.schleswig-holstein.de/WFS_UWAT?service=wfs&version=2.0.0&request=GetFeature&typeNames=app:wsg_zonen&outputFormat=application/geo%2Bjson&srsName=EPSG:4326&bbox=${[lat - 0.00003, lon - 0.00003, lat + 0.00003, lon + 0.00003].map(f5).join(',')},urn:ogc:def:crs:EPSG::4326`;
const NI = 'https://www.umweltkarten-niedersachsen.de/arcgis/rest/services/';
const SN = 'https://luis.sachsen.de/arcgis/rest/services/wasser/', HE = 'https://geodienste-umwelt.hessen.de/arcgis/rest/services/inspire/', BY = 'https://www.lfu.bayern.de/gdi/wms/wasser/';
// teile: wsg = Wasserschutzgebiete, uesg = festgesetzte Überschwemmungsgebiete; fehlt ein Teil, prüft die Schnittstelle ihn in diesem Land nicht
// Bayern: zuständiges Wasserwirtschaftsamt am Punkt aus dem Verwaltungsatlas (StMUV, CC BY 4.0 laut Capabilities, geprüft am 24. Dezember 2026).
// Abfrage als text/plain, weil GML und WFS die ganze Amtsfläche mitschicken (rund 200 bis 800 KB); E-Mail und Telefon werden nicht übernommen.
export function bayernWwaAusText(s) {
  s = String(s || ''); if (!/WasserwirtschaftsaemterFlaeche:/.test(s)) return null;
  const f = (n) => { const m = s.match(new RegExp('^\\s*' + n + ': (.*)$', 'm')); return m && m[1].trim() ? m[1].trim() : null; };
  if (!f('bezeichnung')) return null;
  return { art: 'Wasserwirtschaftsamt', name: f('bezeichnung'), anschrift: [f('anschriftStrasse'), [f('anschriftPlz'), f('anschriftOrt')].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null,
    homepage: f('homepage'), bayernportal: f('bayernPortalUrl'), stand: f('stand'),
    aufgabe: 'Technische Fachbehörde für Wasser in Bayern, unter anderem für Wasserschutz- und Überschwemmungsgebiete, Gewässer und Grundwasser; die wasserrechtliche Erlaubnis erteilt in der Regel das Landratsamt oder die kreisfreie Stadt.',
    quelle: 'Datenquellen: Bayerische Vermessungsverwaltung – www.geodaten.bayern.de und Bayerisches Staatsministerium für Umwelt und Verbraucherschutz (Verwaltungsatlas, Wasserwirtschaftsämter)', lizenz: 'CC BY 4.0' };
}
const BY_WWA = (lon, lat) => wmsPunkt('https://gdiserv.bayern.de/srv1970/services/verwaltungsatlas_stmuv_view-wms', 'WasserwirtschaftsaemterFlaeche', lon, lat, { format: 'text/plain', anzahl: 1 });
export const LAENDER = {
  '01': { land: 'Schleswig-Holstein', teile: { wsg: [shWfs, shWsg] }, zone: true, quelle: 'Land Schleswig-Holstein, Landesamt für Umwelt: Trinkwasserschutzgebiete', lizenz: 'CC BY 4.0', uesg_bfg: true, luecke: 'Geplante Wasserschutzgebiete sind für Schleswig-Holstein nicht eingebunden; Überschwemmungsgebiete hat das Land dem Bund nur sechs gemeldet.' },
  '04': { land: 'Bremen', teile: { wsg: [wms111('https://geodienste.bremen.de/wms_wasserschutzgebiete', 'Wasserschutzgebiete', 'text/xml'), bremenWsg], uesg: [wms111('https://geodienste.bremen.de/wms_ueberschwemmungsgebiete', 'ueberschwemmungsgebiete_im_land_bremen,sonderflaechen_im_land_bremen,hochwassergefaehrdete_gebiete_im_land_bremen', 'text/xml'), bremenUesg] }, zone: true, quelle: 'Freie Hansestadt Bremen, Die Senatorin für Umwelt, Klima und Wissenschaft: Wasserschutzgebiete und Überschwemmungsgebiete Land Bremen (dazu hochwassergefährdete Gebiete an der Tideweser)', lizenz: 'CC BY (ohne Versionsangabe)' },
  '02': { land: 'Hamburg', teile: { wsg: [hhApi('wasserschutzgebiete', 'wasserschutzgebiete'), hamburgWsg], uesg: [hhApi('uesg', 'ueberschwemmungsgebiete'), hamburgUesg] }, zone: true, quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Wasserschutzgebiete, Überschwemmungsgebiete', lizenz: 'dl-de/by-2-0' },
  '03': { land: 'Niedersachsen', teile: { wsg: [arc(NI + 'Hydro_wms/MapServer', '5,7'), niedersachsenWsg], uesg: [arc(NI + 'HWSchutz_wms/MapServer', '39,40'), niedersachsenUesg] }, zone: true, quelle: 'Niedersächsischer Landesbetrieb für Wasserwirtschaft, Küsten- und Naturschutz (NLWKN): Trinkwasser- und Heilquellenschutzgebiete, Überschwemmungsgebiete', lizenz: 'dl-de/by-2-0', vorlaeufig: true },
  '05': { land: 'Nordrhein-Westfalen', teile: { uesg: [wms111('https://www.wms.nrw.de/umwelt/wasser/uesg', '6', 'application/geo%2Bjson'), nrwUesg], wsg: [wms111('https://www.wms.nrw.de/umwelt/wasser/wsg', '1,2,3,4', 'application/geo%2Bjson'), nrwWsg] }, zone: true, quelle: 'Land NRW, Landesamt für Natur, Umwelt und Verbraucherschutz: Festgesetzte Überschwemmungsgebiete', lizenz: 'dl-de/by-2-0',
    // Wasserschutzgebiete: Klasse „nur nicht kommerziell“ (AccessConstraints des Dienstes, abgerufen am 13. Dezember 2026)
    nk: { teile: ['wsg'], quelle: 'Land NRW, Landesamt für Natur, Umwelt und Verbraucherschutz (LANUV): Wasserschutzgebiete NRW (Trinkwasser und Heilquellen, festgesetzt und geplant)', lizenz: 'Nutzungsbedingungen des LANUV (kein offenes Lizenzmodell)',
      bedingung: 'Die Nutzung der Daten zum Zweck der Erzielung eines wirtschaftlichen Gewinns ist kostenpflichtig und nur mit Genehmigung des Herausgebers gestattet. Alle übrigen Verwendungen dieser Daten sind kostenfrei. (LANUV)' } },
  '06': { land: 'Hessen', teile: { wsg: [arc(HE + 'bewirtschaftungsgebiete/MapServer', '1'), hessenWsg], uesg: [arc(HE + 'gebiete_naturbedingter_risiken/MapServer', '3'), hessenUesg] }, zone: true, quelle: 'Darstellung auf der Grundlage von Daten des Hessischen Landesamtes für Naturschutz, Umwelt und Geologie (HLNUG): Trinkwasser- und Heilquellenschutzgebiete, Überschwemmungsgebiete nach Hessischem Wassergesetz', lizenz: 'CC BY 4.0' },
  '07': { land: 'Rheinland-Pfalz', teile: { wsg: [wms111('https://geodienste-wasser.rlp-umwelt.de/maps/wsg/wms', 'twsg_rvo,twsg_verfahren,twsg_abgegrenzt,hqsg_rvo,hqsg_verfahren,hqsg_abgegrenzt', 'text/xml'), rpWsg], tiefen: [wms111('https://geodienste-wasser.rlp-umwelt.de/maps/HWGK/wms', 'HQ10_akt_Land_utm32,HQ100_akt_Land_utm32,HQext_akt_Land_utm32', 'application/vnd.ogc.gml'), rpTiefen] }, zone: true, quelle: 'Land Rheinland-Pfalz, Wasserwirtschaftsverwaltung (MLWUF): Wasser- und Heilquellenschutzgebiete; Hochwassergefahrenkarten, Wassertiefen, Datenstand 12-2025', lizenz: 'CC BY 4.0',
    luecke: 'Festgesetzte Überschwemmungsgebiete sind für Rheinland-Pfalz nicht eingebunden.' },
  '09': { land: 'Bayern', amt: [BY_WWA, bayernWwaAusText], teile: { wsg: [wms111(BY + 'wsg', 'twsg', 'text/xml'), bayernWsg], uesg: [wms111(BY + 'ueberschwemmungsgebiete', 'festsetzung', 'text/xml'), bayernUesg], tiefen: [wms111(BY + 'wassertiefen', 'wt_hqhaeufig,wt_hq100,wt_hqextrem', 'application/geojson'), bayernTiefen] }, zone: false, quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de (Trinkwasserschutzgebiete, festgesetzte Überschwemmungsgebiete, Wassertiefen der Hochwassergefahrenkarten)', lizenz: 'CC BY 4.0',
    luecke: 'Die Schutzzone nennt der bayerische Dienst nicht; Heilquellenschutzgebiete und vorläufig gesicherte Überschwemmungsgebiete sind nicht abgefragt.' },
  10: { land: 'Saarland', teile: { wsg: [wms111('https://geoportal.saarland.de/arcgis/services/Internet/Wasser_Internet/MapServer/WMSServer', 'Ueberschwemmungsgebiet,WSG_Wasserschutzgebiete_geplant,WSG_Wasserschutzgebiete_festgesetzt', 'application/geo%2Bjson'), saarlandWasser], tiefen: [wms111('https://geoportal.saarland.de/arcgis/services/Internet/Hochwasser/MapServer/WMSServer', 'Wassertiefe_HQ_100,Wassertiefe_HQ_Extrem', 'application/geo%2Bjson'), slTiefen] }, zone: true, uesg_in_wsg: true, quelle: '© GDI-SL 2026: Wasserschutzgebiete, Überschwemmungsgebiete, Hochwassergefahrenkarten (Wassertiefen HQ100 und HQextrem)', lizenz: 'CC BY 4.0',
    luecke: 'Häufiges Hochwasser führt die Hochwassergefahrenkarte des Saarlands nicht.' },
  16: { land: 'Thüringen', teile: { wsg: [wms111('https://www.geoproxy.geoportal-th.de/geoproxy/services/WSG_HQSG', 'wsg_hqsg', 'text/xml'), thueringenWsg], uesg: [wms111('https://www.geoproxy.geoportal-th.de/geoproxy/services/UESG', 'uesg', 'text/xml'), thueringenUesg] }, zone: true, vorlaeufig: true, quelle: '© GDI-Th, Thüringer Landesamt für Umwelt, Bergbau und Naturschutz (TLUBN): Wasser- und Heilquellenschutzgebiete, Überschwemmungsgebiete', lizenz: 'CC BY 4.0' },
  11: { land: 'Berlin', teile: { wsg: [be13, berlinWsg] }, zone: true, quelle: 'Geoportal Berlin, Wasserschutzgebiete', lizenz: 'dl-de/zero-2-0', uesg_bfg: true },
  12: { land: 'Brandenburg', teile: { wsg: [wms130('https://maps.brandenburg.de/services/wms/wsg', 'Wasserschutzgebiete', 'text/xml'), brandenburgWsg] }, zone: true, quelle: 'Landesamt für Umwelt Brandenburg (LfU): Wasserschutzgebiete des Landes Brandenburg', lizenz: 'dl-de/by-2-0', uesg_bfg: true },
  // Länder ohne offenen Dienst: Flächen aus der bundesweiten Zusammenstellung der BfG (WasserBLIcK), aufbereitet mit tools/wasserschutz_bfg/build.py
  '08': { land: 'Baden-Württemberg', bfg: true, uesg: false, zone: false, luecke: 'Baden-Württemberg meldet die Schutzzone nicht je Fläche und keine Überschwemmungsgebiete; dort gelten nach § 65 Wassergesetz die Flächen eines hundertjährlichen Hochwassers der Hochwassergefahrenkarten als festgesetzt, siehe Hochwassergefahr im Standort-Check.' },
  13: { land: 'Mecklenburg-Vorpommern', bfg: true, uesg: true, zone: true, luecke: 'Mecklenburg-Vorpommern hat nur fünf Überschwemmungsgebiete gemeldet.' },
  15: { land: 'Sachsen-Anhalt', bfg: true, uesg: true, zone: true },
  14: { land: 'Sachsen', teile: { wsg: [arc(SN + 'wasserschutzgebiete/MapServer', '0,1,2,3'), sachsenWsg], uesg: [arc(SN + 'ueg_uegef/MapServer', '1'), sachsenUesg] }, zone: true, quelle: 'Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie (LfULG): Trinkwasser- und Heilquellenschutzgebiete, festgesetzte Überschwemmungsgebiete', lizenz: 'dl-de/by-2-0' },
};
export const OHNE = 'Für dieses Land sind keine Wasserschutz- und Überschwemmungsgebiete eingebunden. ';
export const HINWEIS = 'Angaben aus dem Dienst des Landes. Welche Verbote und Auflagen gelten, etwa für Erdaufschlüsse, Versickerung, das Lagern wassergefährdender Stoffe oder das Bauen im Überschwemmungsgebiet, steht in der Verordnung und im Wasserrecht; Auskunft gibt die untere Wasserbehörde. Liegt der Punkt in keinem Gebiet, kann trotzdem eine Planung oder vorläufige Sicherung laufen.';

// Flächen der BfG in Blöcken: [art W|H|U, name, zone, status, stand der Meldung, verweis, flaechen]
const paare = (r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i], r[i + 1]]); return a; };
const BFG_ART = { W: WSG, H: HQS, U: UESG };
export const bfgImBlock = (daten, x, y) => daten.filter((e) => e[6].some((poly) => inPolygon(poly.map(paare), x, y))).map(([a, name, zone, status, stand, verweis]) => ({ ...G(BFG_ART[a], name, { zone, status, verweis }), stand_meldung: stand || null }));
export const BFG_HINWEIS = 'Angaben aus der bundesweiten Zusammenstellung der Bundesanstalt für Gewässerkunde nach den Meldungen des Landes, nicht aus einem Dienst des Landes; stand_meldung ist der Stand der Meldung. Maßgeblich ist die Verordnung. ' + HINWEIS.replace(/^Angaben aus dem Dienst des Landes\. /, '');
async function bfgFlaechen(ctx, lon, lat) {
  const r = await datei(ctx, '/data/wasserschutz_bfg/meta.json'); if (!r.ok) throw new Error('Daten der BfG fehlen');
  const m = await r.json(), alle = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/wasserschutz_bfg/b/', m, lon, lat, 0.5)) alle.push(...bfgImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6)));
  return { m, g: alle.filter((x, i) => alle.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === i) };
}
const BFG_QUELLE = (m) => 'WasserBLIcK/BfG & Zuständige Behörden der Länder, Stand ' + m.stand.split('-').reverse().join('.');
async function bfgAm(ctx, lon, lat, L) {
  const { m, g } = await bfgFlaechen(ctx, lon, lat), w = g.filter((x) => x.art !== UESG), u = g.filter((x) => x.art === UESG);
  return { abgedeckt: true, land: L.land, in_wasserschutzgebiet: w.length > 0, in_ueberschwemmungsgebiet: L.uesg ? u.length > 0 : null, gebiete: [...w, ...(L.uesg ? u : [])], wassertiefen: null,
    geprueft: ['Wasser- und Heilquellenschutzgebiete' + (L.zone ? ' mit Schutzzone' : ' ohne Schutzzone') + ' (Meldung des Landes an den Bund)', ...(L.uesg ? ['festgesetzte und vorläufig gesicherte Überschwemmungsgebiete (Meldung des Landes an den Bund)'] : [])],
    ausgefallen: [], luecke: L.luecke || null, hinweis: BFG_HINWEIS, quelle: BFG_QUELLE(m), quelle_url: m.quelle_url, lizenz: m.lizenz, nur_nicht_kommerziell: null };
}

export async function wasserrechtAm(ctx, lon, lat, holen = fetch, { nk = false } = {}) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  if (L.bfg) return bfgAm(ctx, lon, lat, L);
  // Teile der Klasse „nur nicht kommerziell“ werden ohne Bestätigung gar nicht erst abgefragt
  const amtP = L.amt ? text(holen, L.amt[0](lon, lat)).then(L.amt[1]).catch(() => null) : null;
  const gesperrt = L.nk && !nk ? L.nk.teile : [], namen = Object.keys(L.teile).filter((n) => !gesperrt.includes(n)), erg = await Promise.allSettled(namen.map(async (n) => L.teile[n][1](await text(holen, L.teile[n][0](lon, lat)), lon, lat)));
  // Überschwemmungsgebiete aus der Zusammenstellung der BfG, wo der Landesdienst sie nicht liefert (Berlin, Brandenburg, Schleswig-Holstein)
  let B = null; if (L.uesg_bfg) { try { B = await bfgFlaechen(ctx, lon, lat); } catch (e) { B = null; } }
  if (erg.every((e) => e.status === 'rejected') && !(L.uesg_bfg && B)) throw new Error('kein Dienst antwortet');
  const teil = (n) => { const i = namen.indexOf(n); if (i < 0 || erg[i].status === 'rejected') return null; return L.nk && L.nk.teile.includes(n) && Array.isArray(erg[i].value) ? erg[i].value.map((g) => ({ ...g, nutzung: NK.klasse })) : erg[i].value; }, w0 = teil('wsg'), w = w0 && L.uesg_in_wsg ? w0.filter((g) => g.art !== UESG) : w0, u = L.uesg_in_wsg ? (w0 ? w0.filter((g) => g.art === UESG) : null) : L.uesg_bfg ? (B ? B.g.filter((g) => g.art === UESG) : null) : teil('uesg'), NAME = { wsg: 'Wasserschutzgebiete', uesg: 'Überschwemmungsgebiete', tiefen: 'Wassertiefen bei Hochwasser' };
  return { abgedeckt: true, land: L.land, in_wasserschutzgebiet: w ? w.length > 0 : null, in_ueberschwemmungsgebiet: u ? u.some((g) => g.art === UESG) : null, gebiete: [...(w || []), ...(u || [])], wassertiefen: teil('tiefen'),
    geprueft: [...(L.teile.wsg && !gesperrt.includes('wsg') ? ['Wasserschutzgebiete' + (L.zone ? ' mit Schutzzone' : ' ohne Schutzzone')] : []), ...(L.uesg_bfg ? ['festgesetzte und vorläufig gesicherte Überschwemmungsgebiete (Meldung des Landes an den Bund, BfG)'] : []), ...(L.teile.uesg || L.uesg_in_wsg ? [L.vorlaeufig ? 'festgesetzte und vorläufig gesicherte Überschwemmungsgebiete' : 'festgesetzte Überschwemmungsgebiete'] : []), ...(L.teile.tiefen ? ['Wassertiefen bei Hochwasser (Hochwassergefahrenkarte)'] : [])],
    ausgefallen: [...namen.filter((n, i) => erg[i].status === 'rejected').map((n) => NAME[n]), ...(L.uesg_bfg && !B ? ['Überschwemmungsgebiete'] : [])], luecke: L.luecke || null, hinweis: HINWEIS + (L.uesg_bfg ? ' Die Überschwemmungsgebiete stammen aus der bundesweiten Zusammenstellung der Bundesanstalt für Gewässerkunde nach den Meldungen des Landes (stand_meldung).' : ''),
    quelle: L.quelle + (L.uesg_bfg && B ? '; Überschwemmungsgebiete: ' + BFG_QUELLE(B.m) : ''), lizenz: L.lizenz + (L.uesg_bfg && L.lizenz !== 'CC BY 4.0' ? '; Überschwemmungsgebiete CC BY 4.0' : ''),
    ...(L.amt ? { zustaendige_behoerde: await amtP } : {}),
    nur_nicht_kommerziell: L.nk ? nkAngabe(!!nk, L.nk.teile.map((n) => NAME[n]), L.nk.bedingung, L.nk.quelle, L.nk.lizenz) : null };
}
