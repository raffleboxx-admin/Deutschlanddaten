// Vorübergehend: prüft, ob Cloudflare einige Stadtdienste erreicht. Feste Liste, kein offener Abruf. Wird vor dem Merge entfernt.
const ZIELE = {
  koeln_cap: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&REQUEST=GetCapabilities',
  dortmund: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-tagesaktuell/exports/json',
  dortmund_geplant: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-geplant/exports/json',
  dortmund_meta: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-tagesaktuell',
  muenster: 'https://opendata.stadt-muenster.de/dataset/baustellen',
};
export async function onRequestGet() {
  const aus = {};
  await Promise.all(Object.entries(ZIELE).map(async ([k, u]) => { const t = Date.now();
    try { const r = await fetch(u, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(20000) }); const s = await r.text(); aus[k] = { status: r.status, ms: Date.now() - t, laenge: s.length, anfang: k === 'muenster' ? [...s.matchAll(/href="([^"]*(?:resource|download|\.json|\.csv|geojson)[^"]*)"/g)].map((m) => m[1]).slice(0, 30).join(' ') : k === 'koeln_cap' ? [...s.matchAll(/<(?:wfs:)?Name>([^<]*)</g)].map((m) => m[1]).join(' ') + ' ' + (s.match(/AccessConstraints>[^<]*/) || [''])[0] : s.slice(0, 2500) }; }
    catch (e) { aus[k] = { fehler: String(e), ms: Date.now() - t }; } }));
  return new Response(JSON.stringify(aus, null, 1), { headers: { 'content-type': 'application/json' } });
}
