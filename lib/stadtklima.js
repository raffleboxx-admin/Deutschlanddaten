// Stadtklima am Punkt: Wärmebelastung am Tag (PET um 14 Uhr) und Lufttemperatur in der Nacht (4 Uhr) aus den Klimaanalysen
// der Länder und Städte. Alle drei sind Modellrechnungen für einen windschwachen, wolkenlosen Sommertag, keine Messungen.
//   Nordrhein-Westfalen: Klimaanalyse NRW (LANUK), WMS umwelt/klimaanpassung_klimaanalyse, dl-de/zero-2-0 (GovData-Datensatz
//     „Gruppenlayer: Klimaanalyse 2026“), Layer 52 PET extremer Sommertag, 29 Lufttemperatur 4 Uhr extremer Sommertag, 18 Planungshinweise
//   Berlin: Umweltatlas Klimabewertung 2022 (SenStadt), WFS ua_klimabewertung_2022 und ua_klimaanalyse_2022, dl-de/zero-2-0 (Fees der Capabilities)
//   Hamburg: Stadtklimaanalyse 2023 (BUKEA), WFS wfs_stadtklimaanalyse_hamburg_2023, dl-de/by-2-0 (Fees der Capabilities)
// Geprüft am 15. Dezember 2026. Die Betroffenheitsanalyse NRW (Layer 4 und 5) bleibt weg: sie beruht auf Angaben über Bewohner.
import { geduldig, wmsPunkt } from './core.js';

const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const holen = geduldig((u) => fetch(u, { headers: { 'User-Agent': 'opendata-client' }, cf: CACHE, signal: AbortSignal.timeout(9000) }));
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return v == null || v === '' || !Number.isFinite(n) || n <= -900 ? null : Math.round(n * 10) / 10; };

/** Einstufung der gefühlten Temperatur PET nach VDI 3787 Blatt 2. */
export function petStufe(p) {
  if (p == null) return null;
  return p > 41 ? 'extreme Wärmebelastung' : p > 35 ? 'starke Wärmebelastung' : p > 29 ? 'mäßige Wärmebelastung' : p > 23 ? 'schwache Wärmebelastung' : 'keine Wärmebelastung';
}
// Text nach dem letzten Bindestrich: "> 39 °C - <= 41 °C - starke Belastung" -> "starke Belastung"
export const klartext = (s) => (s ? String(s).split(' - ').pop().trim() : null);

export const GEBIETE = [
  { id: 'nw', name: 'Nordrhein-Westfalen', box: [5.86, 50.32, 9.47, 52.54], quelle: 'Landesamt für Natur, Umwelt und Klima NRW (LANUK): Klimaanalyse NRW', lizenz: 'dl-de/zero-2-0', stand: '2026',
    szenario: 'extremer Sommertag (Modellrechnung)', url: 'https://www.wms.nrw.de/umwelt/klimaanpassung_klimaanalyse' },
  { id: 'be', name: 'Berlin', box: [13.08, 52.33, 13.77, 52.68], quelle: 'Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin: Umweltatlas, Klimabewertung 2022', lizenz: 'dl-de/zero-2-0', stand: '2022',
    szenario: 'windschwacher, wolkenloser Sommertag (Modellrechnung)', url: 'https://gdi.berlin.de/services/wfs/' },
  { id: 'hh', name: 'Hamburg', box: [9.72, 53.39, 10.33, 53.75], quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Stadtklimaanalyse 2023', lizenz: 'dl-de/by-2-0', stand: '2023',
    szenario: 'windschwacher, wolkenloser Sommertag (Modellrechnung)', url: 'https://geodienste.hamburg.de/wfs_stadtklimaanalyse_hamburg_2023' },
];
export const HINWEIS = 'Keine Messung; Länder und Städte rechnen mit verschiedenen Modellen und Annahmen, die Werte sind zwischen ihnen nicht vergleichbar. PET (physiologisch äquivalente Temperatur) beschreibt, wie warm sich der Aufenthalt im Freien um 14 Uhr anfühlt, mit Sonne, Wind und Feuchte; die Lufttemperatur um 4 Uhr zeigt, wie stark sich die Gegend nachts abkühlt. Werte gelten für Block oder Rasterzelle, nicht für das einzelne Gebäude oder die Wohnung.';

async function nw(lon, lat) {
  const r = await holen(wmsPunkt(GEBIETE[0].url, '52,29,18', lon, lat, { format: 'application/geo%2Bjson', d: 0.0002 }));
  if (!r.ok) throw new Error('NRW ' + r.status);
  const f = (await r.json()).features || [], pix = (re) => { const x = f.find((e) => re.test(e.layerName || '') && e.properties && 'Classify.Pixel Value' in e.properties); return x ? zahl(x.properties['Classify.Pixel Value']) : null; };
  const pet = pix(/PET/), t = pix(/Lufttemperatur/), ph = f.find((e) => e.properties && e.properties['Handlungspriorität']);
  if (pet == null && t == null) return null;
  const p = ph && ph.properties, prio = p && /\d/.test(p['Handlungspriorität']) ? p['Handlungspriorität'].trim() : null;
  return { tag: { pet_14_uhr: pet, einstufung: petStufe(pet) }, nacht: { temperatur_4_uhr: t, einstufung: null },
    planungshinweis: prio ? { prioritaet: prio, text: (p.Planungshinweis || '').trim() || null } : null };
}

