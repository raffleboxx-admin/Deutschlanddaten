// Festlegungen der Regionalpläne am Punkt. Alle Länder: Windenergiegebiete aus dem Bundesdatensatz des UBA (Block windgebiete, CC0). Nordrhein-Westfalen: Windenergiebereiche aus einer Datei (tools/regionalplan_nw/build.py, dl-de/zero-2-0). Bayern: WMS „Regionalplanung“ des Rauminformationssystems Bayern (RISBY),
// CC BY 4.0, Datenquelle Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie (Lizenz geprüft am 14. Dezember 2026
// im Metadatensatz 24cefad8-66a2-4963-a739-0ba092cc986d des Geoportals Bayern).
import { geduldig, wmsPunkt, kreisAt, inPolygon } from './core.js';
import { kreiseGeo, datei, bloeckeImUmkreis } from './dateien.js';

const BY = 'https://risby.bayern.de/RisGate/servlet/Regionalplanung';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
// Kennung des Layers -> [Thema, Art der Festlegung]; Vorranggebiete schließen entgegenstehende Nutzungen aus, Vorbehaltsgebiete geben ein besonderes Gewicht in der Abwägung
export const EBENEN = {
  R15TRW_XF: ['Windenergie', 'Vorranggebiet'], R15TBW_XF: ['Windenergie', 'Vorbehaltsgebiet'],
  R11NRB_XF: ['Bodenschätze', 'Vorranggebiet'], R11NBB_XF: ['Bodenschätze', 'Vorbehaltsgebiet'],
  R11NRH_XF: ['Hochwasserschutz', 'Vorranggebiet'], R11NRT_XF: ['Wasserversorgung', 'Vorranggebiet'], R11NBT_XF: ['Wasserversorgung', 'Vorbehaltsgebiet'],
  R11NRN_XF: ['Natur und Landschaft', 'Vorranggebiet'], R11NBL_XF: ['Natur und Landschaft', 'Landschaftliches Vorbehaltsgebiet'],
  R21NRGXF: ['Freiraum', 'Regionaler Grünzug'], R16SLXF: ['Lärmschutz', 'Lärmschutzbereich zur Lenkung der Bauleitplanung'],
  R26SBBXF: ['Siedlung', 'Bereich, der für die Siedlungsentwicklung besonders in Betracht kommt'] };
const ART = { Vorranggebiet: 'Andere raumbedeutsame Nutzungen sind hier ausgeschlossen, soweit sie mit dem Vorrang nicht vereinbar sind.',
  Vorbehaltsgebiet: 'Dieser Belang hat in der Abwägung mit anderen Nutzungen besonderes Gewicht.' };
const HINWEIS = 'Ausgewählte zeichnerische Festlegungen der 18 bayerischen Regionalpläne (Ziele und Grundsätze der Raumordnung) aus dem Rauminformationssystem Bayern; Bezugsmaßstab 1:100.000, daher am Rand einer Fläche unscharf. Verbindlich ist allein die Originalfassung des Regionalplans mit den textlichen Festlegungen. Regionalpläne binden Behörden und Gemeinden bei ihren Planungen, nicht unmittelbar den Einzelnen; für ein Bauvorhaben zählen Bebauungsplan und Baugenehmigung.';

const attr = (s, n) => { const m = s.match(new RegExp(`\\b${n}="([^"]*)"`)); return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim() : ''; };
/** Festlegungen aus der FeatureInfo-Antwort (ESRI-XML); doppelte Einträge (gleiche Signatur und Name) werden zusammengefasst. */
export function festlegungenAusXml(xml) {
  if (!/<FeatureInfoResponse/.test(xml)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const m of xml.matchAll(/<FIELDS\b([^>]*)>/g)) {
    const sig = attr(m[1], 'SIGNATUR'), e = EBENEN[sig + '_XF'] || EBENEN[sig + 'XF']; if (!e) continue;
    const name = attr(m[1], 'SUCHNAME'), nr = attr(m[1], 'TEXT'), reg = (attr(m[1], 'PROJEKTNR').match(/^\d+\/(\d\d)/) || [])[1];
    const k = sig + '|' + name + '|' + nr; if (gesehen.has(k)) continue; gesehen.add(k);
    aus.push({ thema: e[0], festlegung: e[1], bezeichnung: name || null, nummer: /\d/.test(nr) ? nr : null, region: reg ? Number(reg) : null, bedeutung: /^Vorranggebiet/.test(e[1]) ? ART.Vorranggebiet : /Vorbehaltsgebiet/.test(e[1]) ? ART.Vorbehaltsgebiet : null });
  }
  const rang = Object.keys(EBENEN).map((k) => EBENEN[k][0]);
  return aus.sort((a, b) => rang.indexOf(a.thema) - rang.indexOf(b.thema));
}

