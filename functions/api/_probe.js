// Vorübergehende Prüfung, ob Dienste der Stadt Köln von Cloudflare aus antworten. Wird vor dem Merge entfernt.
const U = [
  'https://geoportal.stadt-koeln.de/wss/service/komm_waermeplanung_wfs/guest?SERVICE=WFS&REQUEST=GetCapabilities',
  'https://geoportal.stadt-koeln.de/arcgis/services/politik_und_verwaltung/soziale_erhaltungssatzung/MapServer/WFSServer?request=GetCapabilities&service=WFS',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/planen_und_bauen/flaechennutzungsplan/MapServer/4?f=json',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/planen_und_bauen/stellplatzsatzung/MapServer?f=json',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/politik_und_verwaltung/soziale_erhaltungssatzung/MapServer?f=json',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/planen_und_bauen/flaechennutzungsplan/MapServer/4/query?where=1%3D1&outFields=*&returnGeometry=false&f=json&resultRecordCount=5',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/planen_und_bauen/stellplatzsatzung/MapServer/identify?geometry=6.958,50.941&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent=6.9,50.9,7.0,51.0&imageDisplay=600,600,96&returnGeometry=false&f=json',
  'https://geoportal.stadt-koeln.de/arcgis/rest/services/politik_und_verwaltung/soziale_erhaltungssatzung/MapServer/identify?geometry=6.94,50.95&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent=6.9,50.9,7.0,51.0&imageDisplay=600,600,96&returnGeometry=false&f=json',
];
export async function onRequestGet(ctx) {
  const i = Number(new URL(ctx.request.url).searchParams.get('i') || 0);
  try { const a = await fetch(U[i], { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(25000) }); const s = await a.text(); return new Response(`${a.status} ${s.length}\n${s.slice(0, 6000)}`); } catch (e) { return new Response('Fehler ' + e.message); }
}
