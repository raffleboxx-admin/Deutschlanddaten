// Erdbeben im Umkreis aus dem Katalog GEOFON des GFZ (CC BY 4.0), abgelegt von tools/erdbeben/build.py (Magnitude ab 2, seit 2000).
import { datei, massstab } from './dateien.js';

export const ERDBEBEN_RADIUS_M = 50000;
const HINWEIS = 'Beben ab Magnitude 2 seit dem Jahr 2000 im Umkreis von 50 km Luftlinie zum Epizentrum, aus dem weltweiten Katalog GEOFON des GFZ. Kleine Beben sind dort nicht vollständig erfasst; die Landeserdbebendienste kennen mehr. Die Liste sagt nichts über die Erdbebenzone nach DIN EN 1998-1/NA, die für die Bemessung eines Gebäudes gilt.';

export async function erdbebenAm(ctx, lon, lat, radius = ERDBEBEN_RADIUS_M) {
  const r = await datei(ctx, '/data/erdbeben.json');
  if (!r.ok) return null;
  const d = await r.json(), { kx, ky } = massstab(lat);
  const l = d.beben.map((b) => ({ zeit_utc: b[0], lat: b[1], lon: b[2], tiefe_km: b[3], magnitude: b[4], region: b[5], entfernung_m: Math.round(Math.hypot((b[2] - lon) * kx, (b[1] - lat) * ky)) })).filter((b) => b.entfernung_m <= radius);
  const st = l.reduce((a, b) => (!a || b.magnitude > a.magnitude ? b : a), null);
  return { gilt_fuer: `Umkreis ${radius / 1000} km, Magnitude ab ${d.magnitude_ab}, seit ${d.ab.slice(0, 4)}`, anzahl: l.length, anzahl_ab_magnitude_3: l.filter((b) => b.magnitude >= 3).length,
    staerkstes: st, juengste: l.slice().sort((a, b) => b.zeit_utc.localeCompare(a.zeit_utc)).slice(0, 5), hinweis: HINWEIS, quelle: d.quelle, quelle_url: d.quelle_url, lizenz: d.lizenz, namensnennung: d.namensnennung, stand: d.stand };
}