const HINWEIS_NW = 'Windenergiebereiche der sechs Regionalpläne in Nordrhein-Westfalen, zusammengestellt vom LANUK; andere Festlegungen der Regionalpläne sind nicht enthalten. Rechtsverbindlich ist nur die vom jeweiligen Regionalrat beschlossene zeichnerische Festlegung im Maßstab 1:50.000; am Rand einer Fläche ist die Lage unscharf. Gemeinden können zusätzliche Flächen in Flächennutzungsplänen ausweisen, die hier fehlen. Für ein Bauvorhaben zählen Bebauungsplan und Baugenehmigung.';
const paare = (r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i], r[i + 1]]); return a; };
/** Windenergiebereiche eines Blocks, deren Fläche den Punkt (Millionstel Grad relativ zur Blockecke) enthält. */
export function nwImBlock(daten, x, y) {
  return daten.filter((e) => e[3].some((poly) => inPolygon(poly.map(paare), x, y))).map(([region, stand, ha]) => ({ thema: 'Windenergie', festlegung: 'Windenergiebereich', bezeichnung: null, nummer: null, region, stand, flaeche_ha: ha, bedeutung: 'Bereich, den die Regionalplanung für Windenergieanlagen festlegt; dort sind Windenergieanlagen bauplanungsrechtlich privilegiert.' }));
}
async function nordrheinWestfalen(ctx, lon, lat) {
  const r = await datei(ctx, '/data/regionalplan_nw/meta.json'); if (!r.ok) throw new Error('Windenergiebereiche NRW fehlen');
  const m = await r.json(), f = [], gesehen = new Set();
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/regionalplan_nw/b/', m, lon, lat, 1)) for (const e of nwImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6))) { const k = e.region + '|' + e.flaeche_ha; if (!gesehen.has(k)) { gesehen.add(k); f.push(e); } }
  return { abgedeckt: true, land: 'Nordrhein-Westfalen', anzahl: f.length, festlegungen: f, wind: { windenergiebereich: f.length > 0 }, stand: m.stand_je_region,
    geprueft: ['Windenergie: Windenergiebereich'], hinweis: HINWEIS_NW,
    quelle: 'Landesamt für Natur, Umwelt und Klima NRW (LANUK): Windenergiebereiche der Regionalplanung NRW, nach den Regionalplänen der Bezirksregierungen und des Regionalverbands Ruhr', quelle_url: m.quelle_url, lizenz: 'dl-de/zero-2-0', abgerufen: new Date().toISOString() };
}

// Thüringen: Festlegungen der vier Regionalpläne und des Teilplans Windenergie Ostthüringen aus dem Download des Geoportals Thüringen (tools/regionalplan_th/build.py, CC BY 4.0)
export function thImBlock(daten, x, y, plaene = {}) {
  return daten.filter((e) => e[5].some((poly) => inPolygon(poly.map(paare), x, y))).map(([plan, thema, festlegung, nummer, bezeichnung]) => ({ thema, festlegung, bezeichnung, nummer, region: plaene[plan] || plan, stand: null,
    bindung: /^Vorrang/.test(festlegung) ? 'Ziel der Raumordnung' : /^Vorbehalt/.test(festlegung) ? 'Grundsatz der Raumordnung' : null, planstatus: null, bedeutung: bedeutung(festlegung) }));
}
const HINWEIS_TH = 'Flächenhafte Festlegungen der Regionalpläne Mittelthüringen (2011), Nordthüringen (2012), Ostthüringen (2025) und Südwestthüringen (2012) sowie des Sachlichen Teilplans Windenergie Ostthüringen (2020), wie sie das Geoportal Thüringen zum Herunterladen anbietet. Linien und Punkte (Trassen, Verbindungen, Siedlungszäsuren) sind nicht berücksichtigt; in Ostthüringen nicht genehmigte Teile fehlen. Laufende Änderungen, etwa neue Windenergiegebiete in Mittel-, Nord- und Südwestthüringen, stehen im Block windgebiete, soweit das Land sie gemeldet hat. Verbindlich ist allein der Regionalplan mit den textlichen Festlegungen; er bindet Behörden und Gemeinden, nicht unmittelbar Privatpersonen.';
async function thueringen(ctx, lon, lat) {
  const r = await datei(ctx, '/data/regionalplan_th/meta.json'); if (!r.ok) throw new Error('Regionalpläne Thüringen fehlen');
  const m = await r.json(), f = [], gesehen = new Set();
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/regionalplan_th/b/', m, lon, lat, 1)) for (const e of thImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6), m.plaene)) { const k = JSON.stringify(e); if (!gesehen.has(k)) { gesehen.add(k); f.push(e); } }
  return { abgedeckt: true, land: 'Thüringen', anzahl: f.length, festlegungen: f, wind: { festlegung_windenergie: f.some((x) => x.thema === 'Windenergie') },
    geprueft: ['Vorrang- und Vorbehaltsgebiete Freiraumsicherung, Hochwasserschutz bzw. Hochwasserrisiko, Landwirtschaftliche Bodennutzung, Rohstoffe, Waldmehrung, Tourismus und Erholung, Windenergie, Industrie- und Gewerbeansiedlungen, Konversions- und Brachflächen'],
    hinweis: HINWEIS_TH, quelle: '© GDI-Th: Regionalpläne der Regionalen Planungsgemeinschaften Mittel-, Nord-, Ost- und Südwestthüringen (Geoportal Thüringen)', quelle_url: m.quelle_url, lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() };
}

// Windenergiegebiete aller Länder aus dem Bundesdatensatz des Umweltbundesamts (tools/windgebiete/build.py, CC0): Regionalplanung und Bauleitplanung
const LAND2 = { '01': 'sh', '02': 'hh', '03': 'ni', '04': 'hb', '05': 'nw', '06': 'he', '07': 'rp', '08': 'bw', '09': 'by', '10': 'sl', '11': 'be', '12': 'bb', '13': 'mv', '14': 'sn', '15': 'st', '16': 'th' };
const WIND_LAND = { bb: 'Brandenburg hat nur die Regionalpläne Havelland-Fläming und Uckermark-Barnim gemeldet, je Plan alle Gebiete als ein Eintrag.',
  th: 'Thüringen hat je Regionalplan alle Gebiete als einen Eintrag gemeldet; Mittelthüringen fehlt.', sn: 'Ohne den Planungsverband Oberlausitz-Niederschlesien, dessen Daten nicht im Datensatz stehen.',
  be: 'Für Berlin stehen keine Flächen im Datensatz.' };
