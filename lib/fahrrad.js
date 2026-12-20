// Fahrraddiebstähle in Berlin am Punkt (v1/fahrraddiebstahl): Planungsraum (LOR 2021) und die angezeigten Taten der letzten 365 Tage,
// mit Berliner Mittel je Planungsraum und je km². Daten: public/data/fahrrad_berlin/ (meta.json mit Verzeichnis, b/<bezirk>.json mit
// Grenzen und Werten) aus tools/fahrraddiebstahl/build.py; je Abfrage nur das Verzeichnis und ein oder zwei Bezirksdateien.
import { datei } from './dateien.js';
import { inPolygon } from './core.js';

const BERLIN = [13.08, 52.33, 13.77, 52.68];
const FUSS = { quelle: 'Polizei Berlin, Fahrraddiebstahl in Berlin (angezeigte Taten)', lizenz: 'CC BY (ohne Versionsangabe)' };
const json_ = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };
export const HINWEIS = 'Angezeigte Fahrraddiebstähle laut Polizei Berlin, zugeordnet nach dem Planungsraum des Tatorts. Nicht angezeigte Taten fehlen; Planungsräume mit Bahnhöfen, Hochschulen oder Einkaufsstraßen haben viele abgestellte Räder und deshalb mehr Taten. Die Zahl sagt nichts über die Menschen, die dort wohnen.';

export async function fahrradAm(ctx, lon, lat) {
  if (lon < BERLIN[0] || lon > BERLIN[2] || lat < BERLIN[1] || lat > BERLIN[3]) return { gefunden: false, grund: 'Offene Daten zu Fahrraddiebstählen je Gebiet gibt es bislang nur für Berlin.', ...FUSS };
  const m = await json_(ctx, '/data/fahrrad_berlin/meta.json'); if (!m) throw new Error('Daten fehlen');
  const kand = m.index.filter(([, w, s, o, n]) => lon >= w && lon <= o && lat >= s && lat <= n);
  let f = null;
  for (const bez of [...new Set(kand.map((k) => k[0].slice(0, 2)))]) {
    const g = await json_(ctx, '/data/fahrrad_berlin/b/' + bez + '.json'); if (!g) continue;
    f = g.features.find((x) => kand.some((k) => k[0] === x.properties.id) && (x.geometry.type === 'Polygon' ? [x.geometry.coordinates] : x.geometry.coordinates).some((p) => inPolygon(p, lon, lat)));
    if (f) break;
  }
  if (!f) return { gefunden: false, grund: 'Der Punkt liegt in keinem Berliner Planungsraum.', ...FUSS };
  const p = f.properties, w = p.werte || { faelle: 0, versuche: 0, je_km2: 0, tageszeit: null, arten: {}, schaden_median_eur: null }, B = m.berlin;
  return { gefunden: true, planungsraum: { id: p.id, name: p.name, bezirksregion: p.bezirksregion, bezirk: p.bezirk, flaeche_km2: p.flaeche_km2 }, zeitraum: B.zeitraum, ...w,
    berlin: { faelle: B.faelle, mittel_je_planungsraum: B.mittel_je_planungsraum, median_je_planungsraum: B.median_je_planungsraum, je_km2: B.je_km2, schaden_median_eur: B.schaden_median_eur },
    stand: B.stand, hinweis: HINWEIS, quelle: B.quelle + '; Planungsräume: ' + B.grenzen_quelle, lizenz: B.lizenz + '; Planungsräume ' + B.grenzen_lizenz };
}
