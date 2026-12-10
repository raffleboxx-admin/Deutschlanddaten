// GET /api/v1/baeume?lat=53.5511&lon=9.9937&radius=100  ->  Straßenbäume im Umkreis mit Art, Pflanzjahr, Kronendurchmesser, Stammumfang (bisher nur Hamburg, dl-de/by-2-0)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { baeumeAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/baeume.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 10 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 10 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const d = await baeumeAusAssets(ctx, c.lon, c.lat, Math.round(radius));
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d }, d.baeume || [], { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'strassenbaeume'); }
  catch (e) { return json({ error: 'Die Baumdaten sind gerade nicht verfügbar.' }, 502, 60); }
}
