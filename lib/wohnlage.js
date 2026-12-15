// Wohnlage nach dem Berliner Mietspiegel 2026 an der nächsten Adresse (WFS wohnlagenadr2026 des Geoportals Berlin, dl-de/zero-2-0).
// Hamburg (seit 15. Dezember 2026): Wohnlagenverzeichnis (WFS HH_WFS_Wohnlagen) und Tabelle des Hamburger Mietenspiegels 2025 (WFS HH_WFS_Mietenspiegel), dl-de/by-2-0.
// Abfrage am Punkt: Adressen in einem Kasten von 80 m, die nächste gilt.
// Wuppertal und Bielefeld (seit 15. Dezember 2026): Wohnlagenkarten der Gutachterausschüsse als Flächen in public/data/wohnlagen/ (tools/wohnlage/build.py);
// Dortmund: erhobene Nettokaltmieten des Mietspiegels 2025–2026 je Stadtbezirk (keine Wohnlage, der Dortmunder Mietspiegel kennt Mietspiegelgebiete).
import { kreisAt, inPolygon } from './core.js';
import { kreiseGeo, datei } from './dateien.js';
import { utm } from './bebauungsplan.js';

const DIENST = 'https://gdi.berlin.de/services/wfs/wohnlagenadr2026';
const HH_WL = 'https://geodienste.hamburg.de/HH_WFS_Wohnlagen', HH_MS = 'https://geodienste.hamburg.de/HH_WFS_Mietenspiegel';
const CF = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
export const HINWEIS_HH = 'Die Wohnlage (normal oder gut) ist ein Merkmal des Hamburger Mietenspiegels 2025 und gilt für die Adresse laut Wohnlagenverzeichnis der Behörde für Stadtentwicklung und Wohnen. Zugeordnet ist hier die nächste Adresse im Verzeichnis, höchstens 40 m entfernt; maßgeblich ist der Eintrag für die eigene Hausnummer. Die Tabelle nennt die ortsübliche Nettokaltmiete ohne Heizung und Betriebskosten für Wohnungen mit Bad und Sammelheizung, Erhebungsstand 1. April 2025; sie lässt sich nur mit den Erläuterungen der Broschüre „Hamburger Mietenspiegel 2025“ richtig anwenden (Zu- und Abschläge, Sonderfälle). Bestandsmieten, keine Angebotsmieten.';
export const MAX_M = 40;
export const HINWEIS = 'Die Wohnlage (einfach, mittel, gut) ist ein Merkmal des Berliner Mietspiegels 2026 und bewertet das weitere Wohnumfeld einer Adresse im Vergleich zu allen Berliner Adressen; sie sagt nichts über das einzelne Haus oder die Wohnung. Zugeordnet ist hier die nächste Adresse im Verzeichnis, höchstens 40 m entfernt; maßgeblich ist der Eintrag für die eigene Hausnummer.';

export function naechsteAdresse(d, x, y) {
  if (!d || !Array.isArray(d.features)) throw new Error('unerwartete Antwort');
  let best = null;
  for (const f of d.features) { const c = f.geometry && f.geometry.coordinates; if (!c) continue; const e = Math.hypot(c[0] - x, c[1] - y); if (e <= MAX_M && (!best || e < best.e)) best = { e, p: f.properties || {} }; }
  return best;
}

