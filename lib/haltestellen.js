// Haltestellen mit Abfahrten je Tag (Soll-Fahrplan, DELFI über gtfs.de): Abfrage im Umkreis einer Koordinate. Dateiformat siehe tools/haltestellen/build.py.
export const RADIUS_STANDARD_M = 500, RADIUS_MAX_M = 2000, HOECHSTENS = 30;

export async function haltestellenAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M, hoechstens = HOECHSTENS) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/haltestellen/meta.json');
  if (!mr.ok) throw new Error('Haltestellendaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const dLon = radius / kx, dLat = radius / ky, vorhanden = new Set(m.kacheln), ziel = new Set();
  for (const x of [lon - dLon, lon + dLon]) for (const y of [lat - dLat, lat + dLat]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  const alle = [];
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/haltestellen/t/' + k + '.json'); if (!r.ok) continue;
    const [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad;
    for (const h of await r.json()) {
      const x = bx + h[0] / 1e5, y = by + h[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d > radius) continue;
      alle.push({ name: h[2], entfernung_m: Math.round(d), lon: Math.round(x * 1e5) / 1e5, lat: Math.round(y * 1e5) / 1e5,
        verkehrsmittel: h[6].map((t) => m.verkehrsmittel[t]), linien: h[7], linien_anzahl: h[8], abfahrten: { werktag: h[3], samstag: h[4], sonntag: h[5] } });
    }
  }
  alle.sort((a, b) => a.entfernung_m - b.entfernung_m);
  const summe = (f) => alle.reduce((s, h) => s + h.abfahrten[f], 0);
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, anzahl: alle.length,
    abfahrten: { werktag: summe('werktag'), samstag: summe('samstag'), sonntag: summe('sonntag') },
    verkehrsmittel: Object.values(m.verkehrsmittel).filter((v) => alle.some((h) => h.verkehrsmittel.includes(v))),
    haltestellen: alle.slice(0, hoechstens), stichtage: m.stichtage, hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}
