import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Straßenbäume im Umkreis aus dem Hamburger Straßenbaumkataster. Dateiformat siehe tools/hamburg/baeume.py. Entfernungen sind Luftlinie.
export const RADIUS_STANDARD_M = 100, RADIUS_MAX_M = 500, LISTE_MAX = 200;

export async function baeumeAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const hole = (p) => datei(ctx, p);
  const mr = await hole('/data/baeume/meta.json');
  if (!mr.ok) throw new Error('Baumdaten nicht gefunden');
  const m = await mr.json(), g = m.grenzen, kopf = { quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
  if (lon < g[0] || lat < g[1] || lon > g[2] || lat > g[3])
    return { abgedeckt: false, gebiet: m.gebiet, radius_m: radius, anzahl: null, hinweis: 'Ein offenes Straßenbaumkataster ist hier bisher nur für Hamburg eingebunden.', ...kopf };
  const { kx, ky } = massstab(lat);
  const l = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, '/data/baeume/t/', m, lon, lat, radius)) {
    for (const e of daten) {
      const x = bx + e[0] / 1e5, y = by + e[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d > radius) continue;
      const a = m.arten[e[2]] || null;
      l.push({ art: a ? a.name : null, art_latein: a ? a.latein : null, gattung: a ? a.gattung : null, pflanzjahr: e[3] || null, kronendurchmesser_m: e[4] || null, stammumfang_cm: e[5] || null,
        entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 });
    }
  }
  l.sort((p, q) => p.entfernung_m - q.entfernung_m);
  const zg = {}; for (const b of l) { const n = b.gattung || 'ohne Angabe'; zg[n] = (zg[n] || 0) + 1; }
  const gattungen = Object.entries(zg).map(([name, anzahl]) => ({ name, anzahl })).sort((p, q) => q.anzahl - p.anzahl || p.name.localeCompare(q.name, 'de'));
  const jahre = l.map((b) => b.pflanzjahr).filter(Boolean);
  return { abgedeckt: true, gebiet: m.gebiet, gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, anzahl: l.length, gattungen,
    aeltestes_pflanzjahr: jahre.length ? Math.min(...jahre) : null, juengstes_pflanzjahr: jahre.length ? Math.max(...jahre) : null,
    baeume: l.slice(0, LISTE_MAX), ...(l.length > LISTE_MAX ? { gekuerzt: `Die Liste zeigt die ${LISTE_MAX} nächsten von ${l.length} Bäumen.` } : {}),
    hinweis: m.hinweis, ...kopf };
}
