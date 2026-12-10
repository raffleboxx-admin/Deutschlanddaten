// GET /api/v1/vergabe?lat=53.55&lon=9.99&umkreis=50&gewerk=elektro,hls  ->  laufende Bauausschreibungen und vergebene Bauaufträge öffentlicher Auftraggeber im Umkreis
import { json, coords, asset, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { vergabeImUmkreis, UMKREIS_STANDARD_KM, UMKREIS_MIN_KM, UMKREIS_MAX_KM, GEWERKE, GEWERK_SONST } from '../../../lib/vergabe.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('umkreis'), km = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(km) || km < UMKREIS_MIN_KM || km > UMKREIS_MAX_KM) return json({ error: `Parameter umkreis: Zahl in Kilometern zwischen ${UMKREIS_MIN_KM} und ${UMKREIS_MAX_KM}.` }, 400, 0);
  const g = (url.searchParams.get('gewerk') || '').split(',').map((x) => x.trim()).filter(Boolean), erlaubt = [...Object.keys(GEWERKE), GEWERK_SONST];
  if (g.some((x) => !erlaubt.includes(x))) return json({ error: 'Parameter gewerk: ' + erlaubt.join(', ') + ' (mehrere mit Komma).' }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const v = vergabeImUmkreis(await asset(ctx, '/data/vergabe.json'), c.lon, c.lat, Math.round(km), f === 'json' ? 40 : 5000, new Date(), g.length ? g : null, url.searchParams.get('q'));
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...v }, v.ausschreibungen.liste, { quelle: v.quelle, lizenz: v.lizenz, stand: v.stand, hinweis: 'Offene Ausschreibungen. Lage: Punkt des Kreises, nicht der Baustelle. ' + v.hinweis }, 3600, 'ausschreibungen'); }
  catch (e) { return json({ error: 'Die Vergabedaten sind gerade nicht verfügbar.' }, 502, 60); }
}
