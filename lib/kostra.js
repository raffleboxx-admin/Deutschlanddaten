import { datei } from './dateien.js';
// Bemessungsregen am Punkt aus KOSTRA-DWD-2020 (Deutscher Wetterdienst, CC BY 4.0).
// Datei public/data/kostra/felder.bin, erzeugt mit tools/kostra/build.py: je Rasterfeld 57 Bytes (Aufbau in meta.json).
export const HINWEIS = 'Statistische Starkniederschlagshöhen des DWD für das Rasterfeld von 5 km Kantenlänge, in dem der Punkt liegt; keine Messung am Ort und keine Vorhersage. Der DWD gibt zu jedem Wert einen Unsicherheitsbereich an (Feld unsicherheit_prozent, ±). Welche Dauerstufe und Wiederkehrzeit für eine Bemessung gilt, legen Regelwerk und Entwässerungsplanung fest. Die Regenspende ist aus der Höhe umgerechnet (Höhe in mm × 166,67 ÷ Dauer in Minuten).';

// nächstgelegene Feldmitte; mehr als 4 km Abstand heißt: außerhalb des Rasters
export function kostraFeld(meta, puffer, lon, lat) {
  const v = new DataView(puffer), n = meta.bytes_je_feld, k = Math.cos(lat * Math.PI / 180); let best = -1, bd = Infinity;
  for (let o = 0; o + n <= v.byteLength; o += n) { const dy = v.getFloat32(o, true) - lat; if (dy > 0.06 || dy < -0.06) continue; const dx = (v.getFloat32(o + 4, true) - lon) * k, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = o; } }
  if (best < 0 || Math.sqrt(bd) * 111.2 > 4) return null;
  const D = meta.dauerstufen_min, T = meta.wiederkehrzeiten_a, stufen = D.map((d, i) => ({ dauer_min: d, werte: T.map((t, j) => { const h = v.getUint16(best + 12 + (i * T.length + j) * 2, true) / 10;
    return { wiederkehrzeit_a: t, hoehe_mm: h, spende_l_s_ha: Math.round(h * 1666.7 / d) / 10, unsicherheit_prozent: v.getUint8(best + 12 + D.length * T.length * 2 + i * T.length + j) }; }) }));
  return { rasterfeld: v.getUint32(best + 8, true), feldmitte: { lat: Math.round(v.getFloat32(best, true) * 1e4) / 1e4, lon: Math.round(v.getFloat32(best + 4, true) * 1e4) / 1e4 }, stufen };
}

export async function bemessungsregenAusAssets(ctx, lon, lat) {
  const hole = (p) => datei(ctx, p);
  const [m, b] = await Promise.all([hole('/data/kostra/meta.json'), hole('/data/kostra/felder.bin')]); if (!m.ok || !b.ok) throw new Error('KOSTRA-Datei fehlt');
  const meta = await m.json(), f = kostraFeld(meta, await b.arrayBuffer(), lon, lat);
  const kopf = { gilt_fuer: 'Rasterfeld 5 km', hinweis: HINWEIS, quelle: meta.quelle, stand: meta.stand, lizenz: meta.lizenz };
  return f ? { vorhanden: true, ...f, ...kopf } : { vorhanden: false, ...kopf };
}