const WIND_HINWEIS = 'Windenergiegebiete, die die Länder dem Bund jährlich melden (Bund-Länder-Kooperationsausschuss nach § 98 EEG), Stand 31.12.2025: Gebiete der Regionalplanung und, soweit gemeldet, der Bauleitplanung (Flächennutzungs- und Bebauungspläne der Gemeinden). Laut Umweltbundesamt ohne Anspruch auf Vollständigkeit, Datenlücken besonders bei der Bauleitplanung. Die Flächen sind nicht flurstücksscharf: Regionalpläne gelten im Maßstab 1:50.000 bis 1:100.000, am Rand einer Fläche ist die Lage unscharf. Rechtsverbindlich ist allein der beschlossene Plan.';
const WIND_BEDEUTUNG = (k) => (/^Vorranggebiet/.test(k || '') ? ART.Vorranggebiet + (/Eignung/.test(k) ? ' Außerhalb solcher Gebiete sind Windenergieanlagen in der Regel ausgeschlossen (Eignungswirkung).' : '') : /^Vorbehalt/.test(k || '') ? ART.Vorbehaltsgebiet : /^Eignung/.test(k || '') ? 'Außerhalb der Eignungsgebiete sind Windenergieanlagen in der Regel ausgeschlossen.' : 'Gebiet, das der Plan für Windenergieanlagen ausweist und das Land dem Bund als Windenergiegebiet gemeldet hat.');
/** Windenergiegebiete eines Blocks, deren Fläche den Punkt (Millionstel Grad relativ zur Blockecke) enthält. */
export function windImBlock(daten, x, y) {
  return daten.filter((e) => e[9].some((poly) => inPolygon(poly.map(paare), x, y))).map(([ebene, land, plan, region, gemeinde, kategorie, in_kraft, ha, rotor_out]) => ({ ebene: ebene === 'R' ? 'Regionalplanung' : 'Bauleitplanung', land, plan, region, gemeinde, kategorie, in_kraft, flaeche_ha_eintrag: ha || null, rotor_out }));
}
export async function windgebieteAm(ctx, lon, lat, kz) {
  const r = await datei(ctx, '/data/windgebiete/meta.json'); if (!r.ok) throw new Error('Windenergiegebiete fehlen');
  const m = await r.json(), alle = [], gesehen = new Set();
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/windgebiete/b/', m, lon, lat, 0.5)) for (const e of windImBlock(daten, Math.round((lon - bx) * 1e6), Math.round((lat - by) * 1e6))) { const k = JSON.stringify(e); if (!gesehen.has(k)) { gesehen.add(k); alle.push(e); } }
  const gemeldet = (kz && m.je_land[kz]) || null;
  return { im_windenergiegebiet: alle.length > 0, regionalplanung: alle.filter((e) => e.ebene === 'Regionalplanung'), bauleitplanung: alle.filter((e) => e.ebene === 'Bauleitplanung'),
    gemeldet_vom_land: gemeldet, stand: m.stand,
    hinweis: WIND_HINWEIS + (kz && WIND_LAND[kz] ? ' ' + WIND_LAND[kz] : '') + (gemeldet && !gemeldet.bauleitplanung && kz !== 'be' ? ' Gebiete der Bauleitplanung hat das Land nicht gemeldet.' : '') + ' Das Feld flaeche_ha_eintrag ist die Fläche des gemeldeten Eintrags; manche Länder melden mehrere Gebiete als einen Eintrag.',
    quelle: 'Umweltbundesamt: Ausgewiesene Windenergieflächen der Regional- und Kommunalplanung 2025, nach den Meldungen der Länder', quelle_url: m.quelle_url, lizenz: 'CC0 1.0' };
}
const LANDNAME = { sh: 'Schleswig-Holstein', hh: 'Hamburg', ni: 'Niedersachsen', hb: 'Bremen', he: 'Hessen', rp: 'Rheinland-Pfalz', bw: 'Baden-Württemberg', sl: 'Saarland', be: 'Berlin', bb: 'Brandenburg', mv: 'Mecklenburg-Vorpommern', sn: 'Sachsen', st: 'Sachsen-Anhalt', th: 'Thüringen' };
async function nurWind(ctx, lon, lat, kz) {
  const W = await windgebieteAm(ctx, lon, lat, kz);
  const f = W.regionalplanung.map((e) => ({ thema: 'Windenergie', festlegung: e.kategorie || 'Windenergiegebiet', bezeichnung: /^\d+$/.test(e.plan || '') ? null : e.plan, nummer: /^\d+$/.test(e.plan || '') ? e.plan : null, region: e.region, stand: e.in_kraft ? 'in Kraft seit ' + e.in_kraft.split('-').reverse().join('.') : null, bedeutung: WIND_BEDEUTUNG(e.kategorie) }));
  return { abgedeckt: true, land: LANDNAME[kz], nur_wind: true, anzahl: f.length, festlegungen: f, wind: { windenergiegebiet: W.im_windenergiegebiet, regionalplanung: W.regionalplanung.length > 0, bauleitplanung: W.bauleitplanung.length > 0 }, windgebiete: W,
    geprueft: ['Windenergie: Gebiete der Regionalplanung und der Bauleitplanung, die das Land dem Bund gemeldet hat'], hinweis: 'Für ' + LANDNAME[kz] + ' sind nur die Windenergiegebiete eingebunden, andere Festlegungen der Regionalpläne nicht. ' + W.hinweis,
    quelle: W.quelle, quelle_url: W.quelle_url, lizenz: W.lizenz, abgerufen: new Date().toISOString() };
}

