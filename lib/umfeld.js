import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Einrichtungen im Umfeld aus OpenStreetMap (Schulen, Kitas, Praxen, Apotheken, Krankenhäuser, Supermärkte, Baumärkte, Wertstoffhöfe, Tankstellen).
// Dateiformat siehe tools/umfeld/build.py. Entfernungen sind Luftlinie.
export const RADIUS_STANDARD_M = 2000, RADIUS_MAX_M = 5000, WEIT_M = 30000, NAECHSTE = 3;

// opts.naechste: wie viele der nächsten je Art (Standard drei); opts.nur: nur diese Arten (Kennungen)
export async function umfeldAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M, opts = {}) {
  const hole = (p) => datei(ctx, p);
  const mr = await hole('/data/umfeld/meta.json');
  if (!mr.ok) throw new Error('Umfelddaten nicht gefunden');
  const m = await mr.json(), { kx, ky } = massstab(lat);
  const je = m.arten.map(() => []);
  const nimm = (x, y, a, name, grenze) => { const d = Math.hypot((x - lon) * kx, (y - lat) * ky); if (d <= grenze) je[a].push({ ...(m.arten[a].ohne_namen ? {} : { name: name || null }), entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 }); };
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/umfeld/t/', m, lon, lat, radius)) {
    for (const e of daten) nimm(bx + e[0] / 1e5, by + e[1] / 1e5, e[2], e[3], radius);
  }
  const w = await hole('/data/umfeld/weit.json');
  if (w.ok) for (const e of await w.json()) nimm(e[0], e[1], e[2], e[3], WEIT_M);
  const n = opts.naechste || NAECHSTE;
  const arten = m.arten.map((a, i) => {
    const l = je[i].sort((p, q) => p.entfernung_m - q.entfernung_m), grenze = a.weit ? WEIT_M : radius, im = l.filter((x) => x.entfernung_m <= radius).length;
    return { id: a.id, name: a.name, mehrzahl: a.mehrzahl, gesucht_bis_m: grenze, anzahl_im_umkreis: im, naechste: l.slice(0, n),
      ...(l.length ? {} : { hinweis: `In OpenStreetMap ist im Umkreis von ${grenze >= 1000 ? grenze / 1000 + ' km' : grenze + ' m'} nichts dieser Art eingetragen.` }) };
  });
  if (opts.nur) arten.splice(0, arten.length, ...arten.filter((a) => opts.nur.includes(a.id)));
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie; Krankenhäuser, Baumärkte und Wertstoffhöfe bis ${WEIT_M / 1000} km`, radius_m: radius, arten,
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}
