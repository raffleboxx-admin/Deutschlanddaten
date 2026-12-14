// Solarpotenzial des Gebäudes am Punkt. Bisher Hamburg: Solarpotenzialanalyse über die OGC-API des Landes
// (api.hamburg.de/datasets/v1/solarpotenzialanalyse, Sammlung gebaeude, dl-de/by-2-0).
import { inPolygon, kreisAt, geduldig } from './core.js';
import { kreiseGeo } from './dateien.js';

const HH = 'https://api.hamburg.de/datasets/v1/solarpotenzialanalyse/collections/gebaeude/items';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const HINWEIS = 'Ergebnis der Solarpotenzialanalyse der Stadt für das ganze Gebäude: Eignungsklasse (1 = sehr hohe Einstrahlung bis 6 = geringe Einstrahlung, vor Ort zu prüfen), mögliche Leistung einer Photovoltaikanlage in Kilowatt-Peak, dafür nutzbare Dachfläche und Zahl der Module. Berechnet aus Gebäudemodell und Einstrahlung; Statik, Dachzustand, Denkmalschutz und Kosten sind nicht geprüft. Ertrag und Wirtschaftlichkeit rechnet der Solaratlas der Stadt (Link solaratlas).';

const enthaelt = (g, x, y) => g && (g.type === 'Polygon' ? inPolygon(g.coordinates, x, y) : g.type === 'MultiPolygon' ? g.coordinates.some((p) => inPolygon(p, x, y)) : false);

export async function solarAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (kreis && kreis.startsWith('05')) return nwSolar(lon, lat, holen);
  if (kreis !== '02000') return { abgedeckt: false, grund: 'Ein Solarpotenzial je Gebäude ist bisher nur für Hamburg und Nordrhein-Westfalen eingebunden.' };
  const d = 0.0004, url = `${HH}?f=json&limit=50&bbox=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}`;
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('Solarpotenzial: Status ' + r.status);
  const j = await r.json();
  const f = (j.features || []).find((x) => enthaelt(x.geometry, lon, lat));
  const fuss = { hinweis: HINWEIS, quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Solarpotenzialanalyse Hamburg (OGC-API)', quelle_url: 'https://api.hamburg.de/datasets/v1/solarpotenzialanalyse', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
  if (!f) return { abgedeckt: true, gefunden: false, hinweis_punkt: 'Am Punkt liegt kein Gebäude mit ausgewerteter Dachfläche. Den Punkt auf das Dach setzen.', ...fuss };
  const p = f.properties || {}, r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  return { abgedeckt: true, gefunden: true, gilt_fuer: 'ganzes Gebäude', anschrift: (p.address || '').trim() || null, eignung: p.eignung || null,
    eignungsklasse: Number((String(p.eignung || '').match(/Eignung (\d)/) || [])[1]) || null,
    leistung_kwp: r1(p.power), modulflaeche_m2: r1(p.pvarea), module: p.modulecount ?? null, solaratlas: p.calcurl_pv || null, ...fuss };
}

