// Kartenbilder der Länder (v1/wms): dieselben Kartendienste, die die Ortsauskunft am Punkt abfragt, als Kacheln für die Karte.
// Die Schnittstelle reicht nur Dienste aus dem Register DIENSTE weiter (feste Adresse und Ebenen, frei sind nur z, x, y),
// rechnet die Kachel in ein Rechteck um und fragt GetMap (WMS) oder export (ArcGIS REST) ab. Quelle und Lizenz je Dienst
// stammen aus den Registern der Punktabfragen, damit beide gleich bleiben. Quellen der Klasse „nur nicht kommerziell“ fehlen hier.
import { LANDESDIENSTE, EBENEN as BY_RP, BW_EBENEN, SN_DIENSTE, SL_EBENEN } from './regionalplan.js';
import { LAENDER as WASSER } from './wasserrecht.js';
import { LAENDER_STRASSE as LAERM } from './laerm.js';
import { LAENDER as GEO, BW_ING, SL_BERG, BB_ART, SN_ART } from './georisiko.js';
import { LAENDER as BRW } from './bodenrichtwert.js';
import { LAENDER as BPL, STAEDTE as BPS } from './bebauungsplan.js';
import { LAENDER as DKM, STAEDTE as DKS, HH_ART, HH_BODEN, HE_ART, BE_EBENEN } from './denkmal.js';

const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
// Ausdehnung der Länder (aus den Kreisgrenzen, auf 0,01° gerundet), damit die Karte nur dort Kacheln anfragt
export const LAND = {
  '00': ['Deutschland', [5.86, 47.27, 15.05, 55.06]],
  '01': ['Schleswig-Holstein', [8.28, 53.36, 11.3, 55.06]], '02': ['Hamburg', [9.73, 53.39, 10.32, 53.74]], '03': ['Niedersachsen', [6.65, 51.29, 11.6, 53.9]],
  '04': ['Bremen', [8.48, 53.01, 8.99, 53.61]], '05': ['Nordrhein-Westfalen', [5.9, 50.32, 9.46, 52.54]], '06': ['Hessen', [7.77, 49.39, 10.23, 51.66]],
  '07': ['Rheinland-Pfalz', [6.11, 48.97, 8.51, 50.95]], '08': ['Baden-Württemberg', [7.51, 47.53, 10.49, 49.79]], '09': ['Bayern', [8.97, 47.27, 13.84, 50.57]],
  10: ['Saarland', [6.35, 49.11, 7.41, 49.64]], 11: ['Berlin', [13.1, 52.36, 13.76, 52.67]], 12: ['Brandenburg', [11.26, 51.35, 14.77, 53.56]],
  13: ['Mecklenburg-Vorpommern', [10.59, 53.11, 14.42, 54.69]], 14: ['Sachsen', [11.88, 50.19, 15.04, 51.69]], 15: ['Sachsen-Anhalt', [10.56, 50.93, 13.19, 53.04]],
  16: ['Thüringen', [9.87, 50.21, 12.66, 51.65]] };
// Ausdehnung einzelner Kreise für Dienste von Kreisen und Städten (Gemeinden: Kreis, in dem sie liegen)
const KREIS = { 13003: [11.99, 54.05, 12.27, 54.25], 14612: [13.58, 50.97, 13.97, 51.18], '06412': [8.47, 50.01, 8.8, 50.23], '06431': [8.35, 49.39, 8.96, 49.76], '06432': [8.51, 49.72, 9.05, 50], '06433': [8.28, 49.72, 8.64, 50.09],
  '06434': [8.34, 50.16, 8.72, 50.42], '06435': [8.78, 50.06, 9.75, 50.47], '06436': [8.31, 49.99, 8.61, 50.21], '06437': [8.78, 49.47, 9.16, 49.86], '06438': [8.59, 49.95, 9.05, 50.14], '06439': [7.77, 49.97, 8.41, 50.29],
  '06440': [8.52, 50.16, 9.29, 50.5], '06533': [7.96, 50.27, 8.47, 50.6], '06631': [9.44, 50.35, 10.09, 50.8], '09371': [11.54, 49.21, 12.12, 49.77], '06415': [8.78, 50.06, 9.75, 50.47] };