// Zeilen des Mietenspiegels für eine Wohnlage: Baualter, Wohnfläche, Mittelwert und Spanne in € je m²
export function mietenspiegelZeilen(d, lage) {
  if (!d || !Array.isArray(d.features)) throw new Error('unerwartete Antwort');
  const z = [];
  for (const f of d.features) { const p = f.properties || {}, m = String(p.merkmale || '').split('|'); if (m.length < 4 || m[2] !== lage) continue;
    z.push({ baualter: m[0], ausstattung: m[1], wohnflaeche: m[3], mittelwert_eur_je_m2: p.mittelwert, spanne_von_eur_je_m2: p.spanne_min, spanne_bis_eur_je_m2: p.spanne_max }); }
  return z;
}
async function hamburg(lon, lat, holen) {
  const [x, y] = utm(lon, lat, 9), u = `${HH_WL}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=app:wohnlagen&OUTPUTFORMAT=application/geo%2Bjson&COUNT=60&BBOX=${[x - MAX_M, y - MAX_M, x + MAX_M, y + MAX_M].map((v) => v.toFixed(1)).join(',')},urn:ogc:def:crs:EPSG::25832`;
  const opt = { headers: { 'user-agent': 'opendata-client' }, cf: CF, signal: AbortSignal.timeout(15000) };
  const r = await holen(u, opt); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = naechsteAdresse(JSON.parse(await r.text()), x, y), t = (v) => String(v == null ? '' : v).trim() || null;
  const lage = b && t(b.p.bezeichnung), kurz = lage && lage.replace(/ Wohnlage$/, '').toLowerCase().replace(/^normale$/, 'normal').replace(/^gute$/, 'gut');
  let tabelle = null;
  if (lage) { try { const m = await holen(`${HH_MS}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=app:mietenspiegel_daten&OUTPUTFORMAT=application/geo%2Bjson`, opt); if (m.ok) tabelle = mietenspiegelZeilen(JSON.parse(await m.text()), lage); } catch (e) { tabelle = null; } }
  return { abgedeckt: true, stadt: 'Hamburg', gefunden: !!b,
    ...(b ? { wohnlage: kurz, adresse: [t(b.p.strasse), [b.p.hausnummer, t(b.p.hausnummer_zusatz)].filter((v) => v != null && v !== '').join('')].filter(Boolean).join(' '), plz: t(b.p.plz), stadtteil: t(b.p.stadtteil), entfernung_m: Math.round(b.e) } : {}),
    mietspiegel: 'Hamburger Mietenspiegel 2025',
    ...(tabelle ? { mietenspiegel_tabelle: { wohnlage: lage, erhebungsstand: '2025-04-01', einheit: '€ je m² Nettokaltmiete', zeilen: tabelle } } : {}),
    hinweis: HINWEIS_HH,
    quelle: 'Freie und Hansestadt Hamburg, Behörde für Stadtentwicklung und Wohnen: Wohnlagenverzeichnis und Hamburger Mietenspiegel 2025', quelle_url: HH_WL + '?SERVICE=WFS&REQUEST=GetCapabilities', lizenz: 'dl-de/by-2-0', stand: 'Mietenspiegel 2025, Erhebungsstand 1. April 2025' };
}

export const STAEDTE = ['Berlin', 'Hamburg', 'Wuppertal', 'Bielefeld', 'Dortmund'];
const DATEI = { '05124': 'wuppertal', '05711': 'bielefeld', '05913': 'dortmund' };
export const HINWEIS_FL = {
  Wuppertal: 'Die Wohnlagenkarte des Gutachterausschusses teilt Wuppertal in einfache, mittlere, gute und exklusive Wohnlagen nach dem überwiegenden Charakter eines zusammenhängenden Wohnbereichs; die Lage einzelner Grundstücke kann abweichen. Sie ist eine Grundlage des Wuppertaler Mietspiegels und keine Bewertung des Hauses.',
  Bielefeld: 'Die Wohnlagenkarte des Gutachterausschusses teilt Bielefeld in einfache, normale, gute und sehr gute Wohnlagen nach Ortskenntnis und Fachliteratur; die Lage einzelner Grundstücke kann abweichen. Keine Bewertung des Hauses.' };
export const HINWEIS_DO = 'Kennwerte der Nettokaltmieten ohne Heizung und Betriebskosten aus dem Datensatz der Stadt zum Mietspiegel 2025–2026 (Befragung, Stichtag 1. Mai 2024), zusammengefasst für den Stadtbezirk am Punkt: Median, unteres und oberes Viertel. Neuverträge sind Mietverhältnisse, die in den Jahren vor der Erhebung neu abgeschlossen wurden. Die ortsübliche Vergleichsmiete einer Wohnung ergibt sich erst aus der Tabelle des Mietspiegels mit Mietspiegelgebiet, Baualter, Größe und Zu- und Abschlägen.';

