import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Öffentliche Ladesäulen im Umkreis aus public/data/laden/ (tools/ladesaeulen/build.py, Ladesäulenregister der Bundesnetzagentur, CC BY 4.0)
export const RADIUS_STANDARD_M = 1000, RADIUS_MAX_M = 5000, WEIT_M = 25000, SCHNELL_KW = 150;

export async function ladenAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => datei(ctx, p);
  const mr = await hole('/data/laden/meta.json'); if (!mr.ok) throw new Error('Ladesäulendaten nicht gefunden');
  const m = await mr.json(), { kx, ky } = massstab(lat);
  const alle = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/laden/b/', m, lon, lat, WEIT_M)) {
    for (const e of daten) {
      const x = bx + e[0] / 1e5, y = by + e[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky); if (d > WEIT_M) continue;
      alle.push({ entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5, ladepunkte: e[2], max_kw: e[3], schnellladen: !!e[4],
        stecker: m.stecker.filter((_, i) => e[5] & (1 << i)), seit: e[6], rund_um_die_uhr: !!e[7], nur_kunden: !!e[8], strasse: e[9], ort: e[10] });
    }
  }
  alle.sort((a, b) => a.entfernung_m - b.entfernung_m);
  const im = alle.filter((s) => s.entfernung_m <= radius), erst = (f) => alle.find(f) || null;
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie; nächste Schnellladesäule ab ${SCHNELL_KW} kW und nächster Lkw-Ladepunkt (MCS) bis ${WEIT_M / 1000} km`, radius_m: radius,
    standorte_im_umkreis: im.length, ladepunkte_im_umkreis: im.reduce((s, x) => s + x.ladepunkte, 0), schnellladen_im_umkreis: im.filter((x) => x.schnellladen).length,
    naechste: im.slice(0, 5), naechste_ab_150_kw: erst((s) => s.max_kw >= SCHNELL_KW), naechste_lkw_mcs: erst((s) => s.stecker.includes('MCS (Lkw)')),
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz, abruf: m.abruf };
}
