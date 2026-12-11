// Kommunale Wärmeplanung am Punkt: Einstufung des Gebiets (Wärmenetz, Prüfgebiet, dezentral), vorhandene Wärmenetze und in Berlin
// der Hinweis zur Geothermie. Dienste von Hamburg und Berlin, geprüft am 11. Dezember 2026. Bayern hat keinen landesweiten Wärmeplan-Dienst,
// aber die Karte der Nutzungsmöglichkeiten oberflächennaher Geothermie (LfU); sie steht als eigene Art in den Einstufungen.
import { kreisAt } from './core.js';

const t = (s) => { const v = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return v || null; };
const link = (s) => (/^https?:\/\/[^\s"<>]+$/.test(s || '') ? s : null);
const zahl = (v, st = 0) => (typeof v === 'number' && isFinite(v) ? +v.toFixed(st) : null);
const KOPF = { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
async function lies(holen, url) { const a = await holen(url, { ...KOPF, signal: AbortSignal.timeout(20000) }); if (!a.ok) throw new Error('HTTP ' + a.status); const s = await a.text(); if (/ServiceException|ExceptionReport/.test(s)) throw new Error('Fehlermeldung des Dienstes'); const j = JSON.parse(s); if (!j || !Array.isArray(j.features)) throw new Error('unerwartete Antwort'); return j.features.map((f) => f.properties || {}); }
const f5 = (v) => v.toFixed(5), d3 = 0.0003;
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
const be = (ebene) => (lon, lat) => `https://gdi.berlin.de/services/wms/waermeplanung?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326&BBOX=${[lat - d3, lon - d3, lat + d3, lon + d3].map(f5).join(',')}&WIDTH=101&HEIGHT=101&I=50&J=50&FORMAT=image/png&FEATURE_COUNT=3&LAYERS=${ebene}&QUERY_LAYERS=${ebene}&INFO_FORMAT=application/json`;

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
export const OHNE = 'Für dieses Land ist kein Dienst zur Wärmeplanung eingebunden; eingebunden sind bisher die Dienste von Hamburg und Berlin (für Bayern die Karte zur oberflächennahen Geothermie). Den Wärmeplan führt die Gemeinde.';
export const HINWEIS = 'Die Einstufung gibt den Stand der Wärmeplanung der Stadt wieder und begründet keinen Anspruch auf einen Anschluss. Ob und wann ein Gebäude an ein Wärmenetz angeschlossen werden kann, sagt der Netzbetreiber. Wärmepläne werden fortgeschrieben.';

export async function waermeAm(ctx, lon, lat, holen = fetch) {
  const r = await ctx.env.ASSETS.fetch(new URL('/data/kreise_geo.json', ctx.request.url)); if (!r.ok) throw new Error('Kreisgrenzen fehlen');
  const ags = kreisAt(await r.json(), lon, lat), L = ags && LAENDER[ags.slice(0, 2)];
  if (!ags) return { abgedeckt: false, grund: 'Der Punkt liegt in keinem Kreis.' };
  if (!L) return { abgedeckt: false, grund: OHNE };
  const d = await L.hole(lon, lat, holen);
  return { abgedeckt: true, land: L.land, ...(L.nur_geothermie ? { nur_geothermie: true } : {}), eingestuft: d.einstufungen.length > 0, ...d, hinweis: L.hinweis || HINWEIS, quelle: L.quelle, lizenz: L.lizenz };
}
