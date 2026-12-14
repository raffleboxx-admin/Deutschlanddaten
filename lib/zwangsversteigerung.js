// Zwangsversteigerungen am Punkt: nur Verweise, keine Daten aus dem Portal (Vervielfältigung und Veröffentlichung der Inhalte von
// zvg-portal.de nur nach vorheriger Genehmigung, rechtliche Hinweise justiz.de; robots.txt sperrt die Terminseiten).
// Die Postleitzahl kommt aus der Rückwärtssuche von Photon (OSM, ODbL); ohne Treffer gilt der Gemeindename.
// Das Orts- und Gerichtsverzeichnis der Justiz (justizadressen.nrw.de) nennt für Postleitzahl oder Ort das für Zwangsversteigerungen zuständige Amtsgericht.
import { kreisAt } from './core.js';
import { kreiseGeo } from './dateien.js';
import { gemeindeAusAssets } from './gemeinde.js';

const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
export const PORTAL = 'https://www.zvg-portal.de/index.php?button=Termine%20suchen';
export const gerichtUrl = (plzort) => 'https://www.justizadressen.nrw.de/de/justiz/gericht?ang=zvg&plzort=' + encodeURIComponent(plzort);
// Kennung des Landes im Suchformular des Portals (Auswahl „Bundesland“)
export const LAND = { '01': 'sh', '02': 'hh', '03': 'ni', '04': 'hb', '05': 'nw', '06': 'he', '07': 'rp', '08': 'bw', '09': 'by', 10: 'sl', 11: 'be', 12: 'br', 13: 'mv', 14: 'sn', 15: 'st', 16: 'th' };
const LANDNAME = { sh: 'Schleswig-Holstein', hh: 'Hamburg', ni: 'Niedersachsen', hb: 'Bremen', nw: 'Nordrhein-Westfalen', he: 'Hessen', rp: 'Rheinland-Pfalz', bw: 'Baden-Württemberg', by: 'Bayern', sl: 'Saarland', be: 'Berlin', br: 'Brandenburg', mv: 'Mecklenburg-Vorpommern', sn: 'Sachsen', st: 'Sachsen-Anhalt', th: 'Thüringen' };

/** Postleitzahl aus der Antwort der Photon-Rückwärtssuche, nur deutsche fünfstellige. */
export function plzAusPhoton(j) {
  const p = j && j.features && j.features[0] && j.features[0].properties;
  return p && p.countrycode === 'DE' && /^\d{5}$/.test(p.postcode || '') ? { plz: p.postcode, ort: p.city || p.name || null } : null;
}

export async function zwangsversteigerungAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis) return { abgedeckt: false, grund: 'Der Punkt liegt nicht in Deutschland.' };
  let ort = null;
  try {
    const r = await holen(`https://photon.komoot.io/reverse?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&lang=de&limit=1`, { headers: { 'user-agent': 'opendata-client' }, cf: CACHE });
    if (r.ok) ort = plzAusPhoton(await r.json());
  } catch (e) { /* weiter mit dem Gemeindenamen */ }
  let suche = ort ? ort.plz : null, gemeinde = null;
  if (!suche) { try { const g = await gemeindeAusAssets(ctx, lon, lat, kreis); if (g.gefunden) { gemeinde = g.name; suche = g.name; } } catch (e) { /* ohne Gemeinde */ } }
  const land = LAND[kreis.slice(0, 2)];
  return {
    abgedeckt: true, land: LANDNAME[land], plz: ort ? ort.plz : null, gemeinde, suchbegriff: suche,
    verweise: {
      zustaendiges_gericht: suche ? gerichtUrl(suche) : 'https://www.justizadressen.nrw.de/de/justiz/suche',
      termine: PORTAL,
    },
    portal_auswahl: { bundesland: land },
    hinweis: 'Zwangsversteigerungstermine (auch auf Antrag eines Insolvenzverwalters) veröffentlichen die Amtsgerichte im Portal der Justiz. Diese Seite übernimmt keine Termine oder Objektdaten, weil das Portal die Weiterveröffentlichung nur mit Genehmigung erlaubt; sie verweist auf das Orts- und Gerichtsverzeichnis, das für Postleitzahl oder Ort das zuständige Amtsgericht nennt, und auf die Terminsuche (dort Bundesland und Amtsgericht wählen). Die Postleitzahl stammt aus der Rückwärtssuche von OpenStreetMap-Daten und kann an Grenzen abweichen. Freihändige Verkäufe durch Insolvenzverwalter werden nicht zentral veröffentlicht.',
    quelle: 'Verweise: Justizportal des Bundes und der Länder (Zwangsversteigerungstermine, Herausgeber Justizministerium Nordrhein-Westfalen im Auftrag von Bund und Ländern), Orts- und Gerichtsverzeichnis der Justiz; Postleitzahl: Photon (komoot), Daten © OpenStreetMap-Mitwirkende',
    lizenz: 'Postleitzahl: ODbL (OpenStreetMap); die verlinkten Seiten gehören den Justizverwaltungen', abgerufen: new Date().toISOString(),
  };
}
