// GET /api/v1/bau?lat=53.55&lon=9.99&umkreis=50&gewerk=tiefbau  ->  Aufträge, geplante Energieanlagen und Bauwetter im Umkreis in einer Antwort
// Bündelt v1/vergabe, v1/energie und live/bauwetter. Fällt ein Teil aus, steht dort "fehler" statt eines Werts.
import { json, coords } from '../../../lib/core.js';
import * as vergabe from './vergabe.js';
import * as energie from './energie.js';
import * as bauwetter from '../live/bauwetter.js';
import { UMKREIS_MAX_KM as ENERGIE_MAX } from '../../../lib/energie.js';
import { UMKREIS_STANDARD_KM } from '../../../lib/vergabe.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const um = url.searchParams.get('umkreis') || String(UMKREIS_STANDARD_KM), gw = url.searchParams.get('gewerk'), k = `lat=${c.lat}&lon=${c.lon}`;
  const teil = async (mod, pfad, weich) => { try { const r = await mod.onRequestGet({ ...ctx, request: new Request(url.origin + pfad) }), j = await r.json(); if (r.status === 400 && !weich) return { status: 400, j }; return { j: r.ok ? j : { fehler: j.error || 'Dieser Teil ist gerade nicht verfügbar.' } }; } catch (e) { return { j: { fehler: 'Dieser Teil ist gerade nicht verfügbar.' } }; } };
  const [v, e, w] = await Promise.all([
    teil(vergabe, `/api/v1/vergabe?${k}&umkreis=${encodeURIComponent(um)}${gw ? '&gewerk=' + encodeURIComponent(gw) : ''}`),
    teil(energie, `/api/v1/energie?${k}&umkreis=${Math.min(ENERGIE_MAX, Math.max(1, Number(um) || UMKREIS_STANDARD_KM))}`, true),
    teil(bauwetter, `/api/live/bauwetter?${k}`, true)]);
  if (v.status === 400) return json(v.j, 400, 0);
  const ohne = ({ anfrage, ...rest }) => rest;
  return json({ anfrage: { lat: c.lat, lon: c.lon, umkreis_km: Number(um), gewerk: gw || null },
    hinweis: 'Ausschreibungen sind auf das Postleitzahlgebiet oder den Kreis genau verortet, geplante Energieanlagen auf den Punkt und nur bis ' + ENERGIE_MAX + ' km. Geplante Anlagen sind private Vorhaben und keine Ausschreibungen.',
    vergabe: ohne(v.j), energie: ohne(e.j), bauwetter: ohne(w.j) }, 200, 1800);
}
