// GET /api/v1/standort?lat=53.55&lon=9.99  ->  Standort-Check für die Baustelle: Geologie, Boden, Grundwasserleiter (BGR) und Hochwassergefahrenflächen (BfG) am Punkt, Baugenehmigungen im Kreis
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
  const [geo, hyd, bod, hw, bg] = await Promise.all([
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
    versuch(async () => { const [g, B] = await Promise.all([asset(ctx, '/data/kreise_geo.json'), asset(ctx, '/data/baugenehmigungen.json')]), ags = kreisAt(g, c.lon, c.lat), r = ags && B.kreise[ags];
      if (!r) return { fehler: 'Für diesen Ort liegt keine Reihe vor.' };
      return { gilt_fuer: 'ganzer Kreis', ags, jahre: B.jahre, wohngebaeude: r.map((x) => x[0]), wohnungen: r.map((x) => x[1]), deutschland_wohnungen: B.deutschland.map((x) => x[1]), hinweis: B.hinweis, quelle: B.quelle, stand: B.stand, lizenz: B.lizenz }; }, 'Die Reihe der Baugenehmigungen ist gerade nicht lesbar.'),
  ]);
  return json({
    anfrage: { lat: c.lat, lon: c.lon }, gilt_fuer: 'Punkt, in Übersichtskarten 1:200.000 bis 1:250.000',
    hinweis: 'Übersichtskarten zeigen, womit in der Gegend zu rechnen ist. Sie ersetzen kein Baugrundgutachten und sagen nichts über das einzelne Grundstück.',
    geologie: geo, grundwasserleiter: hyd, boden: bod, hochwassergefahr: hw, baugenehmigungen: bg,
    nicht_enthalten: 'Schnee-, Wind- und Erdbebenzonen: Die Tabellen des DIBt und die Zonenkarte nach DIN sind nicht zur Weiterverwendung freigegeben.',
  }, 200, 86400);
}
