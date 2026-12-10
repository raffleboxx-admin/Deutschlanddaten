// GET /api/v1/standort?lat=53.55&lon=9.99  ->  Standort-Check für die Baustelle: Geologie, Boden, Grundwasserleiter (BGR), Hochwassergefahrenflächen (BfG) und Schutzgebiete (BfN) am Punkt, Baugenehmigungen im Kreis
import { json, coords, asset, kreisAt } from '../../../lib/core.js';

const BGR = 'https://services.bgr.de/wms/', BFG = 'https://geoportal.bafg.de/arcgis1/services/INSPIRE/NZ/MapServer/WmsServer';
const BUEK_LAYER = Array.from({ length: 57 }, (_, i) => i).join(',');
const SZENARIO = { high: 'häufiges Hochwasser (hohe Wahrscheinlichkeit)', medium: 'mittleres Hochwasser (etwa hundertjährlich)', 'low/extrem': 'seltenes oder extremes Hochwasser' };
const ART = { fluvial: 'Fluss', seaWater: 'Küste und Sturmflut' };
const w = (v) => (v == null || v === 'Null' || v === '' || v === 'keine Angaben' ? null : String(v).replace(/\*/g, ''));

function gfi(basis, lon, lat, layer, format) {
  const d = 0.0005, bbox = [lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(5)).join(',');
  return `${basis}${basis.includes('?') ? '&' : '?'}SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&SRS=EPSG:4326&BBOX=${bbox}&WIDTH=101&HEIGHT=101&X=50&Y=50&LAYERS=${layer}&QUERY_LAYERS=${layer}&STYLES=&FEATURE_COUNT=10&INFO_FORMAT=${encodeURIComponent(format)}`;
}
async function bgr(pfad, lon, lat, layer) {
  const r = await fetch(gfi(BGR + pfad, lon, lat, layer, 'application/geo+json'), { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) throw new Error('BGR ' + r.status);
  return ((await r.json()).features || []).map((f) => ({ ...f.properties, _layer: f.layerName }));
}
const BFN = 'https://geodienste.bfn.de/ogc/wms/schutzgebiet';
// Ebenen des Dienstes „Bundesamt für Naturschutz: Schutzgebiete“ und ihre Bezeichnung auf der Seite
export const SCHUTZ = { Naturschutzgebiete: 'Naturschutzgebiet', Nationalparke: 'Nationalpark', Nationale_Naturmonumente: 'Nationales Naturmonument', Fauna_Flora_Habitat_Gebiete: 'FFH-Gebiet (Natura 2000)', Vogelschutzgebiete: 'Vogelschutzgebiet (Natura 2000)',
  Biosphaerenreservate: 'Biosphärenreservat', Landschaftsschutzgebiete: 'Landschaftsschutzgebiet', Naturparke: 'Naturpark' };
export function schutzgebieteAusGeojson(j) {
  const gebiete = [];
  for (const f of (j && j.features) || []) {
    const p = f.properties || {}, art = SCHUTZ[f.layerName]; if (!art) continue;
    const nk = Object.keys(p).find((k) => /^name$/i.test(k)) || Object.keys(p).find((k) => /name/i.test(k)), name = nk ? w(p[nk]) : null;
    if (gebiete.some((g) => g.art === art && g.name === name)) continue;
    const jahr = Number(p.JAHR); gebiete.push({ art, name, ausgewiesen_seit: jahr > 1800 && jahr < 2100 ? jahr : null, verordnung: /^https?:\/\//.test(p.LEG_LINK || '') ? p.LEG_LINK : null });
  }
  const folge = Object.values(SCHUTZ); gebiete.sort((a, b) => folge.indexOf(a.art) - folge.indexOf(b.art));
  return { in_schutzgebiet: gebiete.length > 0, gebiete };
}
const BFG_AM = 'https://geoportal.bafg.de/arcgis1/services/INSPIRE/AM/MapServer/WmsServer';
// Ebenen des INSPIRE-Dienstes „Bewirtschaftungsgebiete“ der BfG (Daten der Länder aus dem Berichtsportal WasserBLIcK)
export const WASSER = { 'AM.DrinkingWaterProtectionArea': 'Trinkwasserschutzgebiet', 'AM.MineralSpringProtectionArea': 'Heilquellenschutzgebiet', 'AM.Floodplain': 'Überschwemmungsgebiet' };
export function wasserAusGeojson(j) {
  const gebiete = [], leer = (s) => (s == null || /^null$/i.test(String(s).trim()) || !String(s).trim() ? null : w(s));
  for (const f of (j && j.features) || []) {
    const p = f.properties || {}; let art = WASSER[f.layerName]; if (!art) continue;
    if (f.layerName === 'AM.Floodplain' && p.specialisedZoneType === 'establishedFloodplain') art = 'Festgesetztes Überschwemmungsgebiet';
    const name = leer(p.Name), kennung = leer(p.thematicIdentifier);
    if (gebiete.some((g) => g.art === art && g.name === name && g.kennung === kennung)) continue;
    gebiete.push({ art, name, kennung });
  }
  return { in_wasserschutzgebiet: gebiete.some((g) => /schutzgebiet$/.test(g.art)), in_ueberschwemmungsgebiet: gebiete.some((g) => /berschwemmungsgebiet$/.test(g.art)), gebiete };
}
const versuch = async (f, fehler) => { try { return await f(); } catch (e) { return { fehler }; } };

export function hochwasserAusXml(xml) {
  const flaechen = [...xml.matchAll(/<FIELDS\b[^>]*>/g)].map((m) => ({ w: (m[0].match(/LikelihoodOfOccurrence="([^"]*)"/) || [])[1], a: (m[0].match(/SpecificHazardType="([^"]*)"/) || [])[1] })).filter((x) => x.w);
  const folge = ['high', 'medium', 'low/extrem'], szenarien = [];
  for (const k of folge) for (const x of flaechen) if (x.w === k && !szenarien.some((s) => s.kennung === k && s.art_kennung === x.a)) szenarien.push({ kennung: k, szenario: SZENARIO[k] || k, art_kennung: x.a, art: ART[x.a] || x.a || null });
  return { in_gefahrenflaeche: szenarien.length > 0, szenarien: szenarien.map(({ kennung, szenario, art }) => ({ kennung, szenario, art })) };
}

export async function onRequestGet(ctx) {
  const c = coords(new URL(ctx.request.url));
  if (c.error) return json({ error: c.error }, 400, 0);
  const lon = Number(c.lon.toFixed(4)), lat = Number(c.lat.toFixed(4)), nutz = 'GeoNutzV (Geodatennutzungsverordnung des Bundes)';
  const [geo, hyd, bod, hw, sg, ws, bg] = await Promise.all([
    versuch(async () => { const f = await bgr('geologie/guek250/', lon, lat, '1,4,7'), g = f.find((x) => /Genese/.test(x._layer)) || {}, p = f.find((x) => /Petrographie/.test(x._layer)) || {}, s = f.find((x) => /Stratigraphie/.test(x._layer)) || {};
      return { einheit: w(g.Legendentext), entstehung: w(g.Petrogenese), gestein: w(p['Petrographie - kurz']) || w(p.Legendentext), alter: w(s.Legendentext), massstab: '1:250.000', quelle: 'GÜK250, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const f = (await bgr('grundwasser/huek250/', lon, lat, '1'))[0] || {};
      return { lithologie: w(f.Lithologie), verfestigung: w(f.Verfestigung), hohlraumart: w(f.Hohlraumart), durchlaessigkeit: w(f['Durchlässigkeit']), durchlaessigkeit_einheit: 'kf in m/s', leitercharakter: w(f.Leitercharakter), massstab: '1:250.000',
        hinweis: 'Beschreibt den oberen Grundwasserleiter großräumig. Kein Grundwasserstand, kein Flurabstand.', quelle: 'HÜK250, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const f = (await bgr('boden/buek200/', lon, lat, BUEK_LAYER))[0] || {};
      return { bodeneinheit: w(f.Legendentext), kartenblatt: w(f._layer), profil: w(f.Profile) && String(f.Profile).replace(/&amp;/g, '&'), massstab: '1:200.000', quelle: 'BÜK200, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFG, lon, lat, 'NZ.HazardArea', 'text/xml'), { cf: { cacheTtl: 86400, cacheEverything: true } }); if (!r.ok) throw new Error('BfG ' + r.status);
      return { ...hochwasserAusXml(await r.text()), hinweis: 'Gefahrenflächen nach der Hochwasserrisikomanagement-Richtlinie, von den Ländern gemeldet. Nicht überall flächendeckend; keine Wassertiefen. Liegt der Punkt in keiner Fläche, heißt das nicht, dass kein Risiko besteht.',
        quelle: 'WasserBLIcK/BfG; zuständige Behörden der Länder', lizenz: nutz }; }, 'Der Dienst der BfG antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFN, lon, lat, Object.keys(SCHUTZ).join(','), 'application/geo+json').replace('FEATURE_COUNT=10', 'FEATURE_COUNT=30'), { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtl: 86400, cacheEverything: true } }); if (!r.ok) throw new Error('BfN ' + r.status);
      const j = await r.json(); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort');
      return { ...schutzgebieteAusGeojson(j), geprueft: Object.values(SCHUTZ), hinweis: 'Bundesweite Zusammenstellung der von den Ländern gemeldeten Schutzgebiete; laut Dienst nicht für Planungszwecke geeignet. Maßgeblich sind Verordnung und Karte der zuständigen Naturschutzbehörde. Gesetzlich geschützte Biotope, Denkmal- und Bodenschutz sind nicht enthalten.',
        quelle: 'Bundesamt für Naturschutz (BfN), Schutzgebiete; Daten der Länder', lizenz: nutz }; }, 'Der Dienst des Bundesamts für Naturschutz antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFG_AM, lon, lat, Object.keys(WASSER).join(','), 'application/geo+json'), { cf: { cacheTtl: 86400, cacheEverything: true } }); if (!r.ok) throw new Error('BfG ' + r.status);
      const j = await r.json(); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort');
      return { ...wasserAusGeojson(j), geprueft: ['Trinkwasserschutzgebiet', 'Heilquellenschutzgebiet', 'Überschwemmungsgebiet'], hinweis: 'Von den Ländern gemeldete Gebiete; die bundesweite Flächendeckung ist laut Dienst nicht in jedem Fall gewährleistet, einzelne Länder geben ihre Daten nur eingeschränkt frei. Die Schutzzone (I bis III) nennt der Dienst nicht. Maßgeblich sind Verordnung und Karte der zuständigen Wasserbehörde.',
        quelle: 'WasserBLIcK/BfG & Zuständige Behörden der Länder, ' + new Date().toISOString().slice(0, 10), lizenz: nutz }; }, 'Der Dienst der Bundesanstalt für Gewässerkunde antwortet gerade nicht.'),
    versuch(async () => { const [g, B] = await Promise.all([asset(ctx, '/data/kreise_geo.json'), asset(ctx, '/data/baugenehmigungen.json')]), ags = kreisAt(g, c.lon, c.lat), r = ags && B.kreise[ags];
      if (!r) return { fehler: 'Für diesen Ort liegt keine Reihe vor.' };
      return { gilt_fuer: 'ganzer Kreis', ags, jahre: B.jahre, wohngebaeude: r.map((x) => x[0]), wohnungen: r.map((x) => x[1]), deutschland_wohnungen: B.deutschland.map((x) => x[1]), hinweis: B.hinweis, quelle: B.quelle, stand: B.stand, lizenz: B.lizenz }; }, 'Die Reihe der Baugenehmigungen ist gerade nicht lesbar.'),
  ]);
  return json({
    anfrage: { lat: c.lat, lon: c.lon }, gilt_fuer: 'Punkt, in Übersichtskarten 1:200.000 bis 1:250.000',
    hinweis: 'Übersichtskarten zeigen, womit in der Gegend zu rechnen ist. Sie ersetzen kein Baugrundgutachten und sagen nichts über das einzelne Grundstück.',
    geologie: geo, grundwasserleiter: hyd, boden: bod, hochwassergefahr: hw, schutzgebiete: sg, wasserschutz: ws, baugenehmigungen: bg,
    nicht_enthalten: 'Schnee-, Wind- und Erdbebenzonen: Die Tabellen des DIBt und die Zonenkarte nach DIN sind nicht zur Weiterverwendung freigegeben.',
  }, 200, 86400);
}
