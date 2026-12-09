// GET /api/v1/vergabe?lat=53.55&lon=9.99&umkreis=50  ->  laufende Bauausschreibungen und vergebene Bauaufträge öffentlicher Auftraggeber im Umkreis
import { json, coords, asset } from '../../../lib/core.js';
import { vergabeImUmkreis, UMKREIS_STANDARD_KM, UMKREIS_MIN_KM, UMKREIS_MAX_KM } from '../../../lib/vergabe.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('umkreis'), km = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(km) || km < UMKREIS_MIN_KM || km > UMKREIS_MAX_KM) return json({ error: `Parameter umkreis: Zahl in Kilometern zwischen ${UMKREIS_MIN_KM} und ${UMKREIS_MAX_KM}.` }, 400, 0);
  try { return json({ anfrage: { lat: c.lat, lon: c.lon }, ...vergabeImUmkreis(await asset(ctx, '/data/vergabe.json'), c.lon, c.lat, Math.round(km)) }, 200, 3600); }
  catch (e) { return json({ error: 'Die Vergabedaten sind gerade nicht verfügbar.' }, 502, 60); }
}
