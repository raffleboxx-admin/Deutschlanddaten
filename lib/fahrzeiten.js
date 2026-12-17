// Pkw-Fahrzeiten der Gemeinde am Punkt aus dem Deutschlandatlas (Hausarzt, Apotheke, Notaufnahme, Supermarkt, Schulen, Bäder, Ladesäulen,
// Polizei, Luftrettung), mit Kreis- und Deutschlandmittel (eigene Berechnung, nach Einwohnern gewichtet).
// Daten: public/data/fahrzeiten/ (meta.json, je Kreis eine Datei, gebündelt), erzeugt mit tools/fahrzeiten/build.py.
import { kreisAt } from './core.js';
import { datei, kreiseGeo } from './dateien.js';
import { gemeindeAusAssets } from './gemeinde.js';

const json_ = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };

/** Werte einer Gemeinde mit Kreis- und Deutschlandmittel, in der Reihenfolge der Kennzahlen aus meta.werte. */
export function zeilen(meta, kreisDatei, ags) {
  const g = kreisDatei && kreisDatei.gemeinden[ags];
  return meta.werte.map((w, i) => ({
    id: w.id, ziel: w.ziel, minuten: g ? g[i] : null, kreis_minuten: kreisDatei ? kreisDatei.kreis[i] : null, deutschland_minuten: meta.deutschland[i],
    jahr: w.jahr, gebietsstand: w.gebietsstand, beschreibung: w.beschreibung,
  }));
}

export async function fahrzeitenAm(ctx, lon, lat) {
  const meta = await json_(ctx, '/data/fahrzeiten/meta.json'); if (!meta) throw new Error('Fahrzeiten fehlen');
  const fuss = { quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, abgerufen: meta.abruf, hinweis: meta.hinweis };
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis) return { gefunden: false, grund: 'Der Punkt liegt nicht in Deutschland.', ...fuss };
  const g = await gemeindeAusAssets(ctx, lon, lat, kreis);
  if (!g.gefunden) return { gefunden: false, grund: g.hinweis_punkt, ...fuss };
  const kd = await json_(ctx, '/data/fahrzeiten/' + g.ags.slice(0, 5) + '.json');
  const werte = zeilen(meta, kd, g.ags);
  if (werte.every((w) => w.minuten == null)) return { gefunden: false, gemeinde: g.name, ags: g.ags, grund: 'Für diese Gemeinde nennt der Deutschlandatlas keine Fahrzeiten.', ...fuss };
  return { gefunden: true, gemeinde: g.name, ags: g.ags, gilt_fuer: 'ganze Gemeinde, Mittel über ihre Wohnorte; nicht die einzelne Adresse', werte, ...fuss };
}
