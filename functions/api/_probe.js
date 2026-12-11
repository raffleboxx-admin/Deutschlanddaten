// Vorübergehend: prüft, ob Cloudflare einige Stadtdienste erreicht. Feste Liste, kein offener Abruf. Wird vor dem Merge entfernt.
const ZIELE = {
  koeln: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:strassenbauarbeiten&COUNT=3&OUTPUTFORMAT=geojson&SRSNAME=EPSG:4326',
  koeln_cap: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&REQUEST=GetCapabilities',
  dortmund_n: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-tagesaktuell/records?limit=1',
  dortmund_g: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-geplant/records?limit=1',
};
export async function onRequestGet() {
  const aus = {};
  await Promise.all(Object.entries(ZIELE).map(async ([k, u]) => { const t = Date.now();
    try { const r = await fetch(u, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(20000) }); const s = await r.text(); aus[k] = { status: r.status, ms: Date.now() - t, laenge: s.length, anfang: k === 'koeln_cap' ? (s.match(/OutputFormats?>[\s\S]{0,600}/) || [''])[0] : s.slice(0, 3000) }; }
    catch (e) { aus[k] = { fehler: String(e), ms: Date.now() - t }; } }));
  return new Response(JSON.stringify(aus, null, 1), { headers: { 'content-type': 'application/json' } });
}
