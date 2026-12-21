// Baulücken und Wohnbaupotenziale im Umkreis, nur wo Städte sie offen veröffentlichen (Prüfung vom 21. Dezember 2026,
// docs/bau.md): Köln (Baupotenziale, dl-de/zero-2-0), Krefeld (Baulandkataster, dl-de/zero-2-0), Düsseldorf (Potenzialflächen
// Wohnen, dl-de/zero-2-0), Landkreis Cham (Baulücken, CC BY 4.0), Frankfurt (Oder) (Baulückenkataster, dl-de/by-2-0, nur am Punkt).
// Eigentümernamen enthält keiner der Datensätze; übernommen wird nur die Eigentumsart (privat, Stadt …), wo es sie gibt.
import { geduldig, wmsPunkt } from './core.js';

export const RADIUS_M = 300;
const CF = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const UA = { 'user-agent': 'opendata-client' };
const t = (s) => { const v = String(s == null ? '' : s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const zahl = (s) => { const n = Number(String(s || '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
// Ausschnitt um den Punkt in Grad (Breite, Länge) für BBOX in EPSG:4326
const rahmen = (lon, lat, r = RADIUS_M) => { const dy = r / 111320, dx = r / (111320 * Math.cos((lat * Math.PI) / 180)); return [lat - dy, lon - dx, lat + dy, lon + dx]; };
const bbox4326 = (lon, lat) => rahmen(lon, lat).map((v) => v.toFixed(6)).join(',') + ',urn:ogc:def:crs:EPSG::4326';

export function koelnAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => { const p = f.properties || {};
    return { art: t(p.Potenzialtyp), flaeche_m2: zahl(p['Flächengröße_in_m2']), planungsrecht: t(p['Zulässigkeit_von_Vorhaben']), hinweis: t(p.Weitere_Hinweise), ort: t(p.Stadtteil), eigentum: t(p.Eigentum) }; });
}
export function krefeldAusGml(s) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  return [...s.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)].map((m) => { const f = (n) => t((m[1].match(new RegExp('<gis:' + n + '>([^<]*)</gis:' + n + '>')) || [])[1]);
    return { art: f('ART') || 'Baulücke', flaeche_m2: zahl(f('GROESSE_QM')), planungsrecht: [f('BPLAN') ? 'Bebauungsplan ' + f('BPLAN') : null, f('BEBAUUNGSART_BP'), f('BAUWEISE_BP'), f('VOLLGESCHOSSE_BP')].filter(Boolean).join(', ') || null,
      hinweis: [f('AKT_SITUATION') ? 'heute: ' + f('AKT_SITUATION') : null, f('BEDINGUNG')].filter(Boolean).join('; ') || null, ort: [f('ADRESSE'), f('STADTTEIL')].filter(Boolean).join(', ') || null, eigentum: f('EIGENTUMSART') }; });
}
// Düsseldorf: ganze Datei (rund 100 Flächen in WGS84), Flächen, deren Umriss den Ausschnitt berührt
export function duesseldorfAusJson(s, lon, lat) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const [y0, x0, y1, x1] = rahmen(lon, lat), drin = (c) => (typeof c[0] === 'number' ? c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1 : c.some(drin));
  return j.features.filter((f) => f.geometry && drin(f.geometry.coordinates)).map((f) => { const p = f.properties || {}; const ha = zahl(p.area);
    return { art: t(p.potenzial) || 'Potenzialfläche', name: t(p.name), flaeche_m2: ha ? Math.round(ha * 10000) : null, planungsrecht: [t(p.verfahrensstand), p.bplan_nr ? 'Bebauungsplan ' + t(p.bplan_nr) : null].filter(Boolean).join(', ') || null,
      hinweis: t(p.typ_br), ort: t(p.stadtteil), eigentum: t(p.eigentuemer), link: /^https:\/\//.test(p.pdf || '') ? p.pdf : null }; });
}
export function chamAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => { const a = f.attributes || {}; return { art: 'Baulücke', ort: t(a.GDE_NAM), flaeche_m2: null, planungsrecht: null, hinweis: null, eigentum: null }; });
}
export function ffoAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const w = (v) => { const x = t(v); return x && x !== 'Null' ? x.replace(/^\d+\s*-\s*/, '') : null; };
  return j.features.map((f) => { const p = f.properties || {};
    return { art: w(p.datensubtyp) || w(p.datentyp) || 'Baulücke', flaeche_m2: zahl(p.flaeche_qm), planungsrecht: [w(p.planungsrecht), w(p.fnp) ? 'Flächennutzungsplan: ' + w(p.fnp) : null].filter(Boolean).join(', ') || null,
      hinweis: w(p.wohnlage) ? 'Wohnlage: ' + w(p.wohnlage) : null, ort: [w(p.strasse), w(p.stadtgebiet)].filter(Boolean).join(', ') || null, eigentum: null }; });
}

