// Vorübergehend: prüft, ob Cloudflare einige Stadtdienste erreicht. Feste Liste, kein offener Abruf. Wird vor dem Merge entfernt.
const ZIELE = {
  einzel_urn: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=geojson&TYPENAMES=ms:strassenbauarbeiten&SRSNAME=urn:ogc:def:crs:EPSG::4326',
  einzel_4326: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=geojson&TYPENAMES=ms:strassenbauarbeiten&SRSNAME=EPSG:4326',
  zwei_ohne: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=geojson&TYPENAMES=ms:strassenbauarbeiten,ms:hochbau',
  wfs11: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&OUTPUTFORMAT=geojson&TYPENAME=ms:strassenbauarbeiten,ms:hochbau,ms:versorgungsarbeiten&SRSNAME=EPSG:4326',
};
export async function onRequestGet() {
  const aus = {};
  await Promise.all(Object.entries(ZIELE).map(async ([k, u]) => { const t = Date.now();
    try { const r = await fetch(u, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(20000) }); const s = await r.text(); aus[k] = { status: r.status, ms: Date.now() - t, laenge: s.length, anfang: k === 'koeln_cap' ? (s.match(/OutputFormats?>[\s\S]{0,600}/) || [''])[0] : (() => { try { const j = JSON.parse(s), f = j.features || []; const z = {}; for (const x of f) z[x.properties.Kategorie] = (z[x.properties.Kategorie] || 0) + 1; return JSON.stringify({ n: f.length, z, bsp: f.slice(0, 2), felder: [...new Set(f.flatMap((x) => Object.keys(x.properties)))] }); } catch (e) { return s.slice(0, 1500); } })() }; }
    catch (e) { aus[k] = { fehler: String(e), ms: Date.now() - t }; } }));
  return new Response(JSON.stringify(aus, null, 1), { headers: { 'content-type': 'application/json' } });
}
