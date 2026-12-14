// Betriebe mit gemeldeten Schadstofffreisetzungen im Umkreis aus dem deutschen PRTR (Umweltbundesamt, thru.de).
// Datei aus tools/emissionen/build.py: jüngstes Berichtsjahr, Freisetzungen in Luft, Wasser, Boden je Betrieb, Werte unverändert.
import { datei, massstab } from './dateien.js';

export const RADIUS_STANDARD_M = 5000, RADIUS_MAX_M = 20000, HOECHSTENS = 20;
const HINWEIS = 'Betriebe, die für das Berichtsjahr eine Freisetzung über dem Schwellenwert der PRTR-Verordnung gemeldet haben, mit allen gemeldeten Mengen in Kilogramm je Jahr. Kleinere Betriebe und Mengen unter dem Schwellenwert fehlen. Die Menge sagt nichts darüber, wie viel davon am Punkt ankommt; Entfernung in Luftlinie zum gemeldeten Standort. Abfälle und Abwasser zur Kläranlage sind nicht enthalten.';

export async function emissionenAusAssets(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const r = await datei(ctx, '/data/emissionen.json');
  if (!r.ok) throw new Error('PRTR-Daten fehlen');
  const d = await r.json(), { kx, ky } = massstab(lat);
  const l = [];
  for (const b of d.betriebe) { const m = Math.hypot((b.lon - lon) * kx, (b.lat - lat) * ky); if (m <= radius) l.push({ b, m }); }
  l.sort((a, b) => a.m - b.m);
  const betriebe = l.slice(0, HOECHSTENS).map(({ b, m }) => ({ name: b.name, ort: b.ort, branche: b.branche, taetigkeit: b.taetigkeit, lat: b.lat, lon: b.lon, entfernung_m: Math.round(m),
    freisetzungen: b.f.map((f) => ({ kompartiment: f[0], schadstoff: f[1], kg_je_jahr: f[2], bestimmungsmethode: f[3] })) }));
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, berichtsjahr: d.berichtsjahr, anzahl: l.length, betriebe, ...(l.length > HOECHSTENS ? { gekuerzt_auf: HOECHSTENS } : {}),
    hinweis: HINWEIS, quelle: d.quelle, quelle_url: d.quelle_url, lizenz: d.lizenz, stand: d.stand };
}
