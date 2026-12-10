// Einrichtungen im Umfeld aus OpenStreetMap (Schulen, Kitas, Praxen, Apotheken, Krankenhäuser, Supermärkte, Baumärkte, Wertstoffhöfe, Tankstellen).
// Dateiformat siehe tools/umfeld/build.py. Entfernungen sind Luftlinie.
export const RADIUS_STANDARD_M = 2000, RADIUS_MAX_M = 5000, WEIT_M = 30000, NAECHSTE = 3;

export async function umfeldAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/umfeld/meta.json');
  if (!mr.ok) throw new Error('Umfelddaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const dLon = radius / kx, dLat = radius / ky, vorhanden = new Set(m.kacheln), ziel = new Set(), je = m.arten.map(() => []);
  for (const x of [lon - dLon, lon + dLon]) for (const y of [lat - dLat, lat + dLat]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  const nimm = (x, y, a, name, grenze) => { const d = Math.hypot((x - lon) * kx, (y - lat) * ky); if (d <= grenze) je[a].push({ ...(m.arten[a].ohne_namen ? {} : { name: name || null }), entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 }); };
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/umfeld/t/' + k + '.json'); if (!r.ok) continue;
    const [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad;
    for (const e of await r.json()) nimm(bx + e[0] / 1e5, by + e[1] / 1e5, e[2], e[3], radius);
  }
  const w = await hole('/data/umfeld/weit.json');
  if (w.ok) for (const e of await w.json()) nimm(e[0], e[1], e[2], e[3], WEIT_M);
  const arten = m.arten.map((a, i) => {
    const l = je[i].sort((p, q) => p.entfernung_m - q.entfernung_m), grenze = a.weit ? WEIT_M : radius, im = l.filter((x) => x.entfernung_m <= radius).length;
    return { id: a.id, name: a.name, mehrzahl: a.mehrzahl, gesucht_bis_m: grenze, anzahl_im_umkreis: im, naechste: l.slice(0, NAECHSTE),
      ...(l.length ? {} : { hinweis: `In OpenStreetMap ist im Umkreis von ${grenze >= 1000 ? grenze / 1000 + ' km' : grenze + ' m'} nichts dieser Art eingetragen.` }) };
  });
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie; Krankenhäuser, Baumärkte und Wertstoffhöfe bis ${WEIT_M / 1000} km`, radius_m: radius, arten,
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}