// Landesweite Dienste mit allen zeichnerischen Festlegungen der Regionalpläne (geprüft am 14. Dezember 2026):
// Baden-Württemberg (Geoportal Raumordnung, alle Regionalverbände, dl-de/by-2-0), Sachsen (fünf Themendienste der Regionalen
// Planungsverbände, dl-de/by-2-0), Saarland (Landesentwicklungsplan Teilabschnitt Umwelt 2004, Vorranggebiete; CC BY 4.0 laut GDI-DE e9784f48-…).
const dzt = (s) => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/) || String(s || '').match(/^(\d\d)\.(\d\d)\.(\d{4})$/); return !m ? null : m[1].length === 4 ? m[3] + '.' + m[2] + '.' + m[1] : m[0]; };
const leer = (v) => { const x = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return x || null; };
const bedeutung = (f) => (/^Vorrang|^VRG|^VR /.test(f || '') ? ART.Vorranggebiet : /^Vorbehalt|^VBG|^VB /.test(f || '') ? ART.Vorbehaltsgebiet : null);
export const BW_EBENEN = ['8115_entwicklungsachsen_ausgeformt', '8121_siedlungsbereiche', '8123_schwerpunkt_igd', '8124_schwerp_einzelhandel', '8125_schwerp_wohnungsbau', '8141_gruenzug', '8142_gruenzaesur', '8143_naturschutz_landschaftspfl', '8144_bodenerhaltung', '8145_landwirtschaft', '8146_forstwirts_waldfunkt', '8147_erholung', '8149_freiraum_sonst', '8151_wasservork', '8152_hochwasser', '8153_rohstoffe_abbau', '8154_rohstoffe_sicherung', '8165_schiene_trasse_neubau', '8169_luftverkehr_standort', '8173_kmb_verkehr_standort', '8174_windenergie', '8175_energie_standort', '8179_abfallwirt_standort', '8180_infrastruktur_standort', '8182_photovoltaik'].map((x) => 'pg_' + x);
/** Baden-Württemberg: GML der GetFeatureInfo (planAtlas), je Festlegung Thema, Kategorie, Bindung, Regionalverband, Inkrafttreten. */
export function bwAusGml(s) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const m of s.matchAll(/<planAtlas-:(pg_\w+)\b[^>]*>([\s\S]*?)<\/planAtlas-:\1>/g)) {
    const f = Object.fromEntries([...m[2].matchAll(/<planAtlas-:(\w+)>([^<]*)</g)].map((a) => [a[1], a[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim()]));
    const e = { thema: leer(f.oa_nr_t), festlegung: leer(f.kategori_t) || leer(f.klasse_t) || 'Festlegung', bezeichnung: leer(f.name), nummer: leer(f.nr), region: leer(f.erst_id_t),
      stand: dzt(f.inkraft) ? 'in Kraft seit ' + dzt(f.inkraft) : null, bindung: f.bindung_t ? f.bindung_t + ' der Raumordnung' : null, planstatus: leer(f.status_t) };
    e.bedeutung = bedeutung(e.festlegung); const k = JSON.stringify(e); if (e.thema && !gesehen.has(k)) { gesehen.add(k); aus.push(e); }
  }
  return aus;
}
export const SN_DIENSTE = { energie: 'windenergienutzung', freiraum: 'landwirtschaft_vrg,waldschutz_vbg,waldschutz_vrg,art_biotopschutz_vbg,art_biotopschutz_vrg,waldmehr_vbg,waldmehr_vrg',
  wasser: 'wasserrueckhalt_verbesserung,vbg_wasserversorgung,vrg_wasserversorgung,vbg_vorbeugender_hochwasserschutz,vrg_vorbeugender_hochwasserschutz,vbg_deich,vrg_deich,vbg_stauanlage,vrg_stauanlage',
  rohstoffe: 'rohstoff_vbg,rohstoff_vrg,langfr_rohstoff_vrg', siedlungsstruktur: 'verteidigung_vrg,industrie_gewerbe_vrg,siedlungsbeschraenkungsbereich,ausnahmen_siedlungsbeschraenkungsbereich,regionaler_gruenzug,gruenzaesur' };
