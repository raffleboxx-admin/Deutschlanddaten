// Denkmalschutz am Punkt: je Land ein offener Kartendienst der Denkmalbehörde (Register LAENDER). Geprüft am 10. Dezember 2026.
// Die übrigen Länder stehen mit Begründung in OHNE (docs/recherche/denkmal.md); STAEDTE: einzelne Städte mit eigenem Dienst. Erweitert am 13. Dezember 2026.
import { kreisAt, geduldig, wmsPunkt, inPolygon, nkAngabe, NK } from './core.js';
import { utm } from './bebauungsplan.js';
import { kreiseGeo, datei, bloeckeImUmkreis } from './dateien.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
export const HH_ART = { kd_gebaeude: 'Baudenkmal', kd_gebaeude_unterirdisch: 'Baudenkmal (unterirdisch)', kd_ensembles: 'Ensemble', kd_flaechen_gartendenkmale: 'Gartendenkmal', welterbe_kernzone: 'UNESCO-Welterbe (Kernzone)', welterbe_pufferzone: 'UNESCO-Welterbe (Pufferzone)' };
// zweiter Hamburger Dienst (Archäologisches Museum Hamburg): Bodendenkmalpflege
export const HH_BODEN = { bodendenkmal: 'Bodendenkmal', fundplaetze_elemente_bodendenkmale: 'Bodendenkmal', ensemble_elemente_grabungsschutzgebiet: 'Grabungsschutzgebiet', ensemble_elemente_huegelgraebergruppe: 'Hügelgräbergruppe', ensemble_elemente_ortsstadtkern: 'Historischer Orts- oder Stadtkern (Bodendenkmalpflege)', ensemble_elemente_archvorbehaltsflaeche: 'Archäologische Vorbehaltsfläche', ensemble_elemente_erwartungsflaeche: 'Archäologische Erwartungsfläche' };
const HH_ALLE = { ...HH_ART, ...HH_BODEN };
export const HE_ART = { baudenkmal: 'Baudenkmal', flaechendenkmal: 'Flächendenkmal (Gesamtanlage)', archaeologischesDenkmal: 'Bodendenkmal' };
export const BE_EBENEN = 'a_baudenkmal,b_bodendenkmal,c_gartendenkmal,d_denkmalbereich_gesamtanlage,e_denkmalbereich_ensemble';

