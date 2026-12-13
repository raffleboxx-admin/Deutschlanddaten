import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Unfallorte aus dem Unfallatlas: Abfrage im Umkreis einer Koordinate. Dateiformat siehe tools/unfaelle/build.py.
export const RADIUS_STANDARD_M = 300, RADIUS_MAX_M = 1000;

export async function unfaelleAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M, mitPunkten = true) {
  const hole = (p) => datei(ctx, p);
  const mr = await hole('/data/unfaelle/meta.json');
  if (!mr.ok) throw new Error('Unfalldaten nicht gefunden');
  const m = await mr.json(), { kx, ky } = massstab(lat);
  const je_jahr = Object.fromEntries(m.jahre.map((j) => [j, 0])), je_kategorie = { 1: 0, 2: 0, 3: 0 }, beteiligung = Object.fromEntries(m.beteiligung.map((b) => [b, 0])), punkte = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/unfaelle/t/', m, lon, lat, radius, '.bin')) {
    const dv = new DataView(daten);
    for (let o = 0; o + m.satz_bytes <= dv.byteLength; o += m.satz_bytes) {
      const x = bx + dv.getUint16(o, true) / 1e5, y = by + dv.getUint16(o + 2, true) / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d > radius) continue;
      const a = dv.getUint8(o + 4), b = dv.getUint8(o + 5), jahr = m.jahre[a >> 6], kat = ((a >> 4) & 3) + 1, bet = m.beteiligung.filter((_, i) => b & (1 << i));
      je_jahr[jahr]++; je_kategorie[kat]++; bet.forEach((t) => beteiligung[t]++);
      if (mitPunkten) punkte.push({ lon: Math.round(x * 1e5) / 1e5, lat: Math.round(y * 1e5) / 1e5, jahr, monat: a & 15, kategorie: kat, beteiligt: bet, entfernung_m: Math.round(d) });
    }
  }
  const anzahl = Object.values(je_jahr).reduce((s, v) => s + v, 0);
  const out = { gilt_fuer: `Umkreis ${radius} m, Unfalljahre ${m.jahre[0]} bis ${m.jahre[m.jahre.length - 1]}`, radius_m: radius, jahre: m.jahre, anzahl, je_jahr, je_kategorie, kategorien: m.kategorien, beteiligung,
    hinweis: m.hinweis, quelle: m.quelle, stand: m.stand, lizenz: m.lizenz };
  if (mitPunkten) out.punkte = punkte.sort((p, q) => p.entfernung_m - q.entfernung_m);
  return out;
}
