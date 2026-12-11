// Städtebauliche Satzungsgebiete am Punkt (Sanierung § 142 BauGB, Erhaltung § 172 BauGB, Entwicklung § 165 BauGB) aus den Diensten
// von Berlin, Hamburg, Frankfurt am Main, Rostock und Trier, in Frankfurt dazu die Zone der Stellplatzsatzung, dazu in Berlin die gemeldeten Aufgrabeverbote im Umkreis. Geprüft am 11. Dezember 2026.
import { kreisFuerRegister } from './gemeinde.js';
import { kreisAt } from './core.js';

export const UMKREIS_AUFGRABEN_M = 150;
const t = (s) => { const v = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function lies(holen, url) { let a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); let s = await a.text();
  // Fehlermeldung mit Status 200 bliebe einen Tag im Cache: einmal mit Zusatz in der Adresse wiederholen
  if (/ServiceException|ExceptionReport/.test(s)) { a = await holen(url + '&_v=1', { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); s = await a.text(); }
  if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features; }
const f5 = (v) => v.toFixed(5), d3 = 0.0003;
const G = (art, name, o = {}) => ({ art, name: t(name), status: 'status' in o ? o.status : 'in Kraft', in_kraft_seit: t(o.seit), rechtsgrundlage: o.recht, verweis: link(o.verweis) });
const SAN = '§ 142 BauGB', ERH1 = '§ 172 Abs. 1 Satz 1 Nr. 1 BauGB', ERH2 = '§ 172 Abs. 1 Satz 1 Nr. 2 BauGB', ENT = '§ 165 BauGB';

// Berlin: der WMS liefert die Felder unter ihren Anzeigenamen; die Ebene steht in der Kennung des Treffers
const BE_ART = { a_sanier_umfassend: ['Sanierungsgebiet (umfassendes Verfahren)', SAN], b_sanier_einfach: ['Sanierungsgebiet (vereinfachtes Verfahren)', SAN], erhaltgeb_em: ['Erhaltungsgebiet: Zusammensetzung der Wohnbevölkerung (Milieuschutz)', ERH2], erhaltgeb_es: ['Erhaltungsgebiet: städtebauliche Eigenart', ERH1], a_entwicklungsbereiche: ['Städtebaulicher Entwicklungsbereich', ENT] };
export function berlinGebiete(features) {
  return features.map((f) => { const e = String(f.id || '').split('.')[0], a = BE_ART[e], p = f.properties || {}; if (!a) return null;
    return G(a[0], p.Gebietsname || p['Name des Gebietes'], { seit: p['Festlegung: in Kraft'] || p['Festlegung in Kraft getreten'], recht: a[1] }); }).filter((g) => g && g.name);
}
const be13 = (dienst, ebenen) => (lon, lat) => `https://gdi.berlin.de/services/wms/${dienst}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${[lat - d3, lon - d3, lat + d3, lon + d3].map(f5).join(',')}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=10&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=application/json`;
// Abstand Punkt zu Linienzug in Metern (ebene Näherung)
function abstand(lon, lat, linie) {
  const ky = 111320, kx = ky * Math.cos(lat * Math.PI / 180), P = linie.map((c) => [(c[0] - lon) * kx, (c[1] - lat) * ky]); let best = Infinity;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, s = l ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / l)) : 0; best = Math.min(best, Math.hypot(a[0] + s * dx, a[1] + s * dy)); }
  return best;
}
const linien = (g) => (!g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'Point' ? [[g.coordinates]] : []);
const tag = (s) => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${m[3]}.${m[2]}.${m[1]}` : t(s); };
// Felder des WFS; ihre Bedeutung nennt der WMS desselben Datensatzes: fb/gw/rw = betrifft Fahrbahn/Gehweg/Radweg, dat_fb und dat_gw_rw = „Aufgrabeverbot … endet am“
export function berlinAufgrabeverbote(features, lon, lat, radius = UMKREIS_AUFGRABEN_M) {
  const liste = features.map((f) => { const p = f.properties || {}, d = Math.min(...linien(f.geometry).map((l) => abstand(lon, lat, l)), Infinity);
    return { entfernung_m: Math.round(d), strasse: t(p.strasse), von: t(p.von), bis: t(p.bis), betrifft: [p.fb && 'Fahrbahn', p.gw && 'Gehweg', p.rw && 'Radweg'].filter(Boolean), endet_fahrbahn: tag(p.dat_fb), endet_geh_radweg: tag(p.dat_gw_rw), lage: t(p.lage) }; })
    .filter((a) => a.strasse && a.entfernung_m <= radius).sort((a, b) => a.entfernung_m - b.entfernung_m);
  return { radius_m: radius, anzahl: liste.length, liste: liste.slice(0, 8), hinweis: 'Von den Straßen- und Grünflächenämtern der Bezirke gemeldete Aufgrabeverbote, laut Dienst eine erste Information ohne genaue Lage und Ausdehnung; verbindlich ist die Auskunft des Bezirksamts. Die Lage ist auf den Straßenabschnitt bezogen.' };
}
const rahmenLatLon = (lon, lat, r) => { const dy = r / 111320, dx = dy / Math.cos(lat * Math.PI / 180); return [lat - dy, lon - dx, lat + dy, lon + dx].map((v) => v.toFixed(6)).join(','); };
async function berlin(lon, lat, holen) {
  const teile = [['Sanierungsgebiete', be13('sanier', 'a_sanier_umfassend,b_sanier_einfach')], ['Erhaltungsgebiete', be13('erhaltungsverordnungsgebiete', 'erhaltgeb_em,erhaltgeb_es')], ['Entwicklungsbereiche', be13('entwicklungsbereiche', 'a_entwicklungsbereiche')]];
  const [erg, auf] = await Promise.all([Promise.allSettled(teile.map((x) => lies(holen, x[1](lon, lat)).then(berlinGebiete))),
    lies(holen, `https://gdi.berlin.de/services/wfs/aufgrabeverbote?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=aufgrabeverbote:aufgrabeverbote&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=200&BBOX=${rahmenLatLon(lon, lat, UMKREIS_AUFGRABEN_M + 50)},urn:ogc:def:crs:EPSG::4326`).then((f) => berlinAufgrabeverbote(f, lon, lat)).catch(() => null)]);
  if (erg.every((e) => e.status === 'rejected')) throw new Error('kein Dienst antwortet');
  return { gebiete: erg.flatMap((e) => (e.status === 'fulfilled' ? e.value : [])), geprueft: teile.filter((x, i) => erg[i].status === 'fulfilled').map((x) => x[0]), ausgefallen: [...teile.filter((x, i) => erg[i].status === 'rejected').map((x) => x[0]), ...(auf ? [] : ['Aufgrabeverbote'])], aufgrabeverbote: auf };
}
const jahrTag = (s) => tag(String(s || '').slice(0, 10));
export const hamburgErhaltung = (features) => features.map((f) => { const p = f.properties || {}; return G('Erhaltungsgebiet: städtebauliche Eigenart', p.verordnung || p.kurzbezeichnung, { seit: p.verordnet, recht: ERH1, verweis: String(p.erhaltungsverordnung || '').replace(/^http:\/\/daten-hamburg\.de/, 'https://daten-hamburg.de') }); }).filter((g) => g.name);
export const hamburgSozial = (status) => (features) => features.map((f) => { const p = f.properties || {}; return G('Erhaltungsgebiet: Zusammensetzung der Wohnbevölkerung (Soziale Erhaltungsverordnung)', p.gebietsname, { status, seit: status === 'in Kraft' ? jahrTag(p.datum) : null, recht: ERH2, verweis: p.fundstelle || p.internet }); }).filter((g) => g.name);
export const hamburgSanierung = (features) => features.map((f) => { const p = f.properties || {}; return G('Sanierungsgebiet', p.gebietsnam, { status: null, recht: SAN, verweis: p.internet }); }).filter((g) => g.name);
const hhApi = (satz, sammlung) => (lon, lat) => `https://api.hamburg.de/datasets/v1/${satz}/collections/${sammlung}/items?f=json&limit=10&bbox=${[lon - 0.00003, lat - 0.00003, lon + 0.00003, lat + 0.00003].map(f5).join(',')}`;
async function hamburg(lon, lat, holen) {
  const teile = [['Sanierungsgebiete', hhApi('rise_fg', 'sanierungsgebiet'), hamburgSanierung], ['Städtebauliche Erhaltungsverordnungen', hhApi('erhaltungsverordnung', 'erhaltungsverordnung'), hamburgErhaltung], ['Soziale Erhaltungsverordnungen in Kraft', hhApi('soz_erh_vo', 'sozerhvo_inkraft'), hamburgSozial('in Kraft')], ['Soziale Erhaltungsverordnungen in Aufstellung', hhApi('soz_erh_vo', 'sozerhvo_inaufstellung'), hamburgSozial('in Aufstellung')]];
  const erg = await Promise.allSettled(teile.map((x) => lies(holen, x[1](lon, lat)).then(x[2])));
  if (erg.every((e) => e.status === 'rejected')) throw new Error('kein Dienst antwortet');
  return { gebiete: erg.flatMap((e) => (e.status === 'fulfilled' ? e.value : [])), geprueft: teile.filter((x, i) => erg[i].status === 'fulfilled').map((x) => x[0]), ausgefallen: teile.filter((x, i) => erg[i].status === 'rejected').map((x) => x[0]), aufgrabeverbote: null };
}
// Frankfurt am Main: WFS des Stadtplanungsamts (QGIS-Server, GML). Der Rahmen trifft auch Nachbargebiete, deshalb eigene Prüfung Punkt in Fläche.
const imRing = (r, x, y) => { let in_ = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) in_ = !in_; } return in_; };
const ring = (s) => { const z = s.trim().split(/\s+/).map(Number), r = []; for (let i = 0; i + 1 < z.length; i += 2) r.push([z[i], z[i + 1]]); return r; };
export function frankfurtGebiete(xml, lon, lat) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const aus = [];
  for (const m of xml.matchAll(/<gml:featureMember>([\s\S]*?)<\/gml:featureMember>/g)) { const f = m[1], p = Object.fromEntries([...f.matchAll(/<qgs:(\w+)>([^<]*)<\/qgs:/g)].map((x) => [x[1], x[2]]));
    const drin = [...f.matchAll(/<Polygon[\s\S]*?<\/Polygon>/g)].some((pg) => { const a = pg[0].match(/<exterior[\s\S]*?<posList[^>]*>([^<]*)</); return a && imRing(ring(a[1]), lon, lat) && ![...pg[0].matchAll(/<interior[\s\S]*?<posList[^>]*>([^<]*)</g)].some((i) => imRing(ring(i[1]), lon, lat)); });
    if (!drin || !t(p.titel)) continue; const kraft = p.status === 'rechtsverbindlich';
    for (const [feld, art, recht] of [['paragraf_172_1_1', 'Erhaltungsgebiet: städtebauliche Eigenart', ERH1], ['paragraf_172_1_2', 'Erhaltungsgebiet: Zusammensetzung der Wohnbevölkerung (Milieuschutz)', ERH2]])
      if (p[feld] === '1') aus.push(G(art, (t(p.projekt_nr) ? t(p.projekt_nr) + ' ' : '') + t(p.titel), { status: kraft ? 'in Kraft' : t(p.status), seit: kraft ? tag(p.inkrafttreten) : null, recht })); }
  return aus;
}
// Frankfurt am Main: Zone der Stellplatzsatzung (Herstellungspflicht für Stellplätze nach § 52 HBO in Verbindung mit der Satzung)
export function frankfurtStellplatz(xml, lon, lat) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  for (const m of xml.matchAll(/<gml:featureMember>([\s\S]*?)<\/gml:featureMember>/g)) { const f = m[1], p = Object.fromEntries([...f.matchAll(/<qgs:(\w+)>([^<]*)<\/qgs:/g)].map((x) => [x[1], x[2]]));
    const drin = [...f.matchAll(/<Polygon[\s\S]*?<\/Polygon>/g)].some((pg) => { const a = pg[0].match(/<exterior[\s\S]*?<posList[^>]*>([^<]*)</); return a && imRing(ring(a[1]), lon, lat) && ![...pg[0].matchAll(/<interior[\s\S]*?<posList[^>]*>([^<]*)</g)].some((i) => imRing(ring(i[1]), lon, lat)); });
    if (drin && p.status === 'rechtsverbindlich' && t(p.zone_text)) return { satzung: t(p.titel), zone: t(p.zone) === '-' ? null : t(p.zone), regel: t(p.zone_text), in_kraft_seit: tag(p.inkrafttreten) }; }
  return null;
}
async function frankfurt(lon, lat, holen) {
  const teile = [['Erhaltungssatzungen in Kraft', 'e-rv'], ['Erhaltungssatzungen im Verfahren', 'e-iv']], box = [lon - 0.00005, lat - 0.00005, lon + 0.00005, lat + 0.00005].map(f5).join(',');
  const erg = await Promise.allSettled(teile.map(async (x) => { const a = await holen(`https://planas.frankfurt.de/wfs/erhaltungssatzungen?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=${x[1]}&SRSNAME=EPSG:4326&BBOX=${box},EPSG:4326&MAXFEATURES=10`, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); return frankfurtGebiete(await a.text(), lon, lat); }));
  const st = await holen(`https://planas.frankfurt.de/wfs/stellplatzsatzung?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=stpl&SRSNAME=EPSG:4326&BBOX=${box},EPSG:4326&MAXFEATURES=10`, { ...KOPF, signal: AbortSignal.timeout(20000) }).then(async (a) => { if (!a.ok) throw new Error('HTTP ' + a.status); return frankfurtStellplatz(await a.text(), lon, lat); }).then((v) => ({ ok: true, v }), () => ({ ok: false }));
  if (erg.every((e) => e.status === 'rejected')) throw new Error('kein Dienst antwortet');
  return { gebiete: erg.flatMap((e) => (e.status === 'fulfilled' ? e.value : [])), geprueft: [...teile.filter((x, i) => erg[i].status === 'fulfilled').map((x) => x[0]), ...(st.ok ? ['Stellplatzsatzung'] : [])], ausgefallen: [...teile.filter((x, i) => erg[i].status === 'rejected').map((x) => x[0]), ...(st.ok ? [] : ['Stellplatzsatzung'])], aufgrabeverbote: null, stellplatz: st.ok ? st.v : null };
}
// Rostock: Datei der Stadt (GeoJSON, CC0) mit festgelegten Gebieten und Teilaufhebungen; ein Punkt in einer aufgehobenen Teilfläche gilt als nicht mehr im Gebiet
const imGeo = (g, x, y) => { const polys = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.some((pg) => pg.length && imRing(pg[0], x, y) && !pg.slice(1).some((q) => imRing(q, x, y))); };
export function rostockGebiete(j, lon, lat) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const hier = j.features.filter((f) => imGeo(f.geometry, lon, lat)).map((f) => f.properties || {}), weg = hier.find((p) => p.status === 'aufgehoben');
  if (weg) return [];
  return hier.filter((p) => p.status === 'nicht aufgehoben' && t(p.sanierungsgebiet)).map((p) => G(/Erweiterungsgebiet/.test(p.verfahren || '') ? 'Sanierungsgebiet (Erweiterungsgebiet)' : 'Sanierungsgebiet', String(p.sanierungsgebiet).replace(/^Sanierungsgebiet\s*/, '').replace(/^„(.*)“$/, '$1') + ((p.verfahren || '').match(/Erweiterungsgebiet („[^“]+“)/) ? ', Erweiterungsgebiet ' + p.verfahren.match(/Erweiterungsgebiet „([^“]+)“/)[1] : ''), { seit: tag(p.datum_bekanntmachung), recht: SAN }));
}
async function rostock(lon, lat, holen) {
  const a = await holen('https://geo.sv.rostock.de/download/opendata/sanierungsgebiete/sanierungsgebiete.json', { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status);
  return { gebiete: rostockGebiete(await a.json(), lon, lat), geprueft: ['Sanierungsgebiete'], ausgefallen: [], aufgrabeverbote: null };
}
// Trier: WFS der Stadt (MapServer, GML, Koordinaten als Breite Länge), alle Gebiete in einem Abruf
export function trierGebiete(xml, lon, lat) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  const aus = [], dreh = (s) => ring(s).map(([a, b]) => [b, a]);
  for (const m of xml.matchAll(/<ms:sanierungsgebiete[^>]*>([\s\S]*?)<\/ms:sanierungsgebiete>/g)) { const f = m[1], p = Object.fromEntries([...f.matchAll(/<ms:(\w+)>([^<]*)<\/ms:/g)].map((x) => [x[1], x[2]]));
    const drin = [...f.matchAll(/<gml:Polygon[\s\S]*?<\/gml:Polygon>/g)].some((pg) => { const a = pg[0].match(/<gml:exterior[\s\S]*?<gml:posList[^>]*>([^<]*)</); return a && imRing(dreh(a[1]), lon, lat) && ![...pg[0].matchAll(/<gml:interior[\s\S]*?<gml:posList[^>]*>([^<]*)</g)].some((i) => imRing(dreh(i[1]), lon, lat)); });
    if (!drin || p.status !== 'rechtsverbindlich' || !t(p.name)) continue;
    const v = String(p.beschreib || '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&').match(/href="(https:\/\/[^"]+)"/);
    aus.push(G('Sanierungsgebiet', p.name, { seit: tag(p.dat_ink), recht: SAN, verweis: v && v[1] })); }
  return aus;
}
async function trier(lon, lat, holen) {
  const a = await holen('https://geoportal.trier.de/trier/mod_ogc/wfs_getmap.php?mapfile=sanierungsgebiete&SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=ms:sanierungsgebiete&SRSNAME=EPSG:4326&MAXFEATURES=200', { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status);
  return { gebiete: trierGebiete(await a.text(), lon, lat), geprueft: ['Sanierungsgebiete'], ausgefallen: [], aufgrabeverbote: null };
}
// Köln: ArcGIS-Dienste der Stadt, Abfrage am Punkt (identify). Soziale Erhaltungssatzungen nur die gültigen (Ebene 0); Stellplatzsatzung
// mit Reduktionsflächen: um wie viel Prozent die notwendigen Stellplätze wegen des ÖPNV-Angebots sinken.
const KOELN_GIS = 'https://geoportal.stadt-koeln.de/arcgis/rest/services';
const identify = (dienst, ebenen, lon, lat) => `${KOELN_GIS}/${dienst}/MapServer/identify?geometry=${f5(lon)},${f5(lat)}&geometryType=esriGeometryPoint&sr=4326&layers=all:${ebenen}&tolerance=0&mapExtent=${[lon - 0.001, lat - 0.001, lon + 0.001, lat + 0.001].map(f5).join(',')}&imageDisplay=200,200,96&returnGeometry=false&f=json`;
async function arcgis(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const j = await a.json(); if (!j || j.error || !Array.isArray(j.results)) throw new Error('unerwartete Antwort'); return j.results; }
export const koelnErhaltung = (results) => results.filter((x) => x.layerId === 0 && x.attributes && /^gültig$/i.test(x.attributes['Gültigkeit'] || '')).map((x) => { const p = x.attributes;
  return G('Erhaltungsgebiet: Zusammensetzung der Wohnbevölkerung (Soziale Erhaltungssatzung)', p.Name, { status: /^Satzung$/i.test(p.Status || '') ? 'in Kraft' : t(p.Status), seit: /^\d\d\.\d\d\.\d{4}$/.test(p['Datum der Rechtskraft'] || '') ? p['Datum der Rechtskraft'] : null, recht: ERH2, verweis: p.link }); }).filter((g) => g.name);
export function koelnStellplatz(results) { const x = results.find((r) => r.attributes && /^\d+$/.test(String(r.attributes.Reduktionsfaktor_in_Prozent || '').trim())); if (!x) return null; const p = x.attributes;
  return { satzung: 'Stellplatzsatzung der Stadt Köln (seit 2022)', zone: t(p.name || x.value) && t(p.name || x.value) !== 'Null' ? t(p.name || x.value) : null, regel: `Notwendige Stellplätze verringert um ${Number(p.Reduktionsfaktor_in_Prozent)} % (ÖPNV-Angebot)`, in_kraft_seit: null }; }
async function koeln(lon, lat, holen) {
  const [e, st] = await Promise.allSettled([arcgis(holen, identify('politik_und_verwaltung/soziale_erhaltungssatzung', 0, lon, lat)).then(koelnErhaltung), arcgis(holen, identify('planen_und_bauen/stellplatzsatzung', 0, lon, lat)).then(koelnStellplatz)]);
  if (e.status === 'rejected' && st.status === 'rejected') throw new Error('kein Dienst antwortet');
  const namen = ['Soziale Erhaltungssatzungen', 'Stellplatzsatzung'], ok = [e, st].map((x) => x.status === 'fulfilled');
  return { gebiete: ok[0] ? e.value : [], geprueft: namen.filter((_, i) => ok[i]), ausgefallen: namen.filter((_, i) => !ok[i]), aufgrabeverbote: null, stellplatz: ok[1] ? st.value : null };
}
// Städte außerhalb der Stadtstaaten, Schlüssel ist der Kreis
export const STAEDTE = {
  '06412': { land: 'Frankfurt am Main', hole: frankfurt, quelle: 'Stadt Frankfurt am Main, Stadtplanungsamt: Erhaltungssatzungen, Stellplatzsatzung', lizenz: 'dl-de/by-2-0', fehlt: 'Sanierungsgebiete und Entwicklungsbereiche sind für Frankfurt nicht eingebunden.' },
  '05315': { land: 'Köln', hole: koeln, quelle: 'Stadt Köln: Soziale Erhaltungssatzungen, Stellplatzsatzung (Reduktionsflächen)', lizenz: 'dl-de/zero-2-0', fehlt: 'Für Köln sind nur soziale Erhaltungssatzungen eingebunden, keine städtebaulichen Erhaltungssatzungen und keine Sanierungsgebiete.' },
  13003: { land: 'Rostock', hole: rostock, quelle: 'Hanse- und Universitätsstadt Rostock: Sanierungsgebiete', lizenz: 'CC0 1.0', fehlt: 'Für Rostock sind nur Sanierungsgebiete eingebunden, keine Erhaltungssatzungen.' },
  '07211': { land: 'Trier', hole: trier, quelle: 'Stadt Trier: Sanierungsgebiete', lizenz: 'dl-de/by-2-0', fehlt: 'Für Trier sind nur Sanierungsgebiete eingebunden, keine Erhaltungssatzungen.' },
};
export const LAENDER = {
  '02': { land: 'Hamburg', hole: hamburg, quelle: 'Freie und Hansestadt Hamburg, Behörde für Stadtentwicklung und Wohnen: Städtebauliche und Soziale Erhaltungsverordnungen, Fördergebiete der Integrierten Stadtteilentwicklung (Sanierungsgebiete)', lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', hole: berlin, quelle: 'Geoportal Berlin: Sanierungsgebiete, Erhaltungsverordnungsgebiete, Entwicklungsbereiche, Aufgrabeverbote', lizenz: 'dl-de/zero-2-0' },
};
export const OHNE = 'Für diesen Ort sind keine offenen Daten zu Sanierungs- und Erhaltungsgebieten eingebunden. Solche Satzungen erlassen die Gemeinden; eingebunden sind bisher die Dienste von Berlin, Hamburg, Frankfurt am Main und Köln (dort Erhaltungssatzungen und die Stellplatzsatzung), Rostock und Trier (dort nur Sanierungsgebiete).';
export const HINWEIS = 'In förmlich festgelegten Sanierungsgebieten (§ 144 BauGB), Entwicklungsbereichen und Erhaltungsgebieten (§ 172 BauGB) können Abbruch, Umbau, Nutzungsänderung und zum Teil auch der Neubau zusätzlich zur Baugenehmigung eine eigene Genehmigung brauchen. Ob und wofür, steht in der Satzung oder Verordnung; Auskunft gibt das Bezirksamt oder das Bauamt der Stadt. Liegt der Punkt in keinem Gebiet, kann trotzdem eine Satzung in Vorbereitung sein.';

export async function satzungenAm(ctx, lon, lat, holen = fetch) {
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = await kreisFuerRegister(ctx, lon, lat, kreisAt(await r.json(), lon, lat), STAEDTE), L = ags && (LAENDER[ags.slice(0, 2)] || STAEDTE[ags]);
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = await L.hole(lon, lat, holen);
  return { abgedeckt: true, land: L.land, in_satzungsgebiet: d.gebiete.length > 0, stellplatz: null, ...d, hinweis: HINWEIS + (L.fehlt ? ' ' + L.fehlt : ''), quelle: L.quelle, lizenz: L.lizenz };
}
