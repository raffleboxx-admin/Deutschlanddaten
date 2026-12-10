// Bodenkarte am Punkt: je Land der offene Kartendienst der Bodenkarte in großem Maßstab (Register LAENDER). Geprüft am 10. Dezember 2026.
// Nordrhein-Westfalen (BK50, mit Grundwasser, Staunässe, Versickerung, Verdichtung), Sachsen (BK50), Bayern (ÜBK25).
import { kreisAt } from './core.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
const gfi = (basis, ebene, format) => (lon, lat) => { const d = 0.0002; return `${basis}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=1&LAYERS=${ebene}&QUERY_LAYERS=${ebene}&INFO_FORMAT=${format}`; };
const props = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return (j.features[0] || {}).properties || null; };
const M = (name, wert) => (wert ? { name, wert } : null);

// Schlüssel der BK50 Nordrhein-Westfalen. Die Texte stammen aus den Legenden des Dienstes; die Zuordnung der Schlüssel wurde am
// 10. Dezember 2026 an Stichproben über die Kartenfarbe belegt (Versickerung, Verdichtung, Staunässe 0, 2, 3) und über das Feld GW_TIEFE (Grundwasser).
export const NW_GRUNDWASSER = { 0: 'grundwasserfrei', 1: 'Grundwasser in 0 bis 4 dm Tiefe', 2: 'Grundwasser in 4 bis 8 dm Tiefe', 3: 'Grundwasser in 8 bis 13 dm Tiefe', 4: 'Grundwasser in 13 bis 20 dm Tiefe', 5: 'Grundwasser in über 20 dm Tiefe', 6: 'Grundwasser in über 20 dm Tiefe' };
export const NW_STAUNAESSE = { 0: 'ohne Staunässe', 1: 'sehr schwache Staunässe', 2: 'schwache Staunässe', 3: 'mittlere Staunässe', 4: 'starke Staunässe', 5: 'sehr starke Staunässe' };
export const NW_VERSICKERUNG = { sic_1: 'grundnass', sic_2: 'staunass', sic_4: 'ungeeignet', sic_6: 'bedingt geeignet', sic_8: 'geeignet' };
export const NW_VERDICHTUNG = { 5: 'gering', 6: 'mittel', 7: 'mittel', 8: 'hoch', 9: 'hoch', 10: 'sehr hoch', 12: 'extrem hoch' };
export function nrwAusJson(s) {
  const p = props(s); if (!p || !t(p.TYP_TEXT)) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  const jahr = Number(p.KJAHR) > 1900 ? String(p.KJAHR) : null;
  return { kartiert: true, bodeneinheit: t(p.EIN_TEXT) || t(p.TYP_TEXT), stand: jahr, merkmale: [
    M('Bodentyp', t(p.TYP_TEXT)), M('Bodenart der obersten Schicht', t(p.ART_TEXT)), M('Bodenart (Bodenkundliche Kartieranleitung)', t(p.SBDA_TXT)), M('Hauptbodenart nach Bodenschutzverordnung', t(p.BBODSCHV)),
    M('Grundwasser', NW_GRUNDWASSER[Number(p.GW_STUFE)]), M('Staunässe', /^S[WH]\d/.test(p.SW_CODE || '') ? NW_STAUNAESSE[Number(p.SW_STUFE)] : null),
    M('Eignung für Versickerung', NW_VERSICKERUNG[String(p.SIC || '').trim()]), M('Verdichtungsempfindlichkeit', NW_VERDICHTUNG[Number(p.VER_KLA)]), M('Kartierjahr', jahr)].filter(Boolean) };
}
export function sachsenAusJson(s) {
  const p = props(s); if (!p || !t(p.LEG_TXT) || /^nicht kartiert/i.test(t(p.LEG_TXT))) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  return { kartiert: true, bodeneinheit: t(p.LEG_TXT), stand: null, merkmale: [M('Leitbodenassoziation', t(p.LBA_TXT)), M('Substrat', t(p.SME_TXT)), M('Begleitböden', t(p.BEGLEITBOD))].filter(Boolean) };
}
export function bayernAusXml(s) {
  s = String(s || ''); if (!/FeatureInfoResponse/.test(s)) throw new Error('unerwartete Antwort');
  const m = s.match(/<FIELDS\b[^>]*>/), b = m && t((m[0].match(/\bBoden="([^"]*)"/) || [])[1]), j = m && t((m[0].match(/\bRedaktionsstand="([^"]*)"/) || [])[1]);
  if (!b) return { kartiert: false, bodeneinheit: null, merkmale: [], stand: null };
  return { kartiert: true, bodeneinheit: b.replace(/^\S+:\s*/, ''), stand: j, merkmale: [M('Kartiereinheit', t((m[0].match(/\bKurzname="([^"]*)"/) || [])[1])), M('Redaktionsstand', j)].filter(Boolean) };
}
export const LAENDER = {
  '05': { land: 'Nordrhein-Westfalen', url: gfi('https://www.wms.nrw.de/gd/bk050', 'Bodentyp', 'application/geo%2Bjson'), lies: nrwAusJson, massstab: '1:50.000', quelle: 'Geologischer Dienst NRW, IS BK50 Bodenkarte von Nordrhein-Westfalen 1:50.000', lizenz: 'dl-de/by-2-0' },
  '09': { land: 'Bayern', url: gfi('https://www.lfu.bayern.de/gdi/wms/boden/uebk25', 'kartiereinheiten_uebk25', 'text/xml'), lies: bayernAusXml, massstab: '1:25.000', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de (Übersichtsbodenkarte 1:25.000)', lizenz: 'CC BY 4.0' },
  14: { land: 'Sachsen', url: gfi('https://luis.sachsen.de/arcgis/services/boden/bk50/MapServer/WMSServer', '1', 'application/geo%2Bjson'), lies: sachsenAusJson, massstab: '1:50.000', quelle: 'Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie (LfULG), Bodenkarte 1:50.000', lizenz: 'dl-de/by-2-0' },
};
export const OHNE = 'Für dieses Land ist keine offene Bodenkarte in großem Maßstab eingebunden; die bundesweite Übersicht 1:200.000 steht im Standort-Check. Geprüft: Niedersachsen (LBEG, Nutzung nur mit Genehmigung), Baden-Württemberg (LGRB, keine offene Lizenz).';
export const HINWEIS = 'Bodenkarte aus der Kartierung des Landes; sie beschreibt die oberen rund zwei Meter und gilt für die Fläche der Kartiereinheit, nicht für das einzelne Grundstück. In bebauten Gebieten ist der Boden oft verändert oder gar nicht kartiert. Kein Ersatz für Baugrundgutachten und Versickerungsversuch.';

export async function bodenAm(ctx, lon, lat, holen = fetch) {
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = L.lies(await text(holen, L.url(lon, lat)));
  return { abgedeckt: true, land: L.land, ...d, massstab: L.massstab, hinweis: HINWEIS, quelle: L.quelle, lizenz: L.lizenz };
}
