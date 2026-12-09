// Breitbandatlas, Festnetz im 100-m-Gitter (ETRS89/UTM32): Zelle an einer Koordinate aus den Blockdateien lesen.
import { utm32 } from './bodenrichtwert.js';

/** Werte der 100-m-Zelle. ladeBlock(pfad) liefert ein ArrayBuffer oder null. */
export async function breitbandZelle(meta, lon, lat, ladeBlock) {
  const R = meta.raster, [x, y] = utm32(lon, lat), ex = Math.floor(x / R.zelle_m), ny = Math.floor(y / R.zelle_m), k = meta.felder.length;
  const buf = await ladeBlock(`/data/breitband/b/${Math.floor(ex / R.block)}_${Math.floor(ny / R.block)}.bin`);
  const aus = { zelle: { id: `${R.zelle_m}mN${ny}E${ex}`, seitenlaenge_m: R.zelle_m, epsg: R.epsg }, in_den_daten: false, werte: {} };
  let pos = -1;
  if (buf && buf.byteLength % (2 + k) === 0) {
    const dv = new DataView(buf), n = buf.byteLength / (2 + k), ziel = ((ny % R.block) * R.block) + (ex % R.block);
    let a = 0, b = n - 1;
    while (a <= b) { const m = (a + b) >> 1, v = dv.getUint16(2 * m, true); if (v === ziel) { pos = m; break; } if (v < ziel) a = m + 1; else b = m - 1; }
    if (pos >= 0) { aus.in_den_daten = true; meta.felder.forEach((f, i) => { const v = dv.getUint8(2 * n + pos * k + i); aus.werte[f.id] = { name: f.name, wert: v === 255 ? null : v, einheit: '%' }; }); }
  }
  if (pos < 0) aus.hinweis_zelle = 'Für diese Zelle enthält der Breitbandatlas keine Angabe; dort sind keine Haushalte und kein Gewerbe erfasst.';
  return aus;
}

export async function breitbandAusAssets(ctx, lon, lat) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const m = await hole('/data/breitband/meta.json'); if (!m.ok) throw new Error('Breitbanddaten fehlen');
  const meta = await m.json();
  const z = await breitbandZelle(meta, lon, lat, async (p) => { const r = await hole(p); return r.ok ? r.arrayBuffer() : null; });
  return { gilt_fuer: '100-m-Gitterzelle, in der der Punkt liegt', ...z, hinweis: meta.hinweis, quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
}