export const THEMEN = {
  regionalplan: { name: 'Regionalplan (Kartendienste der Länder)', hinweis: 'Zeichnerische Festlegungen der Regional- und Landesentwicklungspläne, wie die Länder sie in ihren Kartendiensten zeigen. Nordrhein-Westfalen und Thüringen stehen als Flächen in der Ebene „Regionalplan“. Verbindlich ist allein der Plan.' },
  wasser: { name: 'Hochwasser und Wasserschutz (Kartendienste der Länder)', hinweis: 'Wasserschutzgebiete, festgesetzte Überschwemmungsgebiete und, wo das Land sie anbietet, Wassertiefen bei einem hundertjährlichen Hochwasser. Maßgeblich ist die Verordnung; Auskunft gibt die untere Wasserbehörde. Wasserschutzgebiete Nordrhein-Westfalen fehlen hier, weil das Land sie nur für nicht kommerzielle Zwecke freigibt.' },
  laerm: { name: 'Straßenlärm (Lärmkartierung 2022 der Länder)', hinweis: 'Tag-Abend-Nacht-Lärmindex (Lden) der Umgebungslärmkartierung 2022, berechnet in 4 m Höhe. Kartiert sind Hauptverkehrsstraßen und Ballungsräume, nicht jede Straße.' },
  georisiko: { name: 'Georisiken und Bergbau (Kartendienste der Länder)', hinweis: 'Gefahrenhinweiskarten und Bergbauflächen der Länder. Die Karten sind Übersichten und ersetzen weder die Auskunft der Bergbehörde noch ein Baugrundgutachten.' },
  bodenrichtwert: { name: 'Bodenrichtwerte (Kartendienste der Länder)', hinweis: 'Bodenrichtwertzonen der Gutachterausschüsse mit Wert in Euro je Quadratmeter, wie die Länder sie zeigen; Beschriftungen können am Kachelrand abgeschnitten sein. Den Wert am Punkt mit Stichtag nennt die Ortsauskunft. Rheinland-Pfalz fehlt hier, weil sein Dienst jedes Kartenbild mit einem Schriftzug versieht.' },
  bebauungsplan: { name: 'Bebauungspläne (Kartendienste der Länder, Kreise und Städte)', hinweis: 'Geltungsbereiche rechtskräftiger Bebauungspläne aus den Sammlungen der Länder und einzelner Kreise und Städte. Die Sammlungen sind meist unvollständig: Fehlt eine Fläche, kann trotzdem ein Plan gelten; verbindlich ist die Auskunft der Gemeinde. Den Plan mit Datum und Dokument nennt die Ortsauskunft am Punkt.' },
  luftbild: { name: 'Luftbilder der Länder und Satellitenbild', hinweis: 'Digitale Orthophotos der Länder (Luftbilder, meist 20 cm je Bildpunkt, ab näherer Ansicht) und darunter das Satellitenbild Sentinel-2 des BKG (10 m je Bildpunkt) für ganz Deutschland. Das Aufnahmejahr ist je Land verschieden. Hamburg fehlt, weil seine Luftbildreihe teils Satellitenbilder unter geschlossener Lizenz enthält; dort steht nur das Satellitenbild.' },
  flurstueck: { name: 'Flurstücksgrenzen (Kartendienste der Länder)', hinweis: 'Grenzen der Flurstücke aus dem Liegenschaftskataster, ab naher Ansicht. Eingebunden ist bisher Bayern (Parzellarkarte, Umrisse in Gelb), wo es keine offene Abfrage des Flurstücks am Punkt gibt. Maßgeblich ist der Auszug aus dem Liegenschaftskataster.' },
  fnp: { name: 'Flächennutzungspläne (Kartendienste der Länder)', hinweis: 'Flächennutzungspläne zeigen, wie die Gemeinde ihr Gebiet in Grundzügen nutzen will (Wohnbau-, Gewerbe-, Grün- und Landwirtschaftsflächen). Sie geben kein Baurecht, deuten aber an, wo künftig gebaut werden kann. Eingebunden sind Berlin, Mecklenburg-Vorpommern und Schleswig-Holstein (der Hamburger Dienst liefert keine Kartenbilder); in Schleswig-Holstein und Mecklenburg-Vorpommern nur die Pläne und Änderungen, die die Gemeinden digital geliefert haben.' },
  zeitreise: { name: 'Frühere Luftbilder (Nordrhein-Westfalen)', hinweis: 'Luftbilder früherer Jahrgänge seit 1951; welche Jahrgänge es an einem Ort gibt, nennt /api/v1/luftbild. Nicht im Menü der Karte, sondern in der Ortsauskunft unter „Luftbild, früher und heute“.' },
  denkmal: { name: 'Denkmäler (Kartendienste der Länder)', hinweis: 'Baudenkmale, Bodendenkmale, Ensembles und Denkmalbereiche aus den Denkmallisten der Länder. Die Listen sind nicht abschließend; maßgeblich ist die Auskunft der Denkmalbehörde. Sachsen-Anhalt fehlt hier, weil das Land seine Liste nur für nicht kommerzielle Zwecke und ohne Bearbeitung freigibt.' } };

