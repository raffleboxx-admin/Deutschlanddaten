// GET /api/v1/bohrungen?lat=50.9413&lon=6.9583&radius=300  ->  vorhandene Bohrungen im Umkreis aus der Aufschlussdatenbank des Landes (Nordrhein-Westfalen, Sachsen, Berlin, Brandenburg, Schleswig-Holstein) oder aus dem INSPIRE-Datensatz der BGR (sechs weitere Länder)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { bohrungenAm, LAENDER, DATEI, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/bohrungen.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 50 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 50 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  let d; try { d = await bohrungenAm(ctx, c.lon, c.lat, Math.round(radius)); } catch (e) { return json({ error: 'Der Dienst des Landes antwortet gerade nicht.' }, 502, 60); }
  return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d, laender_mit_dienst: Object.values(LAENDER).map((l) => l.land), laender_aus_datei: Object.values(DATEI) }, d.bohrungen || [], { quelle: d.quelle, lizenz: d.lizenz, hinweis: d.hinweis }, 86400, 'bohrungen');
}
