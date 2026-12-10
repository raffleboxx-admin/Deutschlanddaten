// GET /api/v1/zaehlstellen?lat=53.55&lon=9.99&umkreis=15  ->  Verkehr und Schwerverkehr an den nächsten Dauerzählstellen der BASt (Autobahnen, Bundesstraßen; CC BY 4.0)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { zaehlstellenAusAssets, UMKREIS_STANDARD_KM, UMKREIS_MAX_KM } from '../../../lib/zaehlstellen.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('umkreis'), km = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(km) || km < 1 || km > UMKREIS_MAX_KM) return json({ error: `Parameter umkreis: Zahl in Kilometern zwischen 1 und ${UMKREIS_MAX_KM}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const d = await zaehlstellenAusAssets(ctx, c.lon, c.lat, km);
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d }, d.zaehlstellen.map(({ richtungen, ...z }) => z), { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'zaehlstellen'); }
  catch (e) { return json({ error: 'Die Zählstellendaten sind gerade nicht verfügbar.' }, 502, 60); }
}
