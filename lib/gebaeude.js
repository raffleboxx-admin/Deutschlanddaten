// Zensus 2022: Gebäude mit Wohnraum im 100-m-Gitter (Heizungsart, Energieträger, Baujahr, Gebäudetyp). Aufbau in tools/gitter/gebaeude100.py.
// Antwort für die Zelle am Punkt und für die Umgebung aus 3 x 3 Zellen (300 m x 300 m), die weniger vom Zufall einzelner Häuser abhängt.
import { laea } from './gitter.js';
import { datei } from './dateien.js';

/** Entpackt einen gzip-Block. */
export async function entpacken(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }

/** Block lesen: Map Zellnummer -> Map Spalte -> Anzahl. */
export function blockLesen(buf) {
  const dv = new DataView(buf), zellen = new Map(); let p = 0;
  while (p + 3 <= buf.byteLength) {
    const nr = dv.getUint16(p, true), n = dv.getUint8(p + 2), e = new Map(); p += 3;
    for (let i = 0; i < n; i++) { const s = dv.getUint8(p), v = dv.getUint8(p + 1); p += 2; if (v === 255) { e.set(s, dv.getUint16(p, true)); p += 2; } else e.set(s, v); }
    zellen.set(nr, e);
  }
  return zellen;
}

/** Zählungen je Tabelle: Gebäude insgesamt, Summe der Merkmale und die Verteilung (nur Merkmale mit Gebäuden, größte zuerst; Anteil an der Summe der Merkmale). */
export function tabellen(meta, summe) {
  const aus = {};
  for (const t of meta.tabellen) {
    // Anteil an der Summe der Merkmale, nicht an „insgesamt“: Jede Zahl ist für sich leicht verändert, die Merkmale ergäben sonst mehr oder weniger als 100 %
    const sp = meta.spalten.filter((s) => s.tabelle === t.id), ges = sp.find((s) => s.insgesamt), g = summe.get(ges.nr) || 0;
    const teile = sp.filter((s) => !s.insgesamt && summe.get(s.nr)), n = teile.reduce((a, s) => a + summe.get(s.nr), 0);
    const verteilung = teile.map((s) => ({ merkmal: s.merkmal, name: s.name, gebaeude: summe.get(s.nr), anteil_prozent: Math.round((summe.get(s.nr) / n) * 1000) / 10 })).sort((a, b) => b.gebaeude - a.gebaeude);
    aus[t.id] = { name: t.name, gebaeude: g, summe_merkmale: n, verteilung };
  }
  return aus;
}

/** Zelle und 3 x 3-Umgebung am Punkt. ladeBlock(pfad) -> ArrayBuffer (gzip) oder null. */
export async function gebaeudeAm(meta, lon, lat, ladeBlock) {
  const R = meta.raster, [x, y] = laea(lon, lat), cx = Math.floor((x - R.x0) / R.zelle_m), cy = Math.floor((y - R.y0) / R.zelle_m);
  const bloecke = new Map(), block = async (bx, by) => { const k = bx + '_' + by; if (!bloecke.has(k)) { const b = bx >= 0 && by >= 0 ? await ladeBlock(`/data/gebaeude100/b/${k}.bin`) : null; bloecke.set(k, b ? blockLesen(await entpacken(b)) : new Map()); } return bloecke.get(k); };
  const zelleBei = async (zx, zy) => (await block(Math.floor(zx / R.block), Math.floor(zy / R.block))).get((zy % R.block) * R.block + (zx % R.block)) || null;
  const mitte = await zelleBei(cx, cy), summe = new Map(); let mitDaten = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const z = await zelleBei(cx + dx, cy + dy); if (!z) continue; mitDaten++; for (const [s, v] of z) summe.set(s, (summe.get(s) || 0) + v); }
  const ost = R.x0 + cx * R.zelle_m, nord = R.y0 + cy * R.zelle_m;
  return {
    zelle: { id: `CRS3035RES${R.zelle_m}mN${nord}E${ost}`, seitenlaenge_m: R.zelle_m, in_den_daten: !!mitte, ...(mitte ? { werte: tabellen(meta, mitte) } : { hinweis: 'Für diese Zelle ist nichts veröffentlicht: Dort steht kein Gebäude mit Wohnraum, oder die Werte sind geheim gehalten.' }) },
    umgebung: { gilt_fuer: '3 x 3 Zellen um den Punkt (300 m x 300 m)', zellen_mit_gebaeuden: mitDaten, ...(mitDaten ? { werte: tabellen(meta, summe) } : {}) },
  };
}

export async function gebaeudeAusAssets(ctx, lon, lat) {
  const m = await datei(ctx, '/data/gebaeude100/meta.json'); if (!m.ok) throw new Error('Gebäudedaten fehlen');
  const meta = await m.json();
  const z = await gebaeudeAm(meta, lon, lat, async (p) => { const r = await datei(ctx, p); return r.ok ? r.arrayBuffer() : null; });
  return { ...z, quelle: meta.quelle, stand: meta.stand, lizenz: meta.lizenz, hinweis: meta.hinweis };
}
