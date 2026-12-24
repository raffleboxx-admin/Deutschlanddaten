// Gemeinden: Punkt -> Gemeinde über die vereinfachten Grenzen (ETRS89/UTM32) und Kennzahlen aus der Regionalstatistik.
import { utm32 } from './bodenrichtwert.js';
import { datei } from './dateien.js';

const imRing = (r, x, y) => { let in_ = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_; } return in_; };
const inGemeinde = (g, x, y) => g.g.some((f) => imRing(f[0], x, y) && !f.slice(1).some((loch) => imRing(loch, x, y)));

/** Gemeinde aus der Liste eines Kreises, in der der Punkt liegt, sonst null. */
export function gemeindeAm(liste, lon, lat) { const [x, y] = utm32(lon, lat); return liste.find((g) => inGemeinde(g, x, y)) || null; }

/** Eintrag ohne Geometrie, Werte mit Name, Einheit und Zeitbezug. */
const LANDNAME = { '01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen', '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', 10: 'Saarland', 11: 'Berlin', 12: 'Brandenburg', 13: 'Mecklenburg-Vorpommern', 14: 'Sachsen', 15: 'Sachsen-Anhalt', 16: 'Thüringen' };
const median = (w) => { const s = [...w].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2); };
/** Vergleich zu einem Hebesatz: Median der Gemeinden im Kreis (aus der Kreisdatei, ab drei Gemeinden), im Land und in Deutschland (meta.vergleich, tools/gemeinden/vergleich.py). */
export function hebesatzVergleich(id, g, meta, kreisListe) {
  const v = meta.vergleich && meta.vergleich[id]; if (!v || g.werte[id] == null) return null;
  const kw = (kreisListe || []).map((x) => x.werte[id]).filter((x) => x != null), l = v.land && v.land[g.ags.slice(0, 2)];
  return { kreis: kw.length >= 3 ? { median: median(kw), gemeinden: kw.length } : null, land: l ? { name: LANDNAME[g.ags.slice(0, 2)], ...l } : null, deutschland: v.deutschland, hinweis: meta.vergleich.hinweis };
}
export function aufbereiten(g, meta, kreisListe) {
  const werte = {}; for (const f of meta.felder) { werte[f.id] = { name: f.name, wert: g.werte[f.id] ?? null, einheit: f.einheit, zeit: f.zeit, tabelle: f.tabelle }; if (/^hebesatz_/.test(f.id)) { const v = hebesatzVergleich(f.id, g, meta, kreisListe); if (v) werte[f.id].vergleich = v; } }
  const e = g.werte.einwohner, fl = g.werte.flaeche;
  werte.einwohner_je_km2 = { name: 'Einwohner je km²', wert: e != null && fl ? Math.round(e / fl) : null, einheit: 'Personen je km²', zeit: (meta.felder.find((f) => f.id === 'einwohner') || {}).zeit, berechnet: true };
  return { ags: g.ags, name: g.name, bezeichnung: g.bezeichnung, kreis: g.ags.slice(0, 5), werte };
}
export const zeile = (g) => ({ ags: g.ags, name: g.name, bezeichnung: g.bezeichnung, ...g.werte, einwohner_je_km2: g.werte.einwohner != null && g.werte.flaeche ? Math.round(g.werte.einwohner / g.werte.flaeche) : null });

const fuss = (meta) => ({ hinweis: meta.hinweis, quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand, abgerufen: meta.abruf });
const lade = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };

/** Gemeinde am Punkt; kreis = fünfstelliger Kreisschlüssel des Punkts. */
export async function gemeindeAusAssets(ctx, lon, lat, kreis) {
  const meta = await lade(ctx, '/data/gemeinden/meta.json'); if (!meta) throw new Error('Gemeindedaten fehlen');
  // zuerst die Datei des Kreises, dann die Nachbarn, deren Rechteck den Punkt enthält: die Kreisgrenzen der Seite sind gröber und älter als die Gemeindegrenzen
  const [x, y] = utm32(lon, lat), kand = [kreis, ...Object.keys(meta.rahmen).filter((k) => k !== kreis && x >= meta.rahmen[k][0] && x <= meta.rahmen[k][2] && y >= meta.rahmen[k][1] && y <= meta.rahmen[k][3])].filter((k) => meta.rahmen[k]);
  let g = null, liste = null; for (const k of kand) { const d = await lade(ctx, `/data/gemeinden/${k}.json`); g = d && gemeindeAm(d.gemeinden, lon, lat); if (g) { liste = d.gemeinden; break; } }
  if (!g) return { gilt_fuer: 'ganze Gemeinde', gefunden: false, hinweis_punkt: 'Für diesen Punkt wurde keine Gemeinde gefunden; er liegt in einem gemeindefreien Gebiet, auf Wasser oder dicht an einer Kreisgrenze.', ...fuss(meta) };
  return { gilt_fuer: 'ganze Gemeinde', gefunden: true, ...aufbereiten(g, meta, liste), ...fuss(meta) };
}
/** Kreisschlüssel für ein Städte-Register: die Kreisgrenzen der Seite sind vereinfacht und ordnen Randlagen einer Stadt dem Nachbarkreis zu.
 *  Steht ags nicht im Register, wird für jede Stadt des Registers, deren Rahmen den Punkt enthält, die genaue Gemeindegrenze geprüft. */
export async function kreisFuerRegister(ctx, lon, lat, ags, register) {
  if (!ags || register[ags]) return ags;
  const meta = await lade(ctx, '/data/gemeinden/meta.json'); if (!meta) return ags;
  const [x, y] = utm32(lon, lat);
  for (const k of Object.keys(register).filter((k) => k.length === 5 && meta.rahmen[k])) { const r = meta.rahmen[k]; if (x < r[0] || x > r[2] || y < r[1] || y > r[3]) continue;
    const d = await lade(ctx, `/data/gemeinden/${k}.json`); if (d && gemeindeAm(d.gemeinden, lon, lat)) return k; }
  // Einträge je Gemeinde (achtstelliger Schlüssel): Gemeinde am Punkt bestimmen, wenn das Register für diesen Kreis welche hat
  const kreise = [...new Set(Object.keys(register).filter((k) => k.length === 8).map((k) => k.slice(0, 5)))].filter((k) => meta.rahmen[k]);
  for (const k of kreise) { const r = meta.rahmen[k]; if (x < r[0] || x > r[2] || y < r[1] || y > r[3]) continue;
    const d = await lade(ctx, `/data/gemeinden/${k}.json`), g = d && gemeindeAm(d.gemeinden, lon, lat); if (g && register[g.ags]) return g.ags; }
  return ags;
}
export async function gemeindeNachAgs(ctx, ags) {
  const meta = await lade(ctx, '/data/gemeinden/meta.json'); if (!meta) throw new Error('Gemeindedaten fehlen');
  const d = meta.kreise.includes(ags.slice(0, 5)) ? await lade(ctx, `/data/gemeinden/${ags.slice(0, 5)}.json`) : null, g = d && d.gemeinden.find((x) => x.ags === ags);
  return g ? { gilt_fuer: 'ganze Gemeinde', gefunden: true, ...aufbereiten(g, meta, d.gemeinden), ...fuss(meta) } : null;
}
export async function gemeindenImKreis(ctx, kreis) {
  const meta = await lade(ctx, '/data/gemeinden/meta.json'); if (!meta) throw new Error('Gemeindedaten fehlen');
  if (!meta.kreise.includes(kreis)) return null;
  const d = await lade(ctx, `/data/gemeinden/${kreis}.json`);
  return { meta, zeilen: d.gemeinden.map(zeile) };
}
