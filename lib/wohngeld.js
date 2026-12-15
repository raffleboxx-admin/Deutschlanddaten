// Wohngeld-Mietenstufe am Punkt: Gemeinde über die Gemeindegrenzen, Stufe aus der Anlage zur Wohngeldverordnung (geltend seit 2023)
// und aus dem Entwurf der neuen Anlage ab 2027 (BR-Drs. 474/26). Daten: public/data/mietenstufen.json (tools/wohngeld/build.py).
import { kreisAt } from './core.js';
import { datei, kreiseGeo } from './dateien.js';
import { gemeindeAusAssets } from './gemeinde.js';

const ROEMISCH = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Stufe für Gemeindeschlüssel aus einem Jahrgang der Tabelle: eigene Zeile der Gemeinde, sonst die ihres Kreises; Berlin und Hamburg als Ganzes. */
export function stufeFuer(tab, ags) {
  if (!tab || !ags) return null;
  const g = tab.gemeinden[ags]; if (g) return { stufe: ROEMISCH[g], zahl: g, gilt_fuer: 'Gemeinde (einzeln genannt)' };
  const k = tab.kreise[ags.slice(0, 5)]; if (k) return { stufe: ROEMISCH[k], zahl: k, gilt_fuer: 'Kreis (Gemeinde nicht einzeln genannt)' };
  return null;
}

export async function mietenstufeAm(ctx, lon, lat) {
  const r = await datei(ctx, '/data/mietenstufen.json'); if (!r.ok) throw new Error('Mietenstufen fehlen');
  const d = await r.json(), fuss = { quelle: d.quelle, quelle_url: d.quelle_url, quelle_url_2027: d.quelle_url_2027, lizenz: d.lizenz, stand: d.stand, abgerufen: d.abruf, hinweis: d.hinweis };
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis) return { gefunden: false, grund: 'Der Punkt liegt nicht in Deutschland.', ...fuss };
  const g = await gemeindeAusAssets(ctx, lon, lat, kreis);
  if (!g.gefunden) return { gefunden: false, grund: g.hinweis_punkt, ...fuss };
  const jetzt = stufeFuer(d.stufen['2023'], g.ags), neu = stufeFuer(d.stufen['2027'], g.ags);
  if (!jetzt) return { gefunden: false, gemeinde: g.name, ags: g.ags, grund: 'Für diese Gemeinde ließ sich keine Mietenstufe zuordnen.', ...fuss };
  const aenderung = neu ? (neu.zahl > jetzt.zahl ? 'höher' : neu.zahl < jetzt.zahl ? 'niedriger' : 'gleich') : null;
  return {
    gefunden: true, gemeinde: g.name, ags: g.ags,
    mietenstufe: { ...jetzt, gilt: 'seit 1. Januar 2023 (Anlage zu § 1 Abs. 3 WoGV)' },
    mietenstufe_2027: neu ? { ...neu, gilt: 'ab 1. Januar 2027 laut Entwurf der Bundesregierung (BR-Drs. 474/26), noch nicht verkündet', aenderung } : null,
    ...fuss,
  };
}