// Nordrhein-Westfalen: Solarkataster des LANUV (Stand 09/2024), WMS Energieatlas NRW, Layer sk_potentiale_photovoltaik_dachflaechen,
// dl-de/zero-2-0 (Lizenz des Datensatzes auf opengeodata.nrw.de). Je Dachteilfläche; Attribute laut Metadaten_PV_Dach_2024_09_opendata.xlsx.
const NW = 'https://www.wms.nrw.de/umwelt/energieatlas', NW_L = 'sk_potentiale_photovoltaik_dachflaechen';
const nwUrl = (lon, lat, d, w) => `${NW}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${NW_L}&QUERY_LAYERS=${NW_L}&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)}&WIDTH=${w}&HEIGHT=${w}&I=${w >> 1}&J=${w >> 1}&INFO_FORMAT=application/vnd.ogc.gml&FEATURE_COUNT=100`;
/** Dachteilflächen aus der GML-Antwort von MapServer. */
export function nwFlaechen(xml) {
  if (!/<msGMLOutput/.test(xml)) throw new Error('unerwartete Antwort');
  return [...xml.matchAll(/<sk_potentiale_photovoltaik_dachflaechen_feature>([\s\S]*?)<\/sk_potentiale_photovoltaik_dachflaechen_feature>/g)].map((m) => {
    const f = {}; for (const [, k, v] of m[1].matchAll(/<(\w+)>([^<]*)<\/\1>/g)) f[k] = v.trim();
    const b = (m[1].match(/<gml:coordinates>([^<]*)</) || [])[1]; f._box = b ? b.split(/[ ,]/).map(Number) : null; return f; });
}
const zn = (v) => (v === '' || v == null || !isFinite(Number(v)) ? null : Number(v));
async function nwSolar(lon, lat, holen) {
  const r1 = await geduldig(holen)(nwUrl(lon, lat, 0.0003, 31), { cf: CACHE }); if (!r1.ok) throw new Error('Solarkataster NRW: Status ' + r1.status);
  const alle = nwFlaechen(await r1.text()), kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  const abst = (f) => (f._box ? Math.hypot(Math.max(f._box[0] - lon, 0, lon - f._box[2]) * kx, Math.max(f._box[1] - lat, 0, lat - f._box[3]) * ky) : Infinity);
  const drin = alle.map((f) => [abst(f), f]).filter(([a]) => a <= 8).sort((a, b) => a[0] - b[0]).map(([, f]) => f)[0];
  const fuss = { hinweis: HINWEIS_NW, quelle: 'Landesamt für Natur, Umwelt und Verbraucherschutz NRW: Solarkataster NRW, Potenziale Photovoltaik auf Dachflächen (Stand 09/2024), über den WMS Energieatlas NRW', quelle_url: 'https://www.energieatlas.nrw.de', lizenz: 'dl-de/zero-2-0', abgerufen: new Date().toISOString() };
  if (!drin) return { abgedeckt: true, land: 'Nordrhein-Westfalen', gefunden: false, hinweis_punkt: 'Am Punkt und in rund 8 m Umkreis liegt keine für Photovoltaik geeignete Dachfläche (das Kataster enthält nur Flächen mit weniger als 20 % Verschattung). Den Punkt auf das Dach setzen.', ...fuss };
  const gesehen = new Set(), flaechen = alle.filter((f) => f.geb_id === drin.geb_id && !gesehen.has(f.mod_id || f.name) && gesehen.add(f.mod_id || f.name));
  const summe = (k) => Math.round(flaechen.reduce((a, f) => a + (zn(f[k]) || 0), 0) * 10) / 10;
  const flaeche = (f) => ({ ausrichtung_grad: zn(f.richtung), himmelsrichtung: f.himmel_kat || null, neigung_grad: zn(f.neigung), dachtyp: f.dachtyp || null, modulflaeche_m2: zn(f.modarea),
    leistung_kwp: zn(f.kw), stromertrag_kwh_jahr: zn(f.str), ertrag_kwh_je_kwp: zn(f.kwh_kwp), einstrahlung_kwh_m2_jahr: zn(f.radabs), anteil_moegliche_einstrahlung_prozent: zn(f.gradprz) });
  return { abgedeckt: true, land: 'Nordrhein-Westfalen', gefunden: true, gilt_fuer: 'geeignete Dachflächen des Gebäudes am Punkt oder des nächsten Gebäudes in höchstens rund 8 m',
    leistung_kwp: summe('kw'), stromertrag_kwh_jahr: Math.round(summe('str')), modulflaeche_m2: Math.round(summe('modarea')), anzahl_dachflaechen: flaechen.length,
    dachflaeche_am_punkt: flaeche(drin), befliegung: drin.jahr || null, gemeinde: drin.gem_gn || null, ...fuss };
}
const HINWEIS_NW = 'Solarkataster des Landes aus Laserscandaten und Einstrahlung des DWD, Module mit 21,7 % Wirkungsgrad; enthalten sind nur Dachflächen mit weniger als 20 % Verschattung. Summiert werden die geeigneten Dachflächen des Gebäudes, die der Dienst im Umkreis von einigen Metern um den Punkt liefert; bei sehr großen Gebäuden können Flächen fehlen. Statik, Zustand des Dachs und Denkmalschutz sind nicht geprüft.';
