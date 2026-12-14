// GET /api/v1/haltestellen?lat=53.55&lon=9.99&radius=500  ->  Haltestellen im Umkreis mit Linien und Abfahrten je Tag (Soll-Fahrplan, DELFI über gtfs.de),
// in Baden-Württemberg dazu die ÖPNV-Güteklasse am Punkt
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { haltestellenAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/haltestellen.js';
import { gueteklasseAm } from '../../../lib/oevguete.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 50 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 50 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const [d, g] = await Promise.all([haltestellenAusAssets(ctx, c.lon, c.lat, Math.round(radius)), gueteklasseAm(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Güteklasse gerade nicht verfügbar.' }))]);
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d, gueteklasse: g }, d.haltestellen || [], { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'haltestellen'); }
  catch (e) { return json({ error: 'Die Haltestellendaten sind gerade nicht verfügbar.' }, 502, 60); }
}