const SN_THEMA = { energie: 'Energie', freiraum: 'Freiraum', wasser: 'Wasser und Hochwasserschutz', rohstoffe: 'Rohstoffe', siedlungsstruktur: 'Siedlungsstruktur' };
const ausVRG = (x) => String(x || '').replace(/^VRG /, 'Vorranggebiet ').replace(/^VBG /, 'Vorbehaltsgebiet ').replace(/^VR /, 'Vorrangstandort ').replace(/^VB /, 'Vorbehaltsstandort ');
/** Sachsen: GeoJSON der GetFeatureInfo eines Themendienstes. */
export function snAusJson(s, dienst) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((x) => x.properties || {}).filter((p) => leer(p.Inhalt)).map((p) => { const fest = ausVRG(p.Inhalt), d = dzt(p['Veröffentlichung'] || p.Datum_der_Veröffentlichung);
    return { thema: SN_THEMA[dienst], festlegung: fest, bezeichnung: leer(p.Bezeichnung_Festlegung), nummer: leer(p.Name), region: leer(p.Urheber), stand: d ? 'veröffentlicht ' + d : null,
      bindung: /Ziel/.test(p.Art || '') ? 'Ziel der Raumordnung' : /Grundsatz/.test(p.Art || '') ? 'Grundsatz der Raumordnung' : null, planstatus: leer(p.Datenherkunft), bedeutung: bedeutung(fest) }; });
}
export const SL_EBENEN = { 'VG_Windenergie-VE': 'Windenergie', 'VG_Hochwasserschutz-VH': 'Hochwasserschutz', 'VG_Grundwasserschutz-VW': 'Grundwasserschutz', 'VG_Landwirtschaft-VL': 'Landwirtschaft', 'VG_Freiraumschutz-VFS': 'Freiraumschutz', 'VG_Naturschutz-VN': 'Naturschutz', 'VG_Forschung_Entwicklung-VF': 'Forschung und Entwicklung', 'VG_Gewerbe_Industrie_Dienstleistungen-VG': 'Gewerbe, Industrie und Dienstleistungen' };
/** Saarland: GeoJSON der GetFeatureInfo, Vorranggebiete des Landesentwicklungsplans Umwelt. */
export function slAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.filter((x) => SL_EBENEN[x.layerName]).map((x) => { const p = x.properties || {};
    return { thema: SL_EBENEN[x.layerName], festlegung: 'Vorranggebiet', bezeichnung: leer(p.ORTLICHKEIT), nummer: leer(p.GEB__NR), region: null, stand: null, bindung: 'Ziel der Raumordnung', planstatus: 'Landesentwicklungsplan Teilabschnitt Umwelt (2004)', bedeutung: ART.Vorranggebiet }; });
}
// Hessen: die drei Regionalpläne (Süd-, Mittel-, Nordhessen) als WMS der Landesplanung (geprüft am 22. Dezember 2026, Lizenz dl-de/by-2-0 laut Capabilities,
// Quellenvermerk HMWVW); je Regierungsbezirk ein Dienst, gewählt über den Kreisschlüssel (064 Darmstadt, 065 Gießen, 066 Kassel). Nur flächenhafte Festlegungen.
const HE_BASIS = (o) => 'https://geodatendienste-landesplanung-hessen.de/ows/services/org.3.' + o + '_wms';
export const HE_EBENEN = {
  siedlung_b: ['Siedlung', 'Vorranggebiet Siedlung Bestand'], siedlung_p: ['Siedlung', 'Vorranggebiet Siedlung Planung'],
  iug_b: ['Industrie und Gewerbe', 'Vorranggebiet Industrie und Gewerbe Bestand'], iug_p: ['Industrie und Gewerbe', 'Vorranggebiet Industrie und Gewerbe Planung'], halde: ['Industrie und Gewerbe', 'Vorranggebiet Industrie und Gewerbe Bestand (Kalihalde)'],
  siedlungsbeschraenkung: ['Siedlung', 'Siedlungsbeschränkungsgebiet'], siedlungsbeschraenkung_sh_innen: ['Siedlung', 'Siedlungsbeschränkungsgebiet (Innenbereich)'],
  gruenzug: ['Freiraum', 'Vorranggebiet Regionaler Grünzug'], regionalparkkorridor: ['Freiraum', 'Vorranggebiet Regionalparkkorridor'], klimafunktion: ['Klima', 'Vorbehaltsgebiet für besondere Klimafunktionen'],
  vorrang_natur: ['Natur und Landschaft', 'Vorranggebiet für Natur und Landschaft'], vorbehalt_natur: ['Natur und Landschaft', 'Vorbehaltsgebiet für Natur und Landschaft'],
  vorrang_ldw: ['Landwirtschaft', 'Vorranggebiet Landwirtschaft'], vorbehalt_ldw: ['Landwirtschaft', 'Vorbehaltsgebiet Landwirtschaft'],
  vorrang_forst: ['Forstwirtschaft', 'Vorranggebiet Forstwirtschaft'], vorbehalt_forst: ['Forstwirtschaft', 'Vorbehaltsgebiet Forstwirtschaft'],
  vorrang_hochwasser: ['Hochwasserschutz', 'Vorranggebiet Hochwasserschutz'], vorbehalt_hochwasser: ['Hochwasserschutz', 'Vorbehaltsgebiet Hochwasserschutz'],
  vorbehalt_grundwasserschutz: ['Grundwasserschutz', 'Vorbehaltsgebiet Grundwasserschutz'],
  vorrang_abbau_b: ['Rohstoffe', 'Vorranggebiet Abbau oberflächennaher Lagerstätten Bestand'], vorrang_abbau_p: ['Rohstoffe', 'Vorranggebiet Abbau oberflächennaher Lagerstätten Planung'],
  vorrang_abbau_kl10ha_b: ['Rohstoffe', 'Vorranggebiet Abbau Bestand (unter 10 ha)'], vorrang_abbau_kl10ha_p: ['Rohstoffe', 'Vorranggebiet Abbau Planung (unter 10 ha)'],
  vorbehalt_lagerst: ['Rohstoffe', 'Vorbehaltsgebiet oberflächennaher Lagerstätten'], vorbehalt_lagerst_kl10ha: ['Rohstoffe', 'Vorbehaltsgebiet oberflächennaher Lagerstätten (unter 10 ha)'],
  vorrang_bund: ['Bund', 'Vorranggebiet Bund (Verteidigung)'], vorbehalt_pv_ffa: ['Photovoltaik', 'Vorbehaltsgebiet Photovoltaik-Freiflächenanlagen'],
  vorrang_wind: ['Windenergie', 'Vorranggebiet zur Nutzung der Windenergie'], shp_we_vrg_o_a: ['Windenergie', 'Vorranggebiet zur Nutzung der Windenergie'], shp_we_vrg_m_a: ['Windenergie', 'Vorranggebiet zur Nutzung der Windenergie mit Ausschlusswirkung'] };
