import { datei } from './dateien.js';
// Verkehrsstärken an den automatischen Dauerzählstellen der BASt (Autobahnen und Bundesstraßen) im Umkreis.
// Dateiformat siehe tools/zaehlstellen/build.py. Entfernungen sind Luftlinie.
export const UMKREIS_STANDARD_KM = 15, UMKREIS_MAX_KM = 50, HOECHSTENS = 8;
export const HINWEIS = 'Automatische Dauerzählstellen an Autobahnen und Bundesstraßen, Jahresmittel aller Tage. Der Wert gilt für den Querschnitt an der Zählstelle, nicht für die Straße vor der Baustelle; Landes-, Kreis- und Gemeindestraßen haben keine solchen Zählstellen. Schwerverkehr: Busse und Lkw über 3,5 t.';

export async function zaehlstellenAusAssets(ctx, lon, lat, umkreisKm = UMKREIS_STANDARD_KM) {
  const r = await datei(ctx, '/data/zaehlstellen.json');
  if (!r.ok) throw new Error('Zählstellen nicht gefunden');
  const m = await r.json(), rad = Math.PI / 180, ky = 6371 * rad, kx = ky * Math.cos(lat * rad), ri = (a) => (a && a[1] != null ? { fernziel: a[0], dtv_kfz: a[1], spitzenstunde_kfz: a[2] } : null);
  const alle = [];
  for (const z of m.zaehlstellen) { const d = Math.hypot((z[1] - lon) * kx, (z[0] - lat) * ky); if (d > umkreisKm) continue;
    alle.push({ nr: z[2], name: z[3], land: z[4], strasse: z[5], entfernung_km: Math.round(d * 10) / 10, dtv_kfz: z[6], dtv_schwerverkehr: z[7], anteil_schwerverkehr_prozent: z[8], dtv_kfz_werktag: z[9], veraenderung_vorjahr_prozent: z[10], richtungen: [ri(z[11]), ri(z[12])].filter(Boolean), anmerkung: z[13], lat: z[0], lon: z[1] }); }
  alle.sort((a, b) => a.entfernung_km - b.entfernung_km);
  return { umkreis_km: umkreisKm, jahr: m.jahr, anzahl: alle.length, zaehlstellen: alle.slice(0, HOECHSTENS), hinweis: HINWEIS, quelle: m.quelle, lizenz: m.lizenz, stand: m.stand };
}
