import { datei } from './dateien.js';
// Gemeinsame Helfer für die Pages Functions. Keine Abhängigkeiten.
export const json = (body, status = 200, ttl = 300) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${ttl}`,
      'access-control-allow-origin': '*',
    },
  });

// Ausgabeformat: ?format=csv oder ?format=geojson liefert die Liste einer Antwort als Tabelle oder als Punkte; ohne Parameter JSON.
// zeilen: flache Objekte; lon/lat (wenn vorhanden) werden zur Geometrie; geometrie(z) kann eine eigene liefern. kopf: Angaben zu Quelle, Lizenz und Stand.
export const FORMATE = ['json', 'csv', 'geojson'];
export function formatVon(url) { const f = (url.searchParams.get('format') || 'json').toLowerCase(); return FORMATE.includes(f) ? f : null; }
const zelle = (v) => { if (v == null) return ''; if (typeof v === 'number') return String(v).replace('.', ','); const s = Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function ausgabe(format, body, zeilen, kopf, ttl = 300, name = 'daten', geometrie = null) {
  if (format === 'csv') {
    const spalten = []; for (const z of zeilen) for (const k of Object.keys(z)) if (z[k] !== undefined && !spalten.includes(k)) spalten.push(k);
    const anm = Object.entries(kopf).filter(([, v]) => v).map(([k, v]) => '# ' + k + ': ' + String(v).replace(/\s+/g, ' '));
    const text = '\ufeff' + [...anm, spalten.join(';'), ...zeilen.map((z) => spalten.map((k) => zelle(z[k])).join(';'))].join('\r\n') + '\r\n';
    return new Response(text, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}.csv"`, 'cache-control': `public, max-age=${ttl}`, 'access-control-allow-origin': '*' } });
  }
  if (format === 'geojson') {
    const features = zeilen.map((z) => { const { lon, lat, ...rest } = z, g = geometrie ? geometrie(z) : (lon != null && lat != null ? { type: 'Point', coordinates: [lon, lat] } : null); return { type: 'Feature', geometry: g, properties: Object.fromEntries(Object.entries(geometrie ? z : rest).filter(([k]) => k[0] !== '_')) }; });
    return new Response(JSON.stringify({ type: 'FeatureCollection', ...kopf, features }), { headers: { 'content-type': 'application/geo+json; charset=utf-8', 'cache-control': `public, max-age=${ttl}`, 'access-control-allow-origin': '*' } });
  }
  return json(body, 200, ttl);
}
export const FORMAT_FEHLER = 'Parameter format: json, csv oder geojson.';

export const inGermany = (lat, lon) => lat >= 47.2 && lat <= 55.1 && lon >= 5.8 && lon <= 15.1;

export function coords(url) {
  const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
  if (!url.searchParams.get('lat') || !url.searchParams.get('lon') || !Number.isFinite(lat) || !Number.isFinite(lon)) return { error: 'Parameter lat und lon fehlen oder sind keine Zahlen.' };
  if (!inGermany(lat, lon)) return { error: 'Die Koordinate liegt außerhalb Deutschlands.' };
  return { lat, lon };
}

export async function asset(ctx, path) {
  const res = await datei(ctx, path);
  if (!res.ok) throw new Error(`Datei ${path} nicht gefunden`);
  return res.json();
}

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const inPolygon = (poly, x, y) => inRing(poly[0], x, y) && !poly.slice(1).some((hole) => inRing(hole, x, y));

/** AGS des Kreises, in dem der Punkt liegt, sonst null. */
export function kreisAt(geo, lon, lat) {
  for (const f of geo.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some((p) => inPolygon(p, lon, lat))) return f.properties.ags;
  }
  return null;
}

const MIN_FAELLE = 20;
const round = (v, d) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Alle Ebenen eines Kreises im einheitlichen Modulformat. */
export function profile(meta, kreise, ags) {
  const k = kreise.find((x) => x.ags === ags);
  if (!k) return null;
  const pop = kreise.reduce((s, x) => s + x.pop, 0);
  const est = (meta.geschaetzt_2019 || []).includes(ags);
  const module = meta.ebenen.map((l) => {
    const v = k.v[l.id] || [];
    const base = { module: l.id, gruppe: l.gruppe, name: l.name, beschreibung: l.text, as_of: String(l.jahr), license: l.lizenz || 'dl-de/by-2-0', lizenz: l.lizenz || 'dl-de/by-2-0', hinweis: l.hinweis || null };
    if (v[0] == null) return { ...base, status: 'no_data', value: null };
    if (l.art === 'wert') return { ...base, status: 'ok', value: v[0], unit: l.einheit, bund: l.bund };
    const total = kreise.reduce((s, x) => s + (x.v[l.id][0] || 0), 0);
    const out = { ...base, status: 'ok', value: round((v[0] / k.pop) * 1e5, 1), unit: `${l.wort} je 100.000 Einwohner`, faelle: v[0], bund: round((total / pop) * 1e5, 1) };
    if (v[0] < MIN_FAELLE) { out.kleine_fallzahl = true; out.hinweis_fallzahl = `Unter ${MIN_FAELLE} Fälle: Die Häufigkeit schwankt bei so kleinen Zahlen stark und trägt keinen Vergleich.`; }
    if (l.aq && v[1] != null && v[0] >= 20) out.aufklaerungsquote = round((v[1] / v[0]) * 100, 1);
    if (l.trend && v[2] != null && v[2] >= 20) {
      out.veraenderung_seit_2019_prozent = round(((v[0] / k.pop) / (v[2] / k.pop19) - 1) * 100, 1);
      if (est) { out.vergleich_2019_geschaetzt = true; out.hinweis_trend = 'Das Kreisgebiet hat sich seit 2019 geändert; der Vergleich mit 2019 ist nur eine Näherung.'; }
    }
    return out;
  });
  return { ags: k.ags, name: k.name, typ: k.bez, land: k.land, einwohner: k.pop, ebene: 'Kreis', quelle: meta.quelle, hinweis: meta.hinweis, module };
}

