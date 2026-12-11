// Vorübergehend: prüft, ob Cloudflare einige Stadtdienste erreicht. Feste Liste, kein offener Abruf. Wird vor dem Merge entfernt.
const ZIELE = {
  koeln: 'https://geoportal.stadt-koeln.de/wss/service/baustellen_wfs/guest?SERVICE=WFS&REQUEST=GetCapabilities',
  dortmund: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-tagesaktuell/exports/json',
  dortmund_geplant: 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-geplant/exports/json',
  muenster: 'https://opendata.stadt-muenster.de/dataset/baustellen',
  kiel: 'https://ims.kiel.de/geodatenextern/services/Stadtplan/LHKielWmsWfs/MapServer/WFSServer?request=GetCapabilities&service=WFS',
  heidelberg: 'https://www.heidelberg.de/site/Heidelberg2021/BSTXC/1254509/data.json',
};
export async function onRequestGet() {
  const aus = {};
  await Promise.all(Object.entries(ZIELE).map(async ([k, u]) => { const t = Date.now();
    try { const r = await fetch(u, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(20000) }); const s = await r.text(); aus[k] = { status: r.status, ms: Date.now() - t, laenge: s.length, anfang: s.slice(0, 300) }; }
    catch (e) { aus[k] = { fehler: String(e), ms: Date.now() - t }; } }));
  return new Response(JSON.stringify(aus, null, 1), { headers: { 'content-type': 'application/json' } });
}
