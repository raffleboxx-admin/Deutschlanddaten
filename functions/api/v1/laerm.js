// GET /api/v1/laerm?lat=53.5527&lon=10.0066  ->  Lärm am Punkt: Schienenlärm bundesweit (Eisenbahn-Bundesamt), Straßenlärm in Hamburg (Lärmkarte der Stadt)
import { json, coords } from '../../../lib/core.js';
import { schienenlaermAm, strassenlaermAusAssets } from '../../../lib/laerm.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const [schiene, strasse] = await Promise.all([
    schienenlaermAm(c.lon, c.lat).catch(() => ({ fehler: 'Der Dienst des Eisenbahn-Bundesamts antwortet gerade nicht.' })),
    strassenlaermAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Die Straßenlärmdaten sind gerade nicht verfügbar.' }))]);
  if (schiene.fehler && (strasse.fehler || !strasse.abgedeckt)) return json({ error: schiene.fehler }, 502, 60);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, schiene, strasse,
    nicht_enthalten: 'Straßenlärm außerhalb Hamburgs, Flug- und Industrielärm: Das Umweltbundesamt bietet dafür einen Kartendienst an, nennt an diesem Dienst aber keine Lizenz. Bis das geklärt ist oder weitere Länder eingebunden sind, bleibt die Angabe leer.' }, 200, schiene.fehler || strasse.fehler ? 300 : 86400);
}
