// GET /api/v1/unfaelle?lat=53.55&lon=9.99&radius=300  ->  Unfälle mit Personenschaden im Umkreis (Unfallatlas, je Unfall ein Punkt)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { unfaelleAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/unfaelle.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 50 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 50 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const d = await unfaelleAusAssets(ctx, c.lon, c.lat, Math.round(radius));
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d }, d.punkte || [], { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'unfaelle'); }
  catch (e) { return json({ error: 'Die Unfalldaten sind gerade nicht verfügbar.' }, 502, 60); }
}
