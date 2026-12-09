// GET /api/v1/laerm?lat=53.5527&lon=10.0066  ->  Schienenlärm am Punkt (Umgebungslärmkartierung des Eisenbahn-Bundesamts); Straßenlärm fehlt, bis die Lizenz geklärt ist
import { json, coords } from '../../../lib/core.js';
import { schienenlaermAm } from '../../../lib/laerm.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  let schiene; try { schiene = await schienenlaermAm(c.lon, c.lat); } catch (e) { schiene = { fehler: 'Der Dienst des Eisenbahn-Bundesamts antwortet gerade nicht.' }; }
  if (schiene.fehler) return json({ error: schiene.fehler }, 502, 60);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, schiene,
    nicht_enthalten: 'Straßen-, Flug- und Industrielärm: Das Umweltbundesamt bietet dafür einen Kartendienst an, nennt an diesem Dienst aber keine Lizenz. Bis das geklärt ist, bleibt die Angabe leer.' }, 200, 86400);
}
