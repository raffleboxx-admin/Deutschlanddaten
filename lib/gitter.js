// Zensus-Gitter 1 km: Umrechnung WGS84 -> ETRS89-LAEA (EPSG:3035) und Lesen einer Zelle aus den Blockdateien.
const A = 6378137, E2 = 0.00669438002290, E = Math.sqrt(E2), RAD = Math.PI / 180;
const q = (s) => (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - E * s) / (1 + E * s)) / (2 * E));
const QP = q(1), RQ = A * Math.sqrt(QP / 2), S0 = Math.sin(52 * RAD), B0 = Math.asin(q(S0) / QP);
const D = (A * Math.cos(52 * RAD)) / Math.sqrt(1 - E2 * S0 * S0) / (RQ * Math.cos(B0));

/** Länge und Breite (Grad) -> [Ostwert, Nordwert] in Metern, EPSG:3035. */
export function laea(lon, lat) {
  const b = Math.asin(q(Math.sin(lat * RAD)) / QP), dl = (lon - 10) * RAD;
  const k = RQ * Math.sqrt(2 / (1 + Math.sin(B0) * Math.sin(b) + Math.cos(B0) * Math.cos(b) * Math.cos(dl)));
  return [4321000 + k * D * Math.cos(b) * Math.sin(dl), 3210000 + (k / D) * (Math.cos(B0) * Math.sin(b) - Math.sin(B0) * Math.cos(b) * Math.cos(dl))];
}

/** Werte der 1-km-Zelle an einer Koordinate. ladeBlock(pfad) liefert ein ArrayBuffer oder null. */
export async function zelle(meta, lon, lat, ladeBlock) {
  const R = meta.raster, [x, y] = laea(lon, lat), cx = Math.floor((x - R.x0) / R.zelle_m), cy = Math.floor((y - R.y0) / R.zelle_m);
  const ost = R.x0 + cx * R.zelle_m, nord = R.y0 + cy * R.zelle_m;
  const aus = { zelle: { id: `CRS3035RES${R.zelle_m}mN${nord}E${ost}`, seitenlaenge_m: R.zelle_m, mittelpunkt_epsg3035: [ost + R.zelle_m / 2, nord + R.zelle_m / 2] }, werte: {} };
  let buf = null;
  if (cx >= 0 && cy >= 0 && cx < R.spalten && cy < R.zeilen) buf = await ladeBlock(`/data/gitter/b/${Math.floor(cx / R.block)}_${Math.floor(cy / R.block)}.bin`);
  const dv = buf && new DataView(buf), n = R.block * R.block, pos = (cy % R.block) * R.block + (cx % R.block);
  meta.felder.forEach((f, i) => {
    const code = dv ? dv.getUint16(2 * (i * n + pos), true) : 0;
    aus.werte[f.id] = code === 0 ? { name: f.name, wert: null, einheit: f.einheit, hinweis: 'Für diese Zelle ist kein Wert veröffentlicht.' }
      : { name: f.name, wert: ((code & 0x7fff) - 1) / f.faktor, einheit: f.einheit, ...(code & 0x8000 ? { eingeschraenkt: true, hinweis: 'Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.' } : {}) };
  });
  return aus;
}

/** Wie zelle(), liest über die Asset-Bindung einer Pages Function und ergänzt Quelle, Stand und Lizenz. */
export async function zelleAusAssets(ctx, lon, lat) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const m = await hole('/data/gitter/meta.json'); if (!m.ok) throw new Error('Gitterdaten fehlen');
  const meta = await m.json();
  const z = await zelle(meta, lon, lat, async (p) => { const r = await hole(p); return r.ok ? r.arrayBuffer() : null; });
  return { ...z, erklaerung: Object.fromEntries(meta.felder.map((f) => [f.id, f.text])), quelle: meta.quelle, stand: meta.stand, lizenz: meta.lizenz, hinweis: meta.hinweis };
}
