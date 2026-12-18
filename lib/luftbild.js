// Luftbild am Punkt (v1/luftbild): welcher Luftbilddienst des Landes den Punkt zeigt, dazu das Satellitenbild Sentinel-2
// und in Nordrhein-Westfalen die Jahrgänge der früheren Luftbilder mit Bildflugdatum (GetFeatureInfo der Ebene nw_hist_dop_info).
// Die Bilder selbst kommen als Kacheln über v1/wms (lib/wmskarte.js, Thema „luftbild“ und „zeitreise“).
import { kreisAt, geduldig } from './core.js';
import { kreiseGeo } from './dateien.js';
import { luftbildDienste, LAND } from './wmskarte.js';

const CACHE = { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true };
export const HINWEIS = 'Luftbilder (Digitale Orthophotos) der Vermessungsverwaltungen der Länder und das Satellitenbild Sentinel-2 des BKG. Das Aufnahmedatum ist je Land und Gebiet verschieden; ein Luftbild zeigt den Stand am Tag des Bildflugs, nicht heute. Frühere Jahrgänge bietet bislang nur Nordrhein-Westfalen offen an.';

/** Kachel (Web-Mercator) mit dem Punkt. */
export function kachelAm(lon, lat, z) {
  const n = 2 ** z, r = (lat * Math.PI) / 180;
  return { z, x: Math.floor(((lon + 180) / 360) * n), y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n) };
}

/** Jahrgänge der früheren Luftbilder NRW am Punkt: [{ jahr, datum, aufloesung_m }], jüngster zuerst. */
export function liesJahrgaenge(text) {
  const je = new Map();
  for (const block of String(text).split(/Feature \d+:/).slice(1)) {
    const datum = (block.match(/Bildflugdatum = '(\d{4}-\d{2}-\d{2})'/) || [])[1]; if (!datum) continue;
    const res = Number((block.match(/Bodenauflösung[^=]*= '([\d.]+)'/) || [])[1]);
    const jahr = Number(datum.slice(0, 4)), alt = je.get(jahr);
    if (!alt || datum < alt.datum) je.set(jahr, { jahr, datum, aufloesung_m: Number.isFinite(res) ? Math.round(res * 100) / 100 : null });
  }
  return [...je.values()].sort((a, b) => b.jahr - a.jahr);
}

async function jahrgaenge(holen, lon, lat) {
  const d = 0.0005, bbox = [lat - d, lon - d, lat + d, lon + d].map((v) => v.toFixed(6)).join(',');
  const u = 'https://www.wms.nrw.de/geobasis/wms_nw_hist_dop?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=nw_hist_dop_info&QUERY_LAYERS=nw_hist_dop_info&CRS=EPSG:4326&BBOX=' + bbox + '&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=text/plain&FEATURE_COUNT=300';
  const r = await holen(u, { cf: CACHE, headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('Status ' + r.status);
  const t = await r.text();
  if (!/GetFeatureInfo results/.test(t)) throw new Error('keine Auskunft');
  return liesJahrgaenge(t);
}

const aus = (d, mehr = '') => d && { dienst: d.id, name: d.name, kachel: `/api/v1/wms?dienst=${d.id}${mehr}&z={z}&x={x}&y={y}`, minzoom: d.minzoom, maxzoom: d.maxzoom, quelle: d.quelle, lizenz: d.lizenz };

export async function luftbildAm(ctx, lon, lat, holen = fetch) {
  holen = geduldig(holen);
  const ags = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!ags) return { gefunden: false, grund: 'Der Punkt liegt nicht in Deutschland.' };
  const land = ags.slice(0, 2), L = luftbildDienste(land);
  const erg = { gefunden: true, land: LAND[land][0], kachel_am_punkt: kachelAm(lon, lat, 17), luftbild: aus(L.land), satellit: aus(L.satellit),
    luftbild_fehlt: L.land ? null : 'Für ' + LAND[land][0] + ' gibt es hier kein offenes Luftbild; die Karte zeigt nur das Satellitenbild.', zeitreise: null };
  if (L.zeitreise) {
    try { const j = (await jahrgaenge(holen, lon, lat)).filter((x) => L.zeitreise.jahre.includes(x.jahr)); erg.zeitreise = { ...aus(L.zeitreise, '&jahr={jahr}'), jahrgaenge: j }; }
    catch (e) { erg.zeitreise = { ...aus(L.zeitreise, '&jahr={jahr}'), jahrgaenge: null, fehler: 'Der Dienst des Landes nennt die Jahrgänge gerade nicht.' }; }
  }
  return { ...erg, hinweis: HINWEIS };
}