const q = (o) => o.quelle && (typeof o.quelle === 'function' ? o.quelle() : o.quelle);
// Eintrag: [Kennung, Thema, Land, Name, Art, Adresse, Ebenen, Quelle, Lizenz, Zusatz]
// Land: zweistellig, oder Kreis- bzw. Gemeindeschlüssel für Dienste von Kreisen und Städten (Ausdehnung dann aus KREIS)
// Zusatz: foto (deckendes Bild ohne Legende, unter den anderen Karten), format (Bildformat; JPEG ohne Transparenz), jahre (Liste; {jahr} in den Ebenen wird ersetzt), hell (Untergrenze der Helligkeit, hebt schwarze Linien auf der dunklen Grundkarte an), minzoom (Standard 9; aus den Maßstabsgrenzen der Dienstbeschreibung, darunter zeichnet der Dienst nichts), maxzoom (Standard 18; darüber vergrößert die Karte die letzte Stufe),, crs ('3857' oder '4326'), version ('1.3.0' oder '1.1.1')
const E = (id, thema, land, name, art, url, ebenen, quelle, lizenz, z = {}) => ({ format: 'image/png', id, thema, land: String(land).padStart(2, '0').slice(0, 2), kreis: String(land).length > 2 ? String(land).padStart(5, '0').slice(0, 5) : null, name, art, url, ebenen, quelle, lizenz, minzoom: 9, maxzoom: 18, crs: '3857', version: '1.3.0', ...z });
const SN_RP = (d) => 'https://geodienste.sachsen.de/wms_rpv_' + d + '/guest';
const SNRP = LANDESDIENSTE.sn, W = WASSER, L = LAERM, G = GEO, B = BRW;
const NI = 'https://www.umweltkarten-niedersachsen.de/arcgis/rest/services/', HE = 'https://geodienste-umwelt.hessen.de/arcgis/rest/services/inspire/', SNW = 'https://luis.sachsen.de/arcgis/rest/services/wasser/', BYW = 'https://www.lfu.bayern.de/gdi/wms/wasser/';