export const HE_REGIONEN = { '064': ['Regionalplan Südhessen', '3ae09e00-f3f5-4e2d-b68d-4fa49dc520c7', 'siedlung_b,siedlung_p,iug_b,iug_p,siedlungsbeschraenkung_sh_innen,gruenzug,regionalparkkorridor,klimafunktion,vorrang_natur,vorbehalt_natur,vorrang_ldw,vorbehalt_ldw,vorrang_forst,vorbehalt_forst,vorrang_hochwasser,vorbehalt_hochwasser,vorbehalt_grundwasserschutz,vorrang_abbau_b,vorrang_abbau_p,vorrang_abbau_kl10ha_b,vorrang_abbau_kl10ha_p,vorbehalt_lagerst,vorbehalt_lagerst_kl10ha,vorrang_bund,shp_we_vrg_o_a,shp_we_vrg_m_a'], '065': ['Regionalplan Mittelhessen', 'd2551636-5b70-40ea-b1db-7802d3bd4a96', 'siedlung_b,siedlung_p,iug_b,iug_p,gruenzug,klimafunktion,vorrang_natur,vorbehalt_natur,vorrang_ldw,vorbehalt_ldw,vorrang_forst,vorbehalt_forst,vorrang_hochwasser,vorbehalt_hochwasser,vorbehalt_grundwasserschutz,vorrang_abbau_b,vorrang_abbau_p,vorrang_abbau_kl10ha_b,vorrang_abbau_kl10ha_p,vorbehalt_lagerst,vorbehalt_lagerst_kl10ha,vorrang_bund,vorbehalt_pv_ffa,vorrang_wind'], '066': ['Regionalplan Nordhessen', 'fd8337b7-de57-4cc3-9393-e7c1d74120a4', 'siedlung_b,siedlung_p,iug_b,iug_p,halde,siedlungsbeschraenkung,gruenzug,klimafunktion,vorrang_natur,vorbehalt_natur,vorrang_ldw,vorrang_forst,vorbehalt_forst,vorrang_hochwasser,vorbehalt_hochwasser,vorbehalt_grundwasserschutz,vorrang_abbau_b,vorrang_abbau_p,vorrang_abbau_kl10ha_b,vorrang_abbau_kl10ha_p,vorbehalt_lagerst,vorbehalt_lagerst_kl10ha,vorrang_bund,vorrang_wind'] };
/** Hessen: GML der GetFeatureInfo (GeoServer), je Objekt die Ebene als Festlegung; Gemeinde, wo der Dienst sie führt. */
export function heAusGml(s, plan) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const m of s.matchAll(/<(\w+):(\w+) [^>]*gml:id="[^"]*"[^>]*>([\s\S]*?)<\/\1:\2>/g)) {
    const e = HE_EBENEN[m[2]]; if (!e) continue;
    const gem = (m[3].match(/:gemeindena>([^<]*)</) || [])[1], k = m[2] + '|' + (gem || ''); if (gesehen.has(k)) continue; gesehen.add(k);
    aus.push({ thema: e[0], festlegung: e[1], bezeichnung: null, nummer: null, region: plan, stand: null, bindung: /^Vorrang/.test(e[1]) ? 'Ziel der Raumordnung' : /^Vorbehalt/.test(e[1]) ? 'Grundsatz der Raumordnung' : null, planstatus: null, bedeutung: bedeutung(e[1]) });
  }
  return aus;
}
// Brandenburg: zwei Regionalpläne als WMS des Landesbetriebs Bauen und Verkehr (geprüft am 1. Januar 2027, dl-de/by-2-0 laut GovData für die Kartendienste,
// Namensnennung je Planungsgemeinschaft): Havelland-Fläming 3.0 (Kreise 12051, 12054, 12063, 12069, 12072) und der integrierte Regionalplan Uckermark-Barnim
// (12060, 12073; in Kraft seit 23.10.2024). Die übrigen drei Regionen bieten nur Teilpläne zu Grundfunktionalen Schwerpunkten (Gemeinden, keine Flächen am Punkt).
const BB_URL = (n) => 'https://lbv-gis.brandenburg.de/services/ogc/Regionalplan__' + n + '/MapServer/WMSServer';
export const BB_PLAENE = [
  { plan: 'Regionalplan Havelland-Fläming 3.0', dienst: 'Regionalplan_HF_3_0', ebenen: '2,3,5,6,7,10,13,14', kreise: ['12051', '12054', '12063', '12069', '12072'] },
  { plan: 'Integrierter Regionalplan Uckermark-Barnim', dienst: 'RPG_UmBar_iRP', ebenen: '1,2,4,5,6,8,10,12', kreise: ['12060', '12073'] }];
