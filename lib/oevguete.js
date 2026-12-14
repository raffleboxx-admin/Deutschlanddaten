// ÖPNV-Güteklasse am Punkt (bisher nur Baden-Württemberg), aus tools/oevguete/build.py: Raster von rund 58 m × 56 m,
// Kacheln von 0,1 Grad, lauflängenkodiert (je Lauf 1 Byte Klasse, 2 Byte Länge).
import { datei, kreiseGeo } from './dateien.js';
import { kreisAt } from './core.js';

const TEXT = { A: 'sehr gute Anbindung', B: 'sehr gute bis gute Anbindung', C: 'gute Anbindung', D: 'gute bis mittlere Anbindung', E: 'mittlere Anbindung',
  F: 'mittlere bis einfache Anbindung', G: 'einfache Anbindung', H: 'einfache bis schwache Anbindung', I: 'schwache Anbindung' };
const HINWEIS = 'Die Güteklasse verbindet die Kategorie der nächsten Haltestellen (Verkehrsmittel und Zahl der Abfahrten, I bis VII) mit der Entfernung zu ihnen; A ist die beste, I die schwächste Klasse. Methode nach dem ÖPNV-Report Baden-Württemberg 2024. Das Land weist darauf hin, dass die Klasse immer zusammen mit Lage und Siedlungsstruktur zu bewerten ist. Auf rund 60 m gerastert; am Rand einer Fläche kann der Nachbarwert gelten.';

/** Wert der Zelle aus einer lauflängenkodierten Kachel (0 = keine Klasse). */
export function zelleAusLaeufen(buf, pos) {
  const dv = new DataView(buf); let p = 0;
  for (let o = 0; o + 3 <= buf.byteLength; o += 3) { p += dv.getUint16(o + 1, true); if (pos < p) return dv.getUint8(o); }
  return 0;
}

export async function gueteklasseAm(ctx, lon, lat) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis || kreis.slice(0, 2) !== '08') return { abgedeckt: false, grund: 'ÖPNV-Güteklassen gibt es bisher nur für Baden-Württemberg.' };
  const m = await datei(ctx, '/data/oevguete/meta.json'); if (!m.ok) throw new Error('Güteklassen fehlen');
  const meta = await m.json(), K = meta.kante_grad;
  const ix = Math.floor((lon - meta.x0) / K), iy = Math.floor((lat - meta.y0) / K), bx = meta.x0 + ix * K, by = meta.y0 + iy * K;
  const col = Math.min(meta.spalten - 1, Math.floor(((lon - bx) / K) * meta.spalten)), row = Math.min(meta.zeilen - 1, Math.floor(((by + K - lat) / K) * meta.zeilen));
  const r = await datei(ctx, `/data/oevguete/t/${ix}_${iy}.bin`), code = r.ok ? zelleAusLaeufen(await r.arrayBuffer(), row * meta.spalten + col) : 0;
  const k = code ? meta.klassen[code - 1] : null, fuss = { hinweis: HINWEIS, quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
  if (!k) return { abgedeckt: true, klasse: null, text: 'keine Güteklasse: weiter von Haltestellen entfernt, als die Methode berücksichtigt', ...fuss };
  if (k === 'VII') return { abgedeckt: true, klasse: null, text: 'keine Güteklasse; im Umkreis von 1.260 m einer Haltestelle der Kategorie VII (seltene Bedienung)', ...fuss };
  return { abgedeckt: true, klasse: k, text: TEXT[k], ...fuss };
}
