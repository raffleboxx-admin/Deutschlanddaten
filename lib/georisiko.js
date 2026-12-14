// Bergbau und Georisiken am Punkt: je Land ein offener Dienst der Berg- oder Geologiebehörde (Register LAENDER). Geprüft am 10. Dezember 2026.
// Jedes Land führt andere Themen; die übrigen Länder stehen in OHNE (docs/recherche/georisiko.md).
import { kreisAt, wmsPunkt, gfiXml } from './core.js';
import { utm32 } from './bodenrichtwert.js';
import { kreiseGeo } from './dateien.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
const wms = (basis, ebenen, format) => (lon, lat) => wmsPunkt(basis, ebenen, lon, lat, { version: '1.1.1', format: encodeURIComponent(format), anzahl: 20 });
const einfach = (url, lies) => async (lon, lat, holen) => lies(await text(holen, url(lon, lat)));

export const SN_ART = { unterirdischehohlraeume: 'Gebiet mit unterirdischen Hohlräumen (Hohlraumgebiet)', grubenbauen: 'Gebiet mit Grubenbauen unter Bergaufsicht' };
export function sachsenAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.filter((f) => SN_ART[f.layerName]).map((f) => ({ thema: 'Bergbau', text: SN_ART[f.layerName], einzelheit: null, stand: t((f.properties || {}).Datum_der_Erfassung) }));
}
export const BB_ART = { bgbaubeschr: 'Baubeschränkungsgebiet (Bauen nur mit Zustimmung der Bergbehörde)', altbergbaugebiete: 'Altbergbaugebiet', pufferzonen_50m: 'Pufferzone von 50 m um ein Altbergbaugebiet', fl_bergaufsicht: 'Fläche unter Bergaufsicht' };
export function brandenburgAusText(s) {
  s = String(s || ''); if (!/GetFeatureInfo results/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [];
  for (const m of s.matchAll(/Layer '([^']+)'([\s\S]*?)(?=\nLayer '|$)/g)) { if (!BB_ART[m[1]]) continue;
    for (const f of m[2].split(/\n\s*Feature [^\n]*\n/).slice(1)) { const p = Object.fromEntries([...f.matchAll(/^\s*(\w+) = '([^'\n]*)'/gm)].map((x) => [x[1], x[2]]));
      aus.push({ thema: 'Bergbau', text: BB_ART[m[1]], einzelheit: [t(p.name), t(p.bodenschatz), t(p.betriebszeit)].filter(Boolean).join(' · ') || null, stand: null }); } }
  return aus;
}
export function bayernAusXml(s) {
  s = String(s || ''); if (!/FeatureInfoResponse/.test(s)) throw new Error('unerwartete Antwort');
  return [...s.matchAll(/<FIELDS\b([^>]*)>/g)].map((m) => { const p = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]])); return t(p.Prozess) ? { thema: 'Georisiko', text: t(p.Prozess), einzelheit: null, stand: t(p.Stand) } : null; }).filter(Boolean);
}
export function rlpAusGml(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const z = s.match(/<EZON_TEXT>([^<]*)</), u = s.match(/<GUK_LANG>([^<]*)</), aus = [];
  if (z) aus.push({ thema: 'Erdbeben', text: t(z[1]), einzelheit: null, stand: null });
  if (u) aus.push({ thema: 'Erdbeben', text: /^keine\b/i.test(t(u[1])) ? 'Keine geologische Untergrundklasse ausgewiesen' : 'Geologische ' + t(u[1]), einzelheit: null, stand: null });
  return aus;
}
// Rheinland-Pfalz, Fachinformationssystem Geogefahren des LGB: kartierte und modellierte Flächen am Punkt (GetFeatureInfo, GML) und die Rutschungsdatenbank als Punkte im Umkreis (WFS, EPSG:25832)
const RLP_FGG = 'https://mapserver.lgb-rlp.de/cgi-bin/mc_fgg', RLP_UMKREIS = 500;
const RLP_FL = 'FGG_KARTIERT_RUTSCHUNG_TIEF,FGG_KARTIERT_RUTSCHUNG_FLACH,FGG_KARTIERT_HANGMURE_FLACH,FGG_KARTIERT_MUREN,FGG_MODELLIERT_STEINSCHLAG,FGG_MODELLIERT_RUTSCHUNG_FLACH_SRF,FGG_MODELLIERT_MUREN';
export function rlpFlaechen(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [];
  for (const l of s.matchAll(/<(\w+)_layer>\s*<gml:name>([^<]*)<\/gml:name>([\s\S]*?)<\/\1_layer>/g)) {
    const titel = t(l[2]).replace(/^FGG:\s*/, ''), gebiet = /\(EZG Ahr\)/.test(titel) ? 'Einzugsgebiet der Ahr' : null;
    for (const f of l[3].matchAll(/_feature>([\s\S]*?)<\/\w+_feature>/g)) { const w = [...f[1].matchAll(/<(?!gml:)(\w+)>([^<]*)<\/\1>/g)].filter((x) => !/^(OBJECTID|ID|FID|SHAPE.*)$/i.test(x[1])).map((x) => t(x[2])).filter(Boolean);
      aus.push({ thema: 'Massenbewegung', text: titel.replace(/\s*\((landesweit|EZG Ahr)\)/, ''), einzelheit: [...new Set(w)].concat(gebiet ? ['kartiert für das ' + gebiet] : []).join('; ') || null, stand: null }); }
  }
  return aus;
}
export function rlpPunkte(xml, lon, lat) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const [x0, y0] = utm32(lon, lat), feld = (b, n) => { const m = b.match(new RegExp('<ms:' + n + '>([^<]*)</ms:' + n + '>')); return m ? t(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; };
  return [...xml.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)].map((m) => { const b = m[1], pos = b.match(/<gml:pos>\s*([\d.]+)\s+([\d.]+)/); if (!pos) return null;
    const k = (x) => (x && !/^keine angabe$/i.test(x) ? x : null);
    return { m: Math.round(Math.hypot(Number(pos[1]) - x0, Number(pos[2]) - y0)), art: feld(b, 'BEWEGUNG'), datum: k(feld(b, 'DATUM_ANZEIGE')) || k(feld(b, 'JAHR')), material: k(feld(b, 'MATERIAL_BEWEGT')), ursache: k(feld(b, 'URSACHE')), lage: k(feld(b, 'KOORD_QUALITAET')) }; })
    .filter((p) => p && p.m <= RLP_UMKREIS).sort((a, b) => a.m - b.m);
}
async function rlp(lon, lat, holen) {
  const [x, y] = utm32(lon, lat), d = 0.0003, fl = `${RLP_FGG}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=20&LAYERS=${RLP_FL}&QUERY_LAYERS=${RLP_FL}&INFO_FORMAT=application/vnd.ogc.gml`;
  const pk = `${RLP_FGG}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:FGG_MASSENBEWEGUNG_PUNKTE&COUNT=200&BBOX=${Math.round(x - RLP_UMKREIS)},${Math.round(y - RLP_UMKREIS)},${Math.round(x + RLP_UMKREIS)},${Math.round(y + RLP_UMKREIS)},urn:ogc:def:crs:EPSG::25832`;
  const [eb, f, p] = await Promise.allSettled([text(holen, wms('https://mapserver.lgb-rlp.de/cgi-bin/mc_erdbeben', 'Erdbebenzonen,Untergrundklassen', 'application/vnd.ogc.gml')(lon, lat)).then(rlpAusGml), text(holen, fl).then(rlpFlaechen), text(holen, pk).then((s) => rlpPunkte(s, lon, lat))]);
  if ([eb, f, p].every((v) => v.status !== 'fulfilled')) throw eb.reason;
  const aus = [...(eb.status === 'fulfilled' ? eb.value : []), ...(f.status === 'fulfilled' ? f.value : [])];
  if (p.status === 'fulfilled') { for (const q of p.value.slice(0, 3)) aus.push({ thema: 'Massenbewegung', text: (q.art || 'Massenbewegung') + ' in ' + q.m + ' m Entfernung', einzelheit: [q.datum, q.material, q.ursache && 'Ursache: ' + q.ursache, q.lage && 'Lage ' + q.lage].filter(Boolean).join('; ') || null, stand: null });
    if (p.value.length > 3) aus.push({ thema: 'Massenbewegung', text: 'Insgesamt ' + p.value.length + ' erfasste Ereignisse im Umkreis von ' + RLP_UMKREIS + ' m', einzelheit: null, stand: null }); }
  aus.ausgefallen = [eb.status !== 'fulfilled' && 'Erdbebenzone', f.status !== 'fulfilled' && 'kartierte und modellierte Massenbewegungen', p.status !== 'fulfilled' && 'Rutschungsdatenbank'].filter(Boolean);
  return aus;
}
// NRW zeigt die Gefährdungen nicht grundstücksgenau, sondern als Symbole je Planquadrat von 500 m: erst das Quadrat am Punkt, dann dessen Symbole.
const NW = 'https://ogc-api.nrw.de/inspire-nz-gdu/v1/collections/';
export function nrwAusJson(j) {
  const gesehen = new Map();
  for (const f of (j && j.features) || []) { const p = f.properties || {}, a = t(p.hazard_type); if (!a || gesehen.has(a)) continue;
    const w = [1, 2].map((n) => { const v = t(p['moi.moi_quantitative_value_' + n]), e = t(p['moi.moi_quantitative_value_uom_' + n]) || ''; return !v ? null : /m\/s/.test(e) ? 'Bodenbeschleunigung ' + v + ' m/s²' : /EMS/.test(e) ? 'Intensität ' + v + ' (EMS-98)' : null; }).filter(Boolean);
    gesehen.set(a, { thema: p.hazard_category === 'earthquake' ? 'Erdbeben' : 'Untergrund', text: a, einzelheit: w.join(', ') || null, stand: null }); }
  return [...gesehen.values()];
}
// Erdbebenzonen und geologische Untergrundklassen nach DIN 4149 (Geologischer Dienst NRW, WMS): flächenscharf am Punkt, anders als die Planquadrate
export function nrwZoneAusText(s) {
  s = String(s || ''); if (!/GetFeatureInfo results/.test(s)) throw new Error('unerwartete Antwort');
  const z = s.match(/Erdbebenzonen = '(\d)'/), u = s.match(/GUK = '([A-Z])'/), aus = [];
  if (z) aus.push({ thema: 'Erdbeben', text: 'Erdbebenzone ' + z[1] + ' nach DIN 4149', einzelheit: null, stand: null });
  if (u) aus.push({ thema: 'Erdbeben', text: 'Geologische Untergrundklasse ' + u[1], einzelheit: null, stand: null });
  return aus;
}
const nrwZone = einfach(wms('https://www.wms.nrw.de/gd/erdbeben', 'Erdbebenzonen,GeologischeUntergrundklassen', 'text/plain'), nrwZoneAusText);
// Bergbauberechtigungen (Bezirksregierung Arnsberg, INSPIRE-OGC-API, dl-de/by-2-0): nur nicht erloschene; Rechtsinhaber nur, wenn erkennbar Firma oder Stelle
const FIRMA = /\b(GmbH|mbH|AG|SE|KG|KGaA|OHG|eG|e\.\s?V\.|AöR|Stiftung|Stadt|Gemeinde|Kreis|Land|Bund|Bundesrepublik|Bezirksregierung|Auskunft erteilt)\b|gesellschaft|gewerkschaft|genossenschaft|werke?\b|bergbau|bistum|kirche/i;
export function nrwBergbauAusJson(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const w = (x) => { const s = x == null ? '' : String(x).replace(/\s+/g, ' ').trim(); return s && s !== '-' ? s : null; };
  return j.features.map((f) => f.properties || {}).filter((p) => w(p.erloschen) !== 'ja').map((p) => { const inh = w(p.rechtsinhaber), bis = w(p.endDesignationPeriod), seit = w(p.entstehungsdatum) || w(p.beginDesignationPeriod);
    return { thema: 'Bergbauberechtigung', text: (w(p.berechtigungsart) || 'Bergbauberechtigung') + (w(p.name) ? ' „' + w(p.name) + '“' : '') + (w(p.specialisedZoneType) ? ' (' + w(p.specialisedZoneType) + ')' : ''),
      einzelheit: [inh && (FIRMA.test(inh) ? 'Rechtsinhaber: ' + inh : 'Rechtsinhaber nicht übernommen'), seit && 'seit ' + seit, bis && 'befristet bis ' + bis].filter(Boolean).join('; ') || null, stand: null }; });
}
async function nrwBergbau(lon, lat, holen) { const d = 0.00001, a = await holen(`https://ogc-api.nrw.de/inspire-am-bergbauberechtigungen/v1/collections/managementrestrictionorregulationzone/items?f=json&limit=50&bbox=${[lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(6)).join(',')}`, { cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!a.ok) throw new Error('HTTP ' + a.status); return nrwBergbauAusJson(await a.json()); }
async function nrw(lon, lat, holen) {
  const [zone, rest, berg] = await Promise.allSettled([nrwZone(lon, lat, holen), nrwQuadrat(lon, lat, holen), nrwBergbau(lon, lat, holen)]);
  if (zone.status !== 'fulfilled' && rest.status !== 'fulfilled' && berg.status !== 'fulfilled') throw rest.reason;
  const aus = [...(zone.status === 'fulfilled' ? zone.value : []), ...(rest.status === 'fulfilled' ? rest.value : []), ...(berg.status === 'fulfilled' ? berg.value : [])];
  aus.ausgefallen = [zone.status !== 'fulfilled' && 'Erdbebenzone', rest.status !== 'fulfilled' && 'Gefährdungspotenziale je Planquadrat', berg.status !== 'fulfilled' && 'Bergbauberechtigungen'].filter(Boolean);
  return aus;
}
async function nrwQuadrat(lon, lat, holen) {
  const q = JSON.parse(await text(holen, `${NW}planquadrate/items?f=json&limit=5&bbox=${(lon - 0.00001).toFixed(5)},${(lat - 0.00001).toFixed(5)},${(lon + 0.00001).toFixed(5)},${(lat + 0.00001).toFixed(5)}`));
  if (!q || !Array.isArray(q.features)) throw new Error('unerwartete Antwort'); if (!q.features.length) return [];
  const r = q.features[0].geometry.coordinates.flat(2), xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
  // Die Quadrate liegen leicht gedreht im Gradnetz; der Ausschnitt wird um ein Zehntel eingezogen, damit keine Symbole der Nachbarn hineinfallen
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), dx = (x1 - x0) * 0.1, dy = (y1 - y0) * 0.1;
  const h = JSON.parse(await text(holen, `${NW}hazardarea/items?f=json&limit=200&bbox=${(x0 + dx).toFixed(6)},${(y0 + dy).toFixed(6)},${(x1 - dx).toFixed(6)},${(y1 - dy).toFixed(6)}`));
  if (!h || !Array.isArray(h.features)) throw new Error('unerwartete Antwort');
  return nrwAusJson(h);
}

