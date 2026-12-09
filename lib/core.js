// Gemeinsame Helfer für die Pages Functions. Keine Abhängigkeiten.
export const json = (body, status = 200, ttl = 300) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${ttl}`,
      'access-control-allow-origin': '*',
    },
  });

export const inGermany = (lat, lon) => lat >= 47.2 && lat <= 55.1 && lon >= 5.8 && lon <= 15.1;

export function coords(url) {
  const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
  if (!url.searchParams.get('lat') || !url.searchParams.get('lon') || !Number.isFinite(lat) || !Number.isFinite(lon)) return { error: 'Parameter lat und lon fehlen oder sind keine Zahlen.' };
  if (!inGermany(lat, lon)) return { error: 'Die Koordinate liegt außerhalb Deutschlands.' };
  return { lat, lon };
}

export async function asset(ctx, path) {
  const res = await ctx.env.ASSETS.fetch(new URL(path, ctx.request.url));
  if (!res.ok) throw new Error(`Datei ${path} nicht gefunden`);
  return res.json();
}

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inPolygon = (poly, x, y) => inRing(poly[0], x, y) && !poly.slice(1).some((hole) => inRing(hole, x, y));

/** AGS des Kreises, in dem der Punkt liegt, sonst null. */
export function kreisAt(geo, lon, lat) {
  for (const f of geo.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some((p) => inPolygon(p, lon, lat))) return f.properties.ags;
  }
  return null;
}

const MIN_FAELLE = 20;
const round = (v, d) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Alle Ebenen eines Kreises im einheitlichen Modulformat. */
export function profile(meta, kreise, ags) {
  const k = kreise.find((x) => x.ags === ags);
  if (!k) return null;
  const pop = kreise.reduce((s, x) => s + x.pop, 0);
  const est = (meta.geschaetzt_2019 || []).includes(ags);
  const module = meta.ebenen.map((l) => {
    const v = k.v[l.id] || [];
    const base = { module: l.id, gruppe: l.gruppe, name: l.name, beschreibung: l.text, as_of: String(l.jahr), license: 'dl-de/by-2-0', hinweis: l.hinweis || null };
    if (v[0] == null) return { ...base, status: 'no_data', value: null };
    if (l.art === 'wert') return { ...base, status: 'ok', value: v[0], unit: l.einheit, bund: l.bund };
    const total = kreise.reduce((s, x) => s + (x.v[l.id][0] || 0), 0);
    const out = { ...base, status: 'ok', value: round((v[0] / k.pop) * 1e5, 1), unit: `${l.wort} je 100.000 Einwohner`, faelle: v[0], bund: round((total / pop) * 1e5, 1) };
    if (v[0] < MIN_FAELLE) { out.kleine_fallzahl = true; out.hinweis_fallzahl = `Unter ${MIN_FAELLE} Fälle: Die Häufigkeit schwankt bei so kleinen Zahlen stark und trägt keinen Vergleich.`; }
    if (l.aq && v[1] != null && v[0] >= 20) out.aufklaerungsquote = round((v[1] / v[0]) * 100, 1);
    if (l.trend && v[2] != null && v[2] >= 20) {
      out.veraenderung_seit_2019_prozent = round(((v[0] / k.pop) / (v[2] / k.pop19) - 1) * 100, 1);
      if (est) { out.vergleich_2019_geschaetzt = true; out.hinweis_trend = 'Der Wert für 2019 ist wegen einer Gebietsänderung geschätzt.'; }
    }
    return out;
  });
  return { ags: k.ags, name: k.name, typ: k.bez, land: k.land, einwohner: k.pop, ebene: 'Kreis', quelle: meta.quelle, hinweis: meta.hinweis, module };
}