const BB_THEMA = [[/Siedlung/, 'Siedlung'], [/gewerb|Wasserstoff/i, 'Industrie und Gewerbe'], [/Hochwasser|Havelpolder|Retention/, 'Hochwasserschutz'], [/Rohstoff/, 'Rohstoffe'], [/Landwirtschaft/, 'Landwirtschaft'], [/Tourismus/, 'Tourismus'], [/Freiraum/, 'Freiraum'], [/Wind/, 'Windenergie']];
/** Brandenburg: GeoJSON der GetFeatureInfo; die Festlegung ist der Name der Ebene („[G] 1.1 Vorbehaltsgebiete Siedlung“, „Z 6.1 Vorranggebiet Freiraumverbund“). */
export function bbAusJson(s, plan) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const f of j.features) {
    const m = String(f.layerName || '').match(/^\[?([GZ])\]?\s+([\d.]+?)\.?\s+(.+)$/); if (!m) continue;
    const fest = m[3].replace(/^Vorbehaltsgebiete\b/, 'Vorbehaltsgebiet').replace(/^Vorranggebiete\b/, 'Vorranggebiet').trim(), p = f.properties || {}; if (gesehen.has(fest)) continue; gesehen.add(fest);
    aus.push({ thema: (BB_THEMA.find(([re]) => re.test(fest)) || [null, 'Sonstiges'])[1], festlegung: fest, bezeichnung: null, nummer: m[2], region: plan, stand: null,
      bindung: m[1] === 'Z' ? 'Ziel der Raumordnung' : 'Grundsatz der Raumordnung', planstatus: leer([p.verfstand, p.genehmigun].filter((x) => leer(x) && x !== 'Null').join('; ')), bedeutung: bedeutung(fest) });
  }
  return aus;
}
const SN_URL = (d) => 'https://geodienste.sachsen.de/wms_rpv_' + d + '/guest';
export const LANDESDIENSTE = {
  bw: { land: 'Baden-Württemberg', teile: [{ url: (lo, la) => wmsPunkt('https://www.geoportal-raumordnung-bw.de/ows/services/org.1.09570b44-6616-4482-8680-90743239483d_wms', BW_EBENEN.join(','), lo, la, { format: 'text/xml', anzahl: 30 }), lies: bwAusGml }],
    geprueft: ['alle flächenhaften Festlegungen der zwölf Regionalpläne im Geoportal Raumordnung (Siedlung, Freiraum, Grünzüge, Rohstoffe, Hochwasserschutz, Wasservorkommen, Windenergie, Photovoltaik, Infrastruktur)'],
    quelle: '© Daten aus dem Geoportal Raumordnung Baden-Württemberg (Datengrundlage: Geoportal Raumordnung BW)', quelle_url: 'https://www.geoportal-raumordnung-bw.de', lizenz: 'dl-de/by-2-0',
    hinweis: 'Zeichnerische Festlegungen der Regionalpläne der zwölf Regionalverbände in Baden-Württemberg, wie sie das Geoportal Raumordnung führt, mit Planstatus (verbindlich oder im Verfahren). Maßstab meist 1:50.000, am Rand einer Fläche unscharf. Verbindlich ist allein der Regionalplan mit den textlichen Festlegungen; er bindet Behörden und Gemeinden, nicht unmittelbar Privatpersonen.' },
  sn: { land: 'Sachsen', teile: Object.keys(SN_DIENSTE).map((d) => ({ url: (lo, la) => wmsPunkt(SN_URL(d), SN_DIENSTE[d], lo, la, { format: 'application/geo%2Bjson', anzahl: 20 }), lies: (s) => snAusJson(s, d) })),
    geprueft: ['Festlegungen der vier Regionalen Planungsverbände zu Energie (Windenergie), Freiraum, Wasser und Hochwasserschutz, Rohstoffen (ohne Braunkohle; diese Ebenen lassen sich nicht abfragen) und Siedlungsstruktur'],
    quelle: 'Regionalplanung Sachsen (Regionale Planungsverbände, Geoportal Sachsenatlas)', quelle_url: 'https://geoportal.sachsen.de', lizenz: 'dl-de/by-2-0',
    hinweis: 'Festlegungen der Regionalpläne in Sachsen aus den Themendiensten der Regionalen Planungsverbände; Windenergie dort nur für Oberlausitz-Niederschlesien, die übrigen Regionen stehen im Block windgebiete. Verbindlich ist allein der Regionalplan; er bindet Behörden und Gemeinden, nicht unmittelbar Privatpersonen.' },
  he: { land: 'Hessen', teile: Object.entries(HE_REGIONEN).map(([rb, [plan, o, ebenen]]) => ({ fuer: (kreis) => kreis.startsWith(rb), url: (lo, la) => wmsPunkt(HE_BASIS(o), ebenen, lo, la, { format: 'text/xml', anzahl: 30 }), lies: (s) => heAusGml(s, plan) })),
    geprueft: ['flächenhafte Festlegungen der Regionalpläne Süd-, Mittel- und Nordhessen: Siedlung, Industrie und Gewerbe, Regionaler Grünzug, Klima, Natur und Landschaft, Landwirtschaft, Forstwirtschaft, Hochwasser- und Grundwasserschutz, Rohstoffe, Bund, Photovoltaik (Mittelhessen), Windenergie'],
    quelle: 'Hessisches Ministerium für Wirtschaft, Energie, Verkehr, Wohnen und ländlichen Raum (HMWVW): Regionalpläne Süd-, Mittel- und Nordhessen (Geodatendienste der Landesplanung Hessen)', quelle_url: 'https://landesplanung.hessen.de', lizenz: 'dl-de/by-2-0',
    hinweis: 'Zeichnerische Festlegungen des Regionalplans des Regierungsbezirks am Punkt (Darmstadt: Südhessen, Gießen: Mittelhessen, Kassel: Nordhessen), wie sie die Landesplanung Hessen als Kartendienst führt; Linien und Symbole (Straßen, Leitungen, Anlagen) sind nicht abgefragt. Im Ballungsraum Frankfurt/Rhein-Main gilt statt des Regionalplans der Regionale Flächennutzungsplan; er ist hier nicht eingebunden. Verbindlich ist allein der Regionalplan; er bindet Behörden und Gemeinden, nicht unmittelbar Privatpersonen.' },
  bb: { land: 'Brandenburg', teile: BB_PLAENE.map((P) => ({ fuer: (kreis) => P.kreise.includes(kreis), url: (lo, la) => wmsPunkt(BB_URL(P.dienst), P.ebenen, lo, la, { format: 'application/geo%2Bjson', anzahl: 20 }), lies: (s) => bbAusJson(s, P.plan) })),
    geprueft: ['flächenhafte Festlegungen des Regionalplans Havelland-Fläming 3.0 (Siedlung, gewerblich-industrielle Vorsorgestandorte, Hochwasserschutz, Rohstoffe, Landwirtschaft) und des integrierten Regionalplans Uckermark-Barnim (Gewerbe, Rohstoffe, Tourismus, Siedlung, Freiraumverbund, Windenergie)'],
    quelle: 'Quelle: © Regionale Planungsgemeinschaft Havelland-Fläming und © Regionale Planungsgemeinschaft Uckermark-Barnim (Kartendienste beim Landesbetrieb Bauen und Verkehr Brandenburg)', quelle_url: 'https://lbv-gis.brandenburg.de', lizenz: 'dl-de/by-2-0',
    hinweis: 'Zeichnerische Festlegungen des Regionalplans der Region am Punkt. Der integrierte Regionalplan Uckermark-Barnim ist seit 23. Oktober 2024 in Kraft; für den Regionalplan Havelland-Fläming 3.0 nennt der Dienst den Stand des Verfahrens nicht, er ist bei der Planungsgemeinschaft zu prüfen. Für die Regionen Prignitz-Oberhavel, Oderland-Spree und Lausitz-Spreewald gibt es hier nur die Windenergiegebiete. Verbindlich ist allein der Regionalplan; er bindet Behörden und Gemeinden, nicht unmittelbar Privatpersonen.' },
  sl: { land: 'Saarland', teile: [{ url: (lo, la) => wmsPunkt('https://geoportal.saarland.de/arcgis/services/Internet/Landesplanung/MapServer/WMSServer', Object.keys(SL_EBENEN).join(','), lo, la, { format: 'application/geo%2Bjson', anzahl: 20 }), lies: slAusJson }],
    geprueft: ['Vorranggebiete des Landesentwicklungsplans, Teilabschnitt Umwelt (Windenergie, Hochwasserschutz, Grundwasserschutz, Landwirtschaft, Freiraumschutz, Naturschutz, Gewerbe, Forschung)'],
    quelle: '© GDI-SL: Landesentwicklungsplan Teilabschnitt Umwelt, Ministerium für Inneres, Bauen und Sport des Saarlandes', quelle_url: 'https://geoportal.saarland.de', lizenz: 'CC BY 4.0',
    hinweis: 'Im Saarland gibt es keine Regionalpläne; die Vorranggebiete legt der Landesentwicklungsplan fest. Der Dienst zeigt den Teilabschnitt Umwelt von 2004; spätere Änderungen, etwa zur Windenergie, stehen im Plan selbst. Verbindlich ist allein der Landesentwicklungsplan.' } };
