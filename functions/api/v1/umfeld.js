// GET /api/v1/umfeld?lat=53.55&lon=9.99&radius=2000  ->  Einrichtungen im Umfeld: je Art die Zahl im Umkreis und die nächsten drei (OpenStreetMap, ODbL)
import { json, coords, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { umfeldAusAssets, RADIUS_STANDARD_M, RADIUS_MAX_M } from '../../../lib/umfeld.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('radius'), radius = roh == null ? RADIUS_STANDARD_M : Number(roh);
  if (!Number.isFinite(radius) || radius < 100 || radius > RADIUS_MAX_M) return json({ error: `Parameter radius: Zahl in Metern zwischen 100 und ${RADIUS_MAX_M}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const d = await umfeldAusAssets(ctx, c.lon, c.lat, Math.round(radius));
    const liste = d.arten.flatMap((a) => a.naechste.map((x) => ({ art: a.id, art_name: a.name, name: x.name ?? null, entfernung_m: x.entfernung_m, lat: x.lat, lon: x.lon })));
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...d }, liste, { quelle: d.quelle, lizenz: d.lizenz, stand: d.stand, hinweis: d.hinweis }, 86400, 'umfeld'); }
  catch (e) { return json({ error: 'Die Umfelddaten sind gerade nicht verfügbar.' }, 502, 60); }
}
