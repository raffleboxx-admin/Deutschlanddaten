// Grundwasser-Flurabstand am Punkt: je Land ein offener Kartendienst (Register LAENDER). Geprüft am 10. Dezember 2026.
// Bisher Berlin und Hamburg; für die übrigen Länder wurde kein offener Dienst mit Punktabfrage gefunden (docs/recherche/grundwasser.md).
import { kreisAt, geduldig } from './core.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
// "4 - 7 m", "1,5 - 2 m", "7,0 bis 10,0", "< 1 m", "> 40 m" -> [von, bis] in Metern (null = offen)
export function klasse(s) {
  const z = [...String(s || '').matchAll(/\d+(?:,\d+)?/g)].map((m) => Number(m[0].replace(',', '.')));
  if (!z.length) return null; if (z.length >= 2) return [z[0], z[1]];
  return /<|unter|kleiner|bis/.test(s) ? [null, z[0]] : />|über|ueber|größer|mehr/.test(s) ? [z[0], null] : [z[0], z[0]];
}
const BE = 'https://gdi.berlin.de/services/wms/';
const be13 = (dienst, ebene) => (lon, lat) => { const d = 0.0003; return `${BE}${dienst}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${(lat - d).toFixed(5)},${(lon - d).toFixed(5)},${(lat + d).toFixed(5)},${(lon + d).toFixed(5)}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=3&LAYERS=${ebene}&QUERY_LAYERS=${ebene}&INFO_FORMAT=application/json`; };
const beProps = (s) => { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.properties || {}); };
export function berlinFlurabstand(s) { const p = beProps(s)[0], k = p && t(p.Flurabstand); return k ? [{ bezeichnung: 'Flurabstand des Grundwassers 2020', klasse: k, grenzen_m: klasse(k), stand: '2020' }] : []; }
export function berlinZehgw(s) { const p = beProps(s)[0], v = p && Number(p['Zu erwartender höchster Grundwasserstand [m NHN]']); return Number.isFinite(v) && v > 0 ? v : null; }
// Art der Kanalisation je Block (Umweltatlas 2022): Misch- oder Trennsystem und das Gewässer, in das der Regenkanal einleitet
export function berlinKanal(s) { const p = beProps(s)[0], a = p && t(p['Art der Kanalisation']); if (!a) return null; const g = t(p['Erstaufnehmendes Gewässer']), b = t(p['Gewässerbereich']);
  return { thema: 'Kanalisation im Block', wert: a, einzelheit: g ? 'Regenwasserkanal leitet ein in: ' + g + (b && b !== g ? ' (' + b + ')' : '') : null, stand: '2022', verweis: null }; }