const BE = (dienst, ebene, lon, lat) => `https://gdi.berlin.de/services/wfs/${dienst}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&COUNT=1`
  + `&TYPENAMES=${dienst}:${ebene}&BBOX=${(lat - 0.00004).toFixed(5)},${(lon - 0.00004).toFixed(5)},${(lat + 0.00004).toFixed(5)},${(lon + 0.00004).toFixed(5)},urn:ogc:def:crs:EPSG::4326`;
const erstes = async (u) => { const r = await holen(u); if (!r.ok) throw new Error('WFS ' + r.status); const d = await r.json(); return d.features && d.features[0] ? d.features[0].properties : null; };

async function be(lon, lat) {
  const K = 'ua_klimabewertung_2022', A = 'ua_klimaanalyse_2022';
  let [tag, nacht, pet, t] = await Promise.all([erstes(BE(K, 'cb_ua_phk_bioklim_siedl_tag_2022', lon, lat)), erstes(BE(K, 'dc_ua_phk_bioklim_siedl_nacht_2022', lon, lat)),
    erstes(BE(A, 'pa_ua_pet_siedlg_2022', lon, lat)), erstes(BE(A, 'fa_ua_lufttemp_siedlg_t2m_04h_2022', lon, lat))]);
  let flaeche = 'Siedlungsfläche';
  if (!tag && !nacht) { // Punkt auf einer Straße: eigene Ebenen für Verkehrsflächen
    [tag, nacht] = await Promise.all([erstes(BE(K, 'cc_ua_phk_bioklim_str_tag_2022', lon, lat)), erstes(BE(K, 'dd_ua_phk_bioklim_str_nacht_2022', lon, lat))]);
    flaeche = 'Verkehrsfläche';
  }
  if (!tag && !nacht) return null;
  return { flaeche, tag: { pet_14_uhr: pet ? zahl(pet.pet14h) : null, einstufung: tag ? klartext(tag.pet14h_tag_klar) : null, klasse: tag ? tag.pet14h_tag_klar : null },
    nacht: { temperatur_4_uhr: t ? zahl(t.t2m04h) : null, einstufung: nacht ? klartext(nacht.phk_nacht_klar) : null, klasse: nacht ? nacht.phk_nacht_klar : null } };
}

async function hh(lon, lat) {
  const u = (e) => `${GEBIETE[2].url}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=de.hh.up:${e}&COUNT=1&OUTPUTFORMAT=application/geo%2Bjson`
    + `&BBOX=${(lat - 0.00004).toFixed(5)},${(lon - 0.00004).toFixed(5)},${(lat + 0.00004).toFixed(5)},${(lon + 0.00004).toFixed(5)},urn:ogc:def:crs:EPSG::4326`;
  const [tag, nacht] = await Promise.all([erstes(u('bewertung_tags_siedlung_verkehr')), erstes(u('bewertung_nachts_siedlung_verkehr'))]);
  if (!tag && !nacht) return null;
  return { flaeche: (tag || nacht).typ || null, tag: { pet_14_uhr: tag ? zahl(tag.pet_14h) : null, einstufung: tag ? tag.pet_klasse || null : null, klasse: tag ? tag.bewertung_tag || null : null },
    nacht: { temperatur_4_uhr: nacht ? zahl(nacht.temp_04h) : null, einstufung: nacht && nacht.bewertung_nacht_suv ? nacht.bewertung_nacht_suv.toLowerCase() : null } };
}

const ABFRAGE = { nw, be, hh };

/** Stadtklima am Punkt oder null, wenn keine der angebundenen Klimaanalysen den Punkt abdeckt. */
export async function stadtklimaAm(lon, lat) {
  const g = GEBIETE.filter((e) => lon >= e.box[0] && lon <= e.box[2] && lat >= e.box[1] && lat <= e.box[3]);
  for (const e of g) {
    let w;
    try { w = await ABFRAGE[e.id](lon, lat); } catch (err) { return { gebiet: e.name, fehler: 'Die Klimaanalyse ist gerade nicht erreichbar.', quelle: e.quelle, lizenz: e.lizenz }; }
    if (w) return { gebiet: e.name, szenario: e.szenario, ...w, quelle: e.quelle, lizenz: e.lizenz, stand: e.stand, hinweis: HINWEIS };
  }
  return null;
}
export const ABGEDECKT = GEBIETE.map((e) => e.name);
