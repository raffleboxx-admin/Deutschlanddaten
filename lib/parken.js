// Parkhäuser, Parkplätze und Fahrradabstellanlagen im Umkreis aus ParkAPI von MobiData BW (Baden-Württemberg),
// nur aus Quellen mit offener Lizenz (CC BY 4.0, CC0, dl-de/by-2-0); andere werden gezählt, aber nicht gezeigt. Geprüft am 14. Dezember 2026.
import { massstab } from './dateien.js';

const API = 'https://api.mobidata-bw.de/park-api/api/public/v3/';
const KURZ = { cacheTtlByStatus: { '200-299': 120, '300-599': 0 }, cacheEverything: true };
const TAG = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const H = { 'user-agent': 'opendata-client', accept: 'application/json' };
const ART = { CAR_PARK: 'Parkhaus', UNDERGROUND: 'Tiefgarage', LEVELS: 'Parkhaus', ON_STREET: 'Straßenrand', OFF_STREET_PARKING_GROUND: 'Parkplatz', SHED: 'Fahrradhaus', STANDS: 'Fahrradbügel', LOCKERS: 'Fahrradboxen', WALL_LOADING: 'Vorderradhalter', TWO_TIER: 'Doppelstockparker', BUILDING: 'Fahrradparkhaus', FLOOR: 'Bodenmarkierung', OTHER: 'sonstige' };

/** Lizenz einer Quelle als offene Kurzform oder null. */
export function offeneLizenz(t) {
  const s = String(t || '').toLowerCase().replace(/[\s\-–.()/]/g, '');
  if (/^cc0|cc010|^cczero/.test(s)) return 'CC0-1.0';
  if (/ccby40|creativecommonsnamensnennung40/.test(s)) return 'CC BY 4.0';
  if (/dldeby20|datenlizenzdeutschlandnamensnennungversion20/.test(s)) return 'dl-de/by-2-0';
  if (/dldezero20|datenlizenzdeutschlandzeroversion20/.test(s)) return 'dl-de/zero-2-0';
  return null;
}

export async function parkenAm(lon, lat, umkreis = 1000, holen = fetch) {
  const [rq, rp] = await Promise.all([holen(API + 'sources', { cf: TAG, headers: H }), holen(`${API}parking-sites?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&radius=${umkreis}&limit=1000`, { cf: KURZ, headers: H })]);
  if (!rq.ok || !rp.ok) throw new Error('ParkAPI ' + rq.status + ' ' + rp.status);
  const quellen = new Map((await rq.json()).items.map((q) => [q.id, { uid: q.uid, name: q.name, lizenz: offeneLizenz(q.attribution_license), urheber: q.attribution_contributor || q.name }]));
  const { kx, ky } = massstab(lat), alle = (await rp.json()).items || [], zurueck = new Set(), genutzt = new Map();
  const liste = alle.map((p) => {
    const q = quellen.get(p.source_id); if (!q || !q.lizenz) { zurueck.add(q ? q.name : String(p.source_id)); return null; }
    genutzt.set(p.source_id, q);
    const rt = p.has_realtime_data && p.realtime_free_capacity != null;
    return { name: p.name, art: ART[p.type] || p.type || null, zweck: p.purpose === 'BIKE' ? 'Fahrrad' : p.purpose === 'CAR' ? 'Auto' : p.purpose || null,
      entfernung_m: Math.round(Math.hypot((p.lon - lon) * kx, (p.lat - lat) * ky)), adresse: p.address || null, stellplaetze: p.capacity ?? null,
      frei: rt ? p.realtime_free_capacity : null, frei_stand: rt ? p.realtime_data_updated_at : null, geoeffnet: p.realtime_opening_status ? p.realtime_opening_status === 'OPEN' : null,
      gebuehr: p.fee_description || (p.has_fee === false ? 'kostenlos' : null), oeffnungszeiten: p.opening_hours || null, max_hoehe_cm: p.max_height ?? null,
      park_and_ride: Array.isArray(p.park_and_ride_type) && p.park_and_ride_type.length > 0, behindertenplaetze: ((p.restrictions || []).find((r) => r.type === 'DISABLED') || {}).capacity ?? null,
      behinderten: /_disabled/.test(q.uid || ''), ladeplaetze: ((p.restrictions || []).find((r) => r.type === 'CHARGING') || {}).capacity ?? null, quelle: q.urheber, lizenz: q.lizenz, link: p.public_url || null };
  }).filter((x) => x && x.entfernung_m <= umkreis).sort((a, b) => a.entfernung_m - b.entfernung_m);
  const bp = liste.filter((x) => x.behinderten), auto = liste.filter((x) => x.zweck !== 'Fahrrad' && !x.behinderten), rad = liste.filter((x) => x.zweck === 'Fahrrad' && !x.behinderten);
  for (const x of liste) delete x.behinderten;
  return { anfrage: { lat, lon, umkreis_m: umkreis }, abgedeckt: alle.length > 0 || (lon > 7.4 && lon < 10.6 && lat > 47.5 && lat < 49.8),
    auto: { anzahl: auto.length, mit_belegung: auto.filter((x) => x.frei != null).length, liste: auto.slice(0, 10) }, fahrrad: { anzahl: rad.length, liste: rad.slice(0, 6) }, behindertenparkplaetze: { anzahl: bp.length, naechster: bp[0] || null },
    zurueckgehalten: { anzahl: alle.length - liste.length - alle.filter((p) => { const q = quellen.get(p.source_id); return q && q.lizenz && Math.hypot((p.lon - lon) * kx, (p.lat - lat) * ky) > umkreis; }).length, quellen: [...zurueck].slice(0, 10), grund: 'Quelle nennt keine offene Lizenz' },
    quellen: [...new Map([...genutzt.values()].map((q) => [q.urheber + q.lizenz, { name: q.urheber, lizenz: q.lizenz }])).values()],
    hinweis: 'Parkhäuser, Parkplätze und Fahrradabstellanlagen aus ParkAPI von MobiData BW (Land Baden-Württemberg), nur aus Quellen mit offener Lizenz. Freie Plätze nur, wo die Quelle sie laufend meldet. Außerhalb Baden-Württembergs gibt es in dieser Quelle kaum Einträge. Entfernungen in Luftlinie.',
    quelle: 'MobiData BW, ParkAPI (Nahverkehrsgesellschaft Baden-Württemberg), mit den Lizenzen der einzelnen Quellen', quelle_url: 'https://mobidata-bw.de/', lizenz: 'je Eintrag (CC BY 4.0, CC0-1.0, dl-de/by-2-0)', abgerufen: new Date().toISOString() };
}
