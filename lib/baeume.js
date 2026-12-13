import { datei, bloeckeImUmkreis, massstab } from './dateien.js';
// Bäume im Umkreis aus den Baumkatastern der Städte. Dateiformat siehe tools/hamburg/baeume.py (Hamburg) und tools/baeume/staedte.py
// (weitere Städte, mit der Baumhöhe als siebtem Feld). Entfernungen sind Luftlinie.
export const RADIUS_STANDARD_M = 100, RADIUS_MAX_M = 500, LISTE_MAX = 200;
// Je Stadt: Ordner der Daten. Die Grenzen stehen in meta.json; der erste Treffer gilt.
export const STAEDTE = [['hamburg', '/data/baeume/'], ['berlin', '/data/baeume/berlin/'], ['leipzig', '/data/baeume/leipzig/']];
export const OHNE = 'Ein offenes Baumkataster ist hier bisher nicht eingebunden (eingebunden: Hamburg, Berlin, Leipzig).';

async function metas(ctx) {
  const r = await Promise.all(STAEDTE.map(async ([id, ordner]) => { const a = await datei(ctx, ordner + 'meta.json'); return a.ok ? { id, ordner, m: await a.json() } : null; }));
  return r.filter(Boolean);
}

export async function baeumeAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const alle = await metas(ctx);
  if (!alle.length) throw new Error('Baumdaten nicht gefunden');
  const drin = (g) => lon >= g[0] && lat >= g[1] && lon <= g[2] && lat <= g[3];
  const t = alle.find((x) => drin(x.m.grenzen));
  if (!t) return { abgedeckt: false, gebiet: null, radius_m: radius, anzahl: null, hinweis: OHNE, staedte: alle.map((x) => x.m.gebiet), quelle: null, lizenz: null, stand: null };
  const m = t.m, kopf = { quelle: m.quelle, quelle_url: m.quelle_url, stand: m.stand, lizenz: m.lizenz };
  const { kx, ky } = massstab(lat);
  const l = [];
  for (const { bx, by, daten } of await bloeckeImUmkreis(ctx, t.ordner + 't/', m, lon, lat, radius)) {
    for (const e of daten) {
      const x = bx + e[0] / 1e5, y = by + e[1] / 1e5, d = Math.hypot((x - lon) * kx, (y - lat) * ky);
      if (d > radius) continue;
      const a = m.arten[e[2]] || null;
      l.push({ art: a ? a.name : null, art_latein: a ? a.latein : null, gattung: a ? a.gattung : null, pflanzjahr: e[3] || null, kronendurchmesser_m: e[4] || null, stammumfang_cm: e[5] || null,
        hoehe_m: e[6] || null, entfernung_m: Math.round(d), lat: Math.round(y * 1e5) / 1e5, lon: Math.round(x * 1e5) / 1e5 });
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
