// GET /api/v1/bauprojekte?lat=53.55&lon=9.99&umkreis=25  ->  Arbeitsstellen auf Autobahnen, Bahnstrecken im Bau und Vorhaben des Bundesverkehrswegeplans im Umkreis
// Liest dieselben Dateien wie die Karte (data/arbeitsstellen.json, bahnbau.json, vorhaben.json). Entfernung: kürzester Abstand der Linie zum Punkt.
import { json, coords, asset, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';

export const UMKREIS_STANDARD_KM = 25, UMKREIS_MAX_KM = 100;
const TEILE = [['arbeitsstellen', 'Arbeitsstellen auf Autobahnen'], ['bahnbau', 'Bahnstrecken im Bau'], ['vorhaben', 'Vorhaben des Bundesverkehrswegeplans 2030']];

function abstandKm(geom, lon, lat) {
  const ky = 111.195, kx = ky * Math.cos(lat * Math.PI / 180); let best = Infinity;
  const linien = geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : geom.type === 'Point' ? [[geom.coordinates]] : [];
  for (const l of linien) {
    if (l.length === 1) { best = Math.min(best, Math.hypot((l[0][0] - lon) * kx, (l[0][1] - lat) * ky)); continue; }
    for (let i = 1; i < l.length; i++) {
      const ax = (l[i - 1][0] - lon) * kx, ay = (l[i - 1][1] - lat) * ky, bx = (l[i][0] - lon) * kx, by = (l[i][1] - lat) * ky, dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy;
      const t = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0; best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('umkreis'), um = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(um) || um < 1 || um > UMKREIS_MAX_KM) return json({ error: `Parameter umkreis: Zahl in Kilometern zwischen 1 und ${UMKREIS_MAX_KM}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  const out = { anfrage: { lat: c.lat, lon: c.lon }, gilt_fuer: `Linien, die dem Punkt auf höchstens ${um} km nahekommen`, umkreis_km: um,
    hinweis: 'Gemeldete Baustellen der Länder Hamburg, Baden-Württemberg, Berlin, Brandenburg, Sachsen und Schleswig-Holstein und der Städte Rostock, München, Ingolstadt, Aachen, Dortmund, Münster, Köln und Frankfurt am Main stehen unter /api/live/baustellen. Straßen im Bau aus OpenStreetMap sind nur in der Karte.' }, alle = [];
  await Promise.all(TEILE.map(async ([k, name]) => {
    try {
      const d = await asset(ctx, `/data/${k}.json`), liste = [];
      for (const ft of d.features) { if (!ft.geometry) continue; const km = abstandKm(ft.geometry, c.lon, c.lat); if (km <= um) liste.push({ ...ft.properties, entfernung_km: Math.round(km * 10) / 10, _g: ft.geometry }); }
      liste.sort((a, b) => a.entfernung_km - b.entfernung_km);
      for (const x of liste) alle.push({ ...x, datensatz: k, quelle: d.meta.quelle, lizenz: d.meta.lizenz });
      out[k] = { name, anzahl: liste.length, liste: liste.slice(0, 60).map(({ _g, ...r }) => r), hinweis: d.meta.hinweis, quelle: d.meta.quelle, lizenz: d.meta.lizenz, lizenz_url: d.meta.lizenz_url, stand: d.meta.stand, abgerufen: d.meta.abruf };
    } catch (e) { out[k] = { name, fehler: 'Dieser Datensatz ist gerade nicht verfügbar.' }; }
  }));
  const flach = alle.map(({ _g, ...r }) => r);
  if (f === 'geojson') return ausgabe(f, out, alle, { hinweis: out.hinweis + ' Quelle und Lizenz stehen je Objekt.' }, 3600, 'bauprojekte', (z) => z._g);
  return ausgabe(f, out, flach, { hinweis: out.hinweis + ' Quelle und Lizenz stehen je Zeile.' }, 3600, 'bauprojekte');
}
