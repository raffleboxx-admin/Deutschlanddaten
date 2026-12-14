// Bebauungsplan am Punkt: je Land ein offener Dienst (Register LAENDER). Kein bundesweiter Dienst; Länder ohne offenen,
// landesweiten Dienst stehen mit Begründung in OHNE. Geprüft am 10. Dezember 2026 (docs/recherche/bebauungsplan.md).
import { kreisFuerRegister } from './gemeinde.js';
import { kreisAt, geduldig, wmsPunkt, nkAngabe, NK, gfiXml } from './core.js';
import { kreiseGeo } from './dateien.js';

const tag = (s) => { const m = String(s || '').match(/(\d{4})-(\d\d)-(\d\d)/) || (String(s || '').match(/(\d\d)\.(\d\d)\.(\d{4})/) || []).slice(0).reverse(); if (!m.length) return null; return m[0].length === 4 ? `${m[0]}-${m[1]}-${m[2]}` : `${m[1]}-${m[2]}-${m[3]}`; };
const http = (s) => (/^https?:\/\/\S+$/.test(String(s || '').trim()) ? String(s).trim() : null);
const txt = (s) => { const t = String(s == null ? '' : s).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim().replace(/^"(.*)"$/, '$1'); return t && !/^null$/i.test(t) ? t : null; };
const plan = (name, o = {}) => ({ name: txt(name), nummer: txt(o.nummer) || undefined, art: txt(o.art) || 'Bebauungsplan', gemeinde: txt(o.gemeinde) || undefined, in_kraft_seit: tag(o.datum), dokument: http(o.dokument) || undefined, begruendung: http(o.begruendung) || undefined });

