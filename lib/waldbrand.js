// Waldbrand-Gefahrenindex (WBI) und Graslandfeuerindex (GLFI) des DWD an der nächsten Station, Vorhersage heute und sechs Tage
// (Climate Data Center, derived_germany/fire_danger_index/*/forecast/recent, CC BY 4.0; täglich gegen 4 Uhr UTC). Geprüft am 14. Dezember 2026.
import { massstab } from './dateien.js';

const CDC = 'https://opendata.dwd.de/climate_environment/CDC/derived_germany/fire_danger_index/';
const ART = { wald: ['woodland', 'v2-3--0', 'wbi'], gras: ['grassland', 'v2-0--0', 'glfi'] };
const TAG = { cacheTtlByStatus: { '200-299': 3600, '300-599': 0 }, cacheEverything: true };
const STUFEN = { 1: 'sehr geringe Gefahr', 2: 'geringe Gefahr', 3: 'mittlere Gefahr', 4: 'hohe Gefahr', 5: 'sehr hohe Gefahr' };
const pfad = (a) => `${CDC}${ART[a][0]}/forecast/recent/derived_germany_fire_danger_index_${ART[a][0]}_forecast_recent_`;

/** Stationsliste (Stationsindex; Höhe; Breite; Länge; Name; Bundesland), Text in Windows-1252. */
export function stationenAusText(t) {
  return t.split(/\r?\n/).slice(1).map((z) => z.split(';').map((x) => x.trim())).filter((f) => f.length >= 5 && /^\d+$/.test(f[0]))
    .map((f) => ({ id: f[0], hoehe_m: Number(f[1]), lat: Number(f[2]), lon: Number(f[3]), name: f[4], land: f[5] || null }));
}
/** Letzte Zeile der Stationsdatei: Termin und Stufen für heute bis in sechs Tagen. */
export function vorhersageAusCsv(t, feld) {
  const z = t.trim().split(/\r?\n/), kopf = z[0].split(';'), l = z[z.length - 1].split(';'); if (z.length < 2) return null;
  const termin = l[kopf.indexOf('Termin')] || '', tage = [];
  for (let i = 0; i <= 6; i++) { const j = kopf.indexOf(`${feld}_${i}`), v = j >= 0 ? Number(l[j]) : NaN; if (v >= 1 && v <= 5) tage.push({ in_tagen: i, stufe: v, text: STUFEN[v] }); }
  const d = termin.slice(0, 8); return tage.length ? { berechnet: d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null, tage } : null;
}
const gunzip = async (buf) => new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip'))).text();

async function art(a, lon, lat, holen) {
  const r = await holen(pfad(a) + ART[a][1] + '_stations_list.txt', { cf: { ...TAG, cacheTtlByStatus: { '200-299': 86400, '300-599': 0 } }, headers: { 'user-agent': 'opendata-client' } });
  if (!r.ok) throw new Error('Stationsliste ' + r.status);
  const st = stationenAusText(new TextDecoder('windows-1252').decode(await r.arrayBuffer())), { kx, ky } = massstab(lat);
  const nah = st.map((s) => ({ s, m: Math.hypot((s.lon - lon) * kx, (s.lat - lat) * ky) })).sort((x, y) => x.m - y.m).slice(0, 3);
  for (const { s, m } of nah) {
    try {
      const d = await holen(`${pfad(a)}${s.id}_${ART[a][1]}.csv.gz`, { cf: TAG, headers: { 'user-agent': 'opendata-client' } }); if (!d.ok) continue;
      const v = vorhersageAusCsv(await gunzip(await d.arrayBuffer()), ART[a][2]); if (!v) continue;
      return { station: { id: s.id, name: s.name, hoehe_m: s.hoehe_m, entfernung_km: Math.round(m / 100) / 10 }, ...v };
    } catch { /* nächste Station */ }
  }
  return null;
}

export async function waldbrandAm(lon, lat, holen = fetch) {
  const [w, g] = await Promise.all([art('wald', lon, lat, holen).catch(() => null), art('gras', lon, lat, holen).catch(() => null)]);
  if (!w && !g) throw new Error('Waldbrandindex nicht erreichbar');
  const heute = new Date().toISOString().slice(0, 10), alt = (x) => x && x.berechnet && x.berechnet < new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  return { waldbrand: w, grasland: g, veraltet: !!(alt(w) || alt(g)), stufen: STUFEN,
    hinweis: 'Waldbrand-Gefahrenindex (WBI) und Graslandfeuerindex (GLFI) des Deutschen Wetterdienstes an der nächsten Station, berechnet aus Wetter und Vorhersage, Stufe 1 bis 5. Außerhalb der Saison (etwa Oktober bis Februar) sind die Werte meist niedrig oder werden nicht fortgeschrieben. Sperrungen und Waldbetretungsverbote verfügen die Länder und Kreise.',
    quelle: 'Deutscher Wetterdienst, Climate Data Center: Waldbrand-Gefahrenindex und Graslandfeuerindex (Vorhersage)', quelle_url: CDC, lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString(), heute };
}
