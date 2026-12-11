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

// Hamburg: Netz der Großraum- und Schwertransport-Routen (Behörde für Inneres und Sport, OGC-API, dl-de/by-2-0). Nächste Strecke im Umkreis.
export const GST_RADIUS_M = 1500;
const inHamburg = (lon, lat) => lon > 9.72 && lon < 10.34 && lat > 53.39 && lat < 53.75;
export function gstAusJson(j, lon, lat) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad); let best = null;
  for (const f of j.features) { const g = f.geometry || {}, linien = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of linien) { const P = l.map((c) => [(c[0] - lon) * kx, (c[1] - lat) * ky]);
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, s = q ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / q)) : 0, d = Math.hypot(a[0] + s * dx, a[1] + s * dy);
        if (!best || d < best.d) best = { d, p: f.properties || {} }; } } }
  const txt = (v) => { v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return v || null; };
  return best && best.d <= GST_RADIUS_M ? { entfernung_m: Math.round(best.d), strasse: txt(best.p.strassenname), wegenummer: txt(best.p.wegenummer), wegeart: txt(String(best.p.wegeart || '').replace(/\s*\(alle Straßen.*$/, '')) } : null;
}
export async function schwertransportAm(lon, lat, holen = fetch) {
  if (!inHamburg(lon, lat)) return null;
  const rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad), dx = GST_RADIUS_M / kx, dy = GST_RADIUS_M / ky;
  const basis = { gilt_fuer: 'Hamburg', radius_m: GST_RADIUS_M, hinweis: 'Zusammenstellung der Stadt von Routen für Großraum- und Schwertransporte; sie unterstützt Anträge auf Ausnahmegenehmigung (VEMAGS) und ersetzt weder die Genehmigung noch die Prüfung des Fahrwegs. Entfernung in Luftlinie.', quelle: 'Freie und Hansestadt Hamburg, Behörde für Inneres und Sport: Großraum- und Schwertransport-Routen in Hamburg', lizenz: 'dl-de/by-2-0' };
  try { const a = await holen(`https://api.hamburg.de/datasets/v1/grossraum_und_schwertransport_routen/collections/grossraum_schwertransport_netz/items?f=json&limit=1000&bbox=${[lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(5)).join(',')}`, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(15000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const n = gstAusJson(await a.json(), lon, lat);
    return { ...basis, strecke_im_umkreis: !!n, naechste_strecke: n }; }
  catch (e) { return { ...basis, fehler: 'Der Dienst der Stadt antwortet gerade nicht.' }; }
}