export function hamburgAusXml(xml) {
  return [...String(xml || '').matchAll(/<de\.hh\.up:(\w+) [^>]*fid=[^>]*>([\s\S]*?)<\/de\.hh\.up:\1>/g)].map((m) => { const p = Object.fromEntries([...m[2].matchAll(/<de\.hh\.up:(\w+)>([^<]*)</g)].map((f) => [f[1], f[2]]));
    return HH_ALLE[m[1]] ? { art: HH_ALLE[m[1]], name: t(p.bezeichnung) || t(p.wk_objekt) || t(p.ensembles_name) || t(p.fundplatzbezeichnung), nummer: t(p.fisid) || t(p.denkmal_id_hh), bauzeit: t(p.baujahr), typ: t(p.bautyp), verweis: null } : null; }).filter(Boolean);
}
// Berlin liefert bei mehreren Ebenen mehrere JSON-Dokumente hintereinander; deshalb werden die drei Felder aus dem Text gelesen
export function berlinAusText(s) {
  return [...String(s || '').matchAll(/"Denkmalnummer"\s*:\s*"([^"]*)"\s*,\s*"Weitere Informationen"\s*:\s*"([^"]*)"\s*,\s*"Denkmalart"\s*:\s*"([^"]*)"/g)].map((m) => ({ art: t(m[3]) || 'Denkmal', name: null, nummer: t(m[1]), bauzeit: null, typ: null, verweis: link(m[2]) }));
}
export function hessenAusJson(j) {
  return ((j && j.features) || []).map((f) => f.properties || {}).filter((p) => HE_ART[p.siteDesignation]).map((p) => ({ art: HE_ART[p.siteDesignation], name: t(String(p.siteName || '').split('_').slice(1).join(', ')) || t(p.siteName), nummer: t(p.inspireID), bauzeit: null, typ: null, verweis: link(p.publicationSource) }));
}
// Brandenburg (BLDAM): nur Bodendenkmale und Grabungsschutzgebiete; der Dienst nennt Nummer, Kreiskürzel und ein Datum ohne Erläuterung
const BB_ART = { 'Bodendenkmal-Flaechen': 'Bodendenkmal', 'Bodendenkmal-Grabungsschutzgebiete': 'Grabungsschutzgebiet' };
export function brandenburgAusGml(xml) {
  return [...String(xml || '').matchAll(/<(Bodendenkmal-[\w-]+)_feature>([\s\S]*?)<\/\1_feature>/g)].map((m) => { const nr = (m[2].match(/<id>([^<]*)</) || [])[1];
    return BB_ART[m[1]] ? { art: BB_ART[m[1]], name: null, nummer: t(nr), bauzeit: null, typ: null, verweis: null } : null; }).filter(Boolean);
}
const wms = (basis, ebenen, format, mehr = '') => (lon, lat) => wmsPunkt(basis, ebenen, lon, lat, { version: '1.1.1', format: encodeURIComponent(format), anzahl: 20, mehr });
// NRW: Liste im Aufbau, ganze Städte fehlen noch. Deshalb zwei Schritte: erst der Punkt (Flächen ± 3 m, Adresspunkte ± 20 m),
// ohne Treffer dann die Zahl der Einträge im Umkreis von 1 km; null heißt „hier nicht erfasst“, nicht „kein Denkmal“.
const NW = 'https://www.wfs.nrw.de/wfs/denkmal?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=denkmal:denkmal_';
const nwUrl = (typ, x, y, d, mehr) => `${NW}${typ}&BBOX=${Math.round(x - d)},${Math.round(y - d)},${Math.round(x + d)},${Math.round(y + d)},urn:ogc:def:crs:EPSG::25832${mehr}`;
export function nrwAusGml(xml) {
  return [...String(xml || '').matchAll(/<denkmal:denkmal_(?:flaechen|punkte|linien) [^>]*>([\s\S]*?)<\/denkmal:denkmal_(?:flaechen|punkte|linien)>/g)].map((m) => { const p = Object.fromEntries([...m[1].matchAll(/<denkmal:(\w+)>([^<]*)</g)].map((f) => [f[1], f[2]]));
    if ((p.status && p.status !== 'gueltig') || p.freigabe === 'nein' || !t(p.kategorie)) return null;
    return { art: t(p.kategorie), name: [t(p.bezeichnung), t(p.anschrift)].filter(Boolean).join(', ') || null, nummer: t(p.nummer), bauzeit: null, typ: null, verweis: null }; }).filter(Boolean);
}
export const nrwTreffer = (xml) => { const m = String(xml || '').match(/numberMatched="(\d+)"/); if (!m) throw new Error('unerwartete Antwort'); return Number(m[1]); };
async function nrw(lon, lat, frageText) {
  const [x, y] = utm(lon, lat, 9);
  // Kommt statt der Sammlung etwas anderes (auch aus dem Zwischenspeicher), einmal an diesem vorbei neu fragen
  const sammlung = async (url) => { const s = await frageText(url).catch(() => ''); return /FeatureCollection/.test(s) ? s : frageText(url + '&_=' + Date.now()); };
  const [a, b] = await Promise.all([sammlung(nwUrl('flaechen', x, y, 3, '&COUNT=10')), sammlung(nwUrl('punkte', x, y, 20, '&COUNT=10'))]);
  if (!/FeatureCollection/.test(a) || !/FeatureCollection/.test(b)) throw new Error('unerwartete Antwort');
  const denkmale = [...nrwAusGml(a), ...nrwAusGml(b)]; if (denkmale.length) return { denkmale };
  const [c, e] = await Promise.all([frageText(nwUrl('flaechen', x, y, 1000, '&RESULTTYPE=hits')), frageText(nwUrl('punkte', x, y, 1000, '&RESULTTYPE=hits'))]);
  const n = nrwTreffer(c) + nrwTreffer(e);
  return { denkmale, im_umkreis_1km: n, nicht_erfasst: n === 0 };
}
// Kurzer Name aus einem langen Listentext: erste Zeile, höchstens 160 Zeichen
const kurz = (s) => { const z = t(String(s || '').split(/[\r\n]/)[0]); return z && z.length > 160 ? z.slice(0, z.lastIndexOf(' ', 157)) + ' …' : z; };
const D = (art, name, nummer, mehr = {}) => ({ art, name: t(name), nummer: t(nummer), bauzeit: null, typ: null, verweis: null, ...mehr });
const geo = (s) => { const j = JSON.parse(s); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features; };
const bb4326 = (lon, lat, m) => { const dy = m / 111320, dx = m / (111320 * Math.cos(lat * Math.PI / 180)); return [lat - dy, lon - dx, lat + dy, lon + dx].map((v) => v.toFixed(6)).join(',') + ',urn:ogc:def:crs:EPSG::4326'; };

