// GET /api/v1/standort?lat=53.55&lon=9.99  ->  Standort-Check für die Baustelle: Geologie, Boden, Grundwasserleiter (BGR), Hochwassergefahrenflächen (BfG) und Schutzgebiete (BfN) am Punkt, Baugenehmigungen im Kreis
import { json, coords, asset, kreisAt } from '../../../lib/core.js';
import { bemessungsregenAusAssets } from '../../../lib/kostra.js';
import { ueberflutungAusAssets } from '../../../lib/ueberflutung.js';

const BGR = 'https://services.bgr.de/wms/', BFG = 'https://geoportal.bafg.de/arcgis1/services/INSPIRE/NZ/MapServer/WmsServer';
const BUEK_LAYER = Array.from({ length: 57 }, (_, i) => i).join(',');
const SZENARIO = { high: 'häufiges Hochwasser (hohe Wahrscheinlichkeit)', medium: 'mittleres Hochwasser (etwa hundertjährlich)', 'low/extrem': 'seltenes oder extremes Hochwasser' };
const ART = { fluvial: 'Fluss', seaWater: 'Küste und Sturmflut' };
const w = (v) => (v == null || v === 'Null' || v === '' || v === 'keine Angaben' ? null : String(v).replace(/\*/g, ''));

export function gfi(basis, lon, lat, layer, format) {
  const d = 0.0005, bbox = [lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(5)).join(',');
  return `${basis}${basis.includes('?') ? '&' : '?'}SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&SRS=EPSG:4326&BBOX=${bbox}&WIDTH=101&HEIGHT=101&X=50&Y=50&LAYERS=${layer}&QUERY_LAYERS=${layer}&STYLES=&FEATURE_COUNT=10&INFO_FORMAT=${encodeURIComponent(format)}`;
}
async function bgr(pfad, lon, lat, layer) {
  const r = await fetch(gfi(BGR + pfad, lon, lat, layer, 'application/geo+json'), { signal: AbortSignal.timeout(15000), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } });
  if (!r.ok) throw new Error('BGR ' + r.status);
  return ((await r.json()).features || []).map((f) => ({ ...f.properties, _layer: f.layerName }));
}
export const BFN = 'https://geodienste.bfn.de/ogc/wms/schutzgebiet';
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
// Der Dienst der BfG hängt zeitweise eine Minute und antwortet dann mit 502 (15. Dezember 2026); der Rest der Antwort soll nicht warten
const BFG_FRIST = 15000;
export const BFG_AM = 'https://geoportal.bafg.de/arcgis1/services/INSPIRE/AM/MapServer/WmsServer';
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
const SRG = 'https://sgx.geodatenzentrum.de/wms_starkregen', DGM = 'https://sgx.geodatenzentrum.de/wms_dgm200', BFS = 'https://www.imis.bfs.de/ogc/opendata/ows';
// Länder mit Ebenen in der Hinweiskarte Starkregengefahren (Kürzel der Ebenen); Bayern und Baden-Württemberg fehlen, das Saarland hat kein Extremszenario
export const STARKREGEN_LAND = { '01': 'sh', '02': 'hh', '03': 'ni', '04': 'hb', '05': 'nw', '06': 'he', '07': 'rp', 10: 'sl', 11: 'be', 12: 'bb', 13: 'mv', 14: 'sn', 15: 'st', 16: 'th' };
// Wert der Rasterzelle aus der GeoJSON-Antwort; -9999 heißt beim BKG „kein Wert“
export function rasterwert(j, feld) { const f = ((j && j.features) || [])[0], v = f && f.properties && f.properties[feld] != null ? Number(f.properties[feld]) : NaN; return Number.isFinite(v) && v > -9000 ? v : null; }
// Textantwort des BKG mit mehreren Ebenen: „Results for FeatureType '…:hh_tiefe_agw': … Tiefe = 11.0“ -> { tiefe_agw: 11, … }
export function starkregenAusText(s) { const o = {}; for (const m of String(s || '').matchAll(/FeatureType '[^']*:[a-z]{2}_(tiefe|geschw)_(agw|extrem)':\s*-+\s*\w+ = (-?[\d.]+)/g)) { const v = Number(m[3]); o[m[1] + '_' + m[2]] = Number.isFinite(v) && v > -9000 ? v : null; } return o; }
export function radonAusGeojson(j) { const p = (((j && j.features) || [])[0] || {}).properties; return { in_vorsorgegebiet: !!p, gemeinde: p ? w(p.name_description) || w(p.NAME) : null }; }
const holeJson = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(15000), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j; };
// Jeder Block wartet höchstens BFG_FRIST: einzelne Dienste (BfG, BKG) hängen zeitweise eine Minute, der Rest der Antwort soll nicht warten
const versuch = async (f, fehler) => { let t; try { return await Promise.race([f(), new Promise((_, nein) => { t = setTimeout(() => nein(new Error('Zeit')), BFG_FRIST); })]); } catch (e) { return { fehler }; } finally { clearTimeout(t); } };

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
  const jahr = new Date().getFullYear(); let ags = null; try { ags = kreisAt(await asset(ctx, '/data/kreise_geo.json'), c.lon, c.lat); } catch (e) {}
  const [geo, hyd, bod, hw, sg, ws, bg, sr, gel, rad, bm, reg, ut] = await Promise.all([
    versuch(async () => { const f = await bgr('geologie/guek250/', lon, lat, '1,4,7'), g = f.find((x) => /Genese/.test(x._layer)) || {}, p = f.find((x) => /Petrographie/.test(x._layer)) || {}, s = f.find((x) => /Stratigraphie/.test(x._layer)) || {};
      return { einheit: w(g.Legendentext), entstehung: w(g.Petrogenese), gestein: w(p['Petrographie - kurz']) || w(p.Legendentext), alter: w(s.Legendentext), massstab: '1:250.000', quelle: 'GÜK250, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const f = (await bgr('grundwasser/huek250/', lon, lat, '1'))[0] || {};
      return { lithologie: w(f.Lithologie), verfestigung: w(f.Verfestigung), hohlraumart: w(f.Hohlraumart), durchlaessigkeit: w(f['Durchlässigkeit']), durchlaessigkeit_einheit: 'kf in m/s', leitercharakter: w(f.Leitercharakter), massstab: '1:250.000',
        hinweis: 'Beschreibt den oberen Grundwasserleiter großräumig. Kein Grundwasserstand, kein Flurabstand.', quelle: 'HÜK250, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const f = (await bgr('boden/buek200/', lon, lat, BUEK_LAYER))[0] || {};
      return { bodeneinheit: w(f.Legendentext), kartenblatt: w(f._layer), profil: w(f.Profile) && String(f.Profile).replace(/&amp;/g, '&'), massstab: '1:200.000', quelle: 'BÜK200, © BGR und Staatliche Geologische Dienste', lizenz: nutz }; }, 'Der Dienst der BGR antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFG, lon, lat, 'NZ.HazardArea', 'text/xml'), { signal: AbortSignal.timeout(BFG_FRIST), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('BfG ' + r.status);
      return { ...hochwasserAusXml(await r.text()), hinweis: 'Gefahrenflächen nach der Hochwasserrisikomanagement-Richtlinie, von den Ländern gemeldet. Nicht überall flächendeckend; Wassertiefen stehen im Block ueberflutungstiefe. Liegt der Punkt in keiner Fläche, heißt das nicht, dass kein Risiko besteht.',
        quelle: 'WasserBLIcK/BfG; zuständige Behörden der Länder', lizenz: nutz }; }, 'Der Dienst der BfG antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFN, lon, lat, Object.keys(SCHUTZ).join(','), 'application/geo+json').replace('FEATURE_COUNT=10', 'FEATURE_COUNT=30'), { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('BfN ' + r.status);
      const j = await r.json(); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort');
      return { ...schutzgebieteAusGeojson(j), geprueft: Object.values(SCHUTZ), hinweis: 'Bundesweite Zusammenstellung der von den Ländern gemeldeten Schutzgebiete; laut Dienst nicht für Planungszwecke geeignet. Maßgeblich sind Verordnung und Karte der zuständigen Naturschutzbehörde. Gesetzlich geschützte Biotope, Denkmal- und Bodenschutz sind nicht enthalten.',
        quelle: 'Bundesamt für Naturschutz (BfN), Schutzgebiete; Daten der Länder', lizenz: nutz }; }, 'Der Dienst des Bundesamts für Naturschutz antwortet gerade nicht.'),
    versuch(async () => { const r = await fetch(gfi(BFG_AM, lon, lat, Object.keys(WASSER).join(','), 'application/geo+json'), { signal: AbortSignal.timeout(BFG_FRIST), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('BfG ' + r.status);
      const j = await r.json(); if (!Array.isArray(j.features)) throw new Error('unerwartete Antwort');
      return { ...wasserAusGeojson(j), geprueft: ['Trinkwasserschutzgebiet', 'Heilquellenschutzgebiet', 'Überschwemmungsgebiet'], hinweis: 'Von den Ländern gemeldete Gebiete; die bundesweite Flächendeckung ist laut Dienst nicht in jedem Fall gewährleistet, einzelne Länder geben ihre Daten nur eingeschränkt frei. Die Schutzzone (I bis III) nennt der Dienst nicht. Maßgeblich sind Verordnung und Karte der zuständigen Wasserbehörde.',
        quelle: 'WasserBLIcK/BfG & Zuständige Behörden der Länder, ' + new Date().toISOString().slice(0, 10), lizenz: nutz }; }, 'Der Dienst der Bundesanstalt für Gewässerkunde antwortet gerade nicht.'),
    versuch(async () => { const B = await asset(ctx, '/data/baugenehmigungen.json'), r = ags && B.kreise[ags];
      if (!r) return { fehler: 'Für diesen Ort liegt keine Reihe vor.' };
      return { gilt_fuer: 'ganzer Kreis', ags, jahre: B.jahre, wohngebaeude: r.map((x) => x[0]), wohnungen: r.map((x) => x[1]), deutschland_wohnungen: B.deutschland.map((x) => x[1]), ...(B.ergaenzung && B.ergaenzung.kreise[ags] ? { neubau: { jahr: B.ergaenzung.jahr, ...Object.fromEntries(B.ergaenzung.felder.map((f, i) => [f, B.ergaenzung.kreise[ags][i]])), hinweis: B.ergaenzung.hinweis, tabellen: B.ergaenzung.tabellen } } : {}), hinweis: B.hinweis, quelle: B.quelle, stand: B.stand, lizenz: B.lizenz }; }, 'Die Reihe der Baugenehmigungen ist gerade nicht lesbar.'),
    versuch(async () => { const k = ags && STARKREGEN_LAND[ags.slice(0, 2)];
      if (!k) return { verfuegbar: false, grund: 'Für Bayern und Baden-Württemberg enthält die Hinweiskarte noch keine Daten (bundesweit laut BKG bis Ende 2027 geplant).' };
      const sz = k === 'sl' ? ['agw'] : ['agw', 'extrem'], u = gfi(SRG, c.lon, c.lat, sz.flatMap((s) => [`${k}_tiefe_${s}`, `${k}_geschw_${s}`]).join(','), 'text/plain');
      const lies = async () => { const r = await fetch(u, { signal: AbortSignal.timeout(15000), cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } }); if (!r.ok) throw new Error('BKG ' + r.status); const t = await r.text(); if (!/Results for FeatureType/.test(t)) throw new Error('unerwartete Antwort'); return starkregenAusText(t); };
      let W; try { W = await lies(); } catch (e) { W = await lies(); }
      const satz = (s) => ({ tiefe_cm: W['tiefe_' + s] == null ? null : Math.round(W['tiefe_' + s]), geschwindigkeit_m_s: W['geschw_' + s] == null ? null : Math.round(W['geschw_' + s] * 100) / 100 });
      return { verfuegbar: true, aussergewoehnlich: satz('agw'), extrem: sz.length > 1 ? satz('extrem') : null, szenarien: 'außergewöhnlich: hundertjährlicher Regen von einer Stunde; extrem: 100 mm in einer Stunde (Nordrhein-Westfalen 90 mm)',
        hinweis: 'Rechnerische größte Wassertiefe und Fließgeschwindigkeit in der Rasterzelle am Punkt. Simulation ohne Kanalnetz und ohne Versickerung, keine Messung und keine Vorhersage; wenige Meter weiter kann der Wert anders sein. Der Dienst nennt keine Einheit; Zentimeter und Meter je Sekunde folgen aus seiner Legende. Rheinland-Pfalz und das Saarland liefern eigene Landeskarten mit abweichenden Annahmen.',
        quelle: `© BKG (${jahr}) dl-de/by-2-0, Datenquellen: https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_hwk_srg.pdf`, lizenz: 'dl-de/by-2-0' }; }, 'Der Starkregen-Dienst des BKG antwortet gerade nicht.'),
    versuch(async () => { const v = rasterwert(await holeJson(gfi(DGM, c.lon, c.lat, 'hoehe', 'application/json')), 'hoehe');
      return { hoehe_m: v == null ? null : Math.round(v), bezug: 'Meter über Normalhöhennull (DHHN)', raster: '200 m', hinweis: 'Aus dem Geländemodell mit 200 m Gitterweite; laut BKG je nach Gelände bis zu ± 40 m ungenau, im Flachland deutlich besser. Kein Ersatz für eine Vermessung.', quelle: `© Bundesamt für Kartographie und Geodäsie ${jahr}`, lizenz: 'dl-de/by-2-0' }; }, 'Der Höhendienst des BKG antwortet gerade nicht.'),
    versuch(async () => ({ ...radonAusGeojson(await holeJson(gfi(BFS, lon, lat, 'radonvorsorgegebiete', 'application/json') + '&propertyName=NAME,name_description,rpa')), stand: '2021-06-22',
      hinweis: 'Übersichtskarte des BfS nach den Ausweisungen der Länder, ohne rechtliche Verbindlichkeit; maßgeblich ist die Festlegung des Landes. In Radon-Vorsorgegebieten verlangt das Strahlenschutzrecht bei Neubauten zusätzliche Schutzmaßnahmen (§ 123 StrlSchG, § 154 StrlSchV).',
      quelle: 'Bundesamt für Strahlenschutz (BfS); Basisdaten © GeoBasis-DE / BKG 2018', lizenz: 'dl-de/by-2-0' }), 'Der Dienst des Bundesamts für Strahlenschutz antwortet gerade nicht.'),
    versuch(async () => { const M = await asset(ctx, '/data/baumarkt.json'), g = ags && M.bauhauptgewerbe.kreise[ags], l = ags && M.bauland.kreise[ags];
      if (!g && !l) return { fehler: 'Für diesen Ort liegen keine Kreiswerte vor.' };
      const satz = (felder, w) => (w ? Object.fromEntries(felder.map((f, i) => [f, w[i]])) : null);
      return { gilt_fuer: 'ganzer Kreis', ags,
        bauhauptgewerbe: g ? { stichtag: M.bauhauptgewerbe.stichtag, umsatzjahr: M.bauhauptgewerbe.umsatzjahr, ...satz(M.bauhauptgewerbe.felder, g), deutschland: satz(M.bauhauptgewerbe.felder, M.bauhauptgewerbe.deutschland), hinweis: M.bauhauptgewerbe.hinweis } : null,
        bauland: l ? { jahr: M.bauland.jahr, ...satz(M.bauland.felder, l), kleine_fallzahl: l[0] != null && l[0] < 10, deutschland: satz(M.bauland.felder, M.bauland.deutschland), hinweis: M.bauland.hinweis } : null,
        quelle: M.quelle, stand: M.stand, lizenz: M.lizenz }; }, 'Die Kreiswerte zum Baumarkt sind gerade nicht lesbar.'),
    versuch(() => bemessungsregenAusAssets(ctx, c.lon, c.lat), 'Die Tabelle des Bemessungsregens ist gerade nicht lesbar.'),
    versuch(() => ueberflutungAusAssets(ctx, c.lon, c.lat), 'Die Datei der Überflutungstiefen ist gerade nicht lesbar.'),
  ]);
  // antwortet ein fremder Dienst gerade nicht, wird die Antwort nur kurz zwischengespeichert
  const luecke = [geo, hyd, bod, hw, sg, ws, sr, gel, rad].some((b) => b && b.fehler);
  return json({
    anfrage: { lat: c.lat, lon: c.lon }, gilt_fuer: 'Punkt, in Übersichtskarten 1:200.000 bis 1:250.000',
    hinweis: 'Übersichtskarten zeigen, womit in der Gegend zu rechnen ist. Sie ersetzen kein Baugrundgutachten und sagen nichts über das einzelne Grundstück.',
    geologie: geo, grundwasserleiter: hyd, boden: bod, hochwassergefahr: hw, ueberflutungstiefe: ut, schutzgebiete: sg, wasserschutz: ws, starkregen: sr, bemessungsregen: reg, gelaende: gel, radon: rad, baugenehmigungen: bg, baumarkt: bm,
    nicht_enthalten: 'Schnee-, Wind- und Erdbebenzonen: Die Tabellen des DIBt und die Zonenkarte nach DIN sind nicht zur Weiterverwendung freigegeben. Erdbebenzonen für Rheinland-Pfalz und die Erdbebengefährdung in Nordrhein-Westfalen stehen in /api/v1/georisiko.',
  }, 200, luecke ? 300 : 86400);
}
