// GET /api/v1/bahn?lat=53.55&lon=10.0[&radius=1000]  ->  nächste Bahnstrecke, Bahnübergänge und Eisenbahnbrücken über Straßen im Umkreis, nächste Bahnhöfe (DB InfraGO)
import { json, coords } from '../../../lib/core.js';
import { bahnAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/bahn.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const radius = url.searchParams.has('radius') ? Number(url.searchParams.get('radius')) : RADIUS_STANDARD_M;
  if (!Number.isFinite(radius) || radius < 100 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Meter von 100 bis ${RADIUS_MAX_M}.` }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon, radius }, ...(await bahnAusAssets(ctx, c.lon, c.lat, Math.round(radius))) }, 200, 86400); }
  catch (e) { return json({ error: 'Die Bahndaten sind gerade nicht verfügbar.' }, 502, 60); }
}