// Manche Dienste (Geoportal Berlin) schicken zeitweise eine Fehlermeldung mit Status 200. Die bliebe trotz cacheTtlByStatus einen Tag im
// Cache. Dieser Abruf liest den Text und fragt bei einer solchen Meldung einmal mit einem Zusatz in der Adresse neu.
export function geduldig(holen) {
  return async (url, opt) => {
    const a = await holen(url, opt); if (!a.ok || typeof url !== 'string') return a;
    const s = await a.text();
    if (!/ServiceException|ExceptionReport/.test(s.slice(0, 3000))) return new Response(s, { status: a.status, headers: a.headers });
    return holen(url + (url.includes('?') ? '&' : '?') + '_v=1', opt);
  };
}

// Adresse für eine WMS-Abfrage GetFeatureInfo am Punkt (Mitte eines kleinen Ausschnitts in EPSG:4326).
// d: halbe Kantenlänge des Ausschnitts in Grad; format wird unverändert eingesetzt (bei Bedarf vorher mit encodeURIComponent);
// mehr: weitere Parameter, mit & beginnend. In 1.3.0 steht die Breite zuerst in BBOX, in 1.1.1 die Länge.
export function wmsPunkt(basis, ebenen, lon, lat, { version = '1.3.0', format = 'application/json', d = 0.0003, anzahl = 10, mehr = '' } = {}) {
  const v13 = version === '1.3.0', f5 = (v) => v.toFixed(5), box = v13 ? [lat - d, lon - d, lat + d, lon + d] : [lon - d, lat - d, lon + d, lat + d];
  return `${basis}${basis.includes('?') ? '&' : '?'}SERVICE=WMS&VERSION=${version}&REQUEST=GetFeatureInfo&STYLES=&${v13 ? 'CRS' : 'SRS'}=EPSG:4326&BBOX=${box.map(f5).join(',')}`
    + `&WIDTH=101&HEIGHT=101&${v13 ? 'I=50&J=50' : 'X=50&Y=50'}&FORMAT=image/png&FEATURE_COUNT=${anzahl}&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=${format}${mehr}`;
}

// Klasse „nur nicht kommerziell“: Quellen, deren Herausgeber die gewerbliche Nutzung ausschließt oder von einer Genehmigung abhängig macht.
// Die Schnittstelle gibt sie nur aus, wenn der Abrufende mit ?nutzung=nichtkommerziell bestätigt, die Angaben nicht kommerziell zu nutzen;
// sonst nennt sie, was zurückgehalten wurde. Jeder Eintrag aus einer solchen Quelle trägt nutzung: NK.klasse.
export const NK = { klasse: 'nur nicht kommerziell', parameter: 'nutzung=nichtkommerziell',
  freischalten: 'Diese Angaben gibt der Herausgeber nur für nicht kommerzielle Zwecke frei. Wer sie nicht kommerziell nutzt, wiederholt die Anfrage mit nutzung=nichtkommerziell und bestätigt damit diese Nutzung.' };
export const nkBestaetigt = (url) => String(url.searchParams.get('nutzung') || '').toLowerCase().replace(/[^a-z]/g, '') === 'nichtkommerziell';
// Angabe für die Antwort: enthalten (bestätigt) oder zurückgehalten (nicht bestätigt), mit Bedingung und Quelle
export const nkAngabe = (bestaetigt, teile, bedingung, quelle, lizenz) => ({ klasse: NK.klasse, bestaetigt, [bestaetigt ? 'enthalten' : 'zurueckgehalten']: teile, bedingung, quelle, lizenz, ...(bestaetigt ? {} : { freischalten: NK.freischalten }) });

// GetFeatureInfo als text/xml (MapServer, ArcGIS, deegree, z. B. geodienste.bremen.de): je Objekt ein Satz Feld → Text,
// dazu _ebene aus fid („Ebene_esri_1“, „Ebene.12“) oder Elementname. Leere und „Null“ werden weggelassen.
export function gfiXml(s) {
  s = String(s || ''); if (!/FeatureCollection|FeatureInfoResponse|msGMLOutput/.test(s)) throw new Error('unerwartete Antwort');
  const ent = (t) => t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  return [...s.matchAll(/<gml:featureMember>\s*<([\w:]+)([^>]*)>([\s\S]*?)<\/\1>\s*<\/gml:featureMember>/g)].map((m) => {
    const fid = (m[2].match(/fid="([^"]*)"/) || [])[1] || '';
    const o = { _ebene: fid ? fid.replace(/(_esri)?[._]\d+$/, '') : m[1].replace(/^\w+:/, '') };
    for (const f of m[3].matchAll(/<(?:\w+:)?(\w+)>([^<]*)<\/(?:\w+:)?\1>/g)) { const v = ent(f[2]).replace(/\s+/g, ' ').trim(); if (v && !/^null$/i.test(v)) o[f[1]] = v; }
    return o;
  });
}