async function berlin(lon, lat, holen) {
  const [a, b, k] = await Promise.all([text(holen, be13('ua_flurabstand_2020', 'c_flurabstand2020')(lon, lat)), text(holen, be13('ua_zehgw', 'cd_zehgw_flaechen')(lon, lat)).catch(() => null), text(holen, be13('ua_kanalisation_2022', 'sp02_09kanalisation2022')(lon, lat)).then(berlinKanal).catch(() => undefined)]);
  let z = null; try { z = b ? berlinZehgw(b) : null; } catch (e) { z = null; }
  return { flurabstand: berlinFlurabstand(a), hoechster_grundwasserstand_m_nhn: z, weitere: k ? [k] : [], ausgefallen: k === undefined ? ['Kanalisation im Block'] : [] };
}
const HH_NAME = { grundwasserflurabstand_min: 'Kleinster Flurabstand (hoher Grundwasserstand)', grundwasserflurabstand_max: 'Größter Flurabstand (niedriger Grundwasserstand)' };
export function hamburgAusXml(s) {
  s = String(s || ''); if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  const aus = [], gesehen = new Set();
  for (const m of s.matchAll(/<de\.hh\.up:(grundwasserflurabstand_m(?:in|ax)) [^>]*>([\s\S]*?)<\/de\.hh\.up:\1>/g)) { if (gesehen.has(m[1])) continue; gesehen.add(m[1]);
    const p = Object.fromEntries([...m[2].matchAll(/<de\.hh\.up:(\w+)>([^<]*)</g)].map((f) => [f[1], f[2]])), k = t(p.klasse_in_m_unter_gok), jahr = (String(p.titel || '').match(/Jahres (\d{4})/) || [])[1];
    if (k) aus.push({ bezeichnung: HH_NAME[m[1]] + (jahr ? ', hydrologisches Jahr ' + jahr : ''), klasse: /\d/.test(k) ? k.replace(' bis ', ' - ') + ' m' : k, grenzen_m: klasse(k), stand: t(p.stand_bearbeitung) }); }
  return aus.sort((a, b) => (a.bezeichnung < b.bezeichnung ? 1 : -1));
}
// Drei Planungskarten der Umweltbehörde, die vom Grundwasser abhängen (OGC-API, dl-de/by-2-0): Wortlaut des Dienstes wird übernommen
const HH_API = 'https://api.hamburg.de/datasets/v1/';
const u = (x) => (/^https?:\/\//.test(x || '') ? x : null);
export const HH_WEITERE = [
  { pfad: 'versickerung/collections/versickerungspotential', thema: 'Versickerung von Regenwasser', lies: (p) => t(p.versickerungswahrscheinlichkeit) && { wert: 'Versickerung ' + t(p.versickerungswahrscheinlichkeit), einzelheit: [t(p.versickerungsfaehige_tiefe) && 'versickerungsfähige Tiefe ' + t(p.versickerungsfaehige_tiefe), t(p.versickerungsanlage) && 'Anlagen: ' + t(p.versickerungsanlage)].filter(Boolean).join('; ') || null, stand: t(p.bearbeitungsstand), verweis: u(p.info_link) } },
  { pfad: 'nutzungsbedingungen_geothermie/collections/nutzungsbedingungen_geothermie', thema: 'Erdwärmesonden', lies: (p) => t(p.nutzungsbedingung) && { wert: t(p.nutzungsbedingung), einzelheit: t(p.ampel) ? 'Einstufung der Karte: ' + t(p.ampel).replace('gruen', 'grün') : null, stand: null, verweis: null } },
  { pfad: 'einbau_ersatzbaustoffe/collections/u12_f_einbau_ersatzbaustoffe', thema: 'Einbau von Ersatzbaustoffen', lies: (p) => t(p.klasse) && { wert: t(p.klasse).replace(/^Kl ?(\d)/, 'Klasse $1:'), einzelheit: null, stand: t(p.stand_bearbeitung), verweis: u(p.info) } },
];
export function hamburgWeitere(e, s) { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); const w = j.features.length ? e.lies(j.features[0].properties || {}) : null; return w ? { thema: e.thema, ...w } : null; }
async function hamburg(lon, lat, holen) {
  const d = 0.00003, e = 'grundwasserflurabstand_min,grundwasserflurabstand_max', box = `${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}`;
  const neben = Promise.allSettled(HH_WEITERE.map(async (w) => hamburgWeitere(w, await text(holen, `${HH_API}${w.pfad}/items?f=json&limit=3&bbox=${box}`))));
  const s = await text(holen, `https://geodienste.hamburg.de/wms_grundwasserflurabstand?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=10&LAYERS=${e}&QUERY_LAYERS=${e}&INFO_FORMAT=text/xml`);
  const n = await neben;
  return { flurabstand: hamburgAusXml(s), hoechster_grundwasserstand_m_nhn: null, weitere: n.map((x) => (x.status === 'fulfilled' ? x.value : null)).filter(Boolean), ausgefallen: HH_WEITERE.filter((w, i) => n[i].status !== 'fulfilled').map((w) => w.thema) };
}
export const LAENDER = {
  '02': { land: 'Hamburg', hole: hamburg, bezug: 'oberflächennaher Grundwasserleiter, Flurabstand in Klassen unter Gelände', quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Grundwasserflurabstand, Versickerungspotentialkarte, Nutzungsbedingungen Geothermie, Einbau Ersatzbaustoffe', lizenz: 'dl-de/by-2-0' },
  11: { land: 'Berlin', hole: berlin, bezug: 'Hauptgrundwasserleiter, Flurabstand in Klassen unter Gelände (Umweltatlas, 2020); zu erwartender höchster Grundwasserstand in Metern über Normalhöhennull', quelle: 'Geoportal Berlin, Umweltatlas: Flurabstand des Grundwassers 2020; Zu erwartender höchster Grundwasserstand (zeHGW); Entsorgung von Regen- und Abwasser 2022', lizenz: 'dl-de/zero-2-0' },
};
export const OHNE = 'Für dieses Land ist kein offener Dienst mit dem Flurabstand des Grundwassers eingebunden. Geprüft: Niedersachsen (LBEG, Nutzung nur mit Genehmigung), Nordrhein-Westfalen (nur Grundwassergleichen als Download, kein Flurabstand am Punkt); für die übrigen Länder wurde kein offener Dienst gefunden.';
export const HINWEIS = 'Übersichtskarte aus Messstellen, zwischen denen gerechnet wurde; der Flurabstand ist der Abstand zwischen Gelände und Grundwasser. Schichtenwasser, Stauwasser und kurzfristige Schwankungen zeigt die Karte nicht. Für Baugrube und Wasserhaltung zählen das Baugrundgutachten und die Auskunft der Wasserbehörde.';

export async function grundwasserAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = await L.hole(lon, lat, holen);
  return { abgedeckt: true, land: L.land, wert_vorhanden: d.flurabstand.length > 0 || d.hoechster_grundwasserstand_m_nhn != null, weitere: [], ausgefallen: [], ...d, bezug: L.bezug, hinweis: HINWEIS, quelle: L.quelle, lizenz: L.lizenz };
}
