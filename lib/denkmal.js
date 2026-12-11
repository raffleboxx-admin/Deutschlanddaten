// Denkmalschutz am Punkt: je Land ein offener Kartendienst der Denkmalbehörde (Register LAENDER). Geprüft am 10. Dezember 2026.
// Die übrigen Länder stehen mit Begründung in OHNE (docs/recherche/denkmal.md).
import { kreisAt, geduldig } from './core.js';
import { utm } from './bebauungsplan.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const HH_ART = { kd_gebaeude: 'Baudenkmal', kd_gebaeude_unterirdisch: 'Baudenkmal (unterirdisch)', kd_ensembles: 'Ensemble', kd_flaechen_gartendenkmale: 'Gartendenkmal', welterbe_kernzone: 'UNESCO-Welterbe (Kernzone)', welterbe_pufferzone: 'UNESCO-Welterbe (Pufferzone)' };
// zweiter Hamburger Dienst (Archäologisches Museum Hamburg): Bodendenkmalpflege
const HH_BODEN = { bodendenkmal: 'Bodendenkmal', fundplaetze_elemente_bodendenkmale: 'Bodendenkmal', ensemble_elemente_grabungsschutzgebiet: 'Grabungsschutzgebiet', ensemble_elemente_huegelgraebergruppe: 'Hügelgräbergruppe', ensemble_elemente_ortsstadtkern: 'Historischer Orts- oder Stadtkern (Bodendenkmalpflege)', ensemble_elemente_archvorbehaltsflaeche: 'Archäologische Vorbehaltsfläche', ensemble_elemente_erwartungsflaeche: 'Archäologische Erwartungsfläche' };
const HH_ALLE = { ...HH_ART, ...HH_BODEN };
const HE_ART = { baudenkmal: 'Baudenkmal', flaechendenkmal: 'Flächendenkmal (Gesamtanlage)', archaeologischesDenkmal: 'Bodendenkmal' };
const BE_EBENEN = 'a_baudenkmal,b_bodendenkmal,c_gartendenkmal,d_denkmalbereich_gesamtanlage,e_denkmalbereich_ensemble';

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
const wms = (basis, ebenen, format, mehr = '') => (lon, lat) => { const d = 0.0003; return `${basis}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=${encodeURIComponent(format)}${mehr}`; };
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
export const LAENDER = {
  '05': { land: 'Nordrhein-Westfalen', hole: nrw, geprueft: ['Baudenkmal', 'Bodendenkmal', 'Denkmalbereich', 'bewegliches Denkmal'], fehlt: 'Die Liste des Landes ist im Aufbau; viele Gemeinden, darunter Großstädte, sind noch nicht enthalten. Adresspunkte werden im Abstand bis 20 m gefunden, ein Treffer kann das Nachbarhaus sein.', quelle: 'Ministerium für Heimat, Kommunales, Bau und Digitalisierung des Landes Nordrhein-Westfalen, Listen der Denkmäler nach dem Denkmalschutzgesetz NRW (IT.NRW)', lizenz: 'dl-de/zero-2-0' },
  '02': { land: 'Hamburg', url: wms('https://geodienste.hamburg.de/HH_WMS_Denkmalschutz', Object.keys(HH_ART).join(','), 'text/xml'), url2: wms('https://geodienste.hamburg.de/HH_WMS_Denkmal_public', Object.keys(HH_BODEN).join(','), 'text/xml'), lies: hamburgAusXml, geprueft: [...new Set(Object.values(HH_ALLE))], fehlt: 'Archäologische Erwartungs- und Vorbehaltsflächen sind kein Denkmalschutz, können aber Auflagen für Erdarbeiten bedeuten.', quelle: 'Freie und Hansestadt Hamburg, zuständige Behörde (Denkmalschutzamt); Bodendenkmalpflege: Freie und Hansestadt Hamburg, Archäologisches Museum Hamburg', lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', url: (lon, lat) => { const d = 0.0003; return `https://gdi.berlin.de/services/wms/denkmale?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${BE_EBENEN}&QUERY_LAYERS=${BE_EBENEN}&INFO_FORMAT=application/json`; }, lies: berlinAusText, pruefe: /"features"/, geprueft: ['Baudenkmal', 'Bodendenkmal', 'Gartendenkmal', 'Gesamtanlage', 'Ensemble'], fehlt: 'Der Dienst nennt Nummer und Art, den Namen zeigt die verlinkte Denkmaldatenbank.', quelle: 'Geoportal Berlin, Denkmalkarte Berlin (Landesdenkmalamt)', lizenz: 'dl-de/zero-2-0' },
  '06': { land: 'Hessen', url: wms('https://geodienste.denkx.de/geoserver/denkx/wms', Object.keys(HE_ART).join(','), 'application/json', '&propertyName=inspireID,siteDesignation,siteName,publicationSource'), json: true, lies: hessenAusJson, geprueft: Object.values(HE_ART), fehlt: null, quelle: 'Landesamt für Denkmalpflege Hessen (LfDH)', lizenz: 'dl-de/by-2-0' },
  12: { land: 'Brandenburg', url: wms('https://gis-bldam-brandenburg.de/ows/bodendenkmale', Object.keys(BB_ART).join(','), 'application/vnd.ogc.gml'), lies: brandenburgAusGml, pruefe: /msGMLOutput/, nur_bodendenkmale: true, geprueft: Object.values(BB_ART), fehlt: 'Für Brandenburg sind nur Bodendenkmale und Grabungsschutzgebiete eingebunden. Baudenkmale fehlen, weil der offene Dienst sie nur für einen Teil des Landes führt. Laut Dienst keine rechtsverbindliche Grundlage; bei allen Vorhaben sind die untere Denkmalschutzbehörde und das Landesamt früh einzubeziehen.', quelle: () => '© Denkmaldaten/BLDAM ' + new Date().getFullYear() + ' (Brandenburgisches Landesamt für Denkmalpflege und Archäologisches Landesmuseum), Daten geändert', lizenz: 'dl-de/by-2-0' },
};
const KEIN = 'kein offener Dienst des Landes mit Punktabfrage und Lizenz gefunden.';
export const OHNE = {
  '01': 'Schleswig-Holstein: Die offene Denkmalliste nennt Adressen, aber keine Koordinaten.', '03': 'Niedersachsen: Der Datensatz steht unter CC BY 4.0, der Kartendienst nennt aber selbst eine eingeschränkte Nutzung; das ist ungeklärt.',
  '04': 'Bremen: Lizenz „CC-BY“ ohne Version.', '07': 'Rheinland-Pfalz: ' + KEIN, '08': 'Baden-Württemberg: ' + KEIN, '09': 'Bayern: Die Denkmaldaten stehen unter CC BY-ND 4.0 (keine Bearbeitung) und werden deshalb nicht eingebunden; Auskunft gibt der Bayerische Denkmal-Atlas.',
  10: 'Saarland: Der Dienst ist offen (CC BY 4.0), lieferte in der Prüfung aber keinen einzigen Treffer und ist deshalb nicht eingebunden.',
  13: 'Mecklenburg-Vorpommern: ' + KEIN, 14: 'Sachsen: ' + KEIN, 15: 'Sachsen-Anhalt: Lizenz „CC-BY“ ohne Version.', 16: 'Thüringen: ' + KEIN,
};
export const HINWEIS = 'Abfrage der Denkmalkarte des Landes am Punkt und wenige Meter darum. Auch ohne Treffer kann Denkmalschutz berühren: Umgebungsschutz und noch nicht kartierte Denkmäler zeigt die Karte nicht. Verbindlich sind die Denkmalliste und die Auskunft der Denkmalschutzbehörde.';

export async function denkmalAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  const frage = async (url) => { const a = await holen(url, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s) || (L.pruefe && !L.pruefe.test(s))) throw new Error('Fehlermeldung des Dienstes');
    return L.lies(L.json ? JSON.parse(s) : s); };
  const frageText = async (url) => { const a = await holen(url, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; };
  const eigen = L.hole ? await L.hole(lon, lat, frageText) : null;
  if (eigen && eigen.nicht_erfasst) return { abgedeckt: true, land: L.land, erfasst: false, in_denkmal: null, anzahl: 0, denkmale: [], im_umkreis_1km: 0, geprueft: L.geprueft, hinweis: 'Im Umkreis von 1 km führt der Dienst des Landes keinen einzigen Eintrag. Ob hier kein Denkmal steht oder die Gemeinde noch nicht geliefert hat, lässt sich daraus nicht erkennen. ' + L.fehlt + ' Auskunft gibt die untere Denkmalbehörde der Gemeinde.', quelle: L.quelle, lizenz: L.lizenz };
  const roh = eigen ? eigen.denkmale : (await Promise.all([L.url, L.url2].filter(Boolean).map((u) => frage(u(lon, lat))))).flat(), gesehen = new Set(), denkmale = roh.filter((d) => { const k = d.art + '|' + (d.nummer || d.name); if (gesehen.has(k)) return false; gesehen.add(k); return true; });
  return { abgedeckt: true, land: L.land, erfasst: true, in_denkmal: denkmale.some((d) => !/Erwartungsfläche|Vorbehaltsfläche/.test(d.art)), anzahl: denkmale.length, denkmale, ...(eigen && eigen.im_umkreis_1km != null ? { im_umkreis_1km: eigen.im_umkreis_1km } : {}), ...(L.nur_bodendenkmale ? { nur_bodendenkmale: true } : {}), geprueft: L.geprueft, hinweis: HINWEIS + (L.fehlt ? ' ' + L.fehlt : ''), quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