// Städte mit eigenem Dienst (Register STAEDTE): GML mit Flächen, Prüfung Punkt in Fläche hier. tausch: Koordinaten als Breite Länge.
const imRing = (r, x, y) => { let drin = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) drin = !drin; } return drin; };
const ringAus = (s, tausch) => { const z = s.trim().split(/\s+/).map(Number), r = []; for (let i = 0; i + 1 < z.length; i += 2) r.push(tausch ? [z[i + 1], z[i]] : [z[i], z[i + 1]]); return r; };
export function gmlTreffer(xml, element, praefix, lon, lat, tausch = false) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const aus = [], re = new RegExp(`<${element}>([\\s\\S]*?)</${element}>`, 'g');
  for (const m of xml.matchAll(re)) { const f = m[1];
    const drin = [...f.matchAll(/<(?:gml:)?Polygon[\s\S]*?<\/(?:gml:)?Polygon>/g)].some((pg) => { const a = pg[0].match(/<(?:gml:)?exterior[\s\S]*?<(?:gml:)?posList[^>]*>([^<]*)</); return a && imRing(ringAus(a[1], tausch), lon, lat) && ![...pg[0].matchAll(/<(?:gml:)?interior[\s\S]*?<(?:gml:)?posList[^>]*>([^<]*)</g)].some((i) => imRing(ringAus(i[1], tausch), lon, lat)); });
    if (!drin) continue;
    aus.push(Object.fromEntries([...f.matchAll(new RegExp(`<${praefix}:(\\w+)>(?:<!\\[CDATA\\[)?([^<\\]]*)`, 'g'))].map((x) => [x[1], x[2].trim()]))); }
  return aus;
}
export function frankfurtAusGml(texte, lon, lat) {
  const alle = texte.flatMap((s) => gmlTreffer(s, 'gml:featureMember', 'qgs', lon, lat));
  const plan_ = (p, verfahren) => ({ ...plan(/^ohne titel$/i.test(txt(p.titel) || '') || !txt(p.titel) ? 'Plan ' + p.projekt_nr : p.titel, { nummer: p.projekt_nr, art: p.typ, datum: verfahren ? null : p.inkrafttreten, dokument: p.link_planas }), ...(verfahren ? { stand: txt(p.status) || 'im Verfahren' } : {}) });
  return { plaene: alle.filter((p) => p.status === 'rechtsverbindlich').map((p) => plan_(p)), im_verfahren: alle.filter((p) => p.status !== 'rechtsverbindlich').map((p) => plan_(p, true)) };
}
const DD_ART = { 'VE-Plan': 'Vorhaben- und Erschließungsplan', 'VB-Plan': 'Vorhabenbezogener Bebauungsplan' };
export function dresdenAusGml(texte, lon, lat) {
  const alle = texte.flatMap((s) => gmlTreffer(s, 'wfs:member', 'cls', lon, lat, true)), kraft = (p) => /^In Kraft getreten/.test(p.plan_stand || '');
  const plan_ = (p) => plan([p.name1, p.name2].filter((x) => txt(x)).join(', ') + (Number(p.korr_nr) > 0 ? `, ${Number(p.korr_nr)}. Änderung` : ''), { nummer: p.schluessel, art: (DD_ART[p.verf_art] || p.verf_art) + (/außer Vollzug/.test(p.plan_stand || '') ? ' (zurzeit außer Vollzug nach § 47 VwGO)' : ''), datum: kraft(p) ? p.ab_dat : null });
  return { plaene: alle.filter(kraft).map(plan_), im_verfahren: alle.filter((p) => !kraft(p) && p.plan_stand).map((p) => ({ ...plan_(p), stand: txt(p.plan_stand) })) };
}
// GeoJSON-Fläche: Punkt in (Multi-)Polygon, Löcher ausgenommen
export const imGeo = (g, lon, lat) => { if (!g) return false; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.some((pg) => pg.length && imRing(pg[0], lon, lat) && !pg.slice(1).some((r) => imRing(r, lon, lat))); };
// Manche Dienste (INSPIRE-Umsetzer Hessen) lassen bei leerer Antwort das Feld features ganz weg
const treffer = (texte, lon, lat) => texte.flatMap((s) => { const j = JSON.parse(s); if (j && j.type === 'FeatureCollection' && j.features === undefined) j.features = []; if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.filter((f) => imGeo(f.geometry, lon, lat)).map((f) => f.properties || {}); });
// Freiburg: planbez wie 'Bebauungsplan "Unterer Mühlenweg Ost"', die Ebene enthält nur Pläne in Kraft
export function freiburgAusJson(texte, lon, lat) {
  return { plaene: treffer(texte, lon, lat).filter((p) => /in Kraft/i.test(p.status_enm || '')).map((p) => { const m = String(p.planbez || '').match(/^(.*?)\s*"(.*)"\s*$/);
    return plan(m ? m[2] : p.planbez, { nummer: p.plannr || p.nummer, art: (m && m[1]) || (p.is_vorhabenbplan === 'true' ? 'Vorhabenbezogener Bebauungsplan' : null), gemeinde: 'Freiburg im Breisgau', datum: p.datum, dokument: p.ausfertigung_laden, begruendung: p.begruendung_laden }); }), im_verfahren: [] };
}
// Landkreis Fulda: Namen mit Unterstrichen und ohne Umlaute, so wie im Dienst; Aufhebungssatzungen und aufgehobene Pläne weg
export function fuldaAusJson(texte, lon, lat) {
  return { plaene: treffer(texte, lon, lat).filter((p) => p.PLAN_NAME && !p.DAT_AUFHEB && !p.AUFHEBUNG && !/Aufhebung/i.test(p.PLAN_ART || '')).map((p) => plan(String(p.PLAN_NAME).replace(/_/g, ' '), { nummer: p.PLAN_NR, art: p.PLAN_ART, gemeinde: p.GMD, datum: p.DAT_RECHT, dokument: p.LINK_SONST, begruendung: p.LINK_BEGRUENDUNG })), im_verfahren: [] };
}
// Hessische Kreise auf der Plattform gdi-inspireumsetzer.de, Schema „Planung“ (Limburg-Weilburg, Rheingau-Taunus). Die Bbox prüft nur den Umriss,
// deshalb Punkt in Fläche hier. Limburg-Weilburg nennt nur das Datum des Satzungsbeschlusses, Rheingau-Taunus RECHTSKR (Platzhalter 1777-07-07 = unbekannt).
const echt = (d) => (tag(d) && tag(d) >= '1900' ? d : null);
const hePlanung = (liste) => ({ plaene: liste.filter((p) => p.NAME && !/Aufhebung/i.test((p.TYP || '') + (p.ART || ''))).map((p) => ({ ...plan(p.NAME, { nummer: p.NAME_A || p.LOKAL_ID, art: p.ART || p.TYP, gemeinde: p.GEMEINDE, datum: echt(p.RECHTSKR), dokument: p.PLAN_GES, begruendung: p.BEGRUEND }), ...(echt(p.SATZBESCHL) ? { satzungsbeschluss: tag(p.SATZBESCHL) } : {}) })), im_verfahren: [] });
export const hePlanungAusJson = (texte, lon, lat) => hePlanung(treffer(texte, lon, lat));
// Rheingau-Taunus: GeoJSON braucht dort rund 26 s, GML unter 1 s; Koordinaten in EPSG:4258 als Breite Länge
export const hePlanungAusGml = (texte, lon, lat) => hePlanung(texte.flatMap((s) => gmlTreffer(s, 'wfs:member', 'ft1', lon, lat, true)));
// INSPIRE-Schema (Hochtaunuskreis, Kreis Groß-Gerau): nur Pläne mit processStepGeneral legalForce; Plandokumente stehen nur als interne Verweise im Dienst
export function inspireAusJson(texte, lon, lat) {
  return { plaene: treffer(texte, lon, lat).filter((p) => /legalForce/.test(JSON.stringify(p.processStepGeneral || '')) && typeof p.officialTitle === 'string').map((p) => { const a = (String((p.planTypeName || {}).href || '').match(/\/\d+_([^/]+)$/) || [])[1];
    return plan(p.officialTitle, { art: a === 'SonstigeRaumbezogenePlanwerke' ? 'Sonstige Satzung oder sonstiges Planwerk' : a ? a.replace(/_/g, ' ') : null, datum: p.validFrom }); }), im_verfahren: [] };
}
// Landkreis Amberg-Sulzbach (GeoServer, CC BY 4.0): die Abfrage prüft an der Fläche selbst; Codes laut Ebene „geltungsbereiche“ des Dienstes
const AS_ART = { 1000: 'Einfacher Bebauungsplan', 2000: 'Qualifizierter Bebauungsplan', 3000: 'Vorhabenbezogener Bebauungsplan', 4000: 'Satzung', 5000: 'Ergänzungssatzung' };
export function ambergAusJson(texte) {
  return { plaene: texte.flatMap((s) => { const j = JSON.parse(s); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.properties || {}); })
    .filter((p) => p.name && String(p.rechtssta) === '4000').map((p) => { const d = String(p.inkrafttre || '').match(/^(\d{4})(\d\d)(\d\d)$/);
      return plan(p.name, { art: AS_ART[p.planart], gemeinde: p.stadt, datum: d ? `${d[1]}-${d[2]}-${d[3]}` : null, dokument: p.scanurl, begruendung: null }); }), im_verfahren: [] };
}
// Nordosthessen (Hersfeld-Rotenburg, Schwalm-Eder, Werra-Meißner): WMS des Zweckverbands, GML; PROCESSSTEPGENERAL steht überall auf „under elaboration“ und wird nicht ausgewertet.
// Der Dienst führt laut Beschreibung rechtskräftige Pläne. Nutzung ohne Vereinbarung mit den Gemeinden nur für nicht kommerzielle Zwecke.
export function nordhessenAusGml(texte) {
  const aus = [];
  for (const s of texte) { if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
    for (const m of s.matchAll(/<(\w+)_feature>([\s\S]*?)<\/\1_feature>/g)) { const f = (k) => txt((m[2].match(new RegExp(`<${k}>([^<]*)</${k}>`)) || [])[1]);
      if (f('OFFICIALTITLE')) aus.push(plan(f('OFFICIALTITLE'), { nummer: f('ALTERNATIVETITLE') && !/^[0-9A-F-]{36}$/.test(f('ALTERNATIVETITLE')) ? f('ALTERNATIVETITLE') : null, art: f('PLANART') || f('PLANTYPENAME'), gemeinde: f('GEMEINDE'), datum: f('VALIDFROM'), dokument: f('MEDIA_DOWNLOAD') })); } }
  return { plaene: aus, im_verfahren: [] };
}
const GDI_HE = 'https://www.gdi-inspireumsetzer.de/ows/services/';
const heWfs = (dienst, typ, gml) => (lon, lat) => { const d = 0.00001; return [`${GDI_HE}${dienst}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${typ}&COUNT=30${gml ? '' : '&OUTPUTFORMAT=application/geo%2Bjson'}&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)},urn:ogc:def:crs:EPSG::4326`]; };
const nohe = (k) => (lon, lat) => [wmsPunkt(`https://www.gdi-nordosthessen.de/ws/wms/vs_plu_bplan_${k}/ows.wms`, `vs_plu_${k.toUpperCase()}_BPlaene`, lon, lat, { format: 'application/vnd.ogc.gml', anzahl: 20 })];
const HE_LIZ = 'Lizenzgeber ist laut Metadaten die zuständige datenhaltende Stelle (Kreis und Gemeinden).';
const NOHE = { teile: ['Bebauungspläne der Kreise Hersfeld-Rotenburg, Schwalm-Eder und Werra-Meißner'], quelle: 'Zweckverband Geodateninfrastruktur Nordosthessen (gdi-nordosthessen.de), Bebauungspläne der Kreise und Gemeinden', lizenz: 'nur nicht kommerziell, ohne offene Lizenz',
  bedingung: 'Die Nutzung ohne vertragliche Vereinbarung mit den satzungsgebenden Städten/Gemeinden ist nur für nicht kommerzielle Zwecke erlaubt. (Nutzungsbedingungen des Dienstes)' };
