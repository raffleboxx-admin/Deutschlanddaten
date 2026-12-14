// Hamburg: Wärmebedarf des Gebäudeclusters und Baublocks (Wärmekataster) und Wärmepumpenpotenzial der Gebietseinheit am Punkt,
// live aus der OGC-API der Stadt (dl-de/by-2-0, geprüft am 14. Dezember 2026). Teil von v1/waerme.
import { geduldig, inPolygon } from './core.js';

const API = 'https://api.hamburg.de/datasets/v1/';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const enthaelt = (g, x, y) => g && (g.type === 'Polygon' ? inPolygon(g.coordinates, x, y) : g.type === 'MultiPolygon' ? g.coordinates.some((p) => inPolygon(p, x, y)) : false);
const zahl = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

async function amPunkt(holen, pfad, lon, lat) {
  const d = 0.0003, url = `${API}${pfad}/items?f=json&limit=50&bbox=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}`;
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error(pfad + ': Status ' + r.status);
  const j = await r.json(); if (!j || !Array.isArray(j.features)) throw new Error(pfad + ': unerwartete Antwort');
  const f = j.features.find((x) => enthaelt(x.geometry, lon, lat)); return f ? f.properties || {} : null;
}

/** Wärmebedarf (unsaniert und nach Sanierung) und Wärmepumpenpotenzial; Teile, die fehlen oder ausfallen, bleiben null. */
export async function hamburgWaermeExtra(lon, lat, holen = fetch) {
  const teile = [
    ['spez_u', 'waermekataster_waermebedarf/collections/nw_spez_geb_unsaniert'], ['spez_s', 'waermekataster_waermebedarf/collections/nw_spez_geb_saniert'],
    ['dichte_u', 'waermekataster_waermebedarf/collections/waermedichte_baubl_unsaniert'], ['dichte_s', 'waermekataster_waermebedarf/collections/waermedichte_baubl_saniert'],
    ['luft', 'waermepumpenpotenzial/collections/luftwaermepumpenpotenzial'], ['erd', 'waermepumpenpotenzial/collections/erdwaermepumpenpotenzial']];
  const erg = await Promise.allSettled(teile.map(([, p]) => amPunkt(holen, p, lon, lat))), w = {}, ausgefallen = [];
  teile.forEach(([k], i) => { if (erg[i].status === 'fulfilled') w[k] = erg[i].value; else ausgefallen.push(k.startsWith('spez') || k.startsWith('dichte') ? 'Wärmekataster' : 'Wärmepumpenpotenzial'); });
  const spez = w.spez_u || w.spez_s ? { gilt_fuer: 'Wohngebäude des Gebäudeclusters', einheit: 'kWh je m² Wohnfläche und Jahr',
    unsaniert: zahl(w.spez_u && w.spez_u.spez_waermebedarf_unsaniert), saniert: zahl(w.spez_s && w.spez_s.spez_waermebedarf_saniert),
    wohnflaeche_m2: zahl((w.spez_u || w.spez_s).beheizte_wohnflaeche ?? (w.spez_u || w.spez_s).wohnflaeche), anzahl_einheiten: zahl((w.spez_u || w.spez_s).anzahl_einheiten) } : null;
  const db = w.dichte_u || w.dichte_s, dichte = db ? { gilt_fuer: 'Baublock ' + (db.baublocknr || ''), einheit: 'kWh je m² Baublockfläche und Jahr',
    unsaniert: zahl(w.dichte_u && w.dichte_u.waermedichte_im_baublock_unsanierte_geb),
    saniert: zahl(w.dichte_s && (w.dichte_s.waermedichte_im_baublock_sanierte_geb ?? w.dichte_s.waermedichte_im_baublock_saniert)) } : null;
  const wp = w.luft || w.erd ? { gilt_fuer: 'Gebietseinheit ' + ((w.luft || w.erd).gebietskennung ?? ''), einheit: 'Anteil der Gebäude in Prozent, die theoretisch mit dieser Wärmepumpe beheizt werden könnten',
    luft_prozent: zahl(w.luft && w.luft.potenzial_luftwaermepumpen), erdwaerme_prozent: zahl(w.erd && w.erd.potenzial_erdwaermepumpen),
    rechner: 'https://www.hamburg.de/go/993704', hinweis: 'Erster Anhaltspunkt, ersetzt nicht die Planung vor Ort durch ein Fachunternehmen; auch bei geringem Potenzial kann ein einzelnes Gebäude geeignet sein (Angabe der Stadt).' } : null;
  return { waermebedarf: spez || dichte ? { wohngebaeude: spez, baublock: dichte, hinweis: 'Nutzwärmebedarf für Heizung und Warmwasser aus dem Wärmekataster Hamburg. „Unsaniert“: ohne wärmetechnische Modernisierung außer Fenstertausch; „saniert“: konventionelle Sanierung aller Gebäude nach EnEV 2014. Rechenwerte für Gebäudegruppen, kein Verbrauch eines einzelnen Hauses.' } : null,
    waermepumpe: wp, quellen_hamburg: { quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Wärmekataster Wärmebedarf und Wärmepumpenpotenzial (OGC-API)', lizenz: 'dl-de/by-2-0' },
    ausgefallen: [...new Set(ausgefallen)] };
}
