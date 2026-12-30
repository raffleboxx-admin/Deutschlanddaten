// Kommunale Wärmeplanung am Punkt: Einstufung des Gebiets (Wärmenetz, Prüfgebiet, dezentral), vorhandene Wärmenetze und in Berlin
// der Hinweis zur Geothermie. Dienste von Hamburg und Berlin, geprüft am 11. Dezember 2026. Bayern hat keinen landesweiten Wärmeplan-Dienst,
// aber die Karte der Nutzungsmöglichkeiten oberflächennaher Geothermie (LfU); sie steht als eigene Art in den Einstufungen.
import { hamburgWaermeExtra, berlinGebaeudeWaerme, shWaermeGitter, nwWaermeExtra } from './waermehh.js';
import { kreisAt, wmsPunkt, inPolygon, gfiXml } from './core.js';
import { utm32 } from './bodenrichtwert.js';
import { kreisFuerRegister, gemeindeAusAssets } from './gemeinde.js';
import { kreiseGeo, datei } from './dateien.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const zahl = (v, st = 0) => (typeof v === 'number' && isFinite(v) ? +v.toFixed(st) : null);
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function lies(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.properties || {}); }
const f5 = (v) => v.toFixed(5);
const E = (thema, wert, erlaeuterung, verweis) => ({ thema, wert: t(wert), erlaeuterung: t(erlaeuterung), verweis: link(verweis) });

// Hamburg: die Kategorie steht als „Titel: Erläuterung“ in einem Feld
export function hamburgEignung(props) {
  return props.map((p) => { const s = t(p.flaechenkategorie) || '', i = s.indexOf(':'); return E('Wärmenetzeignung', i > 0 ? s.slice(0, i) : s, i > 0 ? s.slice(i + 1) : null, p.faq); }).filter((e) => e.wert);
}
export function hamburgPruefung(props) {
  return props.map((p) => E('Eignungsprüfung nach § 14 Wärmeplanungsgesetz', p.voraussicht_waermeversorgung, p.beschreibung, p.infos)).filter((e) => e.wert);
}
// Feldbedeutung laut Schema des Dienstes: erneuerbare_waerme = Anteil erneuerbarer Wärme und unvermeidbarer Abwärme nach WPG in %, co2_geg in g/kWh
export function hamburgNetze(props) {
  const netze = props.map((p) => ({ name: t(p.netzname), betreiber: t(p.betreiber), kontakt: link(p.kontakt), medium: t(p.art), inbetriebnahme: t(p.jahr), anteil_erneuerbar_prozent: zahl(p.erneuerbare_waerme), primaerenergiefaktor: zahl(p.primaerenergiefaktor_geg, 2), co2_geg_g_kwh: zahl(p.co2_geg), bezugsjahr: t(p.bezugsjahr), steckbrief: link(p.link_waermenetzsteckbrief) })).filter((n) => n.name || n.betreiber);
  return netze.filter((n, i) => netze.findIndex((m) => m.name === n.name && m.betreiber === n.betreiber) === i);
}
// Berlin: der WMS liefert die Felder unter ihren Anzeigenamen
const JAHR = /Stützjahr (\d{4})/;
export function berlinStatus(props) {
  const p = props[0]; if (!p) return { einstufungen: [], stuetzjahre: null, netze: [] };
  const sj = Object.keys(p).map((k) => { const m = k.match(JAHR); return m && t(p[k]) ? { jahr: +m[1], wert: t(p[k]) } : null; }).filter(Boolean).sort((a, b) => a.jahr - b.jahr);
  const heute = sj.find((s) => s.jahr === 2025), b = t(p['Wärmnetzbetreiber in 2025'] || p['Wärmenetzbetreiber in 2025']);
  return { einstufungen: heute ? [E('Wärmeversorgungsgebiet 2025 (Status quo)', heute.wert)] : [], stuetzjahre: sj.length ? sj : null, netze: b ? [{ name: null, betreiber: b, kontakt: null }] : [] };
}
export function berlinZiel(props) {
  const p = props[0]; if (!p) return { einstufungen: [], betreiber: null, kontakt: null };
  const w = t(p['Differenzierte Darstellung des Wärmeversorgungsgebiets']) || t(p['Voraussichtliches Wärmeversorgungsgebiet im Stützjahr 2045']);
  return { einstufungen: w ? [E('Voraussichtliches Wärmeversorgungsgebiet 2045', w, p['Erläuterung zu den Möglichkeiten der Wärmeversorgung'], p['Weiterführende Informationen zu Beratung und Umsetzung'])] : [], betreiber: t(p['Aktuell im Gebiet tätige bzw. potenzielle Wärmenetzbetreiber bis 2045']), kontakt: link(p['Kontakt zu Netzbetreiber/n']) };
}
export function berlinGeothermie(props) { const p = props[0], w = p && t(p.Geothermienutzung); return w ? { wert: w, verweis: link(p['Weitere Informationen zu Geothermie']) } : null; }

const hh = (satz, sammlung) => (lon, lat) => `https://api.hamburg.de/datasets/v1/${satz}/collections/${sammlung}/items?f=json&limit=10&bbox=${[lon - 0.00003, lat - 0.00003, lon + 0.00003, lat + 0.00003].map(f5).join(',')}`;
// Berlin hängt bei mehreren Ebenen je Ebene ein JSON-Dokument aneinander; die Ebene steht in der Kennung des Treffers
export function berlinTeile(text) {
  if (/ServiceException|ExceptionReport/.test(text)) throw new Error('Fehlermeldung des Dienstes: ' + text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110));
  const docs = JSON.parse('[' + text + ']'), aus = {};
  for (const d of docs) for (const f of (d && d.features) || []) { const e = String(f.id || '').split('.')[0]; (aus[e] = aus[e] || []).push(f.properties || {}); }
  return aus;
}
const BE_EBENEN = ['ae_waermeversorgungsgeb_2025', 'aa_waermeversorgungsgeb_2045', 'cd_hinweise_geothermie'];
const be = (ebene) => (lon, lat) => wmsPunkt('https://gdi.berlin.de/services/wms/waermeplanung', ebene, lon, lat, { anzahl: 3 });

async function teile(holen, lon, lat, liste) {
  const r = await Promise.allSettled(liste.map(([, url]) => lies(holen, url(lon, lat))));
  if (r.every((x) => x.status === 'rejected')) throw new Error('Dienst antwortet nicht');
  return { wert: r.map((x) => (x.status === 'fulfilled' ? x.value : null)), geprueft: liste.filter((_, i) => r[i].status === 'fulfilled').map(([n]) => n), ausgefallen: liste.filter((_, i) => r[i].status === 'rejected').map(([n]) => n) };
}

