// Bahnstrecken, Bahnübergänge, Eisenbahnbrücken über Straßen und Bahnhöfe aus public/data/bahn/ (tools/bahn/build.py, DB InfraGO, CC BY 4.0)
export const RADIUS_STANDARD_M = 1000, RADIUS_MAX_M = 5000, STRECKE_M = 5000, BAHNHOF_M = 25000;
export const HINWEIS = 'Nur Strecken der DB InfraGO, keine Straßen-, Stadt- und U-Bahnen und keine Strecken anderer Eisenbahnen. '
  + 'Die Brückenliste nennt keine Durchfahrtshöhe; Höhengrenzen an Straßen stehen in v1/anfahrt. '
  + 'Ob an einem Bahnhof Personenzüge halten, sagt die Quelle nicht; Abfahrten stehen in v1/haltestellen.';

function abstandZurLinie(px, py, f, kx, ky, bx, by) {
  let best = Infinity;
  for (let i = 0; i + 3 < f.length; i += 2) {
    const ax = (bx + f[i] / 1e5) * kx, ay = (by + f[i + 1] / 1e5) * ky, cx = (bx + f[i + 2] / 1e5) * kx, cy = (by + f[i + 3] / 1e5) * ky;
    const dx = cx - ax, dy = cy - ay, ll = dx * dx + dy * dy, t = ll ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / ll)) : 0;
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  if (f.length === 2) best = Math.hypot(px - (bx + f[0] / 1e5) * kx, py - (by + f[1] / 1e5) * ky);
  return best;
}

export async function bahnAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => ctx.env.ASSETS.fetch(new URL(p, ctx.request.url));
  const mr = await hole('/data/bahn/meta.json'); if (!mr.ok) throw new Error('Bahndaten nicht gefunden');
  const m = await mr.json(), rad = Math.PI / 180, ky = 6371000 * rad, kx = ky * Math.cos(lat * rad), vorhanden = new Set(m.bloecke), ziel = new Set();
  for (const x of [lon - BAHNHOF_M / kx, lon, lon + BAHNHOF_M / kx]) for (const y of [lat - BAHNHOF_M / ky, lat, lat + BAHNHOF_M / ky]) ziel.add(Math.floor((x - m.x0) / m.kante_grad) + '_' + Math.floor((y - m.y0) / m.kante_grad));
  const px = lon * kx, py = lat * ky, strecken = new Map(), uebergaenge = [], bruecken = [], bahnhoefe = [];
  const punkt = (bx, by, e) => { const x = bx + e[0] / 1e5, y = by + e[1] / 1e5; return { d: Math.round(Math.hypot(x * kx - px, y * ky - py)), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 }; };
  for (const k of ziel) {
    if (!vorhanden.has(k)) continue;
    const r = await hole('/data/bahn/b/' + k + '.json'); if (!r.ok) continue;
    const [ix, iy] = k.split('_').map(Number), bx = m.x0 + ix * m.kante_grad, by = m.y0 + iy * m.kante_grad, b = await r.json();
    for (const s of b.s) {
      const d = Math.round(abstandZurLinie(px, py, s[6], kx, ky, bx, by)); if (d > STRECKE_M) continue;
      const alt = strecken.get(s[0]);
      if (!alt || d < alt.entfernung_m) strecken.set(s[0], { entfernung_m: d, streckennummer: s[0], name: s[1], elektrifizierung: m.strom[s[2]], gleise: m.gleise[s[3]],
        hoechstgeschwindigkeit_kmh: s[4], db_betrieb: !!s[5] });
    }
    for (const u of b.u) { const p = punkt(bx, by, u); if (p.d <= radius) uebergaenge.push({ entfernung_m: p.d, lat: p.lat, lon: p.lon, streckennummer: u[2], km: u[3], sicherung: m.sicherung[u[4]], strassenart: m.strassenart[u[5]] }); }
    for (const e of b.b) { const p = punkt(bx, by, e); if (p.d <= radius) bruecken.push({ entfernung_m: p.d, lat: p.lat, lon: p.lon, streckennummer: e[2], bezeichnung: e[3], kreuzungsart: m.kreuzungsart[e[4]], laenge_m: e[5] }); }
    for (const h of b.h) { const p = punkt(bx, by, h); if (p.d <= BAHNHOF_M) bahnhoefe.push({ entfernung_m: p.d, lat: p.lat, lon: p.lon, name: h[2], art: m.art[h[3]] }); }
  }
  const nach = (a, b) => a.entfernung_m - b.entfernung_m, liste = [...strecken.values()].sort(nach);
  // Mehrere Abschnitte derselben Station (Bahnhof je Strecke) nur einmal nennen
  const gesehen = new Set(), bf = bahnhoefe.sort(nach).filter((h) => !gesehen.has(h.name) && gesehen.add(h.name));
  uebergaenge.sort(nach); bruecken.sort(nach);
  // Dieselbe Brücke steht je Strecke einmal in der Quelle: gleicher Name, höchstens 60 m auseinander, wird zusammengefasst
  const zusammen = (liste, gleich) => { const aus = [];
    for (const b of liste) {
      const da = aus.find((x) => gleich(x, b) && Math.hypot((x.lon - b.lon) * kx, (x.lat - b.lat) * ky) <= 60);
      if (da) { if (!da.streckennummern.includes(b.streckennummer)) da.streckennummern.push(b.streckennummer); continue; }
      const { streckennummer, ...rest } = b; aus.push({ ...rest, streckennummern: [streckennummer] });
    }
    return aus; };
  const br = zusammen(bruecken, (x, b) => x.bezeichnung === b.bezeichnung), bue = zusammen(uebergaenge, (x, b) => x.sicherung === b.sicherung);
  return { gilt_fuer: `Bahnübergänge und Brücken im Umkreis ${radius} m Luftlinie; Strecken bis ${STRECKE_M / 1000} km, Bahnhöfe und Haltepunkte bis ${BAHNHOF_M / 1000} km`, radius_m: radius,
    naechste_strecke: liste[0] || null, strecken_bis_5_km: liste.slice(0, 5),
    bahnuebergaenge: { anzahl: bue.length, ohne_technische_sicherung: bue.filter((u) => /^NichtTechnisch/.test(u.sicherung)).length, naechste: bue.slice(0, 10) },
    bruecken_ueber_strassen: { anzahl: br.length, naechste: br.slice(0, 10) },
    naechste_bahnhoefe: bf.slice(0, 3),
    hinweis: HINWEIS, quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz, abruf: m.abruf };
}
