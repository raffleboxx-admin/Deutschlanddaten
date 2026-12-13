// Grundwasser-Flurabstand am Punkt: je Land ein offener Kartendienst (Register LAENDER). Geprüft am 10. Dezember 2026.
// Berlin und Hamburg, seit 13. Dezember 2026 auch Rheinland-Pfalz (Landesmodell) und Niedersachsen (Grundwasserstufe der BK50); für die übrigen Länder wurde kein offener Dienst mit Punktabfrage gefunden (docs/recherche/grundwasser.md).
import { kreisAt, geduldig, wmsPunkt } from './core.js';
import { kreiseGeo, datei } from './dateien.js';
import { utm } from './bebauungsplan.js';
import { utm32 } from './bodenrichtwert.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); return v || null; };
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function text(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return s; }
// "4 - 7 m", "1,5 - 2 m", "7,0 bis 10,0", "< 1 m", "> 40 m" -> [von, bis] in Metern (null = offen)
export function klasse(s) {
  const z = [...String(s || '').matchAll(/\d+(?:,\d+)?/g)].map((m) => Number(m[0].replace(',', '.')));
  if (!z.length) return null; if (z.length >= 2) return [z[0], z[1]];
  return /<|unter|kleiner|bis/.test(s) ? [null, z[0]] : />|über|ueber|größer|mehr/.test(s) ? [z[0], null] : [z[0], z[0]];
}
const BE = 'https://gdi.berlin.de/services/wms/';
const be13 = (dienst, ebene) => (lon, lat) => wmsPunkt(BE + dienst, ebene, lon, lat, { anzahl: 3 });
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
// Rheinland-Pfalz: Landesmodell der Grundwasseroberfläche des LGB (MapServer, GML). value_0 ist der gerechnete Wert am Bildpunkt, class die Klasse der Legende.
const zahlDe = (v, st = 1) => String(Math.round(v * 10 ** st) / 10 ** st).replace('.', ',');
export function rpAusGml(s) {
  s = String(s || ''); if (!/msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const wert = (ebene) => { const m = s.match(new RegExp(`<${ebene}_feature>[\\s\\S]*?<value_0>([^<]*)</value_0>[\\s\\S]*?<class>([^<]*)</class>`)); if (!m) return null; const v = Number(m[1]); return Number.isFinite(v) ? { v, k: t(m[2]) } : null; };
  const f = wert('GwFlurabstand'), h = wert('GwStand'), aus = { flurabstand: [], weitere: [] };
  if (f) { const g = klasse(f.k), gr = f.v < 0 ? null : g; aus.flurabstand.push({ bezeichnung: 'Mittlerer Flurabstand laut Grundwassermodell des Landes', klasse: f.v < 0 ? 'Grundwasser über Gelände (' + zahlDe(-f.v) + ' m)' : zahlDe(f.v) + ' m' + (f.k ? ' (Klasse ' + f.k.replace(/^>/, 'über ').replace('-', ' bis ') + ' m)' : ''), grenzen_m: gr && /^</.test(f.k) ? null : gr, wert_m: Math.round(f.v * 100) / 100, stand: null }); }
  if (h) aus.weitere.push({ thema: 'Höhe der Grundwasseroberfläche laut Modell', wert: zahlDe(h.v) + ' m über NN', einzelheit: null, stand: null, verweis: null });
  return aus;
}
async function rheinlandPfalz(lon, lat, holen) {
  const e = 'GwFlurabstand,GwStand', d = await rpAusGml(await text(holen, wmsPunkt('https://mapserver.lgb-rlp.de/cgi-bin/mc_gwo', e, lon, lat, { format: 'application/vnd.ogc.gml', anzahl: 5 })));
  return { flurabstand: d.flurabstand, hoechster_grundwasserstand_m_nhn: null, weitere: d.weitere, ausgefallen: [] };
}
// Niedersachsen: Grundwasserstufe der Bodenkarte 1:50.000 (NIBIS, LBEG). Stufen und Grundwasserstände in dm unter Gelände laut Legende des Dienstes.
// Die Ebene antwortet nur in EPSG:25832 lagerichtig (wie die Geothermie-Karten); Siedlungsflächen haben keine Stufe (GWS leer).
export const NI_GWS = { 1: ['sehr flach', 'über Gelände', '2', '4'], 2: ['flach', 'weniger als 2 dm, oft über Gelände', '2 bis 4', '4 bis 8'], 3: ['mittel', 'weniger als 4 dm, gelegentlich über Gelände', '4 bis 8', '8 bis 13'],
  4: ['tief', '4 bis 8 dm', '8 bis 13', '13 bis 16'], 5: ['sehr tief', '8 bis 16 dm', '13 bis 20', '16 bis 20'], 6: ['äußerst tief', '16 bis 20 dm', 'über 20', 'über 20'], 7: [null, 'über 20 dm', 'über 20', 'über 20'] };
const NI_GRENZE = { 1: null, 2: [null, 0.2], 3: [null, 0.4], 4: [0.4, 0.8], 5: [0.8, 1.6], 6: [1.6, 2.0], 7: [2.0, null] };
export function niAusJson(s) {
  const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const p = (j.features[0] || {}).properties || {}, g = Number(p.GWS), z = NI_GWS[g];
  if (!z) return { flurabstand: [], weitere: [], siedlung: j.features.length > 0 };
  return { flurabstand: [{ bezeichnung: 'Grundwasserstufe der Bodenkarte 1:50.000, mittlerer höchster Grundwasserstand', klasse: 'GWS ' + g + (z[0] ? ' (' + z[0] + ')' : '') + ': ' + z[1], grenzen_m: NI_GRENZE[g], stand: null }],
    weitere: [{ thema: 'Mittlerer und mittlerer niedrigster Grundwasserstand', wert: z[2] + ' dm und ' + z[3] + ' dm unter Gelände', einzelheit: 'aus der Legende der Grundwasserstufe ' + g, stand: null, verweis: null }] };
}
async function niedersachsen(lon, lat, holen) {
  const [x, y] = utm32(lon, lat), d = niAusJson(await text(holen, `https://nibis.lbeg.de/net3/public/ogc.ashx?NodeId=1018&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:25832&BBOX=${Math.round(x - 50)},${Math.round(y - 50)},${Math.round(x + 50)},${Math.round(y + 50)}&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=5&LAYERS=L838&QUERY_LAYERS=L838&INFO_FORMAT=application/geo%2Bjson`));
  return { flurabstand: d.flurabstand, hoechster_grundwasserstand_m_nhn: null, weitere: d.weitere, ausgefallen: [], ...(d.siedlung ? { ohne_stufe: 'Die Bodenkarte nennt hier keine Grundwasserstufe (meist Siedlungs- oder Sonderfläche).' } : {}) };
}
// Brandenburg: Karte des LfU (Stichtagsmessungen 2011, Karte 2013) als Raster von 50 m, aufbereitet mit tools/grundwasser/brandenburg.py
export async function brandenburgKlasse(ctx, lon, lat) {
  const mr = await datei(ctx, '/data/grundwasser/bb/meta.json'); if (!mr.ok) throw new Error('Daten Brandenburg fehlen'); const m = await mr.json();
  const [x, y] = utm(lon, lat, 15), cx = Math.floor((x - m.x0) / m.zelle_m), cy = Math.floor((y - m.y0) / m.zelle_m);
  if (cx < 0 || cy < 0 || cx >= m.nx || cy >= m.ny) return { m, k: 0 };
  const bx = Math.floor(cx / m.block), by = Math.floor(cy / m.block), name = `${bx}_${by}`;
  if (!m.bloecke.includes(name)) return { m, k: 0 };
  const r = await datei(ctx, `/data/grundwasser/bb/b/${name}.bin`); if (!r.ok) throw new Error('Block fehlt');
  const b = new Uint8Array(await r.arrayBuffer()); return { m, k: b[(cy - by * m.block) * m.block + (cx - bx * m.block)] };
}
async function brandenburg(lon, lat, holen, ctx) {
  const { m, k } = await brandenburgKlasse(ctx, lon, lat), kl = m.klassen[String(k)];
  return { flurabstand: kl ? [{ bezeichnung: 'Flurabstand des oberen genutzten Grundwasserleiters', klasse: kl.text, grenzen_m: kl.grenzen_m, stand: '2011' }] : [], hoechster_grundwasserstand_m_nhn: null, weitere: [], ausgefallen: [],
    ...(k ? {} : { ohne_stufe: 'Die Karte des Landesamts nennt hier keinen Flurabstand (zum Beispiel Gewässer oder außerhalb der Karte).' }) };
}
export const LAENDER = {
  '02': { land: 'Hamburg', hole: hamburg, bezug: 'oberflächennaher Grundwasserleiter, Flurabstand in Klassen unter Gelände', quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Grundwasserflurabstand, Versickerungspotentialkarte, Nutzungsbedingungen Geothermie, Einbau Ersatzbaustoffe', lizenz: 'dl-de/by-2-0' },
  '07': { land: 'Rheinland-Pfalz', hole: rheinlandPfalz, bezug: 'oberer Grundwasserleiter, mittlerer Flurabstand in Metern aus dem landesweiten Grundwassermodell', quelle: () => '©LGB-RLP (' + new Date().getFullYear() + '), dl-de/by-2-0, www.lgb-rlp.de: Grundwasseroberfläche Rheinland-Pfalz (Flurabstand und Grundwasserstand)', lizenz: 'dl-de/by-2-0',
    hinweis: 'Gerechneter Wert aus einem landesweiten Modell, keine Messung am Ort. Das Landesamt nennt die Karte stark vereinfachend und prognostisch; der Grundwasserstand schwankt über mehrere Meter und ist seit 2003 vielerorts gesunken. Für Baugrube und Wasserhaltung zählen das Baugrundgutachten und die Auskunft der Wasserbehörde.' },
  '03': { land: 'Niedersachsen', hole: niedersachsen, bezug: 'Grundwasserstufe der Bodenkarte 1:50.000 (BK50): vorherrschende Grundwasserstände in Klassen, in Dezimetern unter Gelände', quelle: () => 'NIBIS® Kartenserver (' + new Date().getFullYear() + '): Bodenkarte von Niedersachsen 1:50.000, Auswertung Grundwasserstufe – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover', lizenz: 'CC BY 4.0',
    hinweis: 'Die Grundwasserstufe der Bodenkarte beschreibt den bodennahen Grundwasserstand in Klassen und reicht nur bis 2 m unter Gelände; tiefer liegendes Grundwasser steht als Stufe 7. Siedlungsflächen sind nicht eingestuft. Für Baugrube und Wasserhaltung zählen das Baugrundgutachten und die Auskunft der Wasserbehörde.' },
  12: { land: 'Brandenburg', hole: brandenburg, bezug: 'oberer genutzter Grundwasserleiter, Flurabstand in Klassen unter Gelände (Stichtagsmessungen Frühjahr 2011, Karte 2013), auf 50 m gerastert', quelle: 'Landesamt für Umwelt Brandenburg: Grundwasserflurabstand für den oberen genutzten Grundwasserleiter des Landes Brandenburg', lizenz: 'dl-de/by-2-0',
    hinweis: 'Karte aus Stichtagsmessungen im Frühjahr 2011, zwischen den Messstellen gerechnet; seither ist der Grundwasserstand in Brandenburg vielerorts gesunken. Die Seite legt die Flächen der Karte auf ein Raster von 50 m. Schichtenwasser und kurzfristige Schwankungen zeigt die Karte nicht. Für Baugrube und Wasserhaltung zählen das Baugrundgutachten und die Auskunft der Wasserbehörde.' },
  11: { land: 'Berlin', hole: berlin, bezug: 'Hauptgrundwasserleiter, Flurabstand in Klassen unter Gelände (Umweltatlas, 2020); zu erwartender höchster Grundwasserstand in Metern über Normalhöhennull', quelle: 'Geoportal Berlin, Umweltatlas: Flurabstand des Grundwassers 2020; Zu erwartender höchster Grundwasserstand (zeHGW); Entsorgung von Regen- und Abwasser 2022', lizenz: 'dl-de/zero-2-0' },
};
export const OHNE = 'Für dieses Land ist kein offener Dienst mit dem Flurabstand des Grundwassers eingebunden. Eingebunden sind Hamburg, Berlin, Brandenburg, Rheinland-Pfalz und Niedersachsen. Geprüft: Nordrhein-Westfalen (nur Grundwassergleichen als Download, kein Flurabstand am Punkt); für die übrigen Länder wurde kein offener Dienst gefunden.';
export const HINWEIS = 'Übersichtskarte aus Messstellen, zwischen denen gerechnet wurde; der Flurabstand ist der Abstand zwischen Gelände und Grundwasser. Schichtenwasser, Stauwasser und kurzfristige Schwankungen zeigt die Karte nicht. Für Baugrube und Wasserhaltung zählen das Baugrundgutachten und die Auskunft der Wasserbehörde.';

export async function grundwasserAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const kg = await kreiseGeo(ctx);
  const ags = kreisAt(kg, lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = await L.hole(lon, lat, holen, ctx);
  return { abgedeckt: true, land: L.land, wert_vorhanden: d.flurabstand.length > 0 || d.hoechster_grundwasserstand_m_nhn != null, weitere: [], ausgefallen: [], ...d, bezug: L.bezug, hinweis: L.hinweis || HINWEIS, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
