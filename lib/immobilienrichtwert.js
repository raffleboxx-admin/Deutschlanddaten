// Immobilienrichtwerte: durchschnittlicher Kaufpreis je m² Wohnfläche für ein Normobjekt, von den Gutachterausschüssen abgeleitet.
// Offen nur in Nordrhein-Westfalen (BORIS-NRW, WMS wms_nw_irw, dl-de/zero-2-0, geprüft am 13. Dezember 2026; GDI-DE-Katalog nennt
// sonst nur NRW-Kommunen). Abfrage am Punkt, Ebene je Teilmarkt; nur die vier Wohnteilmärkte (Einheit sicher € je m² Wohnfläche).
import { wmsPunkt, kreisAt } from './core.js';
import { kreiseGeo, datei } from './dateien.js';
import { gemeindeAusAssets } from './gemeinde.js';

const DIENST = 'https://www.wms.nrw.de/boris/wms_nw_irw';
export const TEILMAERKTE = { irw_eigentumswohnungen: 'Eigentumswohnungen', irw_ein_zweifamilienhaeuser: 'Ein- und Zweifamilienhäuser', irw_reihen_doppelhaeuser: 'Reihen- und Doppelhäuser', irw_mehrfamilienhaeuser: 'Mehrfamilienhäuser' };
const EBENEN = '1,21,18,15,12'; // Verfügbarkeit, Eigentumswohnungen, Ein-/Zweifamilienhäuser, Reihen-/Doppelhäuser, Mehrfamilienhäuser
const t = (v) => { const s = String(v == null ? '' : v).trim(); return s || null; };
const zahl = (v) => { const s = t(v); if (!s) return null; const n = Number(s.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const datum = (v) => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(t(v) || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
export const HINWEIS = 'Ein Immobilienrichtwert ist ein durchschnittlicher Lagewert für ein Normobjekt (Baujahr, Wohnfläche und weitere Merkmale wie angegeben), abgeleitet aus Kaufpreisen der Gutachterausschüsse. Er ist kein Verkehrswert des einzelnen Hauses; Abweichungen vom Normobjekt berücksichtigen die Umrechnungskoeffizienten im Grundstücksmarktbericht und der Immobilien-Preis-Kalkulator auf boris.nrw.de.';

export function nrwAusJson(text) {
  const d = JSON.parse(text); if (!d || !Array.isArray(d.features)) throw new Error('unerwartete Antwort');
  let ausschuss = null, verfuegbar = null; const werte = [];
  for (const f of d.features) {
    const p = f.properties || {}, ebene = f.layerName;
    if (ebene === 'irw_verfuegbarkeit') { ausschuss = t(p.GABE); verfuegbar = /verf(ue|ü)gbar/i.test(p.STATUS || '') && !/nicht/i.test(p.STATUS || ''); continue; }
    if (!TEILMAERKTE[ebene] || zahl(p.IMRW) == null) continue;
    werte.push({ teilmarkt: TEILMAERKTE[ebene], wert_eur_je_m2_wohnflaeche: zahl(p.IMRW), stichtag: datum(p.STAG), normobjekt: { baujahr: zahl(p.BJ), wohnflaeche_m2: t(p.WHNFL) },
      zone: t(p.NAME_IRW), ortsteil: t(p.ORTST), gemeinde: t(p.GENA) });
  }
  const reihe = Object.values(TEILMAERKTE); werte.sort((a, b) => reihe.indexOf(a.teilmarkt) - reihe.indexOf(b.teilmarkt));
  return { werte, gutachterausschuss: ausschuss, richtwerte_verfuegbar: verfuegbar };
}

export async function immobilienrichtwertAm(ctx, lon, lat, holen = fetch) {
  const ags = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!ags.startsWith('05')) return { abgedeckt: false, grund: 'Immobilienrichtwerte gibt es als offenen Dienst bisher nur in Nordrhein-Westfalen; für andere Länder wurde keiner gefunden (Suche im Geodatenkatalog der GDI-DE am 13. Dezember 2026).', laender_mit_daten: ['Nordrhein-Westfalen'] };
  const u = wmsPunkt(DIENST, EBENEN, lon, lat, { format: encodeURIComponent('application/geo+json'), d: 0.0003, anzahl: 20 });
  const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const a = nrwAusJson(await r.text()), st = a.werte.map((w) => w.stichtag).filter(Boolean).sort().pop() || null;
  return { abgedeckt: true, land: 'Nordrhein-Westfalen', ...a, stichtag: st, einheit: '€ je m² Wohnfläche', hinweis: HINWEIS,
    quelle: 'Oberer Gutachterausschuss für Grundstückswerte im Land Nordrhein-Westfalen, BORIS-NRW (Immobilienrichtwerte)', quelle_url: 'https://www.boris.nrw.de', lizenz: 'dl-de/zero-2-0' };
}

// Grundstücksmarktdaten NRW je Gemeinde (Oberer Gutachterausschuss, dl-de/zero-2-0): typische Baulandpreise je Lage und
// durchschnittliche Kaufpreise je Baujahrsklasse aus dem Grundstücksmarktbericht; Datei aus tools/grundstuecksmarkt/nrw.py.
const MARKT_HINWEIS = 'Durchschnitte aller Kauffälle der Gemeinde im Berichtsjahr, keine Bewertung eines einzelnen Grundstücks oder Hauses. Werte aus weniger als drei Kauffällen gibt der Gutachterausschuss nicht aus. Baulandpreise sind typische Werte für baureife Grundstücke je Lage (gut, mittel, einfach), ohne Erschließungsbeitrag, wenn dieser getrennt genannt ist.';
export async function marktdatenNrw(ctx, lon, lat) {
  const ags = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!ags || !ags.startsWith('05')) return null;
  const [g, r] = await Promise.all([gemeindeAusAssets(ctx, lon, lat, ags), datei(ctx, '/data/grundstuecksmarkt_nrw.json')]);
  if (!r.ok || !g.gefunden) return null;
  const d = await r.json(), m = d.gemeinden[g.ags];
  if (!m) return { gilt_fuer: 'ganze Gemeinde', gefunden: false, gemeinde: g.name, ags: g.ags, quelle: d.quelle, lizenz: d.lizenz, stand: d.stand };
  return { gilt_fuer: 'ganze Gemeinde', gefunden: true, gemeinde: m.name, ags: g.ags, gutachterausschuss: m.gutachterausschuss, berichtsjahr: d.stand, berichtszeitraum: d.berichtszeitraum,
    baulandpreise_eur_je_m2: m.bauland, kaufpreise: m.kauf, hinweis: MARKT_HINWEIS, quelle: d.quelle, quelle_url: d.quelle_url, lizenz: d.lizenz, stand: d.stand };
}
