// GET /api/v1/laerm?lat=53.5527&lon=10.0066  ->  Lärm am Punkt: Schienenlärm bundesweit (Eisenbahn-Bundesamt), Straßenlärm in acht Ländern (Lärmkarten der Länder)
import { json, coords } from '../../../lib/core.js';
import { schienenlaermAm, strassenlaermAusAssets, fluglaermAm } from '../../../lib/laerm.js';

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const [schiene, strasse, flug] = await Promise.all([
    schienenlaermAm(c.lon, c.lat).catch(() => ({ fehler: 'Der Dienst des Eisenbahn-Bundesamts antwortet gerade nicht.' })),
    strassenlaermAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Die Straßenlärmdaten sind gerade nicht verfügbar oder der Dienst des Landes antwortet nicht.' })),
    fluglaermAm(c.lon, c.lat, fetch, ctx).catch(() => ({ fehler: 'Der Dienst zum Lärmschutzbereich des Flughafens antwortet gerade nicht.' }))]);
  if (schiene.fehler && (strasse.fehler || !strasse.abgedeckt)) return json({ error: schiene.fehler }, 502, 60);
  return json({ anfrage: { lat: c.lat, lon: c.lon }, schiene, strasse, flug,
    nicht_enthalten: 'Straßenlärm in Baden-Württemberg, Bremen, Mecklenburg-Vorpommern, Rheinland-Pfalz, Sachsen-Anhalt und Schleswig-Holstein, Fluglärm außer an den Flughäfen Hamburg, Berlin Brandenburg und Münster/Osnabrück und Industrielärm überall: Dafür fand sich kein offener, am Punkt abfragbarer Dienst mit ausdrücklich genannter offener Lizenz, der verlässlich antwortet; der bundesweite Kartendienst des Umweltbundesamts nennt keine Lizenz. Bis das geklärt ist, bleibt die Angabe leer.' }, 200, schiene.fehler || strasse.fehler ? 300 : 86400);
}
