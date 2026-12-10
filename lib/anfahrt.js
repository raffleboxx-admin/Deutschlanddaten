// Beschränkungen für Lkw im Umkreis aus OpenStreetMap (Durchfahrtshöhe, Gewicht, Achslast, Breite, Länge, Lkw-Verbot).
// Dateiformat siehe tools/anfahrt/build.py. Entfernungen sind Luftlinie zur Mitte des Straßenabschnitts.
export const RADIUS_STANDARD_M = 2000, RADIUS_MAX_M = 5000, HOECHSTENS = 40;
const BAUWERK = [null, 'Brücke', 'Tunnel oder Durchfahrt'];

export async function anfahrtAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/anfahrt/meta.json');
  if (!mr.ok) throw new Error('Anfahrtsdaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad);
  const dLon = radius / kx, dLat = radius / ky, vorhanden = new Set(m.kacheln), ziel = new Set(), alle = [];
  for (const x of [lon - dLon, lon + dLon]) for (const y of [lat - dLat, lat + dLat]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/anfahrt/t/' + k + '.json'); if (!r.ok) continue;
    const [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad;
    for (const e of await r.json()) { const x = bx + e[0] / 1e5, y = by + e[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d <= radius) alle.push({ art: m.arten[e[2]].id, art_name: m.arten[e[2]].name, wert: m.arten[e[2]].einheit ? e[3] : null, einheit: m.arten[e[2]].einheit || null, strasse: e[4] || null, bauwerk: BAUWERK[e[5]] || null, entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 }); }
  }
  alle.sort((a, b) => a.entfernung_m - b.entfernung_m);
  // derselbe Straßenzug ist in OpenStreetMap in Abschnitte geteilt: je Art, Wert und Straße nur der nächste Abschnitt (ohne Namen: je 150 m)
  const gesehen = new Set(), liste = [];
  for (const b of alle) { const s = b.art + '|' + b.wert + '|' + (b.strasse || Math.round(b.lat * 700) + ',' + Math.round(b.lon * 450)); if (gesehen.has(s)) continue; gesehen.add(s); liste.push(b); }
  const engste = (art) => { const l = liste.filter((b) => b.art === art); if (!l.length) return null; const w = Math.min(...l.map((b) => b.wert)); return l.find((b) => b.wert === w); };
  const arten = m.arten.map((a) => ({ id: a.id, name: a.name, einheit: a.einheit || null, anzahl_im_umkreis: liste.filter((b) => b.art === a.id).length, ...(a.einheit ? { kleinster_wert: engste(a.id) } : {}) }));
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, anzahl: liste.length, arten, beschraenkungen: liste.slice(0, HOECHSTENS), ...(liste.length > HOECHSTENS ? { gekuerzt_auf: HOECHSTENS } : {}),
    hinweis: m.hinweis, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
}