const noheEintrag = (k, kreis) => ({ land: kreis, stadt: true, nk: NOHE, urls: nohe(k), lies: nordhessenAusGml, vollstaendig: false, abdeckung: 'Bebauungspläne, die Gemeinden des Kreises im Dienst des Zweckverbands bereitstellen, mit Plandokument; laut Dienst kein Anspruch auf Vollständigkeit und Richtigkeit. In Teilen des Kreises stehen statt Plannamen nur Dateikürzel.', quelle: NOHE.quelle, lizenz: NOHE.lizenz });
const kasten = (lon, lat, d = 0.00005) => [lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(6));
// Bremen (geodienste.bremen.de, CC BY): Stadt Bremen nach XPlanung mit Rechtsstand, dazu Pläne in Aufstellung; Aufhebungspläne bleiben weg,
// weil an ihrer Stelle kein Plan mehr gilt. Bremerhaven: nur Titel, Nummer und Datum der Rechtskraft.
const HB_EBENEN = 'Bebauungsplaene_Stadt_Bremen,Vorhabenbezogene_Bebauungsplaene_Stadt_Bremen,Bebauungsplaene_Stadt_Bremen_in_Aufstellung';
const HB_STAND = { InkraftGetreten: 'in Kraft', Aufstellungsbeschluss: 'Aufstellungsbeschluss', Entwurf: 'Entwurf', FruehzeitigeBehoerdenBeteiligung: 'frühzeitige Beteiligung der Behörden', FruehzeitigeOeffentlichkeitsBeteiligung: 'frühzeitige Beteiligung der Öffentlichkeit', BehoerdenBeteiligung: 'Beteiligung der Behörden', OeffentlicheAuslegung: 'öffentliche Auslegung', Satzung: 'Satzungsbeschluss', TeilweiseUntergegangen: 'teilweise außer Kraft', Untergegangen: 'außer Kraft', Aufgehoben: 'aufgehoben', AusserKraft: 'außer Kraft' };
export function bremenAusXml(texte) {
  const alle = texte.flatMap(gfiXml).filter((p) => !/^(Bebauungsplan )?(zur )?Aufhebung/i.test(p.beschreibung || '') && !/^Aufhebung/i.test(p.name || ''));
  const plan_ = (p) => plan(p.beschreibung || p.name, { nummer: p.nummer, art: /Vorhabenbezogen/.test(p._ebene) ? 'Vorhabenbezogener Bebauungsplan' : null, gemeinde: 'Bremen', datum: p.inkrafttretensDatum });
  const gilt = (p) => p.rechtsstandWert === 'InkraftGetreten' && !/in_Aufstellung/.test(p._ebene);
  return { plaene: alle.filter(gilt).map(plan_), im_verfahren: alle.filter((p) => !gilt(p) && !/Untergegangen|Aufgehoben|AusserKraft/.test(p.rechtsstandWert || '')).map((p) => ({ ...plan_(p), stand: HB_STAND[p.rechtsstandWert] || txt(p.rechtsstandWert) || 'in Aufstellung' })) };
}
export const bremerhavenAusXml = (texte) => ({ plaene: texte.flatMap(gfiXml).filter((p) => p.titel).map((p) => plan(p.titel, { nummer: p.bplannr, art: p.planwerk && p.planwerk !== 'BPLAN' ? p.planwerk : null, gemeinde: 'Bremerhaven', datum: p.inkraftset })), im_verfahren: [] });
export const STAEDTE = {
  '04011': { land: 'Stadt Bremen', stadt: true, urls: (lon, lat) => [wmsPunkt('https://geodienste.bremen.de/wms_bebauungsplaene_hb', HB_EBENEN, lon, lat, { version: '1.1.1', format: 'text%2Fxml', d: 0.0003 })], lies: bremenAusXml, vollstaendig: true, abdeckung: 'Bebauungspläne der Stadtgemeinde Bremen nach XPlanung, mit Rechtsstand und Plänen in Aufstellung, ohne Plandokument.', quelle: 'Freie Hansestadt Bremen, Die Senatorin für Bau, Mobilität und Stadtentwicklung', lizenz: 'CC BY (ohne Versionsangabe)' },
  '04012': { land: 'Bremerhaven', stadt: true, urls: (lon, lat) => [wmsPunkt('https://geodienste.bremen.de/wms_bebauungsplaene_bhv', 'bebauungsplaene_bhv', lon, lat, { version: '1.1.1', format: 'text%2Fxml', d: 0.0003 })], lies: bremerhavenAusXml, vollstaendig: true, abdeckung: 'Bebauungspläne der Stadt Bremerhaven mit Titel, Nummer und Datum der Rechtskraft, ohne Plandokument und ohne Pläne im Verfahren.', quelle: 'Magistrat der Stadt Bremerhaven, Stadtplanungsamt', lizenz: 'CC BY (ohne Versionsangabe)' },
  '06412': { land: 'Frankfurt am Main', stadt: true, urls: (lon, lat) => [`https://planas.frankfurt.de/wfs/bebauungsplaene_geltungsbereiche?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=bplan_rv,bplan_iv&SRSNAME=EPSG:4326&MAXFEATURES=30&BBOX=${kasten(lon, lat).join(',')},EPSG:4326`], lies: frankfurtAusGml, vollstaendig: true, abdeckung: 'Rechtsverbindliche Bebauungspläne und Pläne im Verfahren aus dem Planauskunftssystem der Stadt.', quelle: 'Stadt Frankfurt am Main, Stadtplanungsamt, Bebauungspläne (Geltungsbereiche)', lizenz: 'dl-de/by-2-0' },
  '14612': { land: 'Dresden', stadt: true, urls: (lon, lat) => { const [a, b, c, d] = kasten(lon, lat); return [489, 759].map((n) => `https://kommisdd.dresden.de/net3/public/ogc.ashx?NodeId=${n}&Service=WFS&Version=2.0.0&Request=GetFeature&TypeNames=cls:L${n === 489 ? 354 : 575}&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${b},${a},${d},${c},urn:ogc:def:crs:EPSG::4326`); }, lies: dresdenAusGml, vollstaendig: true, abdeckung: 'Bebauungspläne sowie Vorhaben- und Erschließungspläne und vorhabenbezogene Bebauungspläne der Stadt, in Kraft und im Verfahren.', quelle: 'Landeshauptstadt Dresden, Stadtplanungsamt, Bebauungspläne und VE-/VB-Pläne', lizenz: 'dl-de/by-2-0' },
  '08311': { land: 'Freiburg im Breisgau', stadt: true, urls: (lon, lat) => { const [a, b, c, d] = kasten(lon, lat); return [`https://geoportal.freiburg.de/wfs/stpla_bplan/wfs_mapfile/geltungsbereiche?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=ms:geltungsbereiche&SRSNAME=EPSG:4326&MAXFEATURES=30&OUTPUTFORMAT=${encodeURIComponent('application/json; subtype=geojson; charset=utf-8')}&BBOX=${b},${a},${d},${c},EPSG:4326`]; }, lies: freiburgAusJson, vollstaendig: true, abdeckung: 'In Kraft getretene Bebauungspläne der Stadt mit Planurkunde.', quelle: 'Stadt Freiburg i. Br., Stadtplanungsamt, Bebauungspläne (Geltungsbereiche); Datengrundlage: Stadt Freiburg, www.freiburg.de', lizenz: 'dl-de/by-2-0' },
  '06533': { land: 'Landkreis Limburg-Weilburg', stadt: true, urls: heWfs('org.48.9eb0070a-2cbc-4fc5-a162-9b435248face_wfs', 'ft1:Planung'), lies: hePlanungAusJson, vollstaendig: false, abdeckung: 'Bebauungspläne und Satzungen aus 16 der 19 Gemeinden des Kreises (im Dezember 2026 rund 1.500), mit Plandokument; Limburg an der Lahn, Hadamar und Brechen fehlen. Der Dienst nennt das Datum des Satzungsbeschlusses, nicht das der Rechtskraft.', quelle: 'Landkreis Limburg-Weilburg und Gemeinden, Bauleitplanung (Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06439': { land: 'Rheingau-Taunus-Kreis', stadt: true, urls: heWfs('org.45.bd7db733-0b0c-4eea-8e18-f68bc6e2ec43_wfs', 'ft1:Planung', true), lies: hePlanungAusGml, vollstaendig: false, abdeckung: 'Bebauungspläne, Satzungen und Vorhaben- und Erschließungspläne aus allen 17 Gemeinden des Kreises (im Dezember 2026 rund 1.600), mit Plandokument.', quelle: 'Rheingau-Taunus-Kreis und Gemeinden, Bauleitplanung (Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06434': { land: 'Hochtaunuskreis', stadt: true, urls: heWfs('org.11.b749c494-5ea4-4edb-9551-3f34fe245119-transformed_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die der Kreis im INSPIRE-Dienst bereitstellt (im Dezember 2026 rund 1.100), ohne Plandokument.', quelle: 'Hochtaunuskreis und Gemeinden, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06433': { land: 'Kreis Groß-Gerau', stadt: true, urls: heWfs('org.4.b9716dbb-803b-46df-85c4-396ac103b387_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die der Kreis im INSPIRE-Dienst bereitstellt (im Dezember 2026 rund 350), ohne Plandokument.', quelle: 'Kreis Groß-Gerau und Gemeinden, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '09371': { land: 'Landkreis Amberg-Sulzbach', stadt: true, urls: (lon, lat) => { const d = 0.00001; return [`https://gis.amberg-sulzbach.de/geoserver/geltungsbereiche/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=geltungsbereiche:s_geltungsbereiche_ldbv&OUTPUTFORMAT=application/json&PROPERTYNAME=name,stadt,planart,rechtssta,inkrafttre,scanurl,texturl&COUNT=30&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)},urn:ogc:def:crs:EPSG::4326`]; }, lies: ambergAusJson, vollstaendig: true, abdeckung: 'Rechtskräftige Bebauungspläne und Satzungen aller 27 Gemeinden des Landkreises (im Dezember 2026 rund 780) mit Planscan; die kreisfreie Stadt Amberg gehört nicht dazu.', quelle: 'Quelle Landkreis Amberg-Sulzbach', lizenz: 'CC BY 4.0' },
  '06440': { land: 'Wetteraukreis', stadt: true, urls: heWfs('org.60.719500a7-9290-467b-8d12-43ab20208052_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne der Gemeinden, die der Kreis im INSPIRE-Dienst bereitstellt (im Dezember 2026 über 1.000 aus mindestens 9 der 25 Gemeinden), ohne Plandokument.', quelle: 'Wetteraukreis und Gemeinden, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06437016': { land: 'Stadt Oberzent (Odenwaldkreis)', stadt: true, urls: heWfs('org.5.753d8ecf-3e97-4da2-9e06-3f566210796d_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne der Stadt Oberzent, die der Odenwaldkreis im INSPIRE-Dienst bereitstellt (im Dezember 2026 rund 90; die anderen Gemeinden des Kreises fehlen im Dienst), ohne Plandokument.', quelle: 'Odenwaldkreis, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06431': { land: 'Kreis Bergstraße', stadt: true, urls: heWfs('org.20.76e845d3-fdf2-458e-9e8c-77c5e8e4ba9c_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne der Gemeinden, die der Kreis im INSPIRE-Dienst bereitstellt (im Dezember 2026 über 1.000 aus mindestens 10 der 22 Gemeinden), ohne Plandokument.', quelle: 'Kreis Bergstraße und Gemeinden, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06415': { land: 'Stadt Hanau', stadt: true, urls: heWfs('org.59.ddaa6ae8-6726-4416-bf54-a00b5cf30d56_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Stadt Hanau, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06435019': { land: 'Stadt Maintal', stadt: true, urls: heWfs('org.55.7848b2cb-08f9-419c-9a03-dd75f9346564_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Stadt Maintal, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06438001': { land: 'Kreisstadt Dietzenbach', stadt: true, urls: heWfs('org.49.2dfcf517-d97a-4571-845f-8814f7a221e3_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Kreisstadt Dietzenbach, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06436007': { land: 'Kreisstadt Hofheim am Taunus', stadt: true, urls: heWfs('org.43.d6e21f87-75c3-4321-8788-85da902871c8_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Kreisstadt Hofheim am Taunus, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06436006': { land: 'Stadt Hochheim am Main', stadt: true, urls: heWfs('org.66.e51e53e0-462e-4d5b-8944-93ef759a8cfb_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Stadt Hochheim am Main, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432005': { land: 'Gemeinde Eppertshausen', stadt: true, urls: heWfs('org.28.4082fbf1-c300-44b6-ac6b-25502b4baff9_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Gemeinde im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Gemeinde Eppertshausen, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432013': { land: 'Gemeinde Modautal', stadt: true, urls: heWfs('org.44.e1c6857a-a654-4a1f-8280-63274bd56634_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Gemeinde im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Gemeinde Modautal, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432015': { land: 'Gemeinde Münster (Hessen)', stadt: true, urls: heWfs('org.56.8f961083-0fe8-4d00-99e7-2e7dff737e7e_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Gemeinde im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Gemeinde Münster (Hessen), Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432016': { land: 'Stadt Ober-Ramstadt', stadt: true, urls: heWfs('org.39.d69be293-8a49-4d3b-85df-30569520a7ba_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Stadt im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Stadt Ober-Ramstadt, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432017': { land: 'Gemeinde Otzberg', stadt: true, urls: heWfs('org.57.a3428a1c-bc71-4fa6-832b-326e1e7a29a0_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Gemeinde im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Gemeinde Otzberg, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06432020': { land: 'Gemeinde Roßdorf', stadt: true, urls: heWfs('org.29.b906067d-48cd-4585-8e00-3cb1a3a9b279_wfs', 'plu:SpatialPlan'), lies: inspireAusJson, vollstaendig: false, abdeckung: 'Rechtskräftige Pläne, die die Gemeinde im INSPIRE-Dienst bereitstellt, ohne Plandokument.', quelle: 'Gemeinde Roßdorf, Bauleitplanung (INSPIRE, Geodateninfrastruktur Südhessen)', lizenz: 'dl-de/by-2-0', lizenz_hinweis: HE_LIZ },
  '06632': noheEintrag('lkhr', 'Landkreis Hersfeld-Rotenburg'),
  '06634': noheEintrag('lkse', 'Schwalm-Eder-Kreis'),
  '06636': noheEintrag('lkwm', 'Werra-Meißner-Kreis'),
  '06631': { land: 'Landkreis Fulda', stadt: true, urls: (lon, lat) => { const [a, b, c, d] = kasten(lon, lat); return [`https://gmsck09.kc-systemhaus.de/geoserver/BPLKFD/wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BPLKFD:BP_LKFD&COUNT=30&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&BBOX=${b},${a},${d},${c},urn:ogc:def:crs:EPSG::4326`]; }, lies: fuldaAusJson, vollstaendig: true, abdeckung: 'Laut Dienst die Geltungsbereiche aller rechtskräftigen Bebauungspläne und Satzungen der Kommunen im Landkreis, meist mit Planurkunde.', quelle: 'Landkreis Fulda, Bebauungspläne Landkreis Fulda', lizenz: 'CC0 1.0' },
};

// ETRS89/UTM; mittel = Mittelmeridian (9 für Zone 32, 15 für Zone 33)
export function utm(lon, lat, mittel) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), r = Math.PI / 180, p = lat * r, l = (lon - mittel) * r;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = l * Math.cos(p);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  return [500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120),
    k0 * (M + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))];
}
// Textantwort eines WMS („ebene:“ und darunter eingerückt „feld: wert“) in Datensätze zerlegen
export function saetzeAusText(s) {
  const aus = []; let akt = null;
  for (const z of String(s || '').split(/\r?\n/)) {
    if (/^\S[^:]*:\s*$/.test(z)) { akt = {}; aus.push(akt); continue; }
    const m = z.match(/^\s+([A-Za-z_][\w]*):\s?(.*)$/); if (m && akt && !/^geom/i.test(m[1])) akt[m[1]] = m[2].trim();
  }
  return aus.filter((o) => Object.keys(o).length);
}
// GML eines WFS: je wfs:member die einfachen Felder; liegt = Punkt (x, y) in der Fläche (gerade/ungerade über alle Ringe)
export function saetzeAusGml(xml, x, y) {
  return String(xml || '').split(/<wfs:member>/).slice(1).map((m) => {
    const o = {}; for (const f of m.matchAll(/<(?:\w+:)?(\w+)>([^<]*)<\/(?:\w+:)?\1>/g)) if (!/^(posList|pos|lowerCorner|upperCorner)$/.test(f[1]) && !(f[1] in o)) o[f[1]] = f[2];
    let innen = false; const flaeche = m.replace(/<gml:boundedBy>[\s\S]*?<\/gml:boundedBy>/g, '');
    for (const r of flaeche.matchAll(/<gml:posList[^>]*>([^<]+)</g)) { const k = r[1].trim().split(/\s+/).map(Number); for (let i = 0, j = k.length - 2; i < k.length - 1; j = i, i += 2) if ((k[i + 1] > y) !== (k[j + 1] > y) && x < (k[j] - k[i]) * (y - k[i + 1]) / (k[j + 1] - k[i + 1]) + k[i]) innen = !innen; }
    return { ...o, liegt: innen };
  });
}

export const hamburgAusText = (s) => saetzeAusText(s).filter((o) => o.geltendes_planrecht).map((o) => plan(o.geltendes_planrecht, { datum: o.feststellungsdatum, dokument: o.planrecht, begruendung: o.begruendung, gemeinde: 'Hamburg' }));
export const berlinAusJson = (j) => (j.features || []).map((f) => f.properties || {}).filter((p) => p.planname).map((p) => plan(p.planname, { art: p.planartname, gemeinde: 'Berlin, Bezirk ' + String(p.bezirk || '').replace(/^\d+\s*-\s*/, ''), datum: p.festsg_am, dokument: p.scan_www, begruendung: p.grund_www }));
// NRW: die Sammlung enthält auch Flächennutzungspläne und Pläne im Verfahren; nur Bebauungspläne (1000) in Kraft (4000)
export const nrwAusJson = (j) => (j.features || []).map((f) => f.properties || {}).filter((p) => p['planTypeName.code'] === 1000 && p['processStepGeneral.code'] === 4000).map((p) => plan(p.officialTitle, { nummer: p.nr, art: p['planart.title'] ? String(p['planart.title']).replace(/\s*\(.*$/, '').replace(/BPlan/, 'Bebauungsplan') : null, gemeinde: p.kommune, datum: p.validFrom, dokument: p.officialDocument }));
export const brandenburgAusJson = (j) => (j.features || []).map((f) => f.properties || {}).filter((p) => p.bp_bez && /rechtswirksam/i.test(p.bp_t_ent_g || '')).map((p) => plan(p.bp_bez, { art: p.bp_t_part, gemeinde: p.gemname, datum: p.bp_dat_bek }));
export const bwAusText = (s) => saetzeAusText(s).filter((o) => o.bezeich && o.status_t === 'Rechtsbestand').map((o) => plan(o.bezeich, { nummer: o.quelle, gemeinde: o.ars_t, datum: o.inkraft }));
export const thueringenAusGml = (xml, x, y) => saetzeAusGml(xml, x, y).filter((o) => o.liegt && o.Name && o.Rechtsstand === '4000').map((o) => plan(o.Name, { art: o.Planart_Beschreibung, gemeinde: o.Gemeinde, datum: o.Datum_Rechtskraft, dokument: o.Planunterlagen }));
export const mvAusGml = (xml, x, y) => saetzeAusGml(xml, x, y).filter((o) => o.liegt && o.anzeigename && o.rechtsstand === '4000').map((o) => plan(o.anzeigename, { nummer: o.nummer, art: o.planart_text, gemeinde: (txt(o.gemeinde || '').match(/"gemeindename":"([^"]+)"/) || [])[1], datum: o.inkrafttretensdatum, dokument: txt(o.link) }));
// Rheinland-Pfalz: Metadaten-Register der Gemeinden; Titel enden oft auf „ - Gemeinde“, ohne Datum der Rechtskraft
export const rlpAusJson = (j, lon, lat) => (j.features || []).filter((f) => imGeo(f.geometry, lon, lat)).map((f) => f.properties || {}).filter((p) => p.title).map((p) => { const m = String(p.title).match(/^(.*\S)\s+-\s+((?:Stadt |Ortsgemeinde |Gemeinde )?[A-ZÄÖÜ][^-]*)$/); return plan(m ? m[1] : p.title, { gemeinde: m ? m[2] : (/^(Stadt|Ortsgemeinde|Gemeinde|Verbandsgemeinde) [^,0-9]+$/.test(p.responsible_party_name || '') ? p.responsible_party_name : undefined) }); });
export const shAusGml = (xml, x, y) => saetzeAusGml(xml, x, y).filter((o) => o.liegt && o.name && o.rechtsstandWert === 'InkraftGetreten').map((o) => plan(o.name, { nummer: o.nummer, gemeinde: (txt(o.gemeinde || '').match(/Gemeinde: ([^|\]]+)/) || [])[1], datum: o.inkrafttretensDatum }));

const gfi = (basis, ebene, format) => (lon, lat) => wmsPunkt(basis, ebene, lon, lat, { version: '1.1.1', format: encodeURIComponent(format), d: 0.0005 });
const wfs = (basis, typ, mittel, epsg) => (lon, lat) => { const [x, y] = utm(lon, lat, mittel); return `${basis}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${typ}&COUNT=10&BBOX=${(x - 1).toFixed(1)},${(y - 1).toFixed(1)},${(x + 1).toFixed(1)},${(y + 1).toFixed(1)},urn:ogc:def:crs:EPSG::${epsg}`; };
const TEIL = 'Sammlung des Landes, zu der nicht alle Gemeinden beitragen; eine leere Antwort heißt nur, dass im Dienst kein Plan erfasst ist.';
// je Land: Abruf-Adresse, Art der Antwort, Lesefunktion, Vollständigkeit, Quelle, Lizenz
export const LAENDER = {
  '02': { land: 'Hamburg', url: gfi('https://geodienste.hamburg.de/HH_WMS_Bebauungsplaene', 'hh_hh_festgestellt', 'text/plain'), lies: (s) => hamburgAusText(s), vollstaendig: true, abdeckung: 'Festgestellte Bebauungspläne der Stadt.', quelle: 'Freie und Hansestadt Hamburg, Behörde für Stadtentwicklung und Wohnen', lizenz: 'dl-de/by-2-0' },
  '11': { land: 'Berlin', url: (lon, lat) => `https://gdi.berlin.de/services/wfs/bplan?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=bplan:b_bp_fs&COUNT=10&OUTPUTFORMAT=application/json&PROPERTYNAME=planname,planartname,bezirk,bp_rechtsstand,festsg_am,scan_www,grund_www&CQL_FILTER=${encodeURIComponent(`INTERSECTS(geom,SRID=4326;POINT(${lon} ${lat}))`)}`, json: true, lies: (j) => berlinAusJson(j), vollstaendig: true, abdeckung: 'Festgesetzte Bebauungspläne des Landes.', quelle: 'Geoportal Berlin, Bebauungspläne', lizenz: 'dl-de/zero-2-0' },
  '05': { land: 'Nordrhein-Westfalen', url: (lon, lat) => `https://ogc-api.nrw.de/inspire-lu-bplan/v1/collections/spatialplan/items?f=json&limit=30&skipGeometry=true&bbox=${lon},${lat},${lon},${lat}`, json: true, lies: (j) => nrwAusJson(j), vollstaendig: false, abdeckung: 'Freiwillige Meldungen der Kommunen, laut Dienst im Aufbau und unvollständig (im Dezember 2026 Pläne aus 288 Gemeinden). ' + TEIL, quelle: 'Land NRW, Bauleitplanung NRW (INSPIRE)', lizenz: 'dl-de/by-2-0' },
  '12': { land: 'Brandenburg', url: gfi('https://plis-bb.de/plisproject/inspire/index.php/geoserver/bebauungsplaene_wms/ows', 'bp_rechtswirksam_flaechen', 'application/json'), json: true, lies: (j) => brandenburgAusJson(j), vollstaendig: false, abdeckung: 'Von der Landesplanung erfasste rechtswirksame Pläne (im Dezember 2026 aus 372 Gemeinden), ohne Plandokument. ' + TEIL, quelle: 'Gemeinsame Landesplanungsabteilung Berlin-Brandenburg, Planungsinformationssystem PLIS', lizenz: 'dl-de/by-2-0' },
  '08': { land: 'Baden-Württemberg', url: gfi('https://www.geoportal-raumordnung-bw.de/ows/services/org.1.89ce64b3-5e63-440c-ae65-cbbe2f7a08c0_wms', 'bplgelt', 'text/plain'), lies: (s) => bwAusText(s), vollstaendig: false, ohne: (ags) => (ags.startsWith('081') ? 'Der Dienst enthält keine Pläne aus dem Regierungsbezirk Stuttgart.' : null), abdeckung: 'Bestand der Regierungspräsidien Karlsruhe, Freiburg und Tübingen (im Dezember 2026 Pläne aus 730 Gemeinden), ohne Plandokument. ' + TEIL, quelle: '© Daten aus dem Geoportal Raumordnung Baden-Württemberg', mitStand: true, lizenz: 'dl-de/by-2-0' },
  '16': { land: 'Thüringen', url: wfs('https://www.geoproxy.geoportal-th.de/geoproxy/services/kommunal/komm_wfs', 'kommunal:komm_bp', 9, 25832), mittel: 9, lies: (s, x, y) => thueringenAusGml(s, x, y), vollstaendig: false, abdeckung: 'Von den Kommunen bereitgestellte Pläne. ' + TEIL, quelle: '© GDI-Th, kommunale Bauleitpläne', lizenz: 'CC BY 4.0' },
  '13': { land: 'Mecklenburg-Vorpommern', url: wfs('https://www.geodaten-mv.de/dienste/bauleitplan_wfs', 'sm:B_Plan_wfs', 15, 25833), mittel: 15, lies: (s, x, y) => mvAusGml(s, x, y), vollstaendig: false, abdeckung: 'Bau- und Planungsportal des Landes, laut Dienst ohne Anspruch auf Vollständigkeit und Aktualität. ' + TEIL, quelle: 'Land Mecklenburg-Vorpommern, Bau- und Planungsportal M-V', lizenz: 'dl-de/by-2-0' },
  '07': { land: 'Rheinland-Pfalz', url: (lon, lat) => `https://www.geoportal.rlp.de/spatial-objects/557/collections/gdi-rp:bplan_polygon/items?f=json&limit=50&bbox=${kasten(lon, lat).join(',')}`, json: true, lies: rlpAusJson, vollstaendig: false, abdeckung: 'Register der Bebauungspläne, die Gemeinden an die Geodateninfrastruktur des Landes gemeldet haben (im Dezember 2026 rund 15.000), ohne Rechtsstand, ohne Datum der Rechtskraft und ohne Plandokument; große Städte wie Mainz, Trier, Kaiserslautern und Ludwigshafen fehlen. ' + TEIL, quelle: 'Zentrale Stelle GDI-RP, Bebauungspläne Rheinland-Pfalz', lizenz: 'dl-de/by-2-0' },
  '01': { land: 'Schleswig-Holstein', url: wfs('https://service.gdi-sh.de/WFS_SH_PLANUNG', 'xplan:BP_Plan', 9, 25832), mittel: 9, lies: (s, x, y) => shAusGml(s, x, y), vollstaendig: false, abdeckung: 'Im Dezember 2026 nur rund 700 Pläne aus 91 Gemeinden, gut die Hälfte davon aus Flensburg. ' + TEIL, quelle: '© GDI-SH, Planungsdaten', lizenz: 'dl-de/by-2-0' },
};
export const OHNE = {
  '09': 'Bayern: Der Dienst der Landesverwaltung steht unter CC BY-ND 4.0 (keine Bearbeitung) und enthält nur teilnehmende Kommunen; eingebunden ist nur der Landkreis Amberg-Sulzbach mit eigenem Dienst.',
  '14': 'Sachsen: Der Dienst des Raumplanungsinformationssystems nennt keine offene Lizenz.',
  '15': 'Sachsen-Anhalt: Laut Metadaten des XPlanung-Dienstes bedarf die Verwendung auf anderen Websites der Zustimmung der jeweiligen Kommune.',
  '10': 'Saarland: Die Rechte liegen laut Dienst bei den einzelnen Gemeinden, keine offene Lizenz.',
  '06': 'Hessen: kein landesweiter Dienst; eingebunden sind Frankfurt am Main, die Kreise Fulda, Limburg-Weilburg, Rheingau-Taunus, Hochtaunus, Groß-Gerau, Wetterau und Bergstraße, die Städte Hanau, Maintal, Dietzenbach, Hofheim am Taunus, Hochheim am Main, Ober-Ramstadt und Oberzent, die Gemeinden Eppertshausen, Modautal, Münster, Otzberg und Roßdorf sowie (nur nicht kommerziell) die Kreise Hersfeld-Rotenburg, Schwalm-Eder und Werra-Meißner.',
  '03': 'Niedersachsen: kein landesweiter Dienst gefunden.',
};
export const HINWEIS = 'Angezeigt werden Pläne, die laut Dienst in Kraft sind; Änderungen, Teilaufhebungen und Pläne im Verfahren können fehlen. Verbindlich sind allein die Planurkunde und die Auskunft der Gemeinde. Wo kein Bebauungsplan gilt, richtet sich die Zulässigkeit eines Vorhabens nach §§ 34 und 35 BauGB.';

export async function bebauungsplanAm(ctx, lon, lat, holen = fetch, { nk = false } = {}) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = await kreisFuerRegister(ctx, lon, lat, kreisAt(kg, lon, lat), STAEDTE), L = ags && (STAEDTE[ags] || LAENDER[ags.slice(0, 2)]);
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  const fuss = { land: L.land, abdeckung: L.abdeckung, im_dienst_vollstaendig: L.vollstaendig, hinweis: HINWEIS, quelle: L.quelle + (L.mitStand ? ', Stand ' + new Date().toISOString().slice(0, 10) : ''), lizenz: L.lizenz };
  const aus = L.ohne && L.ohne(ags); if (aus) return { abgedeckt: false, grund: aus, land: L.land };
  const nka = L.nk ? nkAngabe(!!nk, L.nk.teile, L.nk.bedingung, L.nk.quelle, L.nk.lizenz) : null;
  if (L.nk && !nk) return { abgedeckt: false, land: L.land, grund: L.land + ': Die Bebauungspläne gibt der Dienst nur für nicht kommerzielle Zwecke frei.', nur_nicht_kommerziell: nka };
  if (L.lizenz_hinweis) fuss.lizenz_hinweis = L.lizenz_hinweis;
  if (nka) Object.assign(fuss, { nutzung: NK.klasse, nur_nicht_kommerziell: nka });
  if (L.stadt) { // eigener Dienst der Stadt: mehrere Abrufe, Prüfung Punkt in Fläche hier, dazu Pläne im Verfahren
    const texte = await Promise.all(L.urls(lon, lat).map(async (u) => { const a = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
      if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }));
    const { plaene: roh, im_verfahren } = L.lies(texte, lon, lat), plaene = roh.filter((p, i) => p.name && roh.findIndex((q) => q.name === p.name && q.in_kraft_seit === p.in_kraft_seit) === i);
    plaene.sort((p, q) => (q.in_kraft_seit || '').localeCompare(p.in_kraft_seit || ''));
    return { abgedeckt: true, nur_stadt: true, anzahl: plaene.length, plaene, im_verfahren: im_verfahren.filter((p) => p.name), ...fuss };
  }
  const a = await holen(L.url(lon, lat), { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
  if (!a.ok) throw new Error('HTTP ' + a.status);
  const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes');
  const [x, y] = L.mittel ? utm(lon, lat, L.mittel) : [lon, lat];
  const roh = L.json ? L.lies(JSON.parse(s), lon, lat) : L.lies(s, x, y), plaene = roh.filter((p, i) => p.name && roh.findIndex((q) => q.name === p.name && q.in_kraft_seit === p.in_kraft_seit) === i);
  plaene.sort((p, q) => (q.in_kraft_seit || '').localeCompare(p.in_kraft_seit || ''));
  return { abgedeckt: true, anzahl: plaene.length, plaene, ...fuss };
}
