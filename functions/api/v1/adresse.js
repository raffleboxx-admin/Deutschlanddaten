// GET /api/v1/adresse?q=…  Ortssuche als Ausweg für die Seite, wenn Photon (komoot) im Browser nicht antwortet.
// Der Server fragt zuerst Photon, dann Nominatim (OpenStreetMap); beide Antworten werden einen Tag zwischengespeichert.
// Ausgabe im Format von Photon (features mit properties name, street, housenumber, postcode, city, state, countrycode, type),
// damit die Seite nur die Adresse tauscht. Mit lat und lon statt q: die nächste Adresse (Umkehrsuche).
import { json } from '../../../lib/core.js';

const KOPF = { headers: { 'user-agent': 'opendata-client (lagebild-dah.pages.dev)' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
const BOX = '5.8,47.2,15.1,55.1';

// Nominatim (format=geojson, addressdetails=1) in die Form von Photon bringen
export function ausNominatim(j) {
  if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return j.features.map((f) => { const p = f.properties || {}, a = p.address || {};
    const stadt = a.city || a.town || a.village || a.municipality || a.hamlet || null;
    const art = p.addresstype || p.type || null;
    return { type: 'Feature', geometry: f.geometry, properties: { name: p.name || (a.road ? null : stadt) || null, street: a.road || a.pedestrian || null, housenumber: a.house_number || null, postcode: a.postcode || null,
      city: stadt, county: a.county || null, state: a.state || null, countrycode: String(a.country_code || '').toUpperCase(), type: art === 'city' || art === 'town' || art === 'village' ? 'city' : art === 'county' ? 'county' : a.house_number ? 'house' : a.road ? 'street' : art, osm_value: p.type || null } }; })
    .filter((f) => f.geometry && f.properties.countrycode === 'DE');
}

// Abstand zum nächsten Punkt der Geometrie (Punkt oder Mittelpunkt des Umrisses), grob in km
export function abstandKm(lat, lon, g) {
  let c = g && g.coordinates; while (Array.isArray(c) && Array.isArray(c[0])) c = c[0];
  if (!Array.isArray(c)) return Infinity;
  const dy = (c[1] - lat) * 111.2, dx = (c[0] - lon) * 111.2 * Math.cos(lat * Math.PI / 180); return Math.hypot(dx, dy);
}

async function photon(holen, pfad) {
  const r = await holen('https://photon.komoot.io/' + pfad, { ...KOPF, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('Photon HTTP ' + r.status);
  const j = await r.json(); if (!j || !Array.isArray(j.features)) throw new Error('Photon: unerwartete Antwort');
  return j.features.filter((f) => (f.properties || {}).countrycode === 'DE');
}
async function nominatim(holen, pfad) {
  const r = await holen('https://nominatim.openstreetmap.org/' + pfad, { ...KOPF, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('Nominatim HTTP ' + r.status);
  const j = await r.json(); return ausNominatim(j.type === 'Feature' ? { features: [j] } : j);
}

// Steht eine Verwaltungsgrenze vorn (etwa „Freiburg“: ein Verwaltungsverband mit Mittelpunkt im Umland), die Stadt gleichen Namens
// aber weiter hinten („Freiburg im Breisgau“), kommt die Stadt nach vorn; sonst bleibt die Reihenfolge des Dienstes.
export function stadtZuerst(features, q) {
  const w = String(q || '').trim().toLowerCase().split(/[\s,]+/)[0]; if (!w || /\d/.test(q) || !features.length) return features;
  const p0 = features[0].properties || {};
  if (p0.osm_key !== 'boundary') return features;
  const i = features.findIndex((f) => { const p = f.properties || {}; return p.osm_key === 'place' && /^(city|town)$/.test(p.osm_value || '') && String(p.name || '').toLowerCase().startsWith(w); });
  return i > 0 ? [features[i], ...features.slice(0, i), ...features.slice(i + 1)] : features;
}

export async function onRequestGet(ctx, holen = fetch) {
  const u = new URL(ctx.request.url), q = (u.searchParams.get('q') || '').trim(), lat = parseFloat(u.searchParams.get('lat')), lon = parseFloat(u.searchParams.get('lon'));
  const um = isFinite(lat) && isFinite(lon), ebene = u.searchParams.get('ebene') === 'street' ? 'street' : u.searchParams.get('ebene') === 'house' ? 'house' : null;
  const radius = Math.min(Math.max(parseFloat(u.searchParams.get('radius')) || 0.3, 0.01), 2);
  if (!um && (q.length < 2 || q.length > 200)) return json({ error: 'Parameter q (2 bis 200 Zeichen) oder lat und lon.' }, 400, 0);
  if (um && (lat < 47 || lat > 55.2 || lon < 5.5 || lon > 15.5)) return json({ error: 'lat und lon müssen in Deutschland liegen.' }, 400, 0);
  const wege = um
    ? [['Photon (komoot)', () => photon(holen, `reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&lang=de&limit=1&radius=${radius}` + (ebene ? '&layer=' + ebene : ''))],
      ['Nominatim (OpenStreetMap)', async () => { const f = await nominatim(holen, `reverse?format=geojson&addressdetails=1&zoom=${ebene === 'street' ? 17 : 18}&accept-language=de&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`);
        // Nominatim nennt immer den nächsten Treffer: zu weit entfernte (über radius km) und bei ebene=house solche ohne Hausnummer weglassen
        return f.filter((x) => (ebene !== 'house' || x.properties.housenumber) && abstandKm(lat, lon, x.geometry) <= radius); }]]
    : [['Photon (komoot)', async () => stadtZuerst(await photon(holen, `api/?q=${encodeURIComponent(q)}&lang=de&limit=8&bbox=${BOX}`), q)], ['Nominatim (OpenStreetMap)', () => nominatim(holen, `search?format=geojson&addressdetails=1&countrycodes=de&limit=8&accept-language=de&q=${encodeURIComponent(q)}`)]];
  const fehler = [];
  for (const [name, hol] of wege) {
    try { const features = await hol(); if (features.length || name !== wege[0][0]) return json({ type: 'FeatureCollection', features, dienst: name, ausgefallen: fehler, quelle: name + ', Daten © OpenStreetMap-Mitwirkende', lizenz: 'ODbL 1.0' }, 200, 86400); }
    catch (e) { fehler.push(name + ': ' + String((e && e.message) || e).slice(0, 100)); }
  }
  return json({ error: 'Keine Ortssuche erreichbar.', ausgefallen: fehler }, 502, 0);
}