// Baden-Württemberg (Landesamt für Denkmalpflege, WFS über owsproxy des LGL): BBOX vergleicht nur Rechtecke, deshalb DWITHIN in EPSG:25832
const BW_TYPEN = [['WFS_LAD_Kulturdenkmale_Bau_Kunstdenkmalpflege', 'v_bau_kunstdenkmalpflege_kulturdenkmale', 'Kulturdenkmal (Bau- und Kunstdenkmalpflege)'], ['WFS_LAD_Kulturdenkmale_Bau_Kunstdenkmalpflege', 'v_bau_kunstdenkmalpflege_gesamtanlagen', 'Gesamtanlage'],
  ['WFS_LAD_Archaeologische_Kulturdenkmale_BW', 'v_archaeologie_kulturdenkmale', 'Archäologisches Kulturdenkmal'], ['WFS_LAD_Archaeologische_Kulturdenkmale_BW', 'v_archaeologie_grabungsschutzgebiete', 'Grabungsschutzgebiet']];
export const bwUrl = (dienst, typ, x, y) => `https://owsproxy.lgl-bw.de/owsproxy/wfs/${dienst}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${typ}&OUTPUTFORMAT=application/json&COUNT=20&CQL_FILTER=${encodeURIComponent(`DWITHIN(geom,POINT(${x.toFixed(1)} ${y.toFixed(1)}),3,meters)`)}`;
export const bwAusJson = (s, art) => geo(s).map((f) => f.properties || {}).map((p) => D(art, t(p.name) || kurz(p.info), p.objektid)).filter((d) => d.name || d.nummer);
async function bw(lon, lat, frageText) {
  const [x, y] = utm(lon, lat, 9);
  return { denkmale: (await Promise.all(BW_TYPEN.map(async ([d, typ, art]) => bwAusJson(await frageText(bwUrl(d, typ, x, y)), art)))).flat() };
}
// Saarland (Landesdenkmalamt, ArcGIS-WFS): Umkreis nur in EPSG:4326 mit Breite, Länge; Baudenkmale sind Punkte (± 30 m), Grabungsschutzgebiete Flächen (± 3 m)
const SL_TYPEN = [['Baudenkmale', 30, 'Baudenkmal'], ['Bodendenkmal', 30, 'Bodendenkmal'], ['Grabungsschutzgeb', 3, 'Grabungsschutzgebiet']];
export const slUrl = (typ, lon, lat, m) => `https://geoportal.saarland.de/arcgis/services/Internet/Denkmalschutz/MapServer/WFSServer?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=Denkmalschutz:${typ}&BBOX=${bb4326(lon, lat, m)}&COUNT=50&OUTPUTFORMAT=GEOJSON`;
export const slAusJson = (s, art) => geo(s).map((f) => f.properties || {}).map((p) => D(art, [kurz(p.text_1 || p.LISTENTEXT || p.NAME), t(p.strhn_1 || p.STRASSENNAME)].filter(Boolean).join(' · ') || null, p.Id_1 || p.ID || p.NR, art === 'Grabungsschutzgebiet' ? { verordnung: t(p.RECHTSGR) } : {})).filter((d) => d.name || d.nummer);
async function sl(lon, lat, frageText) { return { denkmale: (await Promise.all(SL_TYPEN.map(async ([typ, m, art]) => slAusJson(await frageText(slUrl(typ, lon, lat, m)), art)))).flat() }; }
// Bremen (Landesamt für Denkmalpflege über GeoInformation Bremen, WFS, nur GML): Feldnamen laut GetFeatureInfo des WMS; d_4100 (Personen) wird nicht übernommen
const HB_ART = { einzeldenkmale: 'Einzeldenkmal', ensembles: 'Ensemble', bestandteile: 'Bestandteil eines Ensembles' };
export const hbUrl = (lon, lat) => `https://geodienste.bremen.de/wfs_kulturdenkmale?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=app:einzeldenkmale,app:ensembles,app:bestandteile&BBOX=${bb4326(lon, lat, 3)}&SRSNAME=urn:ogc:def:crs:EPSG::4326`;
export function bremenAusGml(xml) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  return [...xml.matchAll(/<app:(einzeldenkmale|ensembles|bestandteile)\b[^>]*>([\s\S]*?)<\/app:\1>/g)].map((m) => { const p = Object.fromEntries([...m[2].matchAll(/<app:(\w+)>([^<]*)</g)].map((f) => [f[1], f[2]]));
    return D(HB_ART[m[1]], [t(p.d_5202), [t(p.strasse), t(p.hausnr)].filter(Boolean).join(' ')].filter(Boolean).join(', '), p.objdoknr, { eingetragen: t(p.d_9427), verweis: link(t(p.link)) }); });
}
async function hb(lon, lat, frageText) { return { denkmale: bremenAusGml(await frageText(hbUrl(lon, lat))) }; }
// Niedersachsen (Denkmalatlas, OGC API Features): Daten unter CC BY-SA 4.0; der Dienst antwortet etwa jedes zweite Mal mit 404, deshalb bis zu vier Versuche (unbekannte Zusätze in der Adresse lehnt er ab, deshalb wechselt limit)
export const niUrl = (lon, lat, v) => { const dy = 3 / 111320, dx = 3 / (111320 * Math.cos(lat * Math.PI / 180)); return `https://geodatendienste.denkmalatlas.niedersachsen.de/xtraserver-webapi/denkmale/v1/collections/protectedsite/items?f=json&bbox=${[lon - dx, lat - dy, lon + dx, lat + dy].map((x) => x.toFixed(6)).join(',')}&limit=${20 + (v || 0)}`; };
export const niAusJson = (s) => geo(s).map((f) => f.properties || {}).map((p) => D(t(p.ausweisung) || 'Denkmal', p.siteName, p.objektnummer, { typ: t(p.objekttyp), verweis: link(t(p.inspireId)) }));
async function ni(lon, lat, frageText) { let f; for (let v = 0; v < 4; v++) { try { return { denkmale: niAusJson(await frageText(niUrl(lon, lat, v))) }; } catch (e) { f = e; } } throw f; }
// Sachsen-Anhalt (LDA, ArcGIS-REST hinter dem öffentlichen WMS; nicht denkmale_udb, der ist für die Behörden): CC BY-NC-ND 3.0 DE, Klasse „nur nicht kommerziell“
const ST_EBENEN = [[0, 25], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]];
export const stUrl = (ebene, lon, lat, m) => `https://www.geodatenportal.sachsen-anhalt.de/arcgis/rest/services/LDA/denkmale_public/MapServer/${ebene}/query?geometry=${lon.toFixed(6)},${lat.toFixed(6)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&distance=${m}&units=esriSRUnit_Meter&outFields=*&returnGeometry=false&f=geojson`;
export const stAusJson = (s) => geo(s).map((f) => f.properties || {}).map((p) => D(t(p.denkmal_typ) || t(p.ausweisung_art) || 'Denkmal', t(p.bezeichnung) || t(p.objekt_typ), p.objekt_nr || p.denkmal_id, { typ: t(p.ausweisung_merkmale) }));
async function st(lon, lat, frageText) { return { denkmale: (await Promise.all(ST_EBENEN.map(async ([e, m]) => stAusJson(await frageText(stUrl(e, lon, lat, m)))))).flat() }; }
// Rostock (Hansestadt, WFS, CC0): je Abfrage nur ein Typ (sonst folgt der ersten Sammlung eine Fehlermeldung); Koordinaten kommen als [Breite, Länge]; der Dienst vergleicht nur Rechtecke, deshalb Punkt in Fläche selbst
const HRO = 'baudenkmale_denkmalbereiche:hro.baudenkmale_denkmalbereiche.';
export const hroUrl = (typ, lon, lat) => `https://geo.sv.rostock.de/geodienste/baudenkmale_denkmalbereiche/wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${HRO}${typ}&OUTPUTFORMAT=application/geo%2Bjson&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${bb4326(lon, lat, 3)}`;
const flaechen = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
export function rostockAusJson(s, lon, lat, bereich) {
  return geo(s).filter((f) => { const p = flaechen(f.geometry); return !p.length || p.some((q) => inPolygon(q, lat, lon)); }).map((f) => { const p = f.properties || {};
    const adr = t(p.lage) || [t(p.strasse_name), [p.hausnummer, p.hausnummer_zusatz].filter((x) => x != null && x !== '').join('')].filter(Boolean).join(' ');
    return D(bereich ? 'Denkmalbereich' : p.gartendenkmal ? 'Baudenkmal (mit Gartendenkmal)' : 'Baudenkmal', [t(p.bezeichnung) || t(p.beschreibung), adr].filter(Boolean).join(', '), null); });
}
// Landkreis Ludwigslust-Parchim: INSPIRE-Dienst mit Lagepunkten der Baudenkmale, ohne Name und Bezeichnung (Stand Dezember 2026)
export const LUP_M = 30;
export const lupUrl = (lon, lat) => `https://geoportal.kreis-lup.de/deegree/services/baudenkmale?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ps:ProtectedSite&COUNT=50&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${bb4326(lon, lat, LUP_M)}`;
export function lupAusGml(s, lon, lat) {
  if (!/FeatureCollection/.test(s)) throw new Error('keine Antwort des Dienstes');
  const m = 111320, k = Math.cos(lat * Math.PI / 180);
  return [...s.matchAll(/<gml:pos[^>]*>\s*([\d.]+)\s+([\d.]+)\s*<\/gml:pos>/g)].map((x) => Math.round(Math.hypot((+x[1] - lat) * m, (+x[2] - lon) * m * k)))
    .filter((e) => e <= LUP_M).sort((a, b) => a - b).map((e) => D('Baudenkmal', 'Lagepunkt ' + (e < 5 ? 'am Ort' : 'in ' + e + ' m Entfernung') + ', ohne Bezeichnung im Dienst', null, { entfernung_m: e }));
}
async function lup(lon, lat, frageText) { return { denkmale: lupAusGml(await frageText(lupUrl(lon, lat)), lon, lat) }; }
async function hro(lon, lat, frageText) { return { denkmale: (await Promise.all(['baudenkmale', 'denkmalbereiche'].map(async (typ) => rostockAusJson(await frageText(hroUrl(typ, lon, lat)), lon, lat, typ === 'denkmalbereiche')))).flat() }; }
// Schleswig-Holstein: Denkmalliste als Datei (tools/denkmal_sh/build.py), Flächen in Blöcken von 0,05 Grad; Punkt in Fläche
const paare = (r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i], r[i + 1]]); return a; };
export function shImBlock(daten, x, y) {
  return daten.filter((e) => e[5].some((poly) => inPolygon(poly.map(paare), x, y))).map(([art, name, adr, gem, nr]) => D(art, [name, adr, gem].filter(Boolean).join(', '), nr));
}
// Zweite Datei: archäologische Kulturdenkmale (tools/denkmal_sh/archaeologie.py, CC0), gleiches Blockformat
async function shDatei(ctx, ordner, lon, lat) {
  const r = await datei(ctx, `/data/denkmal/${ordner}/meta.json`); if (!r.ok) return null;
  const m = await r.json(), aus = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, `/data/denkmal/${ordner}/b/`, m, lon, lat, 1)) aus.push(...shImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6)));
  return { aus, stand: m.stand };
}
async function sh(lon, lat, frageText, ctx) {
  const [b, a] = await Promise.all([shDatei(ctx, 'sh', lon, lat), shDatei(ctx, 'sh_arch', lon, lat).catch(() => null)]);
  if (!b) throw new Error('Denkmalliste Schleswig-Holstein fehlt');
  return { denkmale: [...b.aus, ...(a ? a.aus : [])], stand: a ? `Baudenkmale ${b.stand}, archäologische Denkmale ${a.stand}` : b.stand };
}
export const LAENDER = {
  '05': { land: 'Nordrhein-Westfalen', hole: nrw, geprueft: ['Baudenkmal', 'Bodendenkmal', 'Denkmalbereich', 'bewegliches Denkmal'], fehlt: 'Die Liste des Landes ist im Aufbau; viele Gemeinden, darunter Großstädte, sind noch nicht enthalten. Adresspunkte werden im Abstand bis 20 m gefunden, ein Treffer kann das Nachbarhaus sein.', quelle: 'Ministerium für Heimat, Kommunales, Bau und Digitalisierung des Landes Nordrhein-Westfalen, Listen der Denkmäler nach dem Denkmalschutzgesetz NRW (IT.NRW)', lizenz: 'dl-de/zero-2-0' },
  '02': { land: 'Hamburg', url: wms('https://geodienste.hamburg.de/HH_WMS_Denkmalschutz', Object.keys(HH_ART).join(','), 'text/xml'), url2: wms('https://geodienste.hamburg.de/HH_WMS_Denkmal_public', Object.keys(HH_BODEN).join(','), 'text/xml'), lies: hamburgAusXml, geprueft: [...new Set(Object.values(HH_ALLE))], fehlt: 'Archäologische Erwartungs- und Vorbehaltsflächen sind kein Denkmalschutz, können aber Auflagen für Erdarbeiten bedeuten.', quelle: 'Freie und Hansestadt Hamburg, zuständige Behörde (Denkmalschutzamt); Bodendenkmalpflege: Freie und Hansestadt Hamburg, Archäologisches Museum Hamburg', lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', url: (lon, lat) => { const d = 0.0003; return `https://gdi.berlin.de/services/wms/denkmale?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${BE_EBENEN}&QUERY_LAYERS=${BE_EBENEN}&INFO_FORMAT=application/json`; }, lies: berlinAusText, pruefe: /"features"/, geprueft: ['Baudenkmal', 'Bodendenkmal', 'Gartendenkmal', 'Gesamtanlage', 'Ensemble'], fehlt: 'Der Dienst nennt Nummer und Art, den Namen zeigt die verlinkte Denkmaldatenbank.', quelle: 'Geoportal Berlin, Denkmalkarte Berlin (Landesdenkmalamt)', lizenz: 'dl-de/zero-2-0' },
  '06': { land: 'Hessen', url: wms('https://geodienste.denkx.de/geoserver/denkx/wms', Object.keys(HE_ART).join(','), 'application/json', '&propertyName=inspireID,siteDesignation,siteName,publicationSource'), json: true, lies: hessenAusJson, geprueft: Object.values(HE_ART), fehlt: null, quelle: 'Landesamt für Denkmalpflege Hessen (LfDH)', lizenz: 'dl-de/by-2-0' },
  12: { land: 'Brandenburg', url: wms('https://gis-bldam-brandenburg.de/ows/bodendenkmale', Object.keys(BB_ART).join(','), 'application/vnd.ogc.gml'), lies: brandenburgAusGml, pruefe: /msGMLOutput/, nur_bodendenkmale: true, geprueft: Object.values(BB_ART), fehlt: 'Für Brandenburg sind nur Bodendenkmale und Grabungsschutzgebiete eingebunden. Baudenkmale fehlen, weil der offene Dienst sie nur für einen Teil des Landes führt. Laut Dienst keine rechtsverbindliche Grundlage; bei allen Vorhaben sind die untere Denkmalschutzbehörde und das Landesamt früh einzubeziehen.', quelle: () => '© Denkmaldaten/BLDAM ' + new Date().getFullYear() + ' (Brandenburgisches Landesamt für Denkmalpflege und Archäologisches Landesmuseum), Daten geändert', lizenz: 'dl-de/by-2-0' },
  '01': { land: 'Schleswig-Holstein', hole: sh, geprueft: ['Baudenkmal', 'Gründenkmal', 'Sachgesamtheit', 'Mehrheit von baulichen Anlagen', 'Gewässer', 'Denkmalbereich', 'Archäologisches Kulturdenkmal'], fehlt: 'Beide Listen liegen als Datei vor (Stand laut Datensatz) und enthalten die Flächen der Kulturdenkmale. Geprüft wird, ob der Punkt in der Fläche liegt; ein Punkt auf dem Gehweg vor dem Haus trifft nicht. Archäologische Interessengebiete ohne Eintrag in die Denkmalliste sind nicht enthalten.', quelle: 'Landesamt für Denkmalpflege Schleswig-Holstein, Geodaten Denkmalliste SH; Archäologisches Landesamt Schleswig-Holstein, Denkmalliste unbeweglicher archäologischer Kulturdenkmale (beide Open-Data-Portal Schleswig-Holstein)', lizenz: 'CC BY 4.0 (Baudenkmale), CC0 (archäologische Denkmale)' },
  '08': { land: 'Baden-Württemberg', hole: bw, geprueft: BW_TYPEN.map((x) => x[2]), fehlt: 'Der Dienst nennt zu jedem Denkmal nur eine Kennung und den Listentext; Treffer im Abstand bis 3 m.', quelle: 'dl-de/by-2-0: Landesamt für Denkmalpflege im Regierungspräsidium Stuttgart, www.denkmalpflege-bw.de', lizenz: 'dl-de/by-2-0' },
  10: { land: 'Saarland', hole: sl, geprueft: SL_TYPEN.map((x) => x[2]), fehlt: 'Baudenkmale führt der Dienst als Punkte; gesucht wird im Umkreis von 30 m, ein Treffer kann das Nachbarhaus sein. Die verlinkte Denkmalliste hat den Stand 1. Juli 2022.', quelle: 'Landesdenkmalamt Saarland, Geoportal Saarland (© GDI-SL)', lizenz: 'CC BY 4.0' },
  '04': { land: 'Bremen', hole: hb, geprueft: Object.values(HB_ART), fehlt: null, quelle: 'Freie Hansestadt Bremen, Senator für Kultur (Landesamt für Denkmalpflege), über GeoInformation Bremen', lizenz: 'CC BY (Version vom Herausgeber nicht angegeben)' },
  '03': { land: 'Niedersachsen', hole: ni, geprueft: ['Baudenkmal', 'archäologisches Denkmal', 'Denkmal der Erdgeschichte', 'Grabungsschutzgebiet'], fehlt: 'Das Verzeichnis ist laut Landesamt in Qualifizierung und nicht vollständig; ohne Treffer ist ein Ort nicht sicher denkmalfrei. Die Angaben stehen unter CC BY-SA 4.0: wer sie bearbeitet weitergibt, muss dieselbe Lizenz verwenden.', quelle: 'Niedersächsisches Landesamt für Denkmalpflege (NLD), Denkmalatlas Niedersachsen', lizenz: 'CC BY-SA 4.0' },
  15: { land: 'Sachsen-Anhalt', hole: st, geprueft: ['Baudenkmal', 'Kleindenkmal', 'Denkmalbereich', 'archäologisches Kulturdenkmal', 'archäologisches Flächendenkmal'], fehlt: 'Kleindenkmale führt der Dienst als Punkte; gesucht wird im Umkreis von 25 m. Die Angaben werden unverändert wiedergegeben (Lizenz ohne Bearbeitung).', quelle: 'Land Sachsen-Anhalt, Landesamt für Denkmalpflege und Archäologie Sachsen-Anhalt', lizenz: 'CC BY-NC-ND 3.0 DE',
    nk: { teile: ['Denkmäler Sachsen-Anhalt'], quelle: 'Land Sachsen-Anhalt, Landesamt für Denkmalpflege und Archäologie Sachsen-Anhalt, Denkmalinformationssystem', lizenz: 'CC BY-NC-ND 3.0 DE', bedingung: 'Alle veröffentlichten Inhalte sind gemäß der Creative Commons-Lizenz CC-BY-NC-ND 3.0 DE urheberrechtlich geschützt. (Nutzungsbedingungen des LDA)' } },
};
// Städte mit eigenem offenem Dienst in Ländern ohne Landesdienst (Schlüssel: Kreis)
export const STAEDTE = {
  // Lübeck führt seine Denkmalliste selbst; die Landesliste enthält die Stadt nicht
  '01003': { land: 'Schleswig-Holstein', stadt: 'Lübeck', ohne: 'Schleswig-Holstein: Die Hansestadt Lübeck führt ihre Denkmalliste selbst; die eingebundene Liste des Landes enthält Lübeck nicht, und ein offener Dienst der Stadt wurde nicht gefunden.' },
  13076: { land: 'Mecklenburg-Vorpommern', kreis: 'Landkreis Ludwigslust-Parchim', hole: lup, geprueft: ['Baudenkmal'], fehlt: 'Der Dienst des Landkreises Ludwigslust-Parchim führt nur Lagepunkte der Baudenkmale ohne Name, Bezeichnung oder Umriss; gezeigt werden Punkte bis ' + LUP_M + ' m um den Ort. Bodendenkmale enthält er nicht.', quelle: 'Landkreis Ludwigslust-Parchim, Baudenkmale (INSPIRE-Dienst Schutzgebiete)', lizenz: 'Datenlizenz Deutschland – Namensnennung – Version 2.0' },
  13003: { land: 'Mecklenburg-Vorpommern', stadt: 'Rostock', hole: hro, geprueft: ['Baudenkmal', 'Denkmalbereich'], fehlt: 'Eingebunden ist nur die Liste der Hansestadt Rostock; Bodendenkmale enthält sie nicht.', quelle: 'Hanse- und Universitätsstadt Rostock, Baudenkmale und Denkmalbereiche', lizenz: 'CC0 1.0' },
};
const KEIN = 'kein offener Dienst des Landes mit Punktabfrage und Lizenz gefunden.';
export const OHNE = {
  '07': 'Rheinland-Pfalz: ' + KEIN,
  '09': 'Bayern: Die Denkmaldaten stehen unter CC BY-ND 4.0 (keine Bearbeitung) und werden deshalb nicht eingebunden; Auskunft gibt der Bayerische Denkmal-Atlas.',
  13: 'Mecklenburg-Vorpommern: kein offener Dienst des Landes gefunden; eingebunden sind nur die Hansestadt Rostock und der Landkreis Ludwigslust-Parchim.',
  14: 'Sachsen: Der Dienst des Landesamts (cardo) ist offen erreichbar, nennt aber keine Lizenz („Fees: none“, in den Metadaten „Bedingungen unbekannt“); ohne Lizenz wird er nicht eingebunden.', 16: 'Thüringen: ' + KEIN,
};
export const HINWEIS = 'Abfrage der Denkmalkarte des Landes am Punkt und wenige Meter darum. Auch ohne Treffer kann Denkmalschutz berühren: Umgebungsschutz und noch nicht kartierte Denkmäler zeigt die Karte nicht. Verbindlich sind die Denkmalliste und die Auskunft der Denkmalschutzbehörde.';

export async function denkmalAm(ctx, lon, lat, holen = fetch, { nk = false } = {}) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && (STAEDTE[ags] || LAENDER[ags.slice(0, 2)]);
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  if (L.ohne) return { abgedeckt: false, land: L.land, grund: L.ohne };
  const nka = L.nk ? nkAngabe(!!nk, L.nk.teile, L.nk.bedingung, L.nk.quelle, L.nk.lizenz) : null;
  // Klasse „nur nicht kommerziell“: ohne Bestätigung keine Abfrage beim Dienst
  if (L.nk && !nk) return { abgedeckt: false, land: L.land, grund: L.land + ': Die Denkmaldaten gibt der Herausgeber nur für nicht kommerzielle Zwecke frei (' + L.nk.lizenz + ').', nur_nicht_kommerziell: nka };
  const frage = async (url) => { const a = await holen(url, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s) || (L.pruefe && !L.pruefe.test(s))) throw new Error('Fehlermeldung des Dienstes');
    return L.lies(L.json ? JSON.parse(s) : s); };
  const frageText = async (url) => { const a = await holen(url, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; };
  const eigen = L.hole ? await L.hole(lon, lat, frageText, ctx) : null;
  if (eigen && eigen.nicht_erfasst) return { abgedeckt: true, land: L.land, erfasst: false, in_denkmal: null, anzahl: 0, denkmale: [], im_umkreis_1km: 0, geprueft: L.geprueft, hinweis: 'Im Umkreis von 1 km führt der Dienst des Landes keinen einzigen Eintrag. Ob hier kein Denkmal steht oder die Gemeinde noch nicht geliefert hat, lässt sich daraus nicht erkennen. ' + L.fehlt + ' Auskunft gibt die untere Denkmalbehörde der Gemeinde.', quelle: L.quelle, lizenz: L.lizenz };
  const roh = eigen ? eigen.denkmale : (await Promise.all([L.url, L.url2].filter(Boolean).map((u) => frage(u(lon, lat))))).flat(), gesehen = new Set(), denkmale = roh.filter((d) => { const k = d.art + '|' + (d.nummer || d.name); if (gesehen.has(k)) return false; gesehen.add(k); return true; });
  return { abgedeckt: true, land: L.land, erfasst: true, in_denkmal: denkmale.some((d) => !/Erwartungsfläche|Vorbehaltsfläche/.test(d.art)), anzahl: denkmale.length, denkmale, ...(eigen && eigen.im_umkreis_1km != null ? { im_umkreis_1km: eigen.im_umkreis_1km } : {}), ...(L.nur_bodendenkmale ? { nur_bodendenkmale: true } : {}), ...(eigen && eigen.stand ? { stand: eigen.stand } : {}), geprueft: L.geprueft, hinweis: HINWEIS + (L.fehlt ? ' ' + L.fehlt : ''), quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz, ...(L.stadt ? { stadt: L.stadt } : {}), ...(L.kreis ? { kreis: L.kreis } : {}), ...(nka ? { nutzung: NK.klasse, nur_nicht_kommerziell: nka } : {}) };
}
