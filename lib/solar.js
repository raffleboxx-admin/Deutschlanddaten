// Solarpotenzial des Gebäudes am Punkt. Bisher Hamburg: Solarpotenzialanalyse über die OGC-API des Landes
// (api.hamburg.de/datasets/v1/solarpotenzialanalyse, Sammlung gebaeude, dl-de/by-2-0).
import { inPolygon, kreisAt, geduldig } from './core.js';
import { kreiseGeo } from './dateien.js';

const HH = 'https://api.hamburg.de/datasets/v1/solarpotenzialanalyse/collections/gebaeude/items';
const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const HINWEIS = 'Ergebnis der Solarpotenzialanalyse der Stadt für das ganze Gebäude: Eignungsklasse (1 = sehr hohe Einstrahlung bis 6 = geringe Einstrahlung, vor Ort zu prüfen), mögliche Leistung einer Photovoltaikanlage in Kilowatt-Peak, dafür nutzbare Dachfläche und Zahl der Module. Berechnet aus Gebäudemodell und Einstrahlung; Statik, Dachzustand, Denkmalschutz und Kosten sind nicht geprüft. Ertrag und Wirtschaftlichkeit rechnet der Solaratlas der Stadt (Link solaratlas).';

const enthaelt = (g, x, y) => g && (g.type === 'Polygon' ? inPolygon(g.coordinates, x, y) : g.type === 'MultiPolygon' ? g.coordinates.some((p) => inPolygon(p, x, y)) : false);

export async function solarAm(ctx, lon, lat, holen = fetch) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (kreis !== '02000') return { abgedeckt: false, grund: 'Ein Solarpotenzial je Gebäude ist bisher nur für Hamburg eingebunden.' };
  const d = 0.0004, url = `${HH}?f=json&limit=50&bbox=${(lon - d).toFixed(5)},${(lat - d).toFixed(5)},${(lon + d).toFixed(5)},${(lat + d).toFixed(5)}`;
  const r = await geduldig(holen)(url, { cf: CACHE }); if (!r.ok) throw new Error('Solarpotenzial: Status ' + r.status);
  const j = await r.json();
  const f = (j.features || []).find((x) => enthaelt(x.geometry, lon, lat));
  const fuss = { hinweis: HINWEIS, quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Solarpotenzialanalyse Hamburg (OGC-API)', quelle_url: 'https://api.hamburg.de/datasets/v1/solarpotenzialanalyse', lizenz: 'dl-de/by-2-0', abgerufen: new Date().toISOString() };
  if (!f) return { abgedeckt: true, gefunden: false, hinweis_punkt: 'Am Punkt liegt kein Gebäude mit ausgewerteter Dachfläche. Den Punkt auf das Dach setzen.', ...fuss };
  const p = f.properties || {}, r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  return { abgedeckt: true, gefunden: true, gilt_fuer: 'ganzes Gebäude', anschrift: (p.address || '').trim() || null, eignung: p.eignung || null,
    eignungsklasse: Number((String(p.eignung || '').match(/Eignung (\d)/) || [])[1]) || null,
    leistung_kwp: r1(p.power), modulflaeche_m2: r1(p.pvarea), module: p.modulecount ?? null, solaratlas: p.calcurl_pv || null, ...fuss };
}
