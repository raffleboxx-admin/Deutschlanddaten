// GET /api/v1/energie?lat=53.55&lon=9.99&umkreis=5  ->  Stromerzeugungsanlagen und Speicher ab 100 kW im Umkreis (in Betrieb und in Planung) und Zahl der Solaranlagen im Kreis (Marktstammdatenregister)
import { json, coords, asset, kreisAt, formatVon, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';
import { energieAusAssets, UMKREIS_STANDARD_KM, UMKREIS_MAX_KM } from '../../../lib/energie.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const roh = url.searchParams.get('umkreis'), umkreis = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(umkreis) || umkreis < 1 || umkreis > UMKREIS_MAX_KM) return json({ error: `Parameter umkreis: Zahl in Kilometern zwischen 1 und ${UMKREIS_MAX_KM}.` }, 400, 0);
  const f = formatVon(url); if (!f) return json({ error: FORMAT_FEHLER }, 400, 0);
  try { const ags = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat);
    const e = await energieAusAssets(ctx, c.lon, c.lat, umkreis, f === 'json' ? 40 : 20000, ags);
    return ausgabe(f, { anfrage: { lat: c.lat, lon: c.lon }, ...e }, [...e.geplant, ...e.anlagen], { quelle: e.quelle, lizenz: e.lizenz, stand: e.stand, hinweis: e.hinweis }, 86400, 'energieanlagen'); }
  catch (e) { return json({ error: 'Die Daten der Energieanlagen sind gerade nicht verfügbar.' }, 502, 60); }
}
