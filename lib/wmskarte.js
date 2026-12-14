// Kartenbilder der Länder (v1/wms): dieselben Kartendienste, die die Ortsauskunft am Punkt abfragt, als Kacheln für die Karte.
// Die Schnittstelle reicht nur Dienste aus dem Register DIENSTE weiter (feste Adresse und Ebenen, frei sind nur z, x, y),
// rechnet die Kachel in ein Rechteck um und fragt GetMap (WMS) oder export (ArcGIS REST) ab. Quelle und Lizenz je Dienst
// stammen aus den Registern der Punktabfragen, damit beide gleich bleiben. Quellen der Klasse „nur nicht kommerziell“ fehlen hier.
import { LANDESDIENSTE, EBENEN as BY_RP, BW_EBENEN, SN_DIENSTE, SL_EBENEN } from './regionalplan.js';
import { LAENDER as WASSER } from './wasserrecht.js';
import { LAENDER_STRASSE as LAERM } from './laerm.js';
import { LAENDER as GEO, BW_ING, SL_BERG, BB_ART, SN_ART } from './georisiko.js';
import { LAENDER as BRW } from './bodenrichtwert.js';

const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
// Ausdehnung der Länder (aus den Kreisgrenzen, auf 0,01° gerundet), damit die Karte nur dort Kacheln anfragt
export const LAND = {
  '01': ['Schleswig-Holstein', [8.28, 53.36, 11.3, 55.06]], '02': ['Hamburg', [9.73, 53.39, 10.32, 53.74]], '03': ['Niedersachsen', [6.65, 51.29, 11.6, 53.9]],
  '04': ['Bremen', [8.48, 53.01, 8.99, 53.61]], '05': ['Nordrhein-Westfalen', [5.9, 50.32, 9.46, 52.54]], '06': ['Hessen', [7.77, 49.39, 10.23, 51.66]],
  '07': ['Rheinland-Pfalz', [6.11, 48.97, 8.51, 50.95]], '08': ['Baden-Württemberg', [7.51, 47.53, 10.49, 49.79]], '09': ['Bayern', [8.97, 47.27, 13.84, 50.57]],
  10: ['Saarland', [6.35, 49.11, 7.41, 49.64]], 11: ['Berlin', [13.1, 52.36, 13.76, 52.67]], 12: ['Brandenburg', [11.26, 51.35, 14.77, 53.56]],
  13: ['Mecklenburg-Vorpommern', [10.59, 53.11, 14.42, 54.69]], 14: ['Sachsen', [11.88, 50.19, 15.04, 51.69]], 15: ['Sachsen-Anhalt', [10.56, 50.93, 13.19, 53.04]],
  16: ['Thüringen', [9.87, 50.21, 12.66, 51.65]] };

export const THEMEN = {
  regionalplan: { name: 'Regionalplan (Kartendienste der Länder)', hinweis: 'Zeichnerische Festlegungen der Regional- und Landesentwicklungspläne, wie die Länder sie in ihren Kartendiensten zeigen. Nordrhein-Westfalen und Thüringen stehen als Flächen in der Ebene „Regionalplan“. Verbindlich ist allein der Plan.' },
  wasser: { name: 'Hochwasser und Wasserschutz (Kartendienste der Länder)', hinweis: 'Wasserschutzgebiete, festgesetzte Überschwemmungsgebiete und, wo das Land sie anbietet, Wassertiefen bei einem hundertjährlichen Hochwasser. Maßgeblich ist die Verordnung; Auskunft gibt die untere Wasserbehörde. Wasserschutzgebiete Nordrhein-Westfalen fehlen hier, weil das Land sie nur für nicht kommerzielle Zwecke freigibt.' },
  laerm: { name: 'Straßenlärm (Lärmkartierung 2022 der Länder)', hinweis: 'Tag-Abend-Nacht-Lärmindex (Lden) der Umgebungslärmkartierung 2022, berechnet in 4 m Höhe. Kartiert sind Hauptverkehrsstraßen und Ballungsräume, nicht jede Straße.' },
  georisiko: { name: 'Georisiken und Bergbau (Kartendienste der Länder)', hinweis: 'Gefahrenhinweiskarten und Bergbauflächen der Länder. Die Karten sind Übersichten und ersetzen weder die Auskunft der Bergbehörde noch ein Baugrundgutachten.' },
  bodenrichtwert: { name: 'Bodenrichtwerte (Kartendienste der Länder)', hinweis: 'Bodenrichtwertzonen der Gutachterausschüsse mit Wert in Euro je Quadratmeter, wie die Länder sie zeigen; Beschriftungen können am Kachelrand abgeschnitten sein. Den Wert am Punkt mit Stichtag nennt die Ortsauskunft. Rheinland-Pfalz fehlt hier, weil sein Dienst jedes Kartenbild mit einem Schriftzug versieht.' } };

