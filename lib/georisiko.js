// Bergbau und Georisiken am Punkt: je Land ein offener Dienst der Berg- oder Geologiebehörde (Register LAENDER). Geprüft am 10. Dezember 2026.
// Jedes Land führt andere Themen; die übrigen Länder stehen in OHNE (docs/recherche/georisiko.md).
import { kreisAt } from './core.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
const wms = (basis, ebenen, format) => (lon, lat) => { const d = 0.0003; return `${basis}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=20&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=${encodeURIComponent(format)}`; };
const einfach = (url, lies) => async (lon, lat, holen) => lies(await text(holen, url(lon, lat)));

const SN_ART = { unterirdischehohlraeume: 'Gebiet mit unterirdischen Hohlräumen (Hohlraumgebiet)', grubenbauen: 'Gebiet mit Grubenbauen unter Bergaufsicht' };
export function sachsenAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.filter((f) => SN_ART[f.layerName]).map((f) => ({ thema: 'Bergbau', text: SN_ART[f.layerName], einzelheit: null, stand: t((f.properties || {}).Datum_der_Erfassung) }));
}
const BB_ART = { bgbaubeschr: 'Baubeschränkungsgebiet (Bauen nur mit Zustimmung der Bergbehörde)', altbergbaugebiete: 'Altbergbaugebiet', pufferzonen_50m: 'Pufferzone von 50 m um ein Altbergbaugebiet', fl_bergaufsicht: 'Fläche unter Bergaufsicht' };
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
  if (u) aus.push({ thema: 'Erdbeben', text: 'Geologische ' + t(u[1]), einzelheit: null, stand: null });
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
async function nrw(lon, lat, holen) {
  const [zone, rest] = await Promise.allSettled([nrwZone(lon, lat, holen), nrwQuadrat(lon, lat, holen)]);
  if (zone.status !== 'fulfilled' && rest.status !== 'fulfilled') throw rest.reason;
  const aus = [...(zone.status === 'fulfilled' ? zone.value : []), ...(rest.status === 'fulfilled' ? rest.value : [])];
  aus.ausgefallen = [zone.status !== 'fulfilled' && 'Erdbebenzone', rest.status !== 'fulfilled' && 'Gefährdungspotenziale je Planquadrat'].filter(Boolean);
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

export const LAENDER = {
  '05': { land: 'Nordrhein-Westfalen', hole: nrw, geprueft: ['Erdbebenzone', 'geologische Untergrundklasse', 'Erdbebengefährdung', 'seismisch aktive Störung', 'Erdfall', 'Subrosionssenke', 'Karstgebiet', 'Gasaustritt in Bohrungen'], genauigkeit: 'Erdbebenzone und Untergrundklasse: Zonenkarte am Punkt (ohne Eintrag liegt der Punkt außerhalb der Erdbebenzonen der Karte); übrige Gefährdungen: Planquadrat von 500 m um den Punkt, nicht grundstücksgenau', fehlt: 'Die Erdbebenzonen folgen der DIN 4149; für die Bemessung gilt die Norm in der bauaufsichtlich eingeführten Fassung. Die Bürgerversion zeigt die Gefährdungen aus Datenschutzgründen nur je Planquadrat von 500 m. Bergbau (verlassene Tagesöffnungen, oberflächennaher Bergbau) ist hier nicht enthalten; dazu gibt die Bezirksregierung Arnsberg grundstücksbezogen Auskunft.', quelle: () => '© Geologischer Dienst NRW (' + new Date().getFullYear() + '): Karte der Erdbebenzonen und geologischen Untergrundklassen; Gefährdungspotenziale des Untergrundes in Nordrhein-Westfalen (Bürgerversion)', lizenz: 'dl-de/by-2-0' },
  '07': { land: 'Rheinland-Pfalz', hole: einfach(wms('https://mapserver.lgb-rlp.de/cgi-bin/mc_erdbeben', 'Erdbebenzonen,Untergrundklassen', 'application/vnd.ogc.gml'), rlpAusGml), geprueft: ['Erdbebenzone', 'geologische Untergrundklasse'], genauigkeit: 'Zonenkarte am Punkt', fehlt: 'Bergbau, Rutschungen und Erdfälle sind hier nicht enthalten. Für die Bemessung gilt die Norm in der bauaufsichtlich eingeführten Fassung.', quelle: '© LGB-RLP (2026), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet]', lizenz: 'dl-de/by-2-0' },
  '09': { land: 'Bayern', hole: einfach(wms('https://www.lfu.bayern.de/gdi/wms/geologie/georisiken', 'ghk_senkungsgebiete,ghk_dol_erdf,ghk_rutschanf,ghk_tief_rutsch,ghk_hang,ghk_sturz_o_wald', 'text/xml'), bayernAusXml), geprueft: ['Senkungsgebiet', 'Dolinen und Erdfälle', 'Rutschanfälligkeit', 'tiefreichende Rutschung', 'Hanganbruch', 'Steinschlag und Blockschlag'], genauigkeit: 'Gefahrenhinweiskarte 1:25.000 am Punkt', fehlt: 'Die Gefahrenhinweiskarte ist nicht parzellenscharf und liegt nicht für ganz Bayern vor. Bergbau ist hier nicht enthalten.', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de', lizenz: 'CC BY 4.0' },
  12: { land: 'Brandenburg', hole: einfach(wms('https://inspire.brandenburg.de/services/bergbau_wms', Object.keys(BB_ART).join(','), 'text/plain'), brandenburgAusText), geprueft: ['Baubeschränkungsgebiet', 'Altbergbaugebiet', 'Pufferzone um Altbergbau', 'Fläche unter Bergaufsicht'], genauigkeit: 'Flächen am Punkt; Altbergbau laut Dienst mit größerer Lageungenauigkeit', fehlt: 'Rutschungen, Erdfälle und Erdbebenzonen sind hier nicht enthalten.', quelle: '© Landesamt für Bergbau, Geologie und Rohstoffe Brandenburg', lizenz: 'dl-de/by-2-0' },
  14: { land: 'Sachsen', hole: einfach(wms('https://geodienste.sachsen.de/wms_oba_hohlraumkarte/guest', Object.keys(SN_ART).join(','), 'application/geo+json'), sachsenAusJson), geprueft: ['Hohlraumgebiet', 'Grubenbaue unter Bergaufsicht'], genauigkeit: 'Hohlraumkarte (Grundlage 1:25.000) am Punkt', fehlt: 'Geotechnische Sperrbereiche, Rutschungen und Erdbebenzonen sind hier nicht enthalten.', quelle: 'Sächsisches Oberbergamt, Hohlraumkarte', lizenz: 'dl-de/by-2-0' },
};
const KEIN = 'kein offener Dienst des Landes mit Punktabfrage und Lizenz gefunden.';
export const OHNE = Object.fromEntries([['01', 'Schleswig-Holstein'], ['02', 'Hamburg'], ['03', 'Niedersachsen'], ['04', 'Bremen'], ['06', 'Hessen'], ['08', 'Baden-Württemberg'], [10, 'Saarland'], [11, 'Berlin'], [13, 'Mecklenburg-Vorpommern'], [15, 'Sachsen-Anhalt'], [16, 'Thüringen']].map(([k, n]) => [k, n + ': ' + KEIN]));
export const HINWEIS = 'Abfrage der Hinweiskarte des Landes am Punkt. Die Karten sind Übersichten und ersetzen weder die Auskunft der Bergbehörde noch ein Baugrundgutachten. Kein Eintrag heißt nicht, dass der Untergrund unbedenklich ist.';

export async function georisikoAm(ctx, lon, lat, holen = fetch) {
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE[ags.slice(0, 2)] || 'Für dieses Land ist kein offener Dienst eingebunden.' };
  const hinweise = await L.hole(lon, lat, holen);
  return { abgedeckt: true, land: L.land, treffer: hinweise.length > 0, anzahl: hinweise.length, hinweise: [...hinweise], ausgefallen: hinweise.ausgefallen || [], geprueft: L.geprueft, genauigkeit: L.genauigkeit, hinweis: HINWEIS + ' ' + L.fehlt, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