// Niedersachsen (LBEG, Geogefahren, CC BY 4.0): Erdfallgefährdungsgebiete und Salzstockhochlagen am Punkt (WMS),
// bekannte Erdfälle und Massenbewegungen als Punkte im Umkreis von NI_UMKREIS m (WFS, Lage in EPSG:4647 = UTM 32 mit Zonenvorsatz)
const NI_UMKREIS = 500, NIBIS = 'https://nibis.lbeg.de/net3/public/ogc.ashx';
export function niFlaechen(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => f.properties || {}).map((p) => (p.Verkarstungsart !== undefined ? { thema: 'Erdfall', text: 'Erdfallgefährdungsgebiet', einzelheit: t(p.Verkarstungsart), stand: null }
    : t(p.KLARTEXT) ? { thema: 'Salzstock', text: t(p.KLARTEXT), einzelheit: 'Auslaugung des Salzes kann Senkungen und Erdfälle verursachen', stand: null } : null)).filter(Boolean);
}
export function niPunkte(xml, lon, lat, art) {
  if (typeof xml !== 'string' || !/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const [x0, y0] = utm32(lon, lat), feld = (b, n) => { const m = b.match(new RegExp('<cls:' + n + '>([^<]*)</cls:' + n + '>')); return m ? t(m[1]) : null; };
  return [...xml.matchAll(/<wfs:member>([\s\S]*?)<\/wfs:member>/g)].map((m) => { const b = m[1], pos = b.match(/<gml:pos>\s*([\d.]+)\s+([\d.]+)/); if (!pos) return null;
    return { m: Math.round(Math.hypot(Number(pos[1]) - 32e6 - x0, Number(pos[2]) - y0)), zeit: feld(b, 'EXPR1') || feld(b, 'ENTSTEHUNGSZEITRAUM'), prozess: feld(b, 'PROZESS'), ort: feld(b, 'ORT') }; })
    .filter((p) => p && p.m <= NI_UMKREIS).sort((a, b) => a.m - b.m);
}
const niBox = (lon, lat) => { const dy = NI_UMKREIS / 111320, dx = dy / Math.cos(lat * Math.PI / 180); return [lat - dy, lon - dx, lat + dy, lon + dx].map((v) => v.toFixed(6)).join(','); };
// Einwirkungsbereiche nach EinwirkungsBergV (Bergaufsicht des LBEG): Gebiete mit Bergschadensvermutung nach § 120 BBergG
export function niEinwirkung(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => f.properties || {}).filter((p) => p.NIBIS !== false && String(p.NIBIS) !== 'false').map((p) => { const w = (x) => (x == null ? '' : String(x).replace(/\s+/g, ' ').trim()), art = w(p.Art_des_Einwirkungsbereiches);
    return { thema: 'Bergbau', text: 'Einwirkungsbereich ' + (w(p.Betriebsname) || 'eines Bergbaubetriebs') + (/§\s*3 Abs\. 4/.test(art) ? ' (Erschütterungen)' : /§\s*2/.test(art) ? ' (Bodensenkungen oder -hebungen)' : ''),
      einzelheit: [w(p.Erläuterung_zum_Einwirkungsbereich), w(p.Unternehmensname) && 'Unternehmen: ' + w(p.Unternehmensname), art].filter(Boolean).join('; ') || null, stand: w(p.Stand) || null }; });
}
async function niedersachsen(lon, lat, holen) {
  const d = 0.001, gfi = `${NIBIS}?PkgId=25&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=10&LAYERS=L154,L155&QUERY_LAYERS=L154,L155&INFO_FORMAT=application/geo%2Bjson`;
  const wfs = (node, ebene) => `${NIBIS}?NodeId=${node}&Service=WFS&Version=2.0.0&Request=GetFeature&TypeNames=cls:${ebene}&Count=200&BBOX=${niBox(lon, lat)},urn:ogc:def:crs:EPSG::4326`;
  const [fl, ef, mb, ew] = await Promise.allSettled([text(holen, gfi).then(niFlaechen), text(holen, wfs(320, 'L247')).then((x) => niPunkte(x, lon, lat)), text(holen, wfs(969, 'L800')).then((x) => niPunkte(x, lon, lat)), text(holen, gfi.replace('PkgId=25', 'PkgId=52').replace(/LAYERS=L154,L155/g, 'LAYERS=L986')).then(niEinwirkung)]);
  if ([fl, ef, mb, ew].every((x) => x.status !== 'fulfilled')) throw fl.reason;
  const aus = [...(ew.status === 'fulfilled' ? ew.value : []), ...(fl.status === 'fulfilled' ? fl.value : [])];
  if (ef.status === 'fulfilled' && ef.value.length) aus.push({ thema: 'Erdfall', text: ef.value.length === 1 ? 'Ein bekannter Erdfall im Umkreis von ' + NI_UMKREIS + ' m' : ef.value.length + ' bekannte Erdfälle im Umkreis von ' + NI_UMKREIS + ' m', einzelheit: 'nächster in ' + ef.value[0].m + ' m' + (ef.value[0].zeit && !/^unbekannt$/i.test(ef.value[0].zeit) ? ', entstanden ' + ef.value[0].zeit : ''), stand: null });
  if (mb.status === 'fulfilled') for (const p of mb.value.slice(0, 3)) aus.push({ thema: 'Massenbewegung', text: (p.prozess || 'Massenbewegung') + ' in ' + p.m + ' m Entfernung', einzelheit: [p.ort, p.zeit && !/^unbekannt$/i.test(p.zeit) && 'entstanden ' + p.zeit].filter(Boolean).join(', ') || null, stand: null });
  aus.ausgefallen = [fl.status !== 'fulfilled' && 'Erdfallgefährdungsgebiete und Salzstockhochlagen', ef.status !== 'fulfilled' && 'Erdfälle im Umkreis', mb.status !== 'fulfilled' && 'Massenbewegungen im Umkreis', ew.status !== 'fulfilled' && 'Einwirkungsbereiche des Bergbaus'].filter(Boolean);
  return aus;
}
// Sachsen-Anhalt: Gefahrenhinweise Subrosion des LAGB (ArcGIS-REST, CC BY 4.0 laut Metadaten). Potenzielle Gefahrengebiete am Punkt, dazu die Zahl der im Karstkataster dokumentierten Ereignisse in der Rasterzelle von 250 m und von 1.000 m.
const ST_GEFAHR = 'https://www.geodatenportal.sachsen-anhalt.de/arcgis/rest/services/LAGB/LAGB_Geogefahren_G2_OpenData/MapServer';
const stQuery = (ebene, lon, lat) => `${ST_GEFAHR}/${ebene}/query?geometry=${lon.toFixed(6)},${lat.toFixed(6)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=false&f=json`;
const stAttr = (s) => { const j = JSON.parse(s); if (!j || j.error || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.attributes || {}); };
export function stSubrosion(gebiet, z250, z1000) {
  const aus = [], strat = [...new Set(stAttr(gebiet).filter((a) => String(a.ist_pot_gef) !== '0').map((a) => t(a._stratigrafie)).filter(Boolean))];
  if (stAttr(gebiet).length) aus.push({ thema: 'Subrosion', text: 'Potenzielles Gefahrengebiet durch Subrosion' + (strat.length ? ' (' + strat.join(', ') + ')' : ''), einzelheit: 'Im Untergrund bis etwa 100 m Tiefe liegen Gesteine, die ausgelaugt werden können; Senkungen und Erdfälle sind möglich', stand: null });
  const zahl = (s) => (s == null ? 0 : stAttr(s).reduce((n, a) => n + (Number(a.anz_ereignisse) || 0), 0)), a = zahl(z250), b = zahl(z1000);
  if (a || b) aus.push({ thema: 'Erdfall', text: a ? (a === 1 ? 'Ein dokumentiertes Subrosionsereignis' : a + ' dokumentierte Subrosionsereignisse') + ' in der Rasterzelle von 250 m' : (b === 1 ? 'Ein dokumentiertes Subrosionsereignis' : b + ' dokumentierte Subrosionsereignisse') + ' in der Rasterzelle von 1 km', einzelheit: (a && b ? b + ' in der Rasterzelle von 1 km; ' : '') + 'Erdfälle, Senkungen, Zerrspalten und Geländeformen aus dem Karstkataster, heutige und vorzeitliche ohne Unterscheidung', stand: null });
  return aus;
}
// Bergbauberechtigungen aus der Berechtsamsdatenbank des LAGB (CC BY 4.0 laut Metadaten des Dienstes); Rechteinhaber nur, wenn es erkennbar eine Firma oder Behörde ist (FIRMA).
const ST_BERG = 'https://www.geodatenportal.sachsen-anhalt.de/arcgis/rest/services/LAGB/LAGB_Bergbau_Rohstoffe_BR1_OpenData/MapServer';
const datum = (ms) => { if (ms == null || !Number.isFinite(Number(ms))) return null; const d = new Date(Number(ms)); return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear(); };
export function stBergbau(felder, schaetze) {
  const bs = {}; for (const a of (schaetze == null ? [] : stAttr(schaetze))) if (a.tid != null && t(a.bodenschatzTitel)) (bs[a.tid] = bs[a.tid] || []).push(t(a.bodenschatzTitel));
  return stAttr(felder).map((a) => { const inh = [a.rechteInhaber1, a.rechteInhaber2].map(t).filter(Boolean), art = t(a.bergrechtTitel) || 'Bergbauberechtigung', name = t(a.feldesname);
    return { thema: 'Bergbau', text: art + (name ? ' „' + name + '“' : '') + (bs[a.tid] ? ' (' + [...new Set(bs[a.tid])].join(', ') + ')' : ''),
      einzelheit: [inh.length ? (inh.every((x) => FIRMA.test(x)) ? 'Rechteinhaber: ' + inh.join(', ') : 'Rechteinhaber nicht übernommen') : null, datum(a.erteilt) && 'erteilt ' + datum(a.erteilt), datum(a.ablauf) && 'befristet bis ' + datum(a.ablauf)].filter(Boolean).join('; ') || null, stand: null }; });
}
async function stBerg(lon, lat, holen) {
  const f = await text(holen, stQuery(21, lon, lat).replace(ST_GEFAHR, ST_BERG)), tids = stAttr(f).map((a) => Number(a.tid)).filter(Number.isFinite);
  let b = null; if (tids.length) { try { b = await text(holen, `${ST_BERG}/25/query?where=${encodeURIComponent('tid IN (' + tids.join(',') + ')')}&outFields=tid,bodenschatzTitel&returnGeometry=false&f=json`); } catch { b = null; } }
  return stBergbau(f, b);
}
async function sachsenAnhalt(lon, lat, holen) {
  const [g, a, b, br] = await Promise.allSettled([text(holen, stQuery(12, lon, lat)), text(holen, stQuery(111, lon, lat)), text(holen, stQuery(113, lon, lat)), stBerg(lon, lat, holen)]);
  if (g.status !== 'fulfilled' && br.status !== 'fulfilled') throw g.reason;
  const aus = [...(br.status === 'fulfilled' ? br.value : []), ...(g.status === 'fulfilled' ? stSubrosion(g.value, a.status === 'fulfilled' ? a.value : null, b.status === 'fulfilled' ? b.value : null) : [])];
  aus.ausgefallen = [g.status !== 'fulfilled' && 'Gefahrengebiete durch Subrosion', g.status === 'fulfilled' && (a.status !== 'fulfilled' || b.status !== 'fulfilled') && 'dokumentierte Subrosionsereignisse', br.status !== 'fulfilled' && 'Bergbauberechtigungen'].filter(Boolean);
  return aus;
}
// Baden-Württemberg: Ingenieurgeologische Gefahrenhinweiskarte 1:50.000 (LGRB, dl-de/by-2-0 laut Metadaten). Der Dienst antwortet erst ab Bildpunkten von etwa 3 m (ScaleHint); abgefragt wird ein Ausschnitt von 0,004 Grad mit dem Bildpunkt in der Mitte.
export const BW_ING = { geola_ing_rgk: 'Rutschungsgebiet', geola_ing_rgv: 'Steinschlag bis Felssturz', geola_ing_heb: 'Hebung durch Ölschiefer', geola_ing_setz: 'Setzung', geola_ing_jv: 'Jahreszeitliche Volumenänderung (Quellen und Schrumpfen)', geola_ing_vfg: 'Veränderlich festes Gestein', geola_ing_kgf: 'Verkarstungsgefährdung', geola_geo_karst: 'Verkarstungsstruktur' };
export function bwAusGml(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  return [...s.matchAll(/<(geola_\w+)_feature>([\s\S]*?)<\/\1_feature>/g)].filter((m) => BW_ING[m[1]]).map((m) => { const b = t((m[2].match(/<Beschreibung>([^<]*)</) || [])[1]);
    const gleich = b && b.toLowerCase().slice(0, 12) === BW_ING[m[1]].toLowerCase().slice(0, 12);
    return { thema: /karst|kgf/.test(m[1]) ? 'Verkarstung' : /rgk|rgv/.test(m[1]) ? 'Massenbewegung' : 'Baugrund', text: BW_ING[m[1]] + (b && !gleich ? ': ' + b : ''), einzelheit: null, stand: null }; });
}
const bwUrl = (lon, lat) => wmsPunkt('https://services.lgrb-bw.de/ms/lgrb_geola_ing', Object.keys(BW_ING).join(','), lon, lat, { version: '1.1.1', format: encodeURIComponent('application/vnd.ogc.gml'), anzahl: 20, d: 0.002 });
// Saarland: Bergbauberechtigungen (Bergwerkseigentum, Bewilligungen, Erlaubnisse) aus dem Bergbau-Dienst des Geoportals (CC BY 4.0). Abbauflächen und Grenzen bergbaulicher Einwirkungen sind dort als Linien gezeichnet und am Punkt nicht abfragbar.
export const SL_BERG = { Bergwerkseigentum_Steinkohle_alles: 'Bergwerkseigentum', Bergwerkseigentum_Sole: 'Bergwerkseigentum', Bergwerkseigentum_Schwefel: 'Bergwerkseigentum', Bergwerkseigentum_Eisen_Mangan: 'Bergwerkseigentum', Bewilligungen_Kohlenwasserstoffe: 'Bewilligung', Erlaubnisse_Kohlenwasserstoffe: 'Erlaubnis' };
export function saarlandAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.filter((f) => SL_BERG[f.layerName]).map((f) => { const p = f.properties || {}, inh = t(p.Inhaber), min = t(p.Mineral), name = t(p.Name);
    return { thema: 'Bergbau', text: SL_BERG[f.layerName] + (name ? ' „' + name + '“' : '') + (min ? ' (' + min + ')' : ''), einzelheit: inh ? (FIRMA.test(inh) ? 'Rechteinhaber: ' + inh : 'Rechteinhaber nicht übernommen') : null, stand: null }; });
}
// Bremen: Baugrundkarte (Geologischer Dienst für Bremen, CC BY ohne Versionsangabe), nur in EPSG:25832 abfragbar. Kein Georisiko im engen Sinn,
// aber für den Bau die wichtigste Angabe am Punkt: Auffüllung, Schichtenfolge, Tragfähigkeit und Gründungsempfehlung (bei zwei Schichten beide).
export const hbBaugrundUrl = (lon, lat) => { const [x, y] = utm32(lon, lat); return `https://geodienste.bremen.de/wms_baugrundkarte_hb?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=Baugrundkarte_Bremen&QUERY_LAYERS=Baugrundkarte_Bremen&STYLES=&SRS=EPSG:25832&BBOX=${Math.round(x - 30)},${Math.round(y - 30)},${Math.round(x + 30)},${Math.round(y + 30)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&INFO_FORMAT=text/xml`; };
const ue = (s) => t(String(s || '').replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü'));
export function bremenBaugrund(s) {
  return gfiXml(s).filter((p) => p.trag1 || p.boden1).map((p) => {
    const zwei = !!(p.trag2 || p.boden2), schicht = (n) => [t(p['boden' + n]), t(p['trag' + n]) ? 'Tragfähigkeit ' + t(p['trag' + n]) : null].filter(Boolean).join(', ');
    return { thema: 'Baugrund', text: 'Tragfähigkeit ' + [t(p.trag1), t(p.trag2)].filter(Boolean).join(' über '), einzelheit: [!t(p.auffuell) ? null : /^ohne$/i.test(t(p.auffuell)) ? 'keine Auffüllung verzeichnet' : /^Auff/.test(t(p.auffuell)) ? ue(p.auffuell) : 'Auffüllung: ' + ue(p.auffuell), zwei ? 'oben: ' + schicht(1) + '; darunter: ' + schicht(2) : t(p.boden1), [t(p.gruend1), t(p.gruend2)].filter(Boolean).join(' ')].filter(Boolean).join(' · '), stand: null };
  });
}
export const LAENDER = {
  '04': { land: 'Bremen', hole: einfach(hbBaugrundUrl, bremenBaugrund), geprueft: ['Baugrundkarte (Auffüllung, Schichtenfolge, Tragfähigkeit, Gründungsempfehlung)'], genauigkeit: 'Baugrundkarte der Stadt Bremen und Bremerhavens am Punkt (Kartenmaßstab, keine Baugrunduntersuchung)', fehlt: 'Bremen führt keine Karte zu Erdfällen oder Bergbau; die Baugrundkarte ersetzt kein Baugrundgutachten nach DIN 4020.', quelle: 'Freie Hansestadt Bremen, Geologischer Dienst für Bremen: Baugrundkarte', lizenz: 'CC BY (ohne Versionsangabe)' },
  '03': { land: 'Niedersachsen', hole: niedersachsen, geprueft: ['Einwirkungsbereich des Bergbaus (EinwirkungsBergV)', 'Erdfallgefährdungsgebiet', 'Salzstockhochlage', 'bekannte Erdfälle im Umkreis von 500 m', 'Massenbewegungen im Umkreis von 500 m'], genauigkeit: 'Gefahrenhinweiskarten 1:50.000 und 1:25.000; Flächen am Punkt, Erdfälle und Massenbewegungen als Punkte im Umkreis von 500 m', fehlt: 'Altbergbau und Erdbebenzonen sind hier nicht enthalten; zum Altbergbau gibt das LBEG Auskunft. Einwirkungsbereiche sind nur für Betriebe festgelegt, die unter die Einwirkungsbereichs-Bergverordnung fallen.', quelle: () => `NIBIS® Kartenserver (${new Date().getFullYear()}): Geogefahren in Niedersachsen (Erdfallgefährdung, Salzstockhochlagen, Erdfälle, Massenbewegungen) und Bergaufsicht (Einwirkungsbereiche) – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover`, lizenz: 'CC BY 4.0' },
  '05': { land: 'Nordrhein-Westfalen', hole: nrw, geprueft: ['Erdbebenzone', 'geologische Untergrundklasse', 'Erdbebengefährdung', 'seismisch aktive Störung', 'Erdfall', 'Subrosionssenke', 'Karstgebiet', 'Gasaustritt in Bohrungen', 'Bergbauberechtigungen (Bergwerksfelder, Bewilligungen, Erlaubnisse)'], genauigkeit: 'Erdbebenzone und Untergrundklasse: Zonenkarte am Punkt (ohne Eintrag liegt der Punkt außerhalb der Erdbebenzonen der Karte); übrige Gefährdungen: Planquadrat von 500 m um den Punkt, nicht grundstücksgenau', fehlt: 'Die Erdbebenzonen folgen der DIN 4149; für die Bemessung gilt die Norm in der bauaufsichtlich eingeführten Fassung. Die Bürgerversion zeigt die Gefährdungen aus Datenschutzgründen nur je Planquadrat von 500 m. Verlassene Tagesöffnungen und oberflächennaher Bergbau sind hier nicht enthalten; dazu gibt die Bezirksregierung Arnsberg grundstücksbezogen Auskunft. Eine Bergbauberechtigung sagt nichts darüber, ob unter dem Grundstück abgebaut wurde; bei Bauvorhaben in Bergbaugebieten holt man üblicherweise eine Stellungnahme des Rechtsinhabers ein. Rechtsinhaber werden nur genannt, wenn sie erkennbar Firmen oder Stellen sind.', quelle: () => '© Geologischer Dienst NRW (' + new Date().getFullYear() + '): Karte der Erdbebenzonen und geologischen Untergrundklassen; Gefährdungspotenziale des Untergrundes in Nordrhein-Westfalen (Bürgerversion); Bezirksregierung Arnsberg, Bergbauberechtigungen in NRW', lizenz: 'dl-de/by-2-0' },
  '07': { land: 'Rheinland-Pfalz', hole: rlp, geprueft: ['Erdbebenzone', 'geologische Untergrundklasse', 'tiefgründige Rutschungen (landesweit kartiert)', 'flachgründige Rutschungen, Hangmuren, Muren, Steinschlag (nur Einzugsgebiet der Ahr)', 'Rutschungen, Felsstürze, Erdfälle, Tagesbrüche der Rutschungsdatenbank im Umkreis von 500 m'], genauigkeit: 'Zonenkarte und kartierte Flächen am Punkt; Ereignisse der Rutschungsdatenbank als Punkte im Umkreis von 500 m (Lagegüte je Ereignis)', fehlt: 'Bergbau ist hier nicht enthalten. Flachgründige Rutschungen, Muren und Steinschlag sind bisher nur im Einzugsgebiet der Ahr kartiert. Für die Bemessung gilt die Erdbebennorm in der bauaufsichtlich eingeführten Fassung.', quelle: () => `© LGB-RLP (${new Date().getFullYear()}), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet]: Erdbebenzonen; Fachinformationssystem Geogefahren (Rutschungsdatenbank, kartierte und modellierte Massenbewegungen)`, lizenz: 'dl-de/by-2-0' },
  '09': { land: 'Bayern', hole: einfach(wms('https://www.lfu.bayern.de/gdi/wms/geologie/georisiken', 'ghk_senkungsgebiete,ghk_dol_erdf,ghk_rutschanf,ghk_tief_rutsch,ghk_hang,ghk_sturz_o_wald', 'text/xml'), bayernAusXml), geprueft: ['Senkungsgebiet', 'Dolinen und Erdfälle', 'Rutschanfälligkeit', 'tiefreichende Rutschung', 'Hanganbruch', 'Steinschlag und Blockschlag'], genauigkeit: 'Gefahrenhinweiskarte 1:25.000 am Punkt', fehlt: 'Die Gefahrenhinweiskarte ist nicht parzellenscharf und liegt nicht für ganz Bayern vor. Bergbau ist hier nicht enthalten.', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de', lizenz: 'CC BY 4.0' },
  '08': { land: 'Baden-Württemberg', hole: einfach(bwUrl, bwAusGml), geprueft: Object.values(BW_ING), genauigkeit: 'Ingenieurgeologische Gefahrenhinweiskarte 1:50.000 am Punkt (Bildpunkt von rund 3 m)', fehlt: 'Die Karte weist auf Gefahren hin, nicht parzellenscharf und nicht für jeden Landesteil gleich weit bearbeitet; Bergbau, Altbergbau und Erdbebenzonen sind hier nicht enthalten.', quelle: 'Datenquelle: Regierungspräsidium Freiburg - LGRB, Ingenieurgeologische Gefahrenhinweiskarte 1:50.000 (IGHK50)', lizenz: 'dl-de/by-2-0' },
  10: { land: 'Saarland', hole: einfach(wms('https://geoportal.saarland.de/arcgis/services/Internet/Bergbau_Internet/MapServer/WMSServer', Object.keys(SL_BERG).join(','), 'application/geo+json'), saarlandAusJson), geprueft: ['Bergwerkseigentum (Steinkohle, Sole, Schwefel, Eisen und Mangan)', 'Bewilligungen und Erlaubnisse für Kohlenwasserstoffe'], genauigkeit: 'Felder der Berechtigungen am Punkt', fehlt: 'Ein Bergbaufeld sagt nur, wem das Recht zum Abbau zusteht, nicht, ob unter dem Punkt abgebaut wurde. Abbauflächen und Grenzen bergbaulicher Einwirkungen führt der Dienst nur als Linien; sie sind hier nicht enthalten, Auskunft gibt das Oberbergamt des Saarlandes.', quelle: '© GDI-SL 2026, Oberbergamt des Saarlandes: Bergbauberechtigungen', lizenz: 'CC BY 4.0' },
  12: { land: 'Brandenburg', hole: einfach(wms('https://inspire.brandenburg.de/services/bergbau_wms', Object.keys(BB_ART).join(','), 'text/plain'), brandenburgAusText), geprueft: ['Baubeschränkungsgebiet', 'Altbergbaugebiet', 'Pufferzone um Altbergbau', 'Fläche unter Bergaufsicht'], genauigkeit: 'Flächen am Punkt; Altbergbau laut Dienst mit größerer Lageungenauigkeit', fehlt: 'Rutschungen, Erdfälle und Erdbebenzonen sind hier nicht enthalten.', quelle: '© Landesamt für Bergbau, Geologie und Rohstoffe Brandenburg', lizenz: 'dl-de/by-2-0' },
  15: { land: 'Sachsen-Anhalt', hole: sachsenAnhalt, geprueft: ['Bergbauberechtigungen (Bergwerkseigentum, Bewilligungen, Erlaubnisse)', 'potenzielles Gefahrengebiet durch Subrosion', 'dokumentierte Erdfälle, Senkungen und Zerrspalten (Rasterzellen 250 m und 1 km)'], genauigkeit: 'Flächen am Punkt; Subrosionsereignisse nur als Zahl je Rasterzelle', fehlt: 'Altbergbau, Rutschungen und Erdbebenzonen sind hier nicht enthalten; die Subrosionskarte weist auf Gefahren hin, ohne sie im Einzelnen zu bewerten. Bergbauberechtigungen für grundeigene Bodenschätze nach § 3 Abs. 4 BBergG fehlen; die Flächen sind laut LAGB nicht rechtsverbindlich.', quelle: () => `Natürliche Risikogebiete, Gefahrenhinweise und Bergbau und Rohstoffe Sachsen-Anhalt © ${new Date().getFullYear()} LAGB ST`, lizenz: 'CC BY 4.0' },
  14: { land: 'Sachsen', hole: einfach(wms('https://geodienste.sachsen.de/wms_oba_hohlraumkarte/guest', Object.keys(SN_ART).join(','), 'application/geo+json'), sachsenAusJson), geprueft: ['Hohlraumgebiet', 'Grubenbaue unter Bergaufsicht'], genauigkeit: 'Hohlraumkarte (Grundlage 1:25.000) am Punkt', fehlt: 'Geotechnische Sperrbereiche, Rutschungen und Erdbebenzonen sind hier nicht enthalten.', quelle: 'Sächsisches Oberbergamt, Hohlraumkarte', lizenz: 'dl-de/by-2-0' },
};
const KEIN = 'kein offener Dienst des Landes mit Punktabfrage und Lizenz gefunden.';
export const OHNE = Object.fromEntries([['01', 'Schleswig-Holstein'], ['02', 'Hamburg'], [11, 'Berlin'], [13, 'Mecklenburg-Vorpommern'], [16, 'Thüringen']].map(([k, n]) => [k, n + ': ' + KEIN]));
OHNE['06'] = 'Hessen: Die Georisiko-Karten des HLNUG sind laut Herausgeber nur zur privaten Nutzung und Information freigegeben; eine öffentliche Seite ist keine private Nutzung, deshalb nicht eingebunden.';
export const HINWEIS = 'Abfrage der Hinweiskarte des Landes am Punkt. Die Karten sind Übersichten und ersetzen weder die Auskunft der Bergbehörde noch ein Baugrundgutachten. Kein Eintrag heißt nicht, dass der Untergrund unbedenklich ist.';

export async function georisikoAm(ctx, lon, lat, holen = fetch) {
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  const hinweise = await L.hole(lon, lat, holen);
  return { abgedeckt: true, land: L.land, treffer: hinweise.length > 0, anzahl: hinweise.length, hinweise: [...hinweise], ausgefallen: hinweise.ausgefallen || [], geprueft: L.geprueft, genauigkeit: L.genauigkeit, hinweis: HINWEIS + ' ' + L.fehlt, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