export const STAEDTE = {
  '05315': { stadt: 'Köln', url: (lon, lat) => `https://geoportal.stadt-koeln.de/wss/service/baupotenziale_extern_wfs/guest?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:baupotenzial&COUNT=50&OUTPUTFORMAT=geojson&BBOX=${bbox4326(lon, lat)}`, lies: koelnAusJson,
    quelle: 'Stadt Köln, Baupotenziale (Baulücken, Aufstockungen, Umstrukturierungen; algorithmisch ermittelt)', lizenz: 'dl-de/zero-2-0' },
  '05114': { stadt: 'Krefeld', url: (lon, lat) => `https://geoservices.krzn.de/security-proxy/services/wfs_skre_baulandkat?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=gis:skre_bauluecken,gis:skre_mind_gen_fl&COUNT=50&BBOX=${bbox4326(lon, lat)}`, lies: krefeldAusGml,
    quelle: 'Stadt Krefeld, Baulandkataster (Baulücken und mindergenutzte Flächen), über das KRZN', lizenz: 'dl-de/zero-2-0' },
  '05111': { stadt: 'Düsseldorf', url: () => 'https://opendata.duesseldorf.de/sites/default/files/potenzial_wohnen_2026.geojson', lies: duesseldorfAusJson,
    quelle: 'Landeshauptstadt Düsseldorf, Potenzialflächenkataster Wohnen 2026 (Flächen ab etwa 0,3 ha)', lizenz: 'dl-de/zero-2-0' },
  '09372': { stadt: 'Landkreis Cham', url: (lon, lat) => `https://gis.landkreis-cham.de/arcgis/rest/services/opendata/opendata_bauen_wohnen/FeatureServer/60/query?geometry=${lon.toFixed(6)},${lat.toFixed(6)}&geometryType=esriGeometryPoint&inSR=4326&distance=${RADIUS_M}&units=esriSRUnit_Meter&outFields=GDE_NAM&returnGeometry=false&f=json`, lies: chamAusJson,
    quelle: 'Landkreis Cham, Baulücken (nur Gemeinden, die gemeldet haben)', lizenz: 'CC BY 4.0' },
  '12053': { stadt: 'Frankfurt (Oder)', am_punkt: true, url: (lon, lat) => wmsPunkt('https://geoportal.frankfurt-oder.de/wss/service/WMS_Baulueckenkataster/guest', 'Bauluecken', lon, lat, { format: encodeURIComponent('application/geo+json'), d: 0.0005 }), lies: ffoAusJson,
    quelle: '© GeoDaten-KVA / Stadt Frankfurt (Oder), Baulückenkataster', lizenz: 'dl-de/by-2-0' },
};

/** Baulücken und Potenzialflächen im Umkreis von 300 m (Frankfurt (Oder): am Punkt); kreis ist der fünfstellige Kreisschlüssel. */
export async function baulueckenAm(kreis, lon, lat, holen = fetch) {
  const S = STAEDTE[kreis];
  if (!S) return { abgedeckt: false, grund: 'Baulücken veröffentlichen bisher nur einzelne Städte offen (Köln, Krefeld, Düsseldorf, Frankfurt (Oder), Landkreis Cham). Auskunft gibt die Gemeinde.' };
  const r = await geduldig(holen)(S.url(lon, lat), { headers: UA, cf: CF });
  if (!r.ok) throw new Error('Dienst ' + r.status);
  const e = S.lies(await r.text(), lon, lat);
  return { abgedeckt: true, stadt: S.stadt, gilt_fuer: S.am_punkt ? 'Punkt' : 'Umkreis von ' + RADIUS_M + ' m (Ausschnitt)', anzahl: e.length, eintraege: e.slice(0, 8), quelle: S.quelle, lizenz: S.lizenz,
    hinweis: 'Von der Stadt erfasste Potenziale; ob eine Fläche verfügbar ist und bebaut werden darf, sagen Eigentümer und Bauaufsicht.' };
}