// Luftbilder (Orthophotos) der Länder und Satellitenbild; Lizenz je Dienst aus den Capabilities (geprüft am 18. Dezember 2026)
// Luftbilder der Länder als PNG mit durchsichtigem Rand: Die Ausdehnung der Länder überlappt, ein JPEG wäre außerhalb des Landes weiß und verdeckte das Nachbarland
const F = { foto: true, format: 'image/png', minzoom: 12, maxzoom: 18 }, J = { ...F, format: 'image/jpeg' };
export const NW_JAHRE = [...Array.from({ length: 19 }, (_, i) => 1951 + i).filter((j) => j !== 1965), ...Array.from({ length: 55 }, (_, i) => 1970 + i)];
const LUFTBILD = [
  E('de_sen2', 'luftbild', '00', 'Satellitenbild Sentinel-2 (BKG, Europa-Mosaik)', 'wms', 'https://sgx.geodatenzentrum.de/wms_sen2europe', 'rgb', 'Europäische Union, enthält veränderte Copernicus Sentinel-Daten (2021), bereitgestellt vom BKG (Sen2Europe)', 'geldleistungsfrei nach den Bedingungen für Copernicus-Sentinel-Daten', { ...J, minzoom: 5, maxzoom: 14 }),
  E('nw_dop', 'luftbild', '05', 'Luftbild Nordrhein-Westfalen (DOP, 10 cm)', 'wms', 'https://www.wms.nrw.de/geobasis/wms_nw_dop', 'nw_dop_rgb', 'Geobasis NRW', 'dl-de/zero-2-0', F),
  E('rp_dop', 'luftbild', '07', 'Luftbild Rheinland-Pfalz (DOP20)', 'wms', 'https://geo4.service24.rlp.de/wms/rp_dop20.fcgi', 'rp_dop20', '©GeoBasis-DE / LVermGeoRP (2026)', 'dl-de/by-2-0', F),
  E('be_dop', 'luftbild', 11, 'Luftbild Berlin (True-DOP 2024)', 'wms', 'https://gdi.berlin.de/services/wms/truedop_2024', 'truedop_2024', 'Geoportal Berlin / Digitale farbige TrueOrthophotos 2024', 'dl-de/zero-2-0', F),
  E('bb_dop', 'luftbild', 12, 'Luftbild Brandenburg (DOP20)', 'wms', 'https://isk.geobasis-bb.de/mapproxy/dop20c/service/wms', 'bebb_dop20c', '© GeoBasis-DE/LGB', 'dl-de/by-2-0', F),
  E('sn_dop', 'luftbild', 14, 'Luftbild Sachsen (DOP20)', 'wms', 'https://geodienste.sachsen.de/wms_geosn_dop-rgb/guest', 'sn_dop_020', 'Landesamt für Geobasisinformation Sachsen (GeoSN)', 'kostenfrei mit Quellenangabe (laut Dienst)', F),
  E('th_dop', 'luftbild', 16, 'Luftbild Thüringen (DOP20)', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/DOP', 'th_dop', 'Geoportal Thüringen, © GDI-Th', 'CC BY 4.0', F),
  E('by_dop', 'luftbild', '09', 'Luftbild Bayern (DOP40)', 'wms', 'https://geoservices.bayern.de/od/wms/dop/v1/dop40', 'by_dop40c', 'Bayerische Vermessungsverwaltung – www.geodaten.bayern.de', 'CC BY 4.0', F),
  E('sh_dop', 'luftbild', '01', 'Luftbild Schleswig-Holstein (DOP20)', 'wms', 'https://dienste.gdi-sh.de/WMS_SH_DOP20col_OpenGBD', 'sh_dop20_rgb', '© GeoBasis-DE/LVermGeo SH', 'CC BY 4.0', F),
  E('mv_dop', 'luftbild', 13, 'Luftbild Mecklenburg-Vorpommern (DOP)', 'wms', 'https://www.geodaten-mv.de/dienste/adv_dop', 'mv_dop', '© GeoBasis-DE/M-V (2026)', 'CC BY 4.0', F),
  E('st_dop', 'luftbild', 15, 'Luftbild Sachsen-Anhalt (DOP20)', 'wms', 'https://www.geodatenportal.sachsen-anhalt.de/wss/service/ST_LVermGeo_DOP_WMS_OpenData/guest', 'lsa_lvermgeo_dop20_2', '© GeoBasis-DE / LVermGeo ST', 'dl-de/by-2-0', F),
  E('sl_dop', 'luftbild', 10, 'Luftbild Saarland (DOP20)', 'wms', 'https://geoportal.saarland.de/freewms/dop2023', 'sl_dop20_rgb', '© GeoBasis DE/LVGL-SL (2023)', 'dl-de/by-2-0', F),
  E('bw_dop', 'luftbild', '08', 'Luftbild Baden-Württemberg (DOP20)', 'wms', 'https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C', 'IMAGES_DOP_20_RGB', 'LGL, www.lgl-bw.de', 'dl-de/by-2-0', F),
  E('hb_dop', 'luftbild', '04', 'Luftbild Bremen (DOP20 2023)', 'wms', 'https://geodienste.bremen.de/wms_dop20_2023', 'DOP20_2023_HB,DOP20_2023_BHV', 'Landesamt GeoInformation Bremen', 'CC BY (ohne Versionsangabe)', F),
  E('he_dop', 'luftbild', '06', 'Luftbild Hessen (DOP20)', 'wms', 'https://www.gds-srv.hessen.de/cgi-bin/lika-services/ogc-free-images.ows', 'he_dop20_rgb', 'Hessische Verwaltung für Bodenmanagement und Geoinformation', 'Nutzung ohne Einschränkung oder Bedingung erlaubt (§ 24 HVGG)', F),
  E('ni_dop', 'luftbild', '03', 'Luftbild Niedersachsen (DOP20)', 'wms', 'https://opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms', 'ni_dop20', '© LGLN (2026)', 'CC BY 4.0', F),
  // Frühere Luftbilder Nordrhein-Westfalen („Zeitreise“), nicht als Kartenebene im Menü, sondern in der Ortsauskunft
  E('nw_hist', 'zeitreise', '05', 'Frühere Luftbilder Nordrhein-Westfalen (1951 bis 2024)', 'wms', 'https://www.wms.nrw.de/geobasis/wms_nw_hist_dop', 'nw_hist_dop_{jahr}', 'Geobasis NRW; 1951 bis 1969: Hansa Luftbild AG, Landesarchiv NRW (RW 0230)', '1951 bis 1969 dl-de/by-2-0, ab 1970 dl-de/zero-2-0', { ...J, jahre: NW_JAHRE }),
];

export const DIENSTE = [
  // Regionalplan
  E('by_rp', 'regionalplan', '09', 'Regionalpläne Bayern', 'wms', 'https://risby.bayern.de/RisGate/servlet/Regionalplanung', Object.keys(BY_RP).join(','), 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern)', 'CC BY 4.0', { maxzoom: 15 }),
  E('bw_rp', 'regionalplan', '08', 'Regionalpläne Baden-Württemberg', 'wms', 'https://www.geoportal-raumordnung-bw.de/ows/services/org.1.09570b44-6616-4482-8680-90743239483d_wms', BW_EBENEN.join(','), LANDESDIENSTE.bw.quelle, LANDESDIENSTE.bw.lizenz, { minzoom: 10, hell: 0.45 }),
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
  E('th_uesg', 'wasser', 16, 'Überschwemmungsgebiete Thüringen', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/UESG', 'uesg', q(W[16]), W[16].lizenz, { minzoom: 10, hell: 0.45 }),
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
  // Bebauungspläne: Länder
  E('hh_bplan', 'bebauungsplan', '02', 'Bebauungspläne Hamburg', 'wms', 'https://geodienste.hamburg.de/HH_WMS_Bebauungsplaene', 'hh_hh_festgestellt', BPL['02'].quelle, BPL['02'].lizenz, { minzoom: 12 }),
  E('be_bplan', 'bebauungsplan', 11, 'Bebauungspläne Berlin', 'wms', 'https://gdi.berlin.de/services/wms/bplan', 'b_bp_fs', BPL[11].quelle, BPL[11].lizenz, { minzoom: 12 }),
  E('bb_bplan', 'bebauungsplan', 12, 'Bebauungspläne Brandenburg', 'wms', 'https://plis-bb.de/plisproject/inspire/index.php/geoserver/bebauungsplaene_wms/ows', 'bp_rechtswirksam_flaechen', BPL[12].quelle, BPL[12].lizenz, { minzoom: 12 }),
  E('bw_bplan', 'bebauungsplan', '08', 'Bebauungspläne Baden-Württemberg (ohne Regierungsbezirk Stuttgart)', 'wms', 'https://www.geoportal-raumordnung-bw.de/ows/services/org.1.89ce64b3-5e63-440c-ae65-cbbe2f7a08c0_wms', 'bplgelt', BPL['08'].quelle, BPL['08'].lizenz, { minzoom: 12, hell: 0.75 }),
  E('th_bplan', 'bebauungsplan', 16, 'Bebauungspläne Thüringen', 'wms', 'https://www.geoproxy.geoportal-th.de/geoproxy/services/kommunal/komm_wms', 'komm_bp', BPL[16].quelle, BPL[16].lizenz, { minzoom: 12 }),
  E('mv_bplan', 'bebauungsplan', 13, 'Bebauungspläne Mecklenburg-Vorpommern', 'wms', 'https://www.geodaten-mv.de/dienste/bauleitplan_wms', 'B_Plan', BPL[13].quelle, BPL[13].lizenz, { minzoom: 12 }),
  E('sh_bplan', 'bebauungsplan', '01', 'Bebauungspläne Schleswig-Holstein', 'wms', 'https://service.gdi-sh.de/WMS_SH_PLANUNG', 'bp_plan', BPL['01'].quelle, BPL['01'].lizenz, { minzoom: 12 }),
  // Bebauungspläne: Kreise und Städte
  E('ffm_bplan', 'bebauungsplan', '06412', 'Bebauungspläne Frankfurt am Main', 'wms', 'https://planas.frankfurt.de/wms/bebauungsplaene_geltungsbereiche', 'bplan_rv,bplan_iv', BPS['06412'].quelle, BPS['06412'].lizenz, { minzoom: 12 }),
  E('dd_bplan', 'bebauungsplan', '14612', 'Bebauungspläne Dresden', 'wms', 'https://kommisdd.dresden.de/net3/public/ogc.ashx?NodeId=489', 'L354', BPS['14612'].quelle, BPS['14612'].lizenz, { minzoom: 12 }),
  E('fd_bplan', 'bebauungsplan', '06631', 'Bebauungspläne Landkreis Fulda', 'wms', 'https://gmsck09.kc-systemhaus.de/geoserver/BPLKFD/wms', 'BP_LKFD', BPS['06631'].quelle, BPS['06631'].lizenz, { minzoom: 12 }),
  E('as_bplan', 'bebauungsplan', '09371', 'Bebauungspläne Landkreis Amberg-Sulzbach', 'wms', 'https://gis.amberg-sulzbach.de/geoserver/geltungsbereiche/ows', 's_geltungsbereiche_ldbv', BPS['09371'].quelle, BPS['09371'].lizenz, { minzoom: 12 }),
  // Hessen: Dienste der Kreise und Gemeinden in der Geodateninfrastruktur Südhessen (WMS zum WFS der Punktabfrage); Nordosthessen fehlt (nur nicht kommerziell)
  ...[
    ['06533', 'org.48.9eb0070a-2cbc-4fc5-a162-9b435248face', 'Bebauungsplaene,Weitere_Satzungen'],
    ['06439', 'org.45.bd7db733-0b0c-4eea-8e18-f68bc6e2ec43', 'Bebauungsplaene'],
    ['06434', 'org.11.b749c494-5ea4-4edb-9551-3f34fe245119-transformed', 'LU.SpatialPlan'],
    ['06433', 'org.4.b9716dbb-803b-46df-85c4-396ac103b387', 'LU.SpatialPlan'],
    ['06440', 'org.60.719500a7-9290-467b-8d12-43ab20208052', 'LU.SpatialPlan'],
    ['06437016', 'org.5.753d8ecf-3e97-4da2-9e06-3f566210796d', 'LU.SpatialPlan'],
    ['06431', 'org.20.76e845d3-fdf2-458e-9e8c-77c5e8e4ba9c', 'LU.SpatialPlan'],
    ['06415', 'org.59.ddaa6ae8-6726-4416-bf54-a00b5cf30d56', 'LU.SpatialPlan'],
    ['06435019', 'org.55.7848b2cb-08f9-419c-9a03-dd75f9346564', 'LU.SpatialPlan'],
    ['06438001', 'org.49.2dfcf517-d97a-4571-845f-8814f7a221e3', 'LU.SpatialPlan'],
    ['06436007', 'org.43.d6e21f87-75c3-4321-8788-85da902871c8', 'LU.SpatialPlan'],
    ['06436006', 'org.66.e51e53e0-462e-4d5b-8944-93ef759a8cfb', 'LU.SpatialPlan'],
    ['06432005', 'org.28.4082fbf1-c300-44b6-ac6b-25502b4baff9', 'LU.SpatialPlan'],
    ['06432013', 'org.44.e1c6857a-a654-4a1f-8280-63274bd56634', 'LU.SpatialPlan'],
    ['06432015', 'org.56.8f961083-0fe8-4d00-99e7-2e7dff737e7e', 'LU.SpatialPlan'],
    ['06432016', 'org.39.d69be293-8a49-4d3b-85df-30569520a7ba', 'LU.SpatialPlan'],
    ['06432017', 'org.57.a3428a1c-bc71-4fa6-832b-326e1e7a29a0', 'LU.SpatialPlan'],
    ['06432020', 'org.29.b906067d-48cd-4585-8e00-3cb1a3a9b279', 'LU.SpatialPlan']
  ].map(([ags, org, ebenen]) => E('he_bplan_' + ags, 'bebauungsplan', ags, 'Bebauungspläne ' + BPS[ags].land, 'wms', 'https://www.gdi-inspireumsetzer.de/ows/services/' + org + '_wms', ebenen, BPS[ags].quelle, BPS[ags].lizenz, { minzoom: 12, hell: 0.75 })),
  // Denkmäler
  E('hh_dk', 'denkmal', '02', 'Denkmäler Hamburg', 'wms', 'https://geodienste.hamburg.de/HH_WMS_Denkmalschutz', Object.keys(HH_ART).join(','), q(DKM['02']), DKM['02'].lizenz, { minzoom: 13 }),
  E('hh_bodendk', 'denkmal', '02', 'Bodendenkmale Hamburg', 'wms', 'https://geodienste.hamburg.de/HH_WMS_Denkmal_public', Object.keys(HH_BODEN).join(','), q(DKM['02']), DKM['02'].lizenz, { minzoom: 13 }),
  E('be_dk', 'denkmal', 11, 'Denkmäler Berlin', 'wms', 'https://gdi.berlin.de/services/wms/denkmale', BE_EBENEN, q(DKM[11]), DKM[11].lizenz, { minzoom: 13 }),
  E('he_dk', 'denkmal', '06', 'Denkmäler Hessen', 'wms', 'https://geodienste.denkx.de/geoserver/denkx/wms', Object.keys(HE_ART).join(','), q(DKM['06']), DKM['06'].lizenz, { minzoom: 13 }),
  E('bb_dk', 'denkmal', 12, 'Bodendenkmale Brandenburg', 'wms', 'https://gis-bldam-brandenburg.de/ows/bodendenkmale', 'Bodendenkmal-Flaechen,Bodendenkmal-Grabungsschutzgebiete', q(DKM[12]), DKM[12].lizenz, { minzoom: 12, crs: '4326' }),
  E('nw_dk', 'denkmal', '05', 'Denkmäler Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/wms/denkmal', '0,1,2', q(DKM['05']), DKM['05'].lizenz, { minzoom: 13 }),
  E('bw_dk', 'denkmal', '08', 'Kulturdenkmale Baden-Württemberg (Bau- und Kunstdenkmalpflege)', 'wms', 'https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LAD_Kulturdenkmale_Bau_Kunstdenkmalpflege', 'v_bau_kunstdenkmalpflege_gesamtanlagen,v_bau_kunstdenkmalpflege_kulturdenkmale', q(DKM['08']), DKM['08'].lizenz, { minzoom: 13 }),
  E('sl_dk', 'denkmal', 10, 'Denkmäler Saarland', 'wms', 'https://geoportal.saarland.de/arcgis/services/Internet/Denkmalschutz/MapServer/WMSServer', 'Grabungsschutzgeb,Bodendenkmal,Baudenkmale', q(DKM[10]), DKM[10].lizenz, { minzoom: 13 }),
  E('hb_dk', 'denkmal', '04', 'Kulturdenkmale Bremen', 'wms', 'https://geodienste.bremen.de/wms_kulturdenkmale', 'ensembles,bestandteile,einzeldenkmale', q(DKM['04']), DKM['04'].lizenz, { minzoom: 13 }),
  E('hro_dk', 'denkmal', 13003, 'Baudenkmale und Denkmalbereiche Rostock', 'wms', 'https://geo.sv.rostock.de/geodienste/baudenkmale_denkmalbereiche/wms', 'hro.baudenkmale_denkmalbereiche.denkmalbereiche,hro.baudenkmale_denkmalbereiche.baudenkmale', q(DKS[13003]), DKS[13003].lizenz, { minzoom: 13 }),
  // Bodenrichtwerte
  E('nw_brw', 'bodenrichtwert', '05', 'Bodenrichtwerte Nordrhein-Westfalen', 'wms', 'https://www.wms.nrw.de/boris/wms_nw_brw', '2,3,5,6,8,9,11,12,14,15,17,18,20,21', B['05'].quelle, B['05'].lizenz, { minzoom: 13 }),
  E('bb_brw', 'bodenrichtwert', 12, 'Bodenrichtwerte Brandenburg', 'wms', 'https://isk.geobasis-bb.de/ows/boris_wms', 'bbv_pg_zobau_2026,bbv_pg_zolf_2026', B[12].quelle, B[12].lizenz, { minzoom: 13 }),
  E('sn_brw', 'bodenrichtwert', 14, 'Bodenrichtwerte Sachsen', 'wms', 'https://www.landesvermessung.sachsen.de/fp/httpproxy/svcdep/wms/boris_aktuell', 'brw_akt', B[14].quelle, B[14].lizenz, { minzoom: 14 }),
  // Flächennutzungspläne (Lizenzen aus den Capabilities, geprüft am 18. Dezember 2026)
  E('be_fnp', 'fnp', 11, 'Flächennutzungsplan Berlin', 'wms', 'https://gdi.berlin.de/services/wms/fnp_ak', 'fnp_ak', 'Geoportal Berlin / Flächennutzungsplan Berlin (aktuelle Arbeitskarte)', 'dl-de/zero-2-0', { minzoom: 11 }),
  E('mv_fnp', 'fnp', 13, 'Flächennutzungspläne Mecklenburg-Vorpommern', 'wms', 'https://www.geodaten-mv.de/dienste/bauleitplan_wms', 'F_Plan', '© GeoBasis-DE/M-V, Bauleitplanung der Gemeinden', 'dl-de/by-2-0', { minzoom: 12 }),
  E('sh_fnp', 'fnp', '01', 'Flächennutzungspläne Schleswig-Holstein (digital gelieferte Pläne)', 'wms', 'https://service.gdi-sh.de/WMS_SH_PLANUNG', 'FP_Planvektor', '© GDI-SH, Bauleitplanung der Gemeinden (XPlanung)', 'dl-de/by-2-0', { minzoom: 12 }),
  E('by_flst', 'flurstueck', '09', 'Flurstücksgrenzen Bayern (Parzellarkarte)', 'wms', 'https://geoservices.bayern.de/od/wms/alkis/v1/parzellarkarte', 'by_alkis_parzellarkarte_umr_gelb', 'Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (ALKIS-Parzellarkarte)', 'CC BY 4.0', { minzoom: 15 }),
  ...LUFTBILD,
  E('st_brw', 'bodenrichtwert', 15, 'Bodenrichtwerte Sachsen-Anhalt', 'wms', 'https://www.geodatenportal.sachsen-anhalt.de/ows_st_lvermgeo_brw2026', 'Bauland,Landwirtschaft', B[15].quelle, B[15].lizenz, { minzoom: 12 }),
];
export const DIENST = Object.fromEntries(DIENSTE.map((d) => [d.id, d]));
/** Dienst mit Jahrgang: {jahr} in den Ebenen ersetzt (ohne Angabe der jüngste); null bei unbekanntem Jahr. */
export function mitJahr(d, jahr) {
  if (!d.jahre) return d;
  const j = jahr == null || jahr === '' ? d.jahre[d.jahre.length - 1] : Number(jahr);
  return d.jahre.includes(j) ? { ...d, jahr: j, ebenen: d.ebenen.replace('{jahr}', j) } : null;
}
/** Luftbild am Punkt: Dienst des Landes (Kennziffer zweistellig), das Satellitenbild und in NRW die Jahrgänge. */
export function luftbildDienste(land) {
  const l = DIENSTE.filter((d) => d.thema === 'luftbild' && d.land === land), z = DIENSTE.filter((d) => d.thema === 'zeitreise' && d.land === land);
  return { land: l[0] || null, satellit: DIENST.de_sen2, zeitreise: z[0] || null };
}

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
  return `${d.url}${sep}SERVICE=WMS&VERSION=${d.version}&REQUEST=GetMap&LAYERS=${d.ebenen}&STYLES=&${v13 ? 'CRS' : 'SRS'}=${crs}&BBOX=${box.join(',')}&WIDTH=${px}&HEIGHT=${px}&FORMAT=${d.format}&TRANSPARENT=${d.format === 'image/jpeg' ? 'FALSE' : 'TRUE'}`;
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
    dienste: DIENSTE.map((d) => ({ id: d.id, thema: d.thema, land: LAND[d.land][0], name: d.name, minzoom: d.minzoom, maxzoom: d.maxzoom, bounds: d.kreis ? KREIS[d.kreis] : LAND[d.land][1], hell: d.hell || 0, foto: !!d.foto, ...(d.jahre ? { jahre: d.jahre } : {}), kachel: `/api/v1/wms?dienst=${d.id}&z={z}&x={x}&y={y}`, legende: `/api/v1/wms?dienst=${d.id}&legende=0`, legenden: d.foto ? 0 : d.art === 'arc' ? 1 : d.ebenen.split(',').length, legende_art: d.art === 'arc' ? 'json' : 'bild', quelle: d.quelle, lizenz: d.lizenz })),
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
