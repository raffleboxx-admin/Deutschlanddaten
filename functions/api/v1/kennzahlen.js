// GET /api/v1/kennzahlen                         ->  Verzeichnis der rund 500 INKAR-Kennzahlen (BBSR) mit Beschreibung, Grundlage und Jahren
// GET /api/v1/kennzahlen?lat=53.55&lon=9.99       ->  Werte für Gemeinde und Kreis am Punkt, dazu Land, Bund und die Zeitreihe des Kreises
// GET /api/v1/kennzahlen?kuerzel=a&alle_kreise=ja   ->  jüngster Wert einer Kennzahl für alle Kreise (Kreiskarte)
// GET /api/v1/kennzahlen?kreis=02000 | ?gemeinde=03101000  ->  dasselbe für einen Schlüssel; Auswahl mit kuerzel=a,b  thema=  suche=
import { json, coords } from '../../../lib/core.js';
import { inkarMeta, auswahl, kennzahlenFuer, orteAm, fuss, alleKreise } from '../../../lib/inkar.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), p = url.searchParams;
  const sel = { kuerzel: (p.get('kuerzel') || '').split(',').map((s) => s.trim()).filter(Boolean), thema: p.get('thema'), suche: p.get('suche') };
  const reihe = p.get('reihe') !== 'nein';
  try {
    const m = await inkarMeta(ctx), liste = auswahl(m, sel);
    if (sel.kuerzel.length && liste.length < sel.kuerzel.length) return json({ error: 'Unbekanntes Kürzel: ' + sel.kuerzel.filter((k) => !liste.some((e) => e.kuerzel === k)).join(', ') + '. Das Verzeichnis liefert /api/v1/kennzahlen ohne Parameter.' }, 400, 0);
    if (p.get('alle_kreise') === 'ja') {
      if (liste.length !== 1 || sel.kuerzel.length !== 1) return json({ error: 'Mit alle_kreise=ja genau ein kuerzel angeben.' }, 400, 0);
      const e = liste[0];
      return json({ kennzahl: { kuerzel: e.kuerzel, name: e.name, beschreibung: e.beschreibung, berechnung: e.berechnung, grundlage: e.grundlage, thema: e.thema }, ...(await alleKreise(ctx, e)), ...fuss(m) }, 200, 86400);
    }
    let kreis = p.get('kreis'), gemeinde = p.get('gemeinde'), anfrage = {}, name = null;
    if (gemeinde) { if (!/^\d{8}$/.test(gemeinde)) return json({ error: 'Parameter gemeinde: achtstelliger Gemeindeschlüssel, zum Beispiel 03101000.' }, 400, 0); kreis = gemeinde.slice(0, 5); anfrage = { gemeinde }; }
    else if (kreis) { if (!/^\d{5}$/.test(kreis)) return json({ error: 'Parameter kreis: fünfstelliger Kreisschlüssel, zum Beispiel 02000.' }, 400, 0); anfrage = { kreis }; }
    else if (p.has('lat') || p.has('lon')) {
      const c = coords(url); if (c.error) return json({ error: c.error }, 400, 0);
      const o = await orteAm(ctx, c.lon, c.lat); if (!o) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
      kreis = o.kreis; gemeinde = o.gemeinde; name = o.gemeinde_name; anfrage = { lat: c.lat, lon: c.lon };
    } else {
      return json({ anzahl: liste.length, themen: m.themen, kennzahlen: liste.map((e) => ({ kuerzel: e.kuerzel, name: e.name, beschreibung: e.beschreibung, berechnung: e.berechnung, anmerkung: e.anmerkung, grundlage: e.grundlage, thema: e.thema, jahre_kreis: e.jahre, jahr_gemeinde: e.jahr_gemeinde })),
        ausgelassen: m.ausgelassen, ...fuss(m) }, 200, 86400);
    }
    const d = await kennzahlenFuer(ctx, { kreis, gemeinde, liste, mitReihe: reihe });
    if (!d) return json({ error: 'Unbekannter Kreisschlüssel.' }, 404, 3600);
    if (d.gemeinde && name) d.gemeinde.name = name;
    return json({ anfrage, ...d }, 200, 86400);
  } catch (e) { return json({ error: 'Die Kennzahlen sind gerade nicht verfügbar.' }, 502, 60); }
}
