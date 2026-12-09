// Unfallorte aus dem Unfallatlas: Abfrage im Umkreis einer Koordinate. Dateiformat siehe tools/unfaelle/build.py.
export const RADIUS_STANDARD_M = 300, RADIUS_MAX_M = 1000;

export async function unfaelleAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M, mitPunkten = true) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/unfaelle/meta.json');
  if (!mr.ok) throw new Error('Unfalldaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const dLon = radius / kx, dLat = radius / ky, vorhanden = new Set(m.kacheln), ziel = new Set();
  for (const x of [lon - dLon, lon + dLon]) for (const y of [lat - dLat, lat + dLat]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  const je_jahr = Object.fromEntries(m.jahre.map((j) => [j, 0])), je_kategorie = { 1: 0, 2: 0, 3: 0 }, beteiligung = Object.fromEntries(m.beteiligung.map((b) => [b, 0])), punkte = [];
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/unfaelle/t/' + k + '.bin'); if (!r.ok) continue;
    const dv = new DataView(await r.arrayBuffer()), [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad;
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