// Fläche am Punkt in einer Liste [{ b: Kasten, p: Polygone }]
export function flaecheAm(liste, lon, lat) {
  return liste.find((f) => lon >= f.b[0] && lon <= f.b[2] && lat >= f.b[1] && lat <= f.b[3] && f.p.some((poly) => inPolygon(poly, lon, lat))) || null;
}
async function ausDatei(ctx, name, lon, lat) {
  const r = await datei(ctx, '/data/wohnlagen/' + name + '.json'); if (!r.ok) throw new Error('Datei fehlt');
  const D = await r.json(), kopf = { quelle: D.quelle, quelle_url: D.quelle_url, lizenz: D.lizenz, stand: D.stand };
  if (name === 'dortmund') {
    const b = flaecheAm(D.bezirke, lon, lat);
    return { abgedeckt: true, stadt: D.stadt, gefunden: !!b, art: 'mieten_stadtbezirk', ...(b ? { stadtbezirk: b.name, mieten: { alle: b.alle, neuvertrag: b.neuvertrag, nach_wohnflaeche: b.nach_wohnflaeche } } : {}),
      stadt_gesamt: D.stadt_gesamt, einheit: '€ je m² Nettokaltmiete', mietspiegel: 'Mietspiegel Dortmund 2025–2026', hinweis: HINWEIS_DO, ...kopf };
  }
  const f = flaecheAm(D.flaechen, lon, lat);
  return { abgedeckt: true, stadt: D.stadt, gefunden: !!f, art: 'wohnlagenflaeche', ...(f ? { wohnlage: f.w } : {}), stufen: D.stufen, mietspiegel: 'Wohnlagenkarte des Gutachterausschusses ' + D.stadt, hinweis: HINWEIS_FL[D.stadt], ...kopf };
}

export async function wohnlageAm(ctx, lon, lat, holen = fetch) {
  const ags = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (ags === '02000') return hamburg(lon, lat, holen);
  if (DATEI[ags]) return ausDatei(ctx, DATEI[ags], lon, lat);
  if (ags !== '11000') return { abgedeckt: false, grund: 'Wohnlagen und Mietspiegeldaten sind bisher für Berlin, Hamburg, Wuppertal, Bielefeld und Dortmund eingebunden.', staedte_mit_daten: STAEDTE };
  const [x, y] = utm(lon, lat, 15), u = `${DIENST}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=wohnlagenadr2026:wohnlagenadr2026&OUTPUTFORMAT=application/json&COUNT=60&BBOX=${[x - MAX_M, y - MAX_M, x + MAX_M, y + MAX_M].map((v) => v.toFixed(1)).join(',')},urn:ogc:def:crs:EPSG::25833`;
  let d;
  for (let i = 0; ; i++) { // Der Dienst antwortet unter Last mit Fehlertext und Status 200 (siehe CLAUDE.md)
    const r = await holen(i ? u + '&_v=' + i : u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(15000) });
    try { if (!r.ok) throw new Error('HTTP ' + r.status); d = JSON.parse(await r.text()); if (!Array.isArray(d.features)) throw new Error('unerwartete Antwort'); break; } catch (e) { if (i >= 1) throw e; }
  }
  const b = naechsteAdresse(d, x, y), t = (v) => String(v == null ? '' : v).trim() || null;
  return { abgedeckt: true, stadt: 'Berlin', gefunden: !!b,
    ...(b ? { wohnlage: t(b.p.wol), adresse: [t(b.p.strasse), t(b.p.hnr) && String(b.p.hnr).replace(/^0+/, '')].filter(Boolean).join(' '), plz: t(b.p.plz), bezirk: t(b.p.bezname), planungsraum: t(b.p.plr_name), entfernung_m: Math.round(b.e) } : {}),
    mietspiegel: 'Berliner Mietspiegel 2026', hinweis: HINWEIS,
    quelle: 'Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin, Wohnlagen nach Adressen zum Berliner Mietspiegel 2026 (Geoportal Berlin)', quelle_url: DIENST + '?SERVICE=WFS&REQUEST=GetCapabilities', lizenz: 'dl-de/zero-2-0' };
}
