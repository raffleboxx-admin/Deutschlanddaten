// Leihräder in der Nähe: Stationen mit freien Rädern und frei abgestellte Räder aus den GBFS-Feeds von nextbike (CC0-1.0).
// Welche Systeme es gibt und wo, steht in public/data/sharing/systeme.json (tools/sharing/build.py); Stationen und Räder laufend.
import { massstab } from './dateien.js';
import { asset } from './core.js';

const KURZ = { cacheTtlByStatus: { '200-299': 60, '300-599': 0 }, cacheEverything: true };
const TAG = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
const GBFS = 'https://gbfs.nextbike.net/maps/gbfs/v2/';

async function feed(holen, sys, name, cf) {
  const r = await holen(`${GBFS}${sys}/de/${name}.json`, { cf, headers: { 'user-agent': 'opendata-client' } });
  if (!r.ok) throw new Error(name + ' ' + r.status);
  return (await r.json()).data;
}

/** Stationen und Räder eines Systems im Umkreis; arten: vehicle_type_id -> 'e' (Pedelec), 'l' (Lastenrad) oder 'f' (Fahrrad). */
export function auswerten(info, status, raeder, typen, lon, lat, umkreis) {
  const { kx, ky } = massstab(lat), m = (x, y) => Math.round(Math.hypot((x - lon) * kx, (y - lat) * ky));
  const art = {}; for (const t of typen || []) art[t.vehicle_type_id] = /cargo/.test(t.form_factor || '') ? 'l' : /electric/.test(t.propulsion_type || '') ? 'e' : 'f';
  const st = new Map((status || []).map((s) => [s.station_id, s]));
  const stationen = (info || []).map((s) => ({ s, d: m(s.lon, s.lat) })).filter((x) => x.d <= umkreis).sort((a, b) => a.d - b.d).map(({ s, d }) => {
    const z = st.get(s.station_id) || {}, n = { e: 0, l: 0 };
    for (const v of z.vehicle_types_available || []) { const a = art[v.vehicle_type_id]; if (a === 'e' || a === 'l') n[a] += v.count || 0; }
    return { name: s.name, entfernung_m: d, lat: s.lat, lon: s.lon, raeder_frei: z.num_bikes_available ?? null, davon_pedelecs: n.e, davon_lastenraeder: n.l,
      plaetze_frei: z.num_docks_available ?? null, virtuell: !!s.is_virtual_station, in_betrieb: z.is_renting !== false && z.is_installed !== false, link: (s.rental_uris && s.rental_uris.web) || null };
  });
  const frei = (raeder || []).filter((b) => !b.station_id && !b.is_disabled && !b.is_reserved).map((b) => ({ d: m(b.lon, b.lat), a: art[b.vehicle_type_id] || 'f' })).filter((b) => b.d <= umkreis);
  return { stationen, frei_abgestellt: { anzahl: frei.length, pedelecs: frei.filter((b) => b.a === 'e').length, lastenraeder: frei.filter((b) => b.a === 'l').length, naechstes_m: frei.length ? Math.min(...frei.map((b) => b.d)) : null } };
}

export async function sharingAm(ctx, lon, lat, umkreis = 500, holen = fetch) {
  const meta = await asset(ctx, '/data/sharing/systeme.json'), { kx, ky } = massstab(lat);
  const ab = (s) => Math.hypot(Math.max(s.bbox[0] - lon, 0, lon - s.bbox[2]) * kx, Math.max(s.bbox[1] - lat, 0, lat - s.bbox[3]) * ky);
  const sys = meta.systeme.map((s) => ({ ...s, ab: ab(s) })).filter((s) => s.ab <= umkreis).sort((a, b) => a.ab - b.ab || b.stationen - a.stationen).slice(0, 3);
  const basis = { anfrage: { lat, lon, umkreis_m: umkreis }, hinweis: 'Leihräder von nextbike und den Systemen, die nextbike für Städte und Verbünde betreibt, aus den offenen GBFS-Feeds (Stand jede Minute). Andere Anbieter (E-Scooter, Carsharing, Call a Bike) fehlen, weil ihre Feeds keine offene Lizenz nennen. Entfernungen in Luftlinie.',
    quelle: 'nextbike GmbH, GBFS 2.3 (gbfs.nextbike.net)', quelle_url: 'https://gbfs.nextbike.net/', lizenz: 'CC0-1.0', systeme_stand: meta.stand };
  if (!sys.length) return { ...basis, abgedeckt: false, systeme: [], stationen: [], frei_abgestellt: null, grund: 'Kein nextbike-System in der Nähe.' };
  const teile = await Promise.all(sys.map(async (s) => {
    try {
      const [i, z, r, t] = await Promise.all([feed(holen, s.id, 'station_information', TAG), feed(holen, s.id, 'station_status', KURZ), feed(holen, s.id, 'free_bike_status', KURZ).catch(() => ({ bikes: [] })), feed(holen, s.id, 'vehicle_types', TAG).catch(() => ({ vehicle_types: [] }))]);
      const a = auswerten(i.stations, z.stations, r.bikes, t.vehicle_types, lon, lat, umkreis);
      return { s, a };
    } catch (e) { return { s, fehler: 'Feed nicht erreichbar.' }; }
  }));
  if (teile.every((t) => t.fehler)) throw new Error('nextbike nicht erreichbar');
  const ok = teile.filter((t) => !t.fehler), stationen = ok.flatMap((t) => t.a.stationen.map((x) => ({ system: t.s.name, ...x }))).sort((a, b) => a.entfernung_m - b.entfernung_m);
  const fr = ok.map((t) => t.a.frei_abgestellt), nz = fr.map((f) => f.naechstes_m).filter((x) => x != null);
  return { ...basis, abgedeckt: true, systeme: teile.map((t) => ({ id: t.s.id, name: t.s.name, url: t.s.url, ...(t.fehler ? { fehler: t.fehler } : {}) })),
    anzahl_stationen: stationen.length, raeder_an_stationen: stationen.reduce((n, x) => n + (x.raeder_frei || 0), 0), stationen: stationen.slice(0, 12),
    frei_abgestellt: { anzahl: fr.reduce((n, f) => n + f.anzahl, 0), pedelecs: fr.reduce((n, f) => n + f.pedelecs, 0), lastenraeder: fr.reduce((n, f) => n + f.lastenraeder, 0), naechstes_m: nz.length ? Math.min(...nz) : null } };
}
