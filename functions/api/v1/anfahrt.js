// GET /api/v1/anfahrt?lat=53.55&lon=9.99&radius=2000  ->  in OpenStreetMap erfasste Beschränkungen für Lkw im Umkreis (Durchfahrtshöhe, Gewicht, Achslast, Breite, Länge, Lkw-Verbot; ODbL)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { anfahrtAusAssets, schwertransportAm, lkwParkenAm, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/anfahrt.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 100 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 100 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const [d, gst, lkwp] = await Promise.all([anfahrtAusAssets(ctx, c.lon, c.lat, Math.round(radius)), f === 'json' ? schwertransportAm(c.lon, c.lat) : null, f === 'json' ? lkwParkenAm(ctx, c.lon, c.lat).catch(() => null) : null]);
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d, schwertransport: gst, lkw_parken: lkwp }, d.beschraenkungen, { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'anfahrt'); }
  catch (e) { return json({ error: 'Die Anfahrtsdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