async function landesdienst(ctx, lon, lat, kz, holen, wind, kreis = '') {
  const D = LANDESDIENSTE[kz], erg = await Promise.allSettled(D.teile.filter((t) => !t.fuer || t.fuer(kreis)).map(async (t) => { const r = await geduldig(holen)(t.url(lon, lat), { cf: CACHE, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('Status ' + r.status); return t.lies(await r.text()); }));
  if (erg.every((e) => e.status === 'rejected')) throw new Error('Dienst des Landes antwortet nicht');
  const f = erg.filter((e) => e.status === 'fulfilled').flatMap((e) => e.value), W = await wind;
  return { abgedeckt: true, land: D.land, anzahl: f.length, festlegungen: f, wind: { festlegung_windenergie: f.some((x) => /Wind/i.test(x.thema + ' ' + x.festlegung)), windenergiegebiet: !!(W && W.im_windenergiegebiet) }, windgebiete: W,
    geprueft: D.geprueft, teilweise_ausgefallen: erg.some((e) => e.status === 'rejected'), hinweis: D.hinweis, quelle: D.quelle, quelle_url: D.quelle_url, lizenz: D.lizenz, abgerufen: new Date().toISOString() };
}

export async function regionalplanAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat), kz = kreis && LAND2[kreis.slice(0, 2)];
  if (!kz) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis in Deutschland.' };
  const wind = () => windgebieteAm(ctx, lon, lat, kz).catch(() => ({ fehler: 'Die Windenergiegebiete des Bundesdatensatzes sind gerade nicht lesbar.' }));
  if (kz === 'nw') { const [a, w] = await Promise.all([nordrheinWestfalen(ctx, lon, lat), wind()]); return { ...a, windgebiete: w }; }
  if (kz === 'th') { const [a, w] = await Promise.all([thueringen(ctx, lon, lat), wind()]); return { ...a, wind: { ...a.wind, windenergiegebiet: !!(w && w.im_windenergiegebiet) }, windgebiete: w }; }
  // Länder, deren Dienste nur einen Teil des Landes abdecken (Brandenburg): ohne passenden Dienst bleibt es bei den Windenergiegebieten
  if (LANDESDIENSTE[kz] && LANDESDIENSTE[kz].teile.some((x) => !x.fuer || x.fuer(kreis))) return landesdienst(ctx, lon, lat, kz, holen, wind(), kreis);
  if (kz !== 'by') return nurWind(ctx, lon, lat, kz);
  const wp = wind();
  const ebenen = Object.keys(EBENEN).join(','), url = wmsPunkt(BY, ebenen, lon, lat, { format: 'text/xml', anzahl: 30, d: 0.0005 });
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('RISBY: Status ' + r.status);
  const f = festlegungenAusXml(await r.text());
  return { abgedeckt: true, land: 'Bayern', anzahl: f.length, festlegungen: f, wind: { vorranggebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorranggebiet'), vorbehaltsgebiet: f.some((x) => x.thema === 'Windenergie' && x.festlegung === 'Vorbehaltsgebiet') }, windgebiete: await wp,
    geprueft: Object.values(EBENEN).map((e) => e[0] + ': ' + e[1]), hinweis: HINWEIS,
    quelle: 'Datenquelle: Bayerisches Staatsministerium für Wirtschaft, Landesentwicklung und Energie - www.stmwi.bayern.de (Rauminformationssystem Bayern, Dienst Regionalplanung)', quelle_url: 'https://risby.bayern.de', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() };
}
