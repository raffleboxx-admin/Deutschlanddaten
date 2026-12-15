// Grün am Punkt: nächste Grünfläche und nächster Wald ab 1 ha und Anteil Grün im Umkreis, aus dem 100-m-Raster
// von tools/gruen/build.py (OpenStreetMap, ODbL). Dazu die Hitze im Mittel 1991–2020 (DWD, lib/klima.js) und der Vergleich
// mit Deutschland aus public/data/gruen/vergleich.json (tools/gruen/vergleich.py).
import { datei } from './dateien.js';
import { laea } from './gitter.js';
import { klimaAm } from './klima.js';
import { stadtklimaAm, ABGEDECKT } from './stadtklima.js';

export const SUCHE_M = 1000, UMKREIS_M = 500, WHO_M = 300;
export const WHO = { abstand_m: WHO_M, flaeche_m2: 10000, quelle: 'WHO Regional Office for Europe: Urban green spaces – a brief for action (2017)',
  text: 'Grünfläche ab 1 ha in höchstens 300 m Luftlinie von der Wohnung' };

/** Rechnet aus Blöcken (Funktion block(bx, by) -> Uint8Array oder null) die Werte um Punkt x/y (EPSG:3035). */
export async function gruenUm(R, x, y, block) {
  const cx = Math.floor((x - R.x0) / R.zelle_m), cy = Math.floor((y - R.y0) / R.zelle_m), r = Math.ceil(SUCHE_M / R.zelle_m) + 1, B = R.block, ebene = (B * B) / 8;
  const noetig = new Set();
  for (let by = Math.floor((cy - r) / B); by <= Math.floor((cy + r) / B); by++) for (let bx = Math.floor((cx - r) / B); bx <= Math.floor((cx + r) / B); bx++) noetig.add(bx + '_' + by);
  const bl = new Map(await Promise.all([...noetig].map(async (k) => { const [bx, by] = k.split('_').map(Number); return [k, await block(bx, by)]; })));
  const bit = (e, ix, iy) => { const b = bl.get(Math.floor(ix / B) + '_' + Math.floor(iy / B)); if (!b) return 0; const p = (iy % B) * B + (ix % B); return (b[e * ebene + (p >> 3)] >> (p & 7)) & 1; };
  const naechst = [Infinity, Infinity]; let um = 0, gr = 0, wa = 0;
  for (let iy = cy - r; iy <= cy + r; iy++) for (let ix = cx - r; ix <= cx + r; ix++) {
    if (ix < 0 || iy < 0) continue;
    const mx = R.x0 + (ix + 0.5) * R.zelle_m, my = R.y0 + (iy + 0.5) * R.zelle_m, d = Math.hypot(mx - x, my - y);
    const g = bit(0, ix, iy), w = bit(1, ix, iy);
    if (g && d < naechst[0]) naechst[0] = d;
    if (w && d < naechst[1]) naechst[1] = d;
    if (d <= UMKREIS_M) { um++; if (g) gr++; else if (w) wa++; }
  }
  // Abstand zum Rand der Fläche: Abstand zur Zellmitte minus halbe Zelle, auf 50 m gerundet
  const rand = (d) => (d - R.zelle_m / 2 > SUCHE_M ? null : Math.max(0, Math.round((d - R.zelle_m / 2) / 50) * 50));
  const hier = [bit(0, cx, cy), bit(1, cx, cy)];
  return { gruenflaeche_m: hier[0] ? 0 : rand(naechst[0]), wald_m: hier[1] ? 0 : rand(naechst[1]), anteil_gruen_prozent: um ? Math.round((100 * gr) / um) : null,
    anteil_wald_prozent: um ? Math.round((100 * wa) / um) : null, gesucht_bis_m: SUCHE_M };
}

export async function gruenAm(ctx, lon, lat) {
  const m = await datei(ctx, '/data/gruen/meta.json'); if (!m.ok) throw new Error('Grünflächen fehlen');
  const meta = await m.json(), [x, y] = laea(lon, lat);
  const g = await gruenUm(meta.raster, x, y, async (bx, by) => { const r = await datei(ctx, `/data/gruen/b/${bx}_${by}.bin`); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; });
  const naechste = [g.gruenflaeche_m, g.wald_m].filter((v) => v != null);
  const who = naechste.length ? Math.min(...naechste) <= WHO_M : false;
  return { ...g, who_empfehlung_erfuellt: who, who: WHO, quelle: meta.quelle, lizenz: meta.lizenz, stand: meta.stand, hinweis: meta.hinweis,
    gilt_fuer: 'Raster 100 m, Luftlinie zum Rand der Fläche auf 50 m gerundet; Anteil im Umkreis von ' + UMKREIS_M + ' m' };
}

export async function hitzeUndGruen(ctx, lon, lat) {
  const [g, k, v, s] = await Promise.allSettled([gruenAm(ctx, lon, lat), klimaAm(ctx, lon, lat), datei(ctx, '/data/gruen/vergleich.json').then((r) => (r.ok ? r.json() : null)), stadtklimaAm(lon, lat)]);
  const kv = k.status === 'fulfilled' ? k.value : null, w = kv && kv.werte, wert = (id) => (w && w[id] ? w[id].wert : null), V = v.status === 'fulfilled' ? v.value : null;
  return {
    gruen: g.status === 'fulfilled' ? g.value : { fehler: 'Grünflächen gerade nicht verfügbar.' },
    hitze: kv ? { zeitraum: kv.zeitraum, gilt_fuer: kv.gilt_fuer, heisse_tage: wert('heisse_tage'), sommertage: wert('sommertage'), temperatur_juli: wert('temperatur_juli'),
      quelle: kv.quelle, lizenz: kv.lizenz, stand: kv.stand, hinweis: 'Heiße Tage: Höchstwert ab 30 °C, Sommertage: ab 25 °C; Mittel der Jahre 1991–2020 im 1-km-Raster, aus Messungen interpoliert. Die Wärme in dicht bebauten Straßen (Wärmeinsel) ist darin nur teilweise enthalten.' }
      : { fehler: 'Klimawerte gerade nicht verfügbar.' },
    stadtklima: s.status === 'fulfilled' && s.value ? s.value : { fehlt: 'Für diesen Ort ist keine Klimaanalyse angebunden; bisher ' + ABGEDECKT.join(', ') + '.' },
    deutschland: V ? V.deutschland : null, ...(V ? { vergleich_hinweis: V.hinweis } : {}),
  };
}
