// Überflutungstiefen am Punkt aus den Hochwassergefahrenkarten der Länder (HWRM-RL, 3. Zyklus), gesammelt von der BfG.
// Raster 20 m in EPSG:3035, je Block von 20 km eine Datei public/data/ueberflutung/b/<bx>_<by>.bin (tools/ueberflutung/build.py).
import { laea } from './gitter.js';
import { datei } from './dateien.js';

const N = 1000, SZENARIEN = [['haeufig', 'Hochwasser mit hoher Wahrscheinlichkeit (häufig, je nach Land etwa HQ10 bis HQ20)'], ['hq100', 'Hochwasser mit mittlerer Wahrscheinlichkeit (HQ100)'], ['selten', 'Hochwasser mit niedriger Wahrscheinlichkeit (Extremhochwasser)']];
const TIEFE = { 1: 'bis 0,5 m', 2: '0,5 bis 1 m', 3: '1 bis 2 m', 4: '2 bis 4 m', 5: 'über 4 m', 6: '0,5 bis 2 m', 7: 'über 2 m' };
const GEBIET = { 1: 'Überflutungsgebiet', 2: 'nachrichtliches Überflutungsgebiet', 3: 'hochwassergeschütztes Gebiet (überflutet nur bei Versagen oder Überströmen des Schutzes)' };
export const HINWEIS = 'Wassertiefen aus den Hochwassergefahrenkarten der Länder nach der Hochwasserrisikomanagement-Richtlinie, gesammelt von der Bundesanstalt für Gewässerkunde, hier im Raster von 20 m. Die Karten haben meist den Maßstab 1:25.000 und eignen sich laut BfG nicht für flurstücksgenaue Auswertungen. Kartiert sind nur Gewässer mit signifikantem Hochwasserrisiko; Starkregen ist nicht enthalten. Kein Eintrag heißt nicht, dass der Ort nicht überflutet werden kann. Verbindlich sind die Karten des Landes und festgesetzte Überschwemmungsgebiete.';

/** Klassen der drei Szenarien in der Zelle; puffer ist der Inhalt der Blockdatei. */
export function klassenAusBlock(puffer, zeile, spalte) {
  const v = new DataView(puffer), aus = [0, 0, 0]; let o = 0;
  for (let s = 0; s < 3; s++) for (let z = 0; z < N; z++) {
    if (o + 2 > v.byteLength) throw new Error('Blockdatei zu kurz');
    const n = v.getUint16(o, true); o += 2;
    if (z === zeile) for (let i = 0; i < n; i++) { const a = v.getUint16(o + i * 5, true), l = v.getUint16(o + i * 5 + 2, true); if (spalte >= a && spalte < a + l) { aus[s] = v.getUint8(o + i * 5 + 4); break; } }
    o += n * 5;
  }
  return aus;
}

export function deuten(k) {
  if (!k) return null; const t = TIEFE[k % 10], g = GEBIET[Math.floor(k / 10)];
  return t ? { tiefe: t, gebiet: g || null, klasse: k } : null;
}

export async function ueberflutungAusAssets(ctx, lon, lat) {
  const hole = (p) => datei(ctx, p);
  const m = await hole('/data/ueberflutung/meta.json'); if (!m.ok) throw new Error('Datei der Überflutungstiefen fehlt'); const meta = await m.json();
  const [x, y] = laea(lon, lat), B = meta.block_m, Z = meta.zelle_m, bx = Math.floor(x / B), by = Math.floor(y / B);
  const kopf = { gilt_fuer: `Rasterzelle ${Z} m`, hinweis: HINWEIS, quelle: meta.quelle, stand: meta.stand || meta.abruf, abgerufen: meta.abruf, lizenz: meta.lizenz };
  const r = await hole(`/data/ueberflutung/b/${bx}_${by}.bin`);
  // ohne Blockdatei liegt im Block von 20 km keine kartierte Fläche; Pages liefert dann die Startseite oder 404
  const ist = r.ok && !/text\/html/.test(r.headers.get('content-type') || '');
  const k = ist ? klassenAusBlock(await r.arrayBuffer(), N - 1 - Math.floor((y - by * B) / Z), Math.floor((x - bx * B) / Z)) : [0, 0, 0];
  const szenarien = SZENARIEN.map(([id, name], i) => ({ id, name, ...(deuten(k[i]) || { tiefe: null, gebiet: null, klasse: null }) }));
  return { betroffen: k.some(Boolean), szenarien, ...kopf };
}
