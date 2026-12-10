// GET /api/v1/gemeinden?kreis=10046&format=csv  ->  alle Gemeinden eines Kreises mit ihren Kennzahlen als Tabelle
import { json, formatVon, ausgabe } from '../../../lib/core.js';
import { gemeindenImKreis } from '../../../lib/gemeinde.js';

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), f = formatVon(url), kreis = url.searchParams.get('kreis') || '';
  if (!f || f === 'geojson') return json({ error: 'Parameter format: json oder csv.' }, 400, 0);
  if (!/^\d{5}$/.test(kreis)) return json({ error: 'Parameter kreis: fünfstelliger Kreisschlüssel, zum Beispiel 10046.' }, 400, 0);
  try {
    const r = await gemeindenImKreis(ctx, kreis);
    if (!r) return json({ error: 'Unbekannter Kreisschlüssel.' }, 404, 3600);
    const m = r.meta, spalten = Object.fromEntries(m.felder.map((x) => [x.id, { name: x.name, einheit: x.einheit, zeit: x.zeit, tabelle: x.tabelle }]));
    return ausgabe(f, { kreis, anzahl: r.zeilen.length, spalten, hinweis: m.hinweis, quelle: m.quelle, lizenz: m.lizenz, stand: m.stand, gemeinden: r.zeilen }, r.zeilen,
      { quelle: m.quelle, lizenz: m.lizenz, stand: m.stand, zeitbezug: m.felder.map((x) => x.id + ' ' + x.zeit).join(', '), hinweis: m.hinweis }, 86400, 'gemeinden_' + kreis);
  } catch (e) { return json({ error: 'Die Gemeindedaten sind gerade nicht verfügbar.' }, 502, 60); }
}
