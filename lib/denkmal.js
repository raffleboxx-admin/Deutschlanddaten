// Denkmalschutz am Punkt: je Land ein offener Kartendienst der Denkmalbehörde (Register LAENDER). Geprüft am 10. Dezember 2026.
// Die übrigen Länder stehen mit Begründung in OHNE (docs/recherche/denkmal.md).
import { kreisAt } from './core.js';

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
const wms = (basis, ebenen, format, mehr = '') => (lon, lat) => { const d = 0.0003; return `${basis}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=${encodeURIComponent(format)}${mehr}`; };
export const LAENDER = {
  '02': { land: 'Hamburg', url: wms('https://geodienste.hamburg.de/HH_WMS_Denkmalschutz', Object.keys(HH_ART).join(','), 'text/xml'), url2: wms('https://geodienste.hamburg.de/HH_WMS_Denkmal_public', Object.keys(HH_BODEN).join(','), 'text/xml'), lies: hamburgAusXml, geprueft: [...new Set(Object.values(HH_ALLE))], fehlt: 'Archäologische Erwartungs- und Vorbehaltsflächen sind kein Denkmalschutz, können aber Auflagen für Erdarbeiten bedeuten.', quelle: 'Freie und Hansestadt Hamburg, zuständige Behörde (Denkmalschutzamt); Bodendenkmalpflege: Freie und Hansestadt Hamburg, Archäologisches Museum Hamburg', lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', url: (lon, lat) => { const d = 0.0003; return `https://gdi.berlin.de/services/wms/denkmale?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${BE_EBENEN}&QUERY_LAYERS=${BE_EBENEN}&INFO_FORMAT=application/json`; }, lies: berlinAusText, pruefe: /"features"/, geprueft: ['Baudenkmal', 'Bodendenkmal', 'Gartendenkmal', 'Gesamtanlage', 'Ensemble'], fehlt: 'Der Dienst nennt Nummer und Art, den Namen zeigt die verlinkte Denkmaldatenbank.', quelle: 'Geoportal Berlin, Denkmalkarte Berlin (Landesdenkmalamt)', lizenz: 'dl-de/zero-2-0' },
  '06': { land: 'Hessen', url: wms('https://geodienste.denkx.de/geoserver/denkx/wms', Object.keys(HE_ART).join(','), 'application/json', '&propertyName=inspireID,siteDesignation,siteName,publicationSource'), json: true, lies: hessenAusJson, geprueft: Object.values(HE_ART), fehlt: null, quelle: 'Landesamt für Denkmalpflege Hessen (LfDH)', lizenz: 'dl-de/by-2-0' },
};
const KEIN = 'kein offener Dienst des Landes mit Punktabfrage und Lizenz gefunden.';
export const OHNE = {
  '01': 'Schleswig-Holstein: Die offene Denkmalliste nennt Adressen, aber keine Koordinaten.', '03': 'Niedersachsen: Der Datensatz steht unter CC BY 4.0, der Kartendienst nennt aber selbst eine eingeschränkte Nutzung; das ist ungeklärt.',
  '04': 'Bremen: Lizenz „CC-BY“ ohne Version.', '05': 'Nordrhein-Westfalen: ' + KEIN, '07': 'Rheinland-Pfalz: ' + KEIN, '08': 'Baden-Württemberg: ' + KEIN, '09': 'Bayern: Die Denkmaldaten stehen unter CC BY-ND 4.0 (keine Bearbeitung) und werden deshalb nicht eingebunden; Auskunft gibt der Bayerische Denkmal-Atlas.',
  10: 'Saarland: Der Dienst ist offen (CC BY 4.0), lieferte in der Prüfung aber keinen einzigen Treffer und ist deshalb nicht eingebunden.', 12: 'Brandenburg: Der offene Dienst führt Baudenkmale nur für einen Teil des Landes; das wäre irreführend lückenhaft.',
  13: 'Mecklenburg-Vorpommern: ' + KEIN, 14: 'Sachsen: ' + KEIN, 15: 'Sachsen-Anhalt: Lizenz „CC-BY“ ohne Version.', 16: 'Thüringen: ' + KEIN,
};
export const HINWEIS = 'Abfrage der Denkmalkarte des Landes am Punkt und wenige Meter darum. Auch ohne Treffer kann Denkmalschutz berühren: Umgebungsschutz und noch nicht kartierte Denkmäler zeigt die Karte nicht. Verbindlich sind die Denkmalliste und die Auskunft der Denkmalschutzbehörde.';

export async function denkmalAm(ctx, lon, lat, holen = fetch) {
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  const frage = async (url) => { const a = await holen(url, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtl: 86400, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s) || (L.pruefe && !L.pruefe.test(s))) throw new Error('Fehlermeldung des Dienstes');
    return L.lies(L.json ? JSON.parse(s) : s); };
  const roh = (await Promise.all([L.url, L.url2].filter(Boolean).map((u) => frage(u(lon, lat))))).flat(), gesehen = new Set(), denkmale = roh.filter((d) => { const k = d.art + '|' + (d.nummer || d.name); if (gesehen.has(k)) return false; gesehen.add(k); return true; });
  return { abgedeckt: true, land: L.land, in_denkmal: denkmale.some((d) => !/Erwartungsfläche|Vorbehaltsfläche/.test(d.art)), anzahl: denkmale.length, denkmale, geprueft: L.geprueft, hinweis: HINWEIS + (L.fehlt ? ' ' + L.fehlt : ''), quelle: L.quelle, lizenz: L.lizenz };
}