export const LAENDER = {
  '02': { land: 'Hamburg', lizenz: 'dl-de/by-2-0', quelle: 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft, kommunale Wärmeplanung',
    async hole(lon, lat, holen) {
      const d = await teile(holen, lon, lat, [['Wärmenetzeignungskarte', hh('waermenetzeignungsgebiete', 'waermenetzeignungsgebiete')], ['Eignungsprüfung', hh('kommunale_waermeplanung', 'kommunale_waermeplanung')], ['Gebiete mit Wärmenetz', hh('gebiete_mit_waermenetz_kwp', 'gebiete_mit_waermenetz')]]);
      const [a, b, c] = d.wert;
      return { einstufungen: [...(a ? hamburgEignung(a) : []), ...(b ? hamburgPruefung(b) : [])], stuetzjahre: null, netze: c ? hamburgNetze(c) : null, geothermie: null, geprueft: d.geprueft, ausgefallen: d.ausgefallen };
    } },
  11: { land: 'Berlin', lizenz: 'dl-de/zero-2-0', quelle: 'Geoportal Berlin, gesamtstädtische Wärmeplanung',
    // Der Dienst antwortet zeitweise mit einer internen Fehlermeldung (NullPointerException, Status 200), bei mehreren Ebenen in einer
    // Abfrage häufiger. Deshalb je Ebene eine Abfrage mit bis zu zwei weiteren Versuchen; diese tragen einen Zusatz in der Adresse,
    // weil die Fehlantwort sonst einen Tag im Cache bliebe.
    async hole(lon, lat, holen) {
      const eine = async (ebene) => { const url = be(ebene)(lon, lat);
        for (let i = 0; ; i++) { try { const a = await holen(i ? url + '&_v=' + i : url, { ...KOPF, signal: AbortSignal.timeout(12000) }); if (!a.ok) throw new Error('HTTP ' + a.status); return berlinTeile(await a.text())[ebene] || []; } catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 300 + 500 * i)); } } };
      const namen = ['Wärmeversorgungsgebiete 2025 bis 2040', 'Wärmeversorgungsgebiete 2045', 'Hinweise zur Geothermienutzung'], r = await Promise.allSettled(BE_EBENEN.map(eine));
      if (r.every((x) => x.status === 'rejected')) throw r[0].reason;
      const w = r.map((x) => (x.status === 'fulfilled' ? x.value : null)), s = w[0] ? berlinStatus(w[0]) : null, z = w[1] ? berlinZiel(w[1]) : null;
      let netze = s ? s.netze : null;
      if (z && z.betreiber && !(netze && netze.length)) netze = [{ name: null, betreiber: z.betreiber, kontakt: null, nur_geplant: !!s }];
      if (netze && z && z.kontakt) netze.forEach((n) => { n.kontakt = z.kontakt; });
      return { einstufungen: [...(s ? s.einstufungen : []), ...(z ? z.einstufungen : [])], stuetzjahre: s ? s.stuetzjahre : null, netze, geothermie: w[2] ? berlinGeothermie(w[2]) : null, geprueft: namen.filter((_, i) => w[i]), ausgefallen: namen.filter((_, i) => !w[i]) };
    } },
};
// Bayern: Nutzungsmöglichkeiten oberflächennaher Geothermie (LfU, WMS, GeoJSON). Feldname laut Dienst, Wortlaut wird übernommen.
const BY_GEO = [['nutz_ews', 'Erdwärmesondenanlage', 'Erdwärmesonden'], ['nutz_gwwp', 'Grundwasserwärmepumpenanlage', 'Grundwasserwärmepumpe'], ['nutz_ek', 'Erdwärmekollektoranlage', 'Erdwärmekollektoren']];
export function bayernGeothermie(s) { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return BY_GEO.map(([ebene, feld, thema]) => { const f = j.features.find((x) => x.layerName === ebene), w = f && t((f.properties || {})[feld]); return w ? E(thema, w, null, null) : null; }).filter(Boolean); }
LAENDER['09'] = { land: 'Bayern', nur_geothermie: true, lizenz: 'CC BY 4.0', quelle: 'Datenquelle: Bayerisches Landesamt für Umwelt, www.lfu.bayern.de (Oberflächennahe Geothermie, Nutzungsmöglichkeiten)',
  hinweis: 'Für Bayern ist keine Wärmeplanung eingebunden; hier steht nur, ob das Landesamt für Umwelt am Punkt Erdwärmesonden, Grundwasserwärmepumpen und Erdwärmekollektoren für möglich hält. Die Karte ist eine Übersicht; über eine Anlage entscheidet die Wasserbehörde (Anzeige oder Erlaubnis), Bohrungen brauchen eine Anzeige beim Landesamt.',
  async hole(lon, lat, holen) { const d = 0.0002, e = BY_GEO.map((x) => x[0]).join(','), a = await holen(`https://www.lfu.bayern.de/gdi/wms/geologie/oberflnahegeothermie?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&STYLES=&SRS=EPSG:4326&BBOX=${[lon - d, lat - d, lon + d, lat + d].map(f5).join(',')}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&FEATURE_COUNT=5&LAYERS=${e}&QUERY_LAYERS=${e}&INFO_FORMAT=application/geojson`, { ...KOPF, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes');
    return { einstufungen: bayernGeothermie(s), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Nutzungsmöglichkeiten oberflächennaher Geothermie'], ausgefallen: [] }; } };
// Köln: WFS der Stadt (MapServer, GML in UTM 32); je Ebene der Wert der Fläche, in der der Punkt liegt. Kategorien wörtlich aus dem Dienst.
// Niedersachsen: Geothermie-Karten des LBEG (NIBIS, CC BY 4.0). Die Ebene L244 (Erdwärmesonden) antwortet bei GetFeatureInfo in EPSG:4326
// ohne Lagebezug (immer dieselben Flächen); in EPSG:25832 stimmt sie, deshalb fragen alle Ebenen in UTM. L244 einzeln, weil L1446 dieselben Felder hat.
const niBedingung = (s) => { const x = t(s) || ''; let m = /^Einschränkungsgrund:\s*(.+)$/i.exec(x); if (m) return 'eingeschränkt – ' + m[1]; m = /^Unzulässig,\s*(.+)$/i.exec(x); if (m) return 'unzulässig – ' + m[1]; return x.replace(/^Keine/, 'keine'); };
export function niGeothermie(sonden, rest) {
  const e = [], s = sonden.find((p) => t(p.LEGENDE)), k = rest.find((p) => t(p.LEGENDE) && 'GRUND' in p), b = rest.find((p) => t(p.EIGNUNG_GEOTHERMIE)), g = rest.find((p) => t(p.SULFATGESTEINE));
  if (s) e.push(E('Erdwärmesonden', niBedingung(s.LEGENDE), null, null));
  if (k) e.push(E('Erdwärmekollektoren', niBedingung(k.LEGENDE), null, null));
  if (b) e.push(E('Eignung des Bodens für Erdwärmekollektoren (Einbautiefe 1,2 bis 1,5 m)', b.EIGNUNG_GEOTHERMIE, t(b.BOTYP50_KLARTEXT) ? 'Bodentyp laut Bodenkarte 1:50.000: ' + t(b.BOTYP50_KLARTEXT) : null, null));
  if (g) e.push(E('Sulfatgestein bis 200 m unter Gelände', g.SULFATGESTEINE, null, null));
  return e;
}
const niGfi = (x, y, ebenen) => `https://nibis.lbeg.de/net3/public/ogc.ashx?PkgId=34&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:25832&BBOX=${Math.round(x - 50)},${Math.round(y - 50)},${Math.round(x + 50)},${Math.round(y + 50)}&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=10&LAYERS=${ebenen}&QUERY_LAYERS=${ebenen}&INFO_FORMAT=application/geo%2Bjson`;
LAENDER['03'] = { land: 'Niedersachsen', nur_geothermie: true, lizenz: 'CC BY 4.0', quelle: () => `NIBIS® Kartenserver (${new Date().getFullYear()}): Geothermie (Nutzungsbedingungen für Erdwärmesonden und -kollektoren, Standorteignung für Erdwärmekollektoren, Sulfatgesteinsverbreitung) – Landesamt für Bergbau, Energie und Geologie (LBEG), Hannover`,
  hinweis: 'Für Niedersachsen ist keine Wärmeplanung eingebunden; hier steht, welche Einschränkungen das Landesamt für Bergbau, Energie und Geologie am Punkt für Erdwärmesonden und Erdwärmekollektoren nennt und wie sich der Boden für Kollektoren eignet. Die Karten ersetzen nicht die Prüfung im Anzeige- oder Erlaubnisverfahren bei der unteren Wasserbehörde; Bohrungen sind beim Landesamt anzuzeigen.',
  async hole(lon, lat, holen) { const [x, y] = utm32(lon, lat), [a, b] = await Promise.allSettled([lies(holen, niGfi(x, y, 'L244')), lies(holen, niGfi(x, y, 'L1446,L243,L754'))]);
    if (a.status !== 'fulfilled' && b.status !== 'fulfilled') throw a.reason;
    return { einstufungen: niGeothermie(a.status === 'fulfilled' ? a.value : [], b.status === 'fulfilled' ? b.value : []), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Nutzungsbedingungen oberflächennaher Geothermie', 'Standorteignung für Erdwärmekollektoren', 'Sulfatgesteinsverbreitung'], ausgefallen: [a.status !== 'fulfilled' ? 'Erdwärmesonden' : null, b.status !== 'fulfilled' ? 'Erdwärmekollektoren und Sulfatgestein' : null].filter(Boolean) }; } };
// Sachsen-Anhalt: Nutzungseinschränkungen oberflächennaher Erdwärmesonden des LAGB (ArcGIS-REST, CC BY 4.0 laut Metadaten). Die Karte führt nur Flächen, in denen Sonden bis 200 m nicht oder nur eingeschränkt möglich sind.
export function stGeothermie(s) { const j = JSON.parse(s); if (!j || j.error || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  const w = j.features.map((f) => f.attributes || {}).map((a) => t(a.Restriktionsflaechen)).filter(Boolean), nein = w.find((x) => /nicht möglich/i.test(x));
  return [E('Erdwärmesonden bis 200 m', nein ? 'nicht möglich' : w.length ? 'Einschränkungen bekannt' : 'keine Einschränkung verzeichnet', null, null)]; }
LAENDER['15'] = { land: 'Sachsen-Anhalt', nur_geothermie: true, lizenz: 'CC BY 4.0', quelle: () => `Nutzungseinschränkungen oberflächennaher Erdwärmesonden © ${new Date().getFullYear()} LAGB ST (Landesamt für Geologie und Bergwesen Sachsen-Anhalt)`,
  hinweis: 'Für Sachsen-Anhalt ist keine Wärmeplanung eingebunden; hier steht, ob das Landesamt für Geologie und Bergwesen am Punkt eine Fläche verzeichnet, in der Erdwärmesonden bis 200 m Tiefe nicht oder nur mit Einschränkungen möglich sind. Die Karte dient laut Landesamt einer ersten Orientierung und ersetzt keine Detailbetrachtung durch einen Fachplaner; über eine Anlage entscheidet die untere Wasserbehörde.',
  async hole(lon, lat, holen) { const a = await holen(`https://www.geodatenportal.sachsen-anhalt.de/arcgis/rest/services/LAGB/LAGB_Geothermie_G2_OpenData/MapServer/1/query?geometry=${f5(lon)},${f5(lat)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=typ,Restriktionsflaechen&returnGeometry=false&f=json`, { ...KOPF, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    return { einstufungen: stGeothermie(await a.text()), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Nutzungseinschränkungen oberflächennaher Erdwärmesonden'], ausgefallen: [] }; } };
// Sachsen: Geothermische Karte 1:50.000 (GTK50) des LfULG, spezifische Entzugsleistung für Erdwärmesonden in Watt je Meter bei 1.800 Betriebsstunden im Jahr
// für vier Bohrtiefen (die Karte führt daneben 2.400 Betriebsstunden, Ebenen 5 bis 8, nicht abgefragt) (ArcGIS-REST identify, Ebenen 1 bis 4; dl-de/by-2-0 laut GovData, Namensnennung „Quelle: Sächsisches Landesamt für
// Umwelt, Landwirtschaft und Geologie“, geprüft am 30. Dezember 2026). Die Karte ist noch nicht für ganz Sachsen bearbeitet; ohne Treffer: nicht kartiert.
const SN_GTK = { 1: 40, 2: 70, 3: 100, 4: 130 };
export function snGeothermie(s) { const j = JSON.parse(s); if (!j || j.error || !Array.isArray(j.results)) throw new Error('unerwartete Antwort');
  const w = j.results.filter((r) => SN_GTK[r.layerId] && r.attributes && /\d/.test(r.attributes.POTENTIAL || '')).sort((a, b) => a.layerId - b.layerId);
  if (!w.length) return [E('Erdwärmesonden', 'nicht kartiert', 'Für diesen Punkt nennt die Geothermische Karte 1:50.000 keinen Wert; sie ist noch nicht für ganz Sachsen bearbeitet.', null)];
  return w.map((r) => E('Erdwärmesonde bis ' + SN_GTK[r.layerId] + ' m Tiefe', t(r.attributes.POTENTIAL).replace(/\s*-\s*/, ' bis ') + ' W je Meter Sonde', r.layerId === w[0].layerId ? 'Entzugsleistung laut Karte bei 1.800 Betriebsstunden im Jahr; je höher der Wert, desto kürzer kann die Sonde für dieselbe Heizleistung sein.' : null, null)); }
LAENDER['14'] = { land: 'Sachsen', nur_geothermie: true, lizenz: 'dl-de/by-2-0', quelle: 'Quelle: Sächsisches Landesamt für Umwelt, Landwirtschaft und Geologie (Geothermische Karte 1:50.000, GTK50)',
  hinweis: 'Für Sachsen ist keine Wärmeplanung eingebunden; hier steht, welche Entzugsleistung die Geothermische Karte des Landesamts für Erdwärmesonden am Punkt nennt. Die Karte ist laut Landesamt eine Übersicht und erste Orientierung und ersetzt keine Planung; ob eine Bohrung zulässig ist (Wasserschutzgebiet, Bergbau), sagt sie nicht. Bohrungen sind beim Landesamt anzuzeigen, über die Anlage entscheidet die untere Wasserbehörde.',
  async hole(lon, lat, holen) { const d = 0.001, a = await holen(`https://geoportal.umwelt.sachsen.de/arcgis/rest/services/geologie/gtk50/MapServer/identify?f=json&geometry=${f5(lon)},${f5(lat)}&geometryType=esriGeometryPoint&sr=4326&layers=all:1,2,3,4&tolerance=1&mapExtent=${f5(lon - d)},${f5(lat - d)},${f5(lon + d)},${f5(lat + d)}&imageDisplay=101,101,96&returnGeometry=false`, { ...KOPF, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    return { einstufungen: snGeothermie(await a.text()), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Entzugsleistung für Erdwärmesonden (Geothermische Karte 1:50.000)'], ausgefallen: [] }; } };
// Saarland: Standorteignung für Erdwärmesonden und Erdwärmekollektoren (Geoportal Saarland, WMS, GeoJSON, CC BY 4.0). Wortlaut des Dienstes,
// teils ohne Umlaute („unguenstig“); Hinweis kann ein Leerzeichen sein.
const SL_GEO = [['Standorteignung_Erdwaermesonden', 'Erdwärmesonden'], ['Standorteignung_Erdwaermekollektoren', 'Erdwärmekollektoren']];
export function saarlandGeothermie(s) { const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort');
  return SL_GEO.map(([ebene, thema]) => { const p = (j.features.find((f) => f.layerName === ebene && t((f.properties || {}).Legende)) || {}).properties; return p ? E(thema, p.Legende, p.Hinweis, null) : null; }).filter(Boolean); }
LAENDER['10'] = { land: 'Saarland', nur_geothermie: true, lizenz: 'CC BY 4.0', quelle: () => `© GDI-SL (${new Date().getFullYear()}), Geoportal Saarland: Geothermie, Standorteignung für Erdwärmesonden und Erdwärmekollektoren`,
  hinweis: 'Für das Saarland ist keine Wärmeplanung eingebunden; hier steht, wie die Karte des Landes den Punkt für Erdwärmesonden und Erdwärmekollektoren einstuft (hydrogeologisch und wasserwirtschaftlich). Die Karte ist eine Übersicht und ersetzt nicht die Prüfung im Erlaubnisverfahren bei der Wasserbehörde.',
  async hole(lon, lat, holen) { const e = SL_GEO.map((x) => x[0]).join(','), a = await holen(wmsPunkt('https://geoportal.saarland.de/arcgis/services/Internet/Geothermie/MapServer/WMSServer', e, lon, lat, { format: 'application/geo%2Bjson' }), { ...KOPF, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes');
    return { einstufungen: saarlandGeothermie(s), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Standorteignung für Erdwärmesonden und Erdwärmekollektoren'], ausgefallen: [] }; } };

// Rheinland-Pfalz: Standortbewertung für die Erlaubnisfähigkeit von Erdwärmesonden (EWA) von LGB und LfU (MapServer mc_ewa_pruef,
// dl-de/by-2-0 laut Capabilities, geprüft 14.12.2026). Stufe aus dem Feld EWA_INFO (A01 bis A04, Wortlaut je Stufe aus A_TEXT an 36 Stichproben
// abgeglichen), Erläuterung aus A_TEXT, Auflage aus B_TEXT, Standortcharakterisierung aus C*_TEXT. Die Ansprechpersonen (E1 bis E3) bleiben weg.
// Die Ebenen für Kollektoren und Grundwasser-Wärmepumpen liefern am Punkt keine Felder.
export const RP_EWA = { A01: 'nicht erlaubnisfähig (Bau und Betrieb aus wasserwirtschaftlicher Sicht nicht möglich)', A02: 'Einzelfallprüfung durch Landesamt für Umwelt und Landesamt für Geologie und Bergbau nötig', A03: 'erlaubnisfähig mit standortspezifischen Auflagen', A04: 'erlaubnisfähig ohne standortspezifische Auflagen' };
const ent = (v) => t(String(v || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&([aou])uml;/gi, (m, b) => ({ a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' }[b])).replace(/&szlig;/g, 'ß').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' '));
export function rpEwa(gml) {
  if (!/msGMLOutput|FeatureInfoResponse/.test(gml)) throw new Error('unerwartete Antwort');
  const f = (n) => { const m = new RegExp('<' + n + '>([^<]*)</' + n + '>').exec(gml); return m ? ent(m[1]) : null; };
  const code = f('EWA_INFO'); if (!code) return [];
  const auflage = f('B_TEXT'), c = [...gml.matchAll(/<C\d+_TEXT>([^<]*)<\/C\d+_TEXT>/g)].map((m) => ent(m[1])).filter(Boolean);
  const erl = [f('A_TEXT'), auflage && !/entfällt/.test(auflage) ? auflage : null, c.length ? 'Standort: ' + c.join(' ') : null, f('S18') ? 'Sachstand der Karte: ' + f('S18') + '.' : null].filter(Boolean).join(' ');
  return [E('Erdwärmesonden', RP_EWA[code] || code, erl, 'https://www.lgb-rlp.de/fileadmin/service/lgb_downloads/erdwaerme/erdwaerme_allgemein/leitfaden_geothermie.pdf')];
}
LAENDER['07'] = { land: 'Rheinland-Pfalz', nur_geothermie: true, lizenz: 'dl-de/by-2-0', quelle: () => `©LGB-RLP (${new Date().getFullYear()}), dl-de/by-2-0, https://www.lgb-rlp.de [Daten bearbeitet]: Standortbewertung für die Erlaubnisfähigkeit von Erdwärmetauscheranlagen (LGB und LfU Rheinland-Pfalz)`,
  hinweis: 'Für Rheinland-Pfalz ist keine landesweite Wärmeplanung eingebunden; hier steht die fachliche Einschätzung von Landesamt für Geologie und Bergbau und Landesamt für Umwelt, ob am Punkt eine Erdwärmesonde wasserrechtlich erlaubnisfähig ist. Die Erlaubnis selbst erteilt die untere Wasserbehörde; die Einschätzung ersetzt sie nicht.',
  async hole(lon, lat, holen) { const d = 0.0003, a = await holen(`https://mapserver.lgb-rlp.de/cgi-bin/mc_ewa_pruef?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=EWA-Karte&QUERY_LAYERS=EWA-Karte&STYLES=&SRS=EPSG:4326&BBOX=${(lon - d).toFixed(6)},${(lat - d).toFixed(6)},${(lon + d).toFixed(6)},${(lat + d).toFixed(6)}&WIDTH=101&HEIGHT=101&X=50&Y=50&INFO_FORMAT=application/vnd.ogc.gml`, { ...KOPF, signal: AbortSignal.timeout(20000) });
    if (!a.ok) throw new Error('HTTP ' + a.status);
    return { einstufungen: rpEwa(await a.text()), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Erlaubnisfähigkeit von Erdwärmesonden'], ausgefallen: [] }; } };

// Brandenburg: Eignung für Erdwärmekollektoren aus der Bodenübersichtskarte 1:300.000 (LBGR, WFS bogeothermie_wfs, dl-de/by-2-0 laut
// GDI-DE-Katalog, geprüft 14.12.2026). Nur Kollektoren im Boden bis etwa 1,5 m, keine Erdwärmesonden. Werte im Wortlaut des Dienstes;
// „Feldkapazität“ = feuchter Boden, „Welkepunkt“ = trockener Boden; übernommen wird die Landesmethode.
const BB_WFS = (typ, lon, lat) => { const d = 0.00005; return `https://inspire.brandenburg.de/services/bogeothermie_wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=app:${typ}&NAMESPACES=xmlns(app,http://www.deegree.org/app)&COUNT=1&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)},urn:ogc:def:crs:EPSG::4326`; };
export function bbKollektoren(eignung, flaeche, leit) {
  for (const s of [eignung, flaeche, leit]) if (!/FeatureCollection/.test(s)) throw new Error('unerwartete Antwort');
  const f = (s, n) => { const m = new RegExp('<app:' + n + '>([^<]*)</app:' + n + '>').exec(s); return m ? t(m[1]) : null; };
  const nass = f(eignung, 'Land_FK_StOeig_Erdwaermekollektoren'), trocken = f(eignung, 'Land_PWP_StOeig_Erdwaermekollektoren');
  return [nass || trocken ? E('Erdwärmekollektoren (Standorteignung)', [nass ? 'feuchter Boden: ' + nass : null, trocken ? 'trockener Boden: ' + trocken : null].filter(Boolean).join('; '), 'Abgeleitet aus der Bodenübersichtskarte 1:300.000; beschreibt die Bodengesellschaft der Umgebung, nicht das einzelne Grundstück.', null) : null,
    f(flaeche, 'flaechenbedarf') ? E('Erdwärmekollektoren (Flächenbedarf)', f(flaeche, 'flaechenbedarf'), null, null) : null,
    f(leit, 'waermeleitfaehigkeit_feldkapazitaet') ? E('Wärmeleitfähigkeit des Bodens', 'feuchter Boden: ' + f(leit, 'waermeleitfaehigkeit_feldkapazitaet') + (f(leit, 'waermeleitfaehigkeit_welkepunkt') ? '; trockener Boden: ' + f(leit, 'waermeleitfaehigkeit_welkepunkt') : ''), null, null) : null].filter(Boolean);
}
LAENDER['12'] = { land: 'Brandenburg', nur_geothermie: true, lizenz: 'dl-de/by-2-0', quelle: 'Quelle: © Landesamt für Bergbau, Geologie und Rohstoffe Brandenburg (LBGR): Thermische Bodeneigenschaften (Bodenübersichtskarte 1:300.000)',
  hinweis: 'Für Brandenburg ist keine landesweite Wärmeplanung eingebunden; hier steht, wie das Landesamt für Bergbau, Geologie und Rohstoffe den Boden der Umgebung für Erdwärmekollektoren einschätzt (Übersichtsmaßstab 1:300.000). Für Erdwärmesonden gibt es keinen offenen Dienst des Landes; die Erlaubnis erteilt die untere Wasserbehörde.',
  async hole(lon, lat, holen) { const r = await Promise.all(['pot_stoeig_ewk', 'bodengeothermie_flaeche_erdwaermekollektoren', 'waermeleitfaehigkeit'].map(async (typ) => { const a = await holen(BB_WFS(typ, lon, lat), { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); return a.text(); }));
    return { einstufungen: bbKollektoren(...r), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Standorteignung für Erdwärmekollektoren', 'Flächenbedarf von Erdwärmekollektoren', 'Wärmeleitfähigkeit des Bodens'], ausgefallen: [] }; } };

// Bremen: oberflächennahe Geothermie des Geologischen Dienstes für Bremen (WMS geodienste.bremen.de, CC BY ohne Versionsangabe, nur EPSG:25832).
// Der WMS liefert am Punkt nur Verweise auf Seiten des Dienstes (gdfbgis.marum.de); die Wärmeleitfähigkeit je Sondenlänge und die Aussage
// zur Erlaubnisfähigkeit stehen dort und werden aus dem HTML gelesen.
const HB_GEO_URL = (lon, lat) => { const [x, y] = utm32(lon, lat); return `https://geodienste.bremen.de/wms_oberflaechennahe_geothermie?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=Geothermie_Gesamt&QUERY_LAYERS=Geothermie_Gesamt&STYLES=&SRS=EPSG:25832&BBOX=${Math.round(x - 30)},${Math.round(y - 30)},${Math.round(x + 30)},${Math.round(y + 30)}&WIDTH=101&HEIGHT=101&X=50&Y=50&FORMAT=image/png&INFO_FORMAT=text/xml`; };
export function bremenGeoVerweis(xml) { const g = gfiXml(xml), u = (g.find((p) => p.waermeleitfaehigkeit_html) || {}).waermeleitfaehigkeit_html; return { url: /^https:\/\/gdfbgis\.marum\.de\/geothermie\/waermeleitfaehigkeit\?id_0=\d+$/.test(u || '') ? u : null, salz: g.some((p) => /Salzstruktur/i.test(p._ebene)) }; }
export function bremenGeothermie(html, salz = null) {
  const s = String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' | ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  if (!/Wärmeleitfähigkeit/.test(s)) throw new Error('unerwartete Antwort');
  const werte = [...s.matchAll(/(\d+) m Erdwärmesonde \| ([\d,]+) W\/\(mK\)/g)].map((m) => `${m[1]} m: ${m[2]}`);
  const erl = (s.match(/eine geothermische Anlage \| ([^|]+?)\. \|/) || [])[1];
  return [erl ? E('Erlaubnisfähigkeit von Erdwärmeanlagen', 'grundsätzlich erlaubnisfähig' === t(erl) ? 'grundsätzlich erlaubnisfähig' : t(erl), 'Einschätzung des Geologischen Dienstes; die Erlaubnis erteilt die Wasserbehörde.', null) : null,
    werte.length ? E('Wärmeleitfähigkeit des Untergrunds (Mittel bis zur Sondenlänge)', werte.join(' · ') + ' W/(mK)', 'Mittelwert von der Geländeoberfläche bis zur jeweiligen Sondenlänge, interpoliert für die Rasterzelle.', null) : null,
    salz ? E('Salzstruktur im Untergrund', 'im Dienst als Gebiet mit Hinweis auf eine Salzstruktur verzeichnet', 'Was der Hinweis für Erdwärmesonden bedeutet, nennt der Dienst nicht; Auskunft gibt der Geologische Dienst für Bremen.', null) : null].filter(Boolean);
}
LAENDER['04'] = { land: 'Bremen', nur_geothermie: true, lizenz: 'CC BY (ohne Versionsangabe)', quelle: 'Freie Hansestadt Bremen, Geologischer Dienst für Bremen: Oberflächennahe Geothermie Land Bremen',
  hinweis: 'Für Bremen ist keine Wärmeplanung als Dienst eingebunden; hier steht die Einschätzung des Geologischen Dienstes für Bremen zu Erdwärmesonden am Punkt. Sie ersetzt keine Planung durch ein Fachbüro; die wasserrechtliche Erlaubnis erteilt die Wasserbehörde.',
  async hole(lon, lat, holen) { const a = await holen(HB_GEO_URL(lon, lat), { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status);
    const { url, salz } = bremenGeoVerweis(await a.text()); let ein = [];
    if (url) { const b = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!b.ok) throw new Error('HTTP ' + b.status); ein = bremenGeothermie(await b.text(), salz); } else if (salz) ein = bremenGeothermie('Wärmeleitfähigkeit', true);
    return { einstufungen: ein, stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Erlaubnisfähigkeit von Erdwärmeanlagen', 'Wärmeleitfähigkeit für Erdwärmesonden von 40 bis 140 m'], ausgefallen: [] }; } };

// Nordrhein-Westfalen: geothermische Ergiebigkeit für Erdwärmesonden (40, 60, 80, 100 m) und Erdwärmekollektoren (1.800 und 2.400 Betriebsstunden)
// aus dem Informationssystem Geothermie 1:50.000 des Geologischen Dienstes NRW (INSPIRE-WMS, dl-de/by-2-0 laut Metadaten des Datensatzes, geprüft
// am 13. Dezember 2026). Der Dienst liefert je Ebene einen Kennwert (`capacity`, Dezimalkomma); die Klassen stehen in seiner Legende. Die Einheit
// nennt der Dienst uneinheitlich (Attribut W/m*K, Legende kWh/(m*a)), deshalb steht für Sonden nur die Klasse mit dem Kennwert auf der Skala.
const NW_GEO = [['ews40', 'Erdwärmesonde 40 m'], ['ews60', 'Erdwärmesonde 60 m'], ['ews80', 'Erdwärmesonde 80 m'], ['ews100', 'Erdwärmesonde 100 m'], ['ewk1800', 'Erdwärmekollektor (1.800 Betriebsstunden im Jahr)'], ['ewk2400', 'Erdwärmekollektor (2.400 Betriebsstunden im Jahr)']];
const nwKlasseSonde = (v) => (v >= 3 ? 'sehr gut' : v >= 2 ? 'gut' : v >= 1 ? 'mittel' : 'gering');
const NW_EWK = { ewk1800: { 40: 'hoch', 25: 'mittel', 10: 'gering' }, ewk2400: { 32: 'hoch', 20: 'mittel', 8: 'gering' } };
const kz = (v) => String(v).replace('.', ',');
export function nrwGeothermie(xml) {
  xml = String(xml || ''); if (!/FeatureInfoResponse/.test(xml)) throw new Error('unerwartete Antwort');
  const w = {};
  for (const m of xml.matchAll(/<FIELDS\b([^>]*)\/?>/g)) { const at = {}; for (const a of m[1].matchAll(/(\w+)="([^"]*)"/g)) at[a[1]] = a[2];
    const art = ((at.id_namespace || '').match(/gt-t00\d-(ews\d+|ewk\d+)$/) || [])[1], v = parseFloat(String(at.capacity || '').replace(',', '.'));
    if (art && isFinite(v) && !(art in w)) w[art] = v; }
  return NW_GEO.filter(([k]) => k in w).map(([k, thema]) => { const v = w[k];
    if (k.startsWith('ews')) return E(thema, nwKlasseSonde(v), `Kennwert ${kz(v)}`, null);
    return E(thema, (NW_EWK[k][v] || 'eingestuft') + ` (${kz(v)} W/m²)`, 'Entzugsleistung je Quadratmeter Kollektorfläche', null); });
}
const NW_GEO_URL = (lon, lat) => wmsPunkt('https://www.wms.nrw.de/gd/wms_nw_inspire-gt50', NW_GEO.map(([k]) => 'Geothermie_' + k.toUpperCase()).join(','), lon, lat, { format: 'text/xml' });
export const NW_GEO_QUELLE = () => `INSP-ISGT50 @ Geologischer Dienst NRW, ${new Date().getFullYear()} (Informationssystem Geothermie von Nordrhein-Westfalen 1:50.000, oberflächennah)`;
const NW_GEO_HINWEIS = 'Die Karte des Geologischen Dienstes gibt die zu erwartende geothermische Ergiebigkeit im Maßstab 1:50.000 an (Sonden: gering unter 1,0, mittel 1,0 bis 1,9, gut 2,0 bis 2,9, sehr gut ab 3,0 auf der Skala des Dienstes) und ersetzt keine Planung durch ein Fachbüro. Erdwärmesonden und -kollektoren brauchen eine wasserrechtliche Erlaubnis der unteren Wasserbehörde des Kreises oder der kreisfreien Stadt; in Wasserschutzgebieten gelten Einschränkungen.';
async function nwHole(lon, lat, holen) { const a = await holen(NW_GEO_URL(lon, lat), { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return nrwGeothermie(s); }
LAENDER['05'] = { land: 'Nordrhein-Westfalen', nur_geothermie: true, lizenz: 'dl-de/by-2-0', quelle: NW_GEO_QUELLE,
  hinweis: 'Für Nordrhein-Westfalen ist außer in Köln keine Wärmeplanung eingebunden; hier steht die geothermische Ergiebigkeit am Punkt für Erdwärmesonden verschiedener Länge und für Erdwärmekollektoren. ' + NW_GEO_HINWEIS,
  async hole(lon, lat, holen) { return { einstufungen: await nwHole(lon, lat, holen), stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Geothermische Ergiebigkeit für Erdwärmesonden und Erdwärmekollektoren'], ausgefallen: [] }; } };

const imRing = (r, x, y) => { let drin = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) drin = !drin; } return drin; };
const ring = (s) => { const z = s.trim().split(/\s+/).map(Number), r = []; for (let i = 0; i + 1 < z.length; i += 2) r.push([z[i], z[i + 1]]); return r; };
export function koelnWert(xml, feld, x, y) {
  xml = String(xml || ''); if (!/FeatureCollection/.test(xml)) throw new Error('unerwartete Antwort');
  for (const m of xml.matchAll(/<gml:featureMember>([\s\S]*?)<\/gml:featureMember>/g)) { const f = m[1], w = (f.match(new RegExp(`<ms:${feld}>([^<]*)<`)) || [])[1];
    if (t(w) && [...f.matchAll(/<gml:Polygon[\s\S]*?<\/gml:Polygon>/g)].some((pg) => { const a = pg[0].match(/<gml:exterior[\s\S]*?<gml:posList[^>]*>([^<]*)</); return a && imRing(ring(a[1]), x, y) && ![...pg[0].matchAll(/<gml:interior[\s\S]*?<gml:posList[^>]*>([^<]*)</g)].some((i) => imRing(ring(i[1]), x, y)); })) return t(w); }
  return null;
}
const KOELN = [['gebietseinteilung_in_koeln', 'Versorgungskategorie', 'Gebietseinteilung des Wärmeplans'], ['eignung_von_waermenetzen_in_koeln', 'waermeversorgungsart_waerme', 'Eignung für ein Wärmenetz'], ['eignung_von_dez_loesungen_in_koeln', 'Eignungswahrscheinlichkeit', 'Eignung für eine dezentrale Versorgung'],
  ...[2030, 2035, 2040, 2045].map((j) => [`waermeversorgung_in_koeln_${j}`, 'Vorwiegende_Versorgungsart', j])];

// Hamm (QGIS-Server der Stadt, dl-de/by-2-0): Empfehlung je Fläche (Feld empf_fin, Klassen laut Legende des Dienstes). Die Ebene Teilgebiete
// nennt eine Priorität, deren Bedeutung nirgends erklärt ist; sie bleibt weg.
const HAMM = 'https://www.hamm.de/wmsserver/qgisserver/qgis_mapserv.fcgi.exe?MAP=C%3A%2Fqgis_server_daten%2Fod_natur_umwelt.qgs';
const HAMM_TEXT = { 'Bestandsnetz': 'Gebiet mit bestehendem Wärmenetz', 'Bestandsnetz FW': 'Gebiet mit bestehendem Fernwärmenetz', 'Bestandsnetz NW': 'Gebiet mit bestehendem Nahwärmenetz',
  'FW Wahrscheinlichkeit HOCH': 'Fernwärme: hohe Wahrscheinlichkeit der Eignung', 'FW Wahrscheinlichkeit MODERAT': 'Fernwärme: mittlere Wahrscheinlichkeit der Eignung',
  'FW Wahrscheinlichkeit NIEDRIG': 'Fernwärme: niedrige Wahrscheinlichkeit der Eignung', 'Dezentral': 'voraussichtlich dezentrale Versorgung (eigene Heizung)',
  'Prüfgebiet Fernwärme': 'Prüfgebiet Fernwärme', 'Prüfgebiet Nahwärme': 'Prüfgebiet Nahwärme' };
export function hammAusXml(xml) {
  xml = String(xml || ''); if (!/GetFeatureInfoResponse/.test(xml)) throw new Error('unerwartete Antwort');
  const ebene = (n) => { const m = new RegExp(`<Layer name="${n}"(?:/>|>([\\s\\S]*?)</Layer>)`).exec(xml); return m && m[1] ? [...m[1].matchAll(/<Feature[\s\S]*?<\/Feature>/g)].map((f) => Object.fromEntries([...f[0].matchAll(/<Attribute value="([^"]*)" name="([^"]*)"/g)].map((a) => [a[2], a[1]]))) : []; };
  const e = ebene('Eignungsgebiete').map((f) => t(f.empf_fin)).filter(Boolean);
  return [...new Set(e)].map((w) => E('Voraussichtliches Wärmeversorgungsgebiet', HAMM_TEXT[w] || w, HAMM_TEXT[w] ? 'Einstufung im Wärmeplan: ' + w : null, null));
}
// Trier (Mapserver der Stadt, dl-de/by-2-0): je Baublock voraussichtliche Versorgung 2045 und Eignungsstufen nach § 19 WPG als Text
export function trierAusText(s) {
  s = String(s || ''); if (!/GetFeatureInfo results/.test(s)) throw new Error('unerwartete Antwort');
  const w = (k) => { const m = new RegExp(`\\b${k} = '([^']*)'`).exec(s); return m ? t(m[1]) : null; };
  return [['Voraussichtliche Versorgung 2045', 'Ziel2045'], ['Eignung für ein Wärmenetz', 'EigWaerme'], ['Eignung für ein Wasserstoffnetz', 'EigWasser'], ['Eignung für eine dezentrale Versorgung', 'EigDezentr']]
    .map(([n, k]) => (w(k) ? E(n, w(k), null, null) : null)).filter(Boolean);
}
// Wuppertal (Offene Daten der Stadt, CC BY 4.0): aus public/data/waerme/wuppertal.json (tools/waerme/wuppertal.py)
export function wuppertalAm(d, lon, lat) {
  const n = d.netze.filter((x) => x.polygone.some((p) => inPolygon(p, lon, lat)));
  if (n.length) return n.map((x) => E('Eignungsgebiet ' + x.kategorie, x.name, [x.zieljahr ? 'Zieljahr: ' + x.zieljahr : null, x.gebaeude ? x.gebaeude + ' Gebäude im Gebiet' : null].filter(Boolean).join('; '), x.steckbrief));
  return d.dezentral.some((p) => inPolygon(p, lon, lat)) ? [E('Voraussichtliches Wärmeversorgungsgebiet', 'dezentrale Versorgung', d.dezentral_text, null)] : [];
}
const STADT_WMS = async (holen, url, lies) => { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); return lies(await a.text()); };
const NUR_EINSTUFUNG = (einstufungen, name) => ({ einstufungen, stuetzjahre: null, netze: null, geothermie: null, geprueft: [name], ausgefallen: [] });
export const STAEDTE = {
  '05315': { land: 'Köln', lizenz: 'dl-de/zero-2-0', quelle: 'Stadt Köln, Koordinationsstelle Klimaschutz, Kommunale Wärmeplanung (Analysen con|energy, LANUK und weitere)',
    async hole(lon, lat, holen) {
      const [x, y] = utm32(lon, lat), box = [x - 1, y - 1, x + 1, y + 1].map((v) => v.toFixed(1)).join(',');
      const r = await Promise.allSettled(KOELN.map(async ([ebene, feld]) => { const a = await holen(`https://geoportal.stadt-koeln.de/wss/service/komm_waermeplanung_wfs/guest?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=ms:${ebene}&BBOX=${box},EPSG:25832&MAXFEATURES=10`, { ...KOPF, signal: AbortSignal.timeout(20000) });
        if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); return koelnWert(s, feld, x, y); }));
      if (r.every((v) => v.status === 'rejected')) throw r[0].reason;
      const w = r.map((v) => (v.status === 'fulfilled' ? v.value : null)), namen = KOELN.map((k) => (typeof k[2] === 'number' ? 'Vorwiegende Versorgungsart ' + k[2] : k[2]));
      const sj = KOELN.map((k, i) => (typeof k[2] === 'number' && w[i] ? { jahr: k[2], wert: w[i] } : null)).filter(Boolean);
      return { einstufungen: KOELN.slice(0, 3).map((k, i) => (w[i] ? E(k[2], w[i], null, null) : null)).filter(Boolean), stuetzjahre: sj.length ? sj : null, netze: null, geothermie: null,
        geprueft: namen.filter((_, i) => r[i].status === 'fulfilled'), ausgefallen: namen.filter((_, i) => r[i].status === 'rejected') };
    } },
  '05915': { land: 'Hamm', lizenz: 'dl-de/by-2-0', quelle: 'Stadt Hamm, kommunale Wärmeplanung: voraussichtliche Wärmeversorgungsgebiete',
    async hole(lon, lat, holen) { return NUR_EINSTUFUNG(await STADT_WMS(holen, wmsPunkt(HAMM, 'Eignungsgebiete', lon, lat, { format: 'text/xml', d: 0.0002 }), hammAusXml), 'Wärmeplan der Stadt Hamm'); } },
  '07211': { land: 'Trier', lizenz: 'dl-de/by-2-0', quelle: () => `(c) Stadt Trier (${new Date().getFullYear()}) / dl-de/by-2-0, www.trier.de (Wärmeplanung, Zielszenario)`,
    async hole(lon, lat, holen) { return NUR_EINSTUFUNG(await STADT_WMS(holen, wmsPunkt('https://geoportal.trier.de/trier/mod_ogc/wms_getmap.php?mapfile=waermeplanung_zielszenario', 'waermeplanung_vsl_warmeversorgungsgebiete', lon, lat, { format: 'text/plain', d: 0.0002, anzahl: 1 }), (x) => (/no results/i.test(x) ? [] : trierAusText(x))), 'Wärmeplan der Stadt Trier (Zielszenario)'); } },
  '05124': { land: 'Wuppertal', lizenz: 'CC BY 4.0', quelle: 'Stadt Wuppertal, Kommunale Wärmeplanung (Offene Daten)',
    async hole(lon, lat, holen, ctx) { const r = await datei(ctx, '/data/waerme/wuppertal.json'); if (!r || !r.ok) throw new Error('Daten fehlen'); return NUR_EINSTUFUNG(wuppertalAm(await r.json(), lon, lat), 'Wärmeplan der Stadt Wuppertal'); } },
};
export const OHNE = 'Für dieses Land ist kein Dienst zur Wärmeplanung eingebunden; eingebunden sind bisher die Wärmepläne von Hamburg, Berlin, Köln, Hamm, Wuppertal und Trier (für Bayern, Niedersachsen, Nordrhein-Westfalen, Rheinland-Pfalz, Brandenburg, Bremen, Sachsen, Sachsen-Anhalt und das Saarland die Karten zur oberflächennahen Geothermie). Den Wärmeplan führt die Gemeinde.';
export const HINWEIS = 'Die Einstufung gibt den Stand der Wärmeplanung der Stadt wieder und begründet keinen Anspruch auf einen Anschluss. Ob und wann ein Gebäude an ein Wärmenetz angeschlossen werden kann, sagt der Netzbetreiber. Wärmepläne werden fortgeschrieben.';

export async function waermeAm(ctx, lon, lat, holen = fetch) {
  const kg = await kreiseGeo(ctx);
  const ags = await kreisFuerRegister(ctx, lon, lat, kreisAt(kg, lon, lat), STAEDTE), L = ags && (STAEDTE[ags] || LAENDER[ags.slice(0, 2)]);
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L && ags.startsWith('01')) { // Schleswig-Holstein: keine Wärmeplanung als Dienst, aber die Wärmebedarfskarte des Landes
    const gm = await gemeindeAusAssets(ctx, lon, lat, ags).catch(() => null);
    const sh = await shWaermeGitter(ctx, lon, lat, gm && gm.gefunden ? gm.ags : null);
    return { abgedeckt: true, land: 'Schleswig-Holstein', nur_waermebedarf: true, eingestuft: false, einstufungen: [], stuetzjahre: null, netze: [], geothermie: null, geprueft: ['Wärmebedarfskarte'], ausgefallen: [],
      waermebedarf_gitter: sh, hinweis: 'Für Schleswig-Holstein gibt es keinen landesweiten Dienst der kommunalen Wärmeplanung; gezeigt wird der rechnerische Wärmebedarf aus der Wärmebedarfskarte des Landes.', quelle: sh.quelle, lizenz: sh.lizenz };
  }
  if (!L) return { abgedeckt: false, grund: OHNE };
  const [d, nw, hh, be, nk] = await Promise.all([L.hole(lon, lat, holen, ctx), STAEDTE[ags] && ags.startsWith('05') ? nwHole(lon, lat, holen).catch(() => null) : null,
    ags.startsWith('02') ? hamburgWaermeExtra(lon, lat, holen).catch(() => null) : null, ags.startsWith('11') ? berlinGebaeudeWaerme(lon, lat, holen).catch(() => ({ fehler: true })) : null,
    ags.startsWith('05') ? nwWaermeExtra(lon, lat, holen).catch(() => ({ fehler: true })) : null]);
  const erdwaerme = nw ? { einstufungen: nw, hinweis: NW_GEO_HINWEIS, quelle: NW_GEO_QUELLE(), lizenz: 'dl-de/by-2-0' } : undefined;
  if (hh) d.ausgefallen = [...(d.ausgefallen || []), ...hh.ausgefallen];
  if (nk && nk.fehler) d.ausgefallen = [...(d.ausgefallen || []), 'Wärmekataster NRW'];
  if (be && be.fehler) d.ausgefallen = [...(d.ausgefallen || []), 'Gebäudeeignung Wärme'];
  return { ...(nk && !nk.fehler ? { waermebedarf_baublock: nk.waermebedarf_baublock, waermenetz_in_der_naehe: nk.waermenetz_in_der_naehe, quellen_nrw: nk.quellen_nrw } : {}), ...(be && !be.fehler ? { gebaeude_waerme: be } : {}), ...(hh ? { waermebedarf: hh.waermebedarf, waermepumpe: hh.waermepumpe, quellen_hamburg: hh.quellen_hamburg } : {}), ...(erdwaerme ? { erdwaerme } : {}), abgedeckt: true, land: L.land, ...(STAEDTE[ags] ? { nur_stadt: true } : {}), ...(L.nur_geothermie ? { nur_geothermie: true } : {}), eingestuft: d.einstufungen.length > 0, ...d, hinweis: L.hinweis || HINWEIS, quelle: typeof L.quelle === 'function' ? L.quelle() : L.quelle, lizenz: L.lizenz };
}