const q = (o) => o.quelle && (typeof o.quelle === 'function' ? o.quelle() : o.quelle);
// Eintrag: [Kennung, Thema, Land, Name, Art, Adresse, Ebenen, Quelle, Lizenz, Zusatz]
// Zusatz: minzoom (Standard 9; aus den Maßstabsgrenzen der Dienstbeschreibung, darunter zeichnet der Dienst nichts), maxzoom (Standard 18; darüber vergrößert die Karte die letzte Stufe),, crs ('3857' oder '4326'), version ('1.3.0' oder '1.1.1')
const E = (id, thema, land, name, art, url, ebenen, quelle, lizenz, z = {}) => ({ id, thema, land, name, art, url, ebenen, quelle, lizenz, minzoom: 9, maxzoom: 18, crs: '3857', version: '1.3.0', ...z });
const SN_RP = (d) => 'https://geodienste.sachsen.de/wms_rpv_' + d + '/guest';
const SNRP = LANDESDIENSTE.sn, W = WASSER, L = LAERM, G = GEO, B = BRW;
const NI = 'https://www.umweltkarten-niedersachsen.de/arcgis/rest/services/', HE = 'https://geodienste-umwelt.hessen.de/arcgis/rest/services/inspire/', SNW = 'https://luis.sachsen.de/arcgis/rest/services/wasser/', BYW = 'https://www.lfu.bayern.de/gdi/wms/wasser/';

