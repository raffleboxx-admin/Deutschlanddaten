// GET /api/v1/karte?ebene=windgebiete&bbox=9.8,53.4,10.3,53.7  ->  Flächen oder Punkte einer Ebene im Kartenausschnitt als GeoJSON (lib/karte.js)
import { json } from '../../../lib/core.js';
import { karte, rechteck, EBENEN } from '../../../lib/karte.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), ebene = url.searchParams.get('ebene'), box = rechteck(url.searchParams.get('bbox'));
  if (!EBENEN[ebene]) return json({ error: 'Parameter ebene: ' + Object.keys(EBENEN).join(', ') + '.' }, 400, 0);
  if (!box) return json({ error: 'Parameter bbox: West,Süd,Ost,Nord in Grad, innerhalb Deutschlands.' }, 400, 0);
  try { return json(await karte(ctx, ebene, box), 200, 86400); }
  catch (e) { return e.status === 400 ? json({ error: e.message }, 400, 0) : json({ error: 'Die Daten dieser Ebene sind gerade nicht verfügbar.' }, 502, 60); }
}