export const DIENSTE = [
  // Regionalplan
  E('by_rp', 'regionalplan', '09', 'Regionalpläne Bayern', 'wms', 'https://risby.bayern.de/RisGate/servlet/Regionalplanung', Object.keys(BY_RP).join(','), 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern)', 'CC BY 4.0', { maxzoom: 15 }),
  E('bw_rp', 'regionalplan', '08', 'Regionalpläne Baden-Württemberg', 'wms', 'https://www.geoportal-raumordnung-bw.de/ows/services/org.1.09570b44-6616-4482-8680-90743239483d_wms', BW_EBENEN.join(','), LANDESDIENSTE.bw.quelle, LANDESDIENSTE.bw.lizenz, { minzoom: 10 }),
  ...Object.keys(SN_DIENSTE).map((d) => E('sn_rp_' + d, 'regionalplan', 14, 'Regionalpläne Sachsen: ' + d, 'wms', SN_RP(d), SN_DIENSTE[d], SNRP.quelle, SNRP.lizenz, { maxzoom: 15 })),
  E('sl_rp', 'regionalplan', 10, 'Landesentwicklungsplan Saarland, Teilabschnitt Umwelt', 'wms', 'https://geoportal.saarland.de/arcgis/services/Internet/Landesplanung/MapServer/WMSServer', Object.keys(SL_EBENEN).join(','), LANDESDIENSTE.sl.quelle, LANDESDIENSTE.sl.lizenz, { maxzoom: 14 }),
  // Hochwasser und Wasserschutz
  E('by_wsg', 'wasser', '09', 'Trinkwasserschutzgebiete Bayern', 'wms', BYW + 'wsg', 'twsg', q(W['09']), W['09'].lizenz, { maxzoom: 15 }),
  E('by_uesg', 'wasser', '09', 'Festgesetzte Überschwemmungsgebiete Bayern', 'wms', BYW + 'ueberschwemmungsgebiete', 'festsetzung', q(W['09']), W['09'].lizenz, { minzoom: 10 }),
  E('by_hq100', 'wasser', '09', 'Wassertiefen HQ100 Bayern', 'wms', BYW + 'wassertiefen', 'wt_hq100', q(W['09']), W['09'].lizenz, { minzoom: 10 }),
  E('nw_uesg', 'wasser', '05', 'Festgesetzte Überschwemmungsgebiete Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/umwelt/wasser/uesg', '6', q(W['05']), W['05'].lizenz),
  E('rp_wsg', 'wasser', '07', 'Wasser- und Heilquellenschutzgebiete Rheinland-Pfalz', 'wms', 'https://geodienste-wasser.rlp-umwelt.de/maps/wsg/wms', 'twsg_rvo,twsg_verfahren,twsg_abgegrenzt,hqsg_rvo,hqsg_verfahren,hqsg_abgegrenzt', q(W['07']), W['07'].lizenz),
  E('rp_hq100', 'wasser', '07', 'Wassertiefen HQ100 Rheinland-Pfalz', 'wms', 'https://geodienste-wasser.rlp-umwelt.de/maps/HWGK/wms', 'HQ100_akt_Land_utm32', q(W['07']), W['07'].lizenz),
  E('sl_wasser', 'wasser', 10, 'Wasserschutz- und Überschwemmungsgebiete Saarland', 'wms', 'https://geoportal.saarland.de/arcgis/services/Internet/Wasser_Internet/MapServer/WMSServer', 'Ueberschwemmungsgebiet,WSG_Wasserschutzgebiete_geplant,WSG_Wasserschutzgebiete_festgesetzt', q(W[10]), W[10].lizenz),
  E('sl_hq100', 'wasser', 10, 'Wassertiefen HQ100 Saarland', 'wms', 'https://geoportal.saarland.de/arcgis/services/Internet/Hochwasser/MapServer/WMSServer', 'Wassertiefe_HQ_100', q(W[10]), W[10].lizenz),
  E('th_wsg', 'wasser', 16, 'Wasser- und Heilquellenschutzgebiete Thüringen', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/WSG_HQSG', 'wsg_hqsg', q(W[16]), W[16].lizenz, { minzoom: 10 }),
  E('th_uesg', 'wasser', 16, 'Überschwemmungsgebiete Thüringen', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/UESG', 'uesg', q(W[16]), W[16].lizenz, { minzoom: 10 }),
  E('be_wsg', 'wasser', 11, 'Wasserschutzgebiete Berlin', 'wms', 'https://gdi.berlin.de/services/wms/wsg', 'wsg', q(W[11]), W[11].lizenz),
  E('bb_wsg', 'wasser', 12, 'Wasserschutzgebiete Brandenburg', 'wms', 'https://maps.brandenburg.de/services/wms/wsg', 'Wasserschutzgebiete', q(W[12]), W[12].lizenz),
  E('ni_wsg', 'wasser', '03', 'Trinkwasser- und Heilquellenschutzgebiete Niedersachsen', 'arc', NI + 'Hydro_wms/MapServer', '5,7', q(W['03']), W['03'].lizenz),
  E('ni_uesg', 'wasser', '03', 'Überschwemmungsgebiete Niedersachsen', 'arc', NI + 'HWSchutz_wms/MapServer', '39,40', q(W['03']), W['03'].lizenz),
  E('he_wsg', 'wasser', '06', 'Trinkwasser- und Heilquellenschutzgebiete Hessen', 'arc', HE + 'bewirtschaftungsgebiete/MapServer', '1', q(W['06']), W['06'].lizenz),
  E('he_uesg', 'wasser', '06', 'Überschwemmungsgebiete Hessen', 'arc', HE + 'gebiete_naturbedingter_risiken/MapServer', '3', q(W['06']), W['06'].lizenz, { minzoom: 13 }),
  E('sn_wsg', 'wasser', 14, 'Trinkwasser- und Heilquellenschutzgebiete Sachsen', 'arc', SNW + 'wasserschutzgebiete/MapServer', '0,1,2,3', q(W[14]), W[14].lizenz),
  E('sn_uesg', 'wasser', 14, 'Festgesetzte Überschwemmungsgebiete Sachsen', 'arc', SNW + 'ueg_uegef/MapServer', '1', q(W[14]), W[14].lizenz, { minzoom: 10 }),
  // Straßenlärm (Lden)
  E('nw_laerm', 'laerm', '05', 'Straßenlärm Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/umwelt/laerm_stufe4', 'STR_DEN', L['05'].quelle, L['05'].lizenz, { minzoom: 13 }),
  E('by_laerm_ball', 'laerm', '09', 'Straßenlärm Ballungsräume Bayern', 'wms', 'https://www.lfu.bayern.de/gdi/wms/laerm/ballungsraeume', 'aggroadlden2022', L['09'].quelle, L['09'].lizenz),
  E('by_laerm_hvs', 'laerm', '09', 'Straßenlärm Hauptverkehrsstraßen Bayern', 'wms', 'https://www.lfu.bayern.de/gdi/wms/laerm/hauptverkehrsstrassen', 'mroadbylden2022', L['09'].quelle, L['09'].lizenz),
  E('ni_laerm', 'laerm', '03', 'Straßenlärm Niedersachsen', 'wms', 'https://www.umweltkarten-niedersachsen.de/arcgis/services/GAV_wms/MapServer/WMSServer', encodeURIComponent('Straßenlärm_Lden_20228123'), L['03'].quelle, L['03'].lizenz),
  E('he_laerm', 'laerm', '06', 'Straßenlärm Hessen', 'wms', 'https://geodienste-umwelt.hessen.de/arcgis/services/laerm/laerm_oden/MapServer/WMSServer', 'Hessen_2022_Laerm_PLUS_Strassen_LDEN', L['06'].quelle, L['06'].lizenz),
  E('sn_laerm', 'laerm', 14, 'Straßenlärm Sachsen', 'wms', 'https://www.luis.sachsen.de/arcgis/services/laerm/laermkartierung/MapServer/WMSServer', '9', L[14].quelle, L[14].lizenz, { minzoom: 14 }),
  E('bb_laerm', 'laerm', 12, 'Straßenlärm Brandenburg', 'wms', 'https://inspire.brandenburg.de/services/laerm_wms', 'bb_strasse_lden2022,pdm_strasse_lden2022', L[12].quelle, L[12].lizenz),
  E('th_laerm', 'laerm', 16, 'Straßenlärm Thüringen', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/LAERM', 'laermindex_tan', L[16].quelle, L[16].lizenz, { minzoom: 10 }),
  E('be_laerm', 'laerm', 11, 'Straßenlärm Berlin', 'wms', 'https://gdi.berlin.de/services/wms/ua_stratlaerm_2022', 'bb_strasse_gesamt_den2022', 'Geoportal Berlin, Umweltatlas: Strategische Lärmkarten 2022', 'dl-de/zero-2-0'),
  // Georisiken und Bergbau
  E('by_geo', 'georisiko', '09', 'Gefahrenhinweiskarte Bayern', 'wms', 'https://www.lfu.bayern.de/gdi/wms/geologie/georisiken', 'ghk_senkungsgebiete,ghk_dol_erdf,ghk_rutschanf,ghk_tief_rutsch,ghk_hang,ghk_sturz_o_wald', q(G['09']), G['09'].lizenz, { minzoom: 12 }),
  E('bw_geo', 'georisiko', '08', 'Ingenieurgeologische Gefahrenhinweiskarte Baden-Württemberg', 'wms', 'https://services.lgrb-bw.de/ms/lgrb_geola_ing', Object.keys(BW_ING).join(','), q(G['08']), G['08'].lizenz, { maxzoom: 16 }),
  E('nw_erdbeben', 'georisiko', '05', 'Erdbebenzonen Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/gd/erdbeben', 'Erdbebenzonen', q(G['05']), G['05'].lizenz, { minzoom: 7 }),
  E('sl_berg', 'georisiko', 10, 'Bergbauberechtigungen Saarland', 'wms', 'https://geoportal.saarland.de/arcgis/services/Internet/Bergbau_Internet/MapServer/WMSServer', Object.keys(SL_BERG).join(','), q(G[10]), G[10].lizenz, { maxzoom: 13 }),
  E('bb_berg', 'georisiko', 12, 'Bergbau und Altbergbau Brandenburg', 'wms', 'https://inspire.brandenburg.de/services/bergbau_wms', Object.keys(BB_ART).join(','), q(G[12]), G[12].lizenz),
  E('sn_hohlraum', 'georisiko', 14, 'Hohlraumkarte Sachsen', 'wms', 'https://geodienste.sachsen.de/wms_oba_hohlraumkarte/guest', Object.keys(SN_ART).join(','), q(G[14]), G[14].lizenz, { maxzoom: 15 }),
  // Bodenrichtwerte
  E('nw_brw', 'bodenrichtwert', '05', 'Bodenrichtwerte Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/boris/wms_nw_brw', '2,3,5,6,8,9,11,12,14,15,17,18,20,21', B['05'].quelle, B['05'].lizenz, { minzoom: 13 }),
  E('bb_brw', 'bodenrichtwert', 12, 'Bodenrichtwerte Brandenburg', 'wms', 'https://isk.geobasis-bb.de/ows/boris_wms', 'bbv_pg_zobau_2026,bbv_pg_zolf_2026', B[12].quelle, B[12].lizenz, { minzoom: 13 }),
  E('sn_brw', 'bodenrichtwert', 14, 'Bodenrichtwerte Sachsen', 'wms', 'https://www.landesvermessung.sachsen.de/fp/httpproxy/svcdep/wms/boris_aktuell', 'brw_akt', B[14].quelle, B[14].lizenz, { minzoom: 14 }),
  E('st_brw', 'bodenrichtwert', 15, 'Bodenrichtwerte Sachsen-Anhalt', 'wms', 'https://www.geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026', 'Bauland,Landwirtschaft', B[15].quelle, B[15].lizenz, { minzoom: 12 }),
];
export const DIENST = Object.fromEntries(DIENSTE.map((d) => [d.id, d]));

const R = 20037508.342789244;
/** Rechteck einer Kachel z/x/y in Web-Mercator (Meter). */
export function kachelRechteck(z, x, y) { const s = (2 * R) / 2 ** z; return [-R + x * s, R - (y + 1) * s, -R + (x + 1) * s, R - y * s]; }
const zuGrad = ([mx, my]) => [(mx / R) * 180, (Math.atan(Math.exp((my / R) * Math.PI)) * 360) / Math.PI - 90];
/** Adresse des Kartenbilds für eine Kachel. */
export function kachelUrl(d, z, x, y, px = 256) {
  const b = kachelRechteck(z, x, y);
  if (d.art === 'arc') return `${d.url}/export?bbox=${b.map((v) => v.toFixed(2)).join(',')}&bboxSR=3857&imageSR=3857&size=${px},${px}&format=png32&transparent=true&layers=show:${d.ebenen}&f=image`;
  const v13 = d.version === '1.3.0', sep = d.url.includes('?') ? '&' : '?';
  let crs = 'EPSG:3857', box = b.map((v) => v.toFixed(2));
  if (d.crs === '4326') { const [w, s] = zuGrad([b[0], b[1]]), [o, n] = zuGrad([b[2], b[3]]); crs = 'EPSG:4326'; box = (v13 ? [s, w, n, o] : [w, s, o, n]).map((v) => v.toFixed(7)); }
  return `${d.url}${sep}SERVICE=WMS&VERSION=${d.version}&REQUEST=GetMap&LAYERS=${d.ebenen}&STYLES=&${v13 ? 'CRS' : 'SRS'}=${crs}&BBOX=${box.join(',')}&WIDTH=${px}&HEIGHT=${px}&FORMAT=image/png&TRANSPARENT=TRUE`;
}
/** Adressen der Legenden (WMS: GetLegendGraphic je Ebene; ArcGIS REST: legend als JSON). */
export function legendeUrls(d) {
  if (d.art === 'arc') return [`${d.url}/legend?f=json`];
  const sep = d.url.includes('?') ? '&' : '?';
  return d.ebenen.split(',').map((e) => `${d.url}${sep}SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&FORMAT=image/png&SLD_VERSION=1.1.0&LAYER=${e}`);
}

// Leere, durchsichtige Kachel (1 × 1 Bildpunkt), wenn der Dienst kein Bild liefert
const LEER = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYGBgAAAABQABeqhXUAAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const bild = (body, ttl, extra = {}) => new Response(body, { headers: { 'content-type': 'image/png', 'cache-control': `public, max-age=${ttl}`, 'access-control-allow-origin': '*', ...extra } });
export const leereKachel = (grund) => bild(LEER, 120, { 'x-kachel': grund });

/** Bild einer Kachel holen; liefert der Dienst kein Bild, ein zweiter Versuch mit Zusatz in der Adresse (Cache umgehen), dann eine leere Kachel. */
export async function kachel(d, z, x, y, holen = fetch) {
  const u = kachelUrl(d, z, x, y);
  for (const a of [u, u + '&_v=1']) {
    try {
      const r = await holen(a, { cf: CACHE, headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(15000) });
      const typ = r.headers.get('content-type') || '';
      if (r.ok && /^image\//.test(typ)) return bild(await r.arrayBuffer(), 86400, { 'content-type': typ });
    } catch (e) { /* nächster Versuch */ }
  }
  return leereKachel('Dienst des Landes lieferte kein Bild');
}

/** Übersicht für die Karte: Themen und Dienste mit Kachel-Vorlage, Ausdehnung, Quelle und Lizenz. */
export function verzeichnis() {
  return { themen: Object.entries(THEMEN).map(([id, t]) => ({ id, ...t, laender: [...new Set(DIENSTE.filter((d) => d.thema === id).map((d) => LAND[d.land][0]))] })),
    dienste: DIENSTE.map((d) => ({ id: d.id, thema: d.thema, land: LAND[d.land][0], name: d.name, minzoom: d.minzoom, maxzoom: d.maxzoom, bounds: LAND[d.land][1], kachel: `/api/v1/wms?dienst=${d.id}&z={z}&x={x}&y={y}`, legende: `/api/v1/wms?dienst=${d.id}&legende=0`, legenden: d.art === 'arc' ? 1 : d.ebenen.split(',').length, legende_art: d.art === 'arc' ? 'json' : 'bild', quelle: d.quelle, lizenz: d.lizenz })),
    hinweis: 'Kartenbilder aus den Kartendiensten der Länder, unverändert weitergereicht und einen Tag zwischengespeichert. Fällt ein Dienst aus, bleibt die Kachel leer. Angaben am Punkt mit Quelle und Stand nennt die Ortsauskunft.' };
}

/** Legende eines Dienstes: Bild der i-ten Ebene (WMS) oder Einträge mit Bild als data-URL (ArcGIS REST). */
export async function legende(d, i, holen = fetch) {
  const u = legendeUrls(d)[i]; if (!u) return null;
  const r = await holen(u, { cf: CACHE, headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('Status ' + r.status);
  if (d.art !== 'arc') { const typ = r.headers.get('content-type') || ''; if (!/^image\//.test(typ)) throw new Error('kein Bild'); return { bild: await r.arrayBuffer(), typ }; }
  const j = await r.json(), will = new Set(d.ebenen.split(',').map(Number));
  return { eintraege: (j.layers || []).filter((l) => will.has(l.layerId)).flatMap((l) => (l.legend || []).map((e) => ({ ebene: l.layerName, text: will.size > 1 && e.label ? l.layerName + ': ' + e.label : e.label || l.layerName, bild: 'data:' + (e.contentType || 'image/png') + ';base64,' + e.imageData }))) };
}
