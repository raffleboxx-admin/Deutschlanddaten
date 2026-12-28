// GET /api/live/baustellen  ->  gemeldete Baustellen und Sperrungen aus Hamburg, Baden-Württemberg, Berlin, Brandenburg, Sachsen, Schleswig-Holstein und den Städten Rostock, München, Ingolstadt, Aachen, Dortmund, Münster, Köln und Frankfurt am Main
// Nur diese sechs Länder bieten die Daten offen lizenziert und ohne Anmeldung an (docs/recherche/bauprojekte.md, Abschnitt 4).
// Hamburg, Baden-Württemberg, Berlin und Brandenburg werden bei jedem Aufruf gefragt; Sachsen (Datei zum Herunterladen) und Schleswig-Holstein
// (langsamer WFS, mehrere Punkte je Baustelle), München (5 MB Flächen) und Ingolstadt (UTM-Koordinaten) kommen aus Dateien, die der Workflow zweimal täglich erneuert.
import { json, asset } from '../../../lib/core.js';

const kurz = (t, n = 600) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t ? (t.length > n ? t.slice(0, n - 1) + '…' : t) : null; };
const r5 = c => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];
const ok = c => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && c[0] > 5 && c[0] < 16 && c[1] > 47 && c[1] < 56;
const tagDe = s => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
const tagIso = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : null;
const mitte = l => l[Math.floor(l.length / 2)];
// Kalendertag in deutscher Zeit (Köln liefert Millisekunden, Frankfurt UTC-Zeitpunkte wie 2026-12-21T22:59:59Z)
const tagBerlin = v => { if (v == null || v === '') return null; const d = new Date(v); return isNaN(d) ? null : d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); };
const flaecheMitte = g => { const r = g.type === 'MultiPolygon' ? (g.coordinates[0] || [])[0] : g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiLineString' ? g.coordinates[0] : g.type === 'LineString' ? g.coordinates : g.type === 'Point' ? [g.coordinates] : g.type === 'GeometryCollection' ? null : null;
  if (!r) { const x = (g.geometries || []).map(flaecheMitte).find(ok); return x || null; }
  const p = r.filter(ok); if (!p.length) return null; return [p.reduce((a, c) => a + c[0], 0) / p.length, p.reduce((a, c) => a + c[1], 0) / p.length]; };
// Dateien aus tools/baustellen_*: Felder sind schon im Zielformat
function ausDatei(b) { return ok(b.punkt) ? { titel: b.titel, art: b.art, sperrung: b.sperrung, von: b.von, bis: b.bis, text: b.text, traeger: null, punkt: b.punkt, linie: null } : null; }

export const QUELLEN = {
  HH: { land: 'Hamburg', url: 'https://geodienste.hamburg.de/hh_wfs_baustellen?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&typename=de.hh.up:baustelle&outputFormat=application/geo%2Bjson&srsName=EPSG:4326',
    quelle: 'Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende (Baustellen-WFS)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, c = f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates; if (!ok(c)) return null;
      return { titel: kurz(p.titel, 160), art: 'Baustelle', sperrung: null, von: tagDe(p.baubeginn), bis: tagDe(p.bauende), text: kurz([p.anlass, p.umfang].filter(Boolean).join('. ')), traeger: kurz(p.organisation, 120), punkt: r5(c), linie: null }; } },
  BW: { land: 'Baden-Württemberg', url: 'https://api.mobidata-bw.de/datasets/traffic/roadworks/roadworks_geojson.json',
    quelle: 'MobiData BW (Baustellen und Sperrungen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; const l = g.type === 'LineString' ? g.coordinates.filter(ok).map(r5) : null, c = g.type === 'Point' ? g.coordinates : l && l.length ? mitte(l) : null; if (!ok(c)) return null;
      return { titel: kurz(p.street, 160), art: 'Baustelle', sperrung: p.type === 'ROAD_CLOSED' ? 'Straße gesperrt' : null, von: tagIso(p.starttime), bis: tagIso(p.endtime), text: kurz(p.description), traeger: null, punkt: r5(c), linie: l && l.length > 1 ? l : null }; } },
  BE: { land: 'Berlin', url: 'https://api.viz.berlin.de/daten/baustellen_sperrungen_viz.json',
    quelle: 'Verkehrsinformationszentrale Berlin (Baustellen und Sperrungen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; if (!['Baustelle', 'Bauarbeiten', 'Sperrung'].includes(p.subtype)) return null; // Störungen und Gefahrenmeldungen sind keine Baustellen
      const gs = g.type === 'GeometryCollection' ? g.geometries || [] : [g], pt = gs.find(x => x.type === 'Point'), ln = gs.find(x => x.type === 'LineString');
      const l = ln ? ln.coordinates.filter(ok).map(r5) : null, c = pt ? pt.coordinates : l && l.length ? mitte(l) : null; if (!ok(c)) return null; const v = p.validity || {};
      return { titel: kurz(p.street, 160), art: p.subtype === 'Sperrung' ? 'Sperrung' : 'Baustelle', sperrung: p.severity && p.severity !== 'keine Sperrung' ? p.severity : null, von: tagIso(v.from), bis: tagIso(v.to), text: kurz([p.section, p.content].filter(Boolean).join('. ')), traeger: null, punkt: r5(c), linie: l && l.length > 1 ? l : null }; } },
  HRO: { land: 'Rostock', stadt: true, url: 'https://geo.sv.rostock.de/download/opendata/baustellen/baustellen.json',
    quelle: 'Hanse- und Universitätsstadt Rostock (Baustellen)', lizenz: 'CC0 1.0',
    lies(f) { const p = f.properties || {}, c = f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates; if (!ok(c)) return null; const v = String(p.verkehrsbeeintraechtigungen || ''), nr = [p.von, p.nach].filter(Boolean).map((x) => String(x).replace(/\s*\(\d+\)$/, '')).join(' bis '); // Querstraßen tragen ihren Straßenschlüssel in Klammern
      return { titel: kurz([p.strasse_name, nr].filter(Boolean).join(' '), 160), art: 'Baustelle', sperrung: /Vollsperrung/i.test(v) ? 'Vollsperrung' : /halbseitige Sperrung/i.test(v) ? 'halbseitige Sperrung' : null, von: tagIso(p.baubeginn), bis: tagIso(p.bauende), text: kurz([p.sparte, p.baumassnahme !== p.sparte && p.baumassnahme, v].filter(Boolean).join('. ')), traeger: null, punkt: r5(c), linie: null }; } },
  AC: { land: 'Aachen', stadt: true, url: 'https://bsis.aachen.de/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=BSIS:PUNKTE_ALLE&outputFormat=application/json&srsName=EPSG:4326',
    quelle: 'Stadt Aachen, Baustelleninformationssystem (Baustellen Stadt Aachen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}, c = g.type === 'Point' ? g.coordinates : g.type === 'MultiPoint' && g.coordinates.length ? g.coordinates[0] : null; if (!ok(c)) return null; const s = String(p.symbol || ''); // Bauherr und ausführende Firma bleiben weg: dort stehen auch Namen von Personen
      return { titel: kurz(p.strassen, 160), art: 'Baustelle', sperrung: /^Vollsperrung/.test(s) ? 'Vollsperrung' : /^Teilsperrung/.test(s) ? 'Teilsperrung' : /^starke Verkehrsbehinderung/.test(s) ? 'starke Verkehrsbehinderung' : null, von: tagIso(p.von), bis: tagIso(p.bis), text: kurz([p.name, p.bereich, p.einschraen].filter(Boolean).join('. ')), traeger: null, punkt: r5(c), linie: null }; } },
  DO: { land: 'Dortmund', stadt: true, url: ['https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-tagesaktuell/exports/json', 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb66-baustellen-geplant/exports/json'],
    quelle: 'Stadt Dortmund, Tiefbauamt (Baustellen tagesaktuell und geplant)', lizenz: 'dl-de/zero-2-0',
    lies(f) { const g = f.geografische_koordinate || f.geo_point_2d || {}, c = [Number(g.lon), Number(g.lat)]; if (!ok(c)) return null; const a = String(f.art_der_baumassnahme || ''), t = a.split(/\s*\/\/\s*/); // „Ort - Maßnahme // Sperrung“; Auftraggeber bleibt weg (auch „Privatmaßnahme“)
      return { titel: kurz(t[0].split(/\s+[-_]\s+/)[0], 160), art: 'Baustelle', sperrung: /vollsperr|\bVSP\b/i.test(a) ? 'Vollsperrung' : /halbs/i.test(a) ? 'halbseitige Sperrung' : null, von: tagIso(f.von), bis: tagIso(f.bis), text: kurz([a, f.einschrankung, f.stadtbezirk && 'Stadtbezirk ' + f.stadtbezirk].filter(Boolean).join('. ')), traeger: null, punkt: r5(c), linie: null }; } },
  MS: { land: 'Münster', stadt: true, url: 'https://geo.stadt-muenster.de/mapserv/odbaustellen_serv?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=baustellen&OUTPUTFORMAT=geojson&SRSNAME=EPSG:4326',
    quelle: 'Stadt Münster, Amt für Mobilität und Tiefbau (Baustellen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; const l = (g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' ? g.coordinates.flat() : []).filter(ok).map(r5), c = l.length ? mitte(l) : null; if (!ok(c)) return null; // Ansprechpartner und Firmen bleiben weg
      return { titel: kurz(p.bezeichnung, 160), art: 'Baustelle', sperrung: kurz(p.typ_bez, 60), von: tagIso(p.beginntam), bis: tagIso(p.endetam), text: kurz(p.information), traeger: null, punkt: c, linie: l.length > 1 && g.type === 'LineString' ? l : null }; } },
  K: { land: 'Köln', stadt: true, url: 'https://geoportal.stadt-koeln.de/arcgis/rest/services/verkehr/verkehrskalender/MapServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson',
    quelle: 'Stadt Köln, Amt für Verkehrsmanagement (Verkehrskalender: Baustellen)', lizenz: 'dl-de/zero-2-0',
    lies(f) { const p = f.properties || {}, c = f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates; if (!ok(c) || ![2, 3].includes(p.typ) || p.anzeige === 0) return null; // nur Baustellen; Veranstaltungen, Stau, Glätte bleiben weg
      const b = String(p.beschreibung || ''); return { titel: kurz(p.name, 160), art: 'Baustelle', sperrung: p.typ === 2 ? 'Verbot der Einfahrt' : /voll\s*gesperrt|vollsperr/i.test(b) ? 'Vollsperrung' : /gesperrt|sperrung/i.test(b) ? 'Sperrung' : null, von: tagBerlin(p.datum_von), bis: tagBerlin(p.datum_bis), text: kurz(b), traeger: null, punkt: r5(c), linie: null }; } },
  F: { land: 'Frankfurt am Main', stadt: true, url: 'https://mainziel.de/geoserver/opendata_verkehr/wfs?service=WFS&version=1.1.0&request=GetFeature&typeName=opendata_verkehr:Baustellen&outputFormat=application/json&srsName=EPSG:4326',
    quelle: 'Stadt Frankfurt am Main, Straßenverkehrsamt (Baustellen, über mainziel.de)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, c = f.geometry && flaecheMitte(f.geometry); if (!ok(c)) return null; const tx = String(p.textlong || '');
      return { titel: kurz(p.name || p.address, 160), art: /gesperrt/i.test(p.meldung || '') ? 'Sperrung' : 'Baustelle', sperrung: /Vollsperrung der Fahrbahn/i.test(tx) ? 'Vollsperrung der Fahrbahn' : /Teilsperrung der Fahrbahn/i.test(tx) ? 'Teilsperrung der Fahrbahn' : /\bSperrung der Fahrbahn/.test(tx) ? 'Sperrung der Fahrbahn' : p.sperrung === 1 ? 'Sperrung' : null, von: tagBerlin(p.startevent), bis: tagBerlin(p.endevent), text: kurz(tx), traeger: null, punkt: r5(c), linie: null }; } },
  BB: { land: 'Brandenburg', url: 'https://ogc-api.geobasis-bb.de/datasets/baustelleninfo/collections/baustelleninfo/items?f=json&limit=2000',
    quelle: '© Landesbetrieb Straßenwesen Brandenburg (Baustelleninformationen an Bundes-, Landes- und Kreisstraßen), Daten geändert', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; const l = (g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' ? g.coordinates.flat() : []).filter(ok).map(r5), c = l.length ? mitte(l) : null; if (!ok(c)) return null;
      const sp = /sperrung/i.test(p.Art || ''), n = Number(p.Anzahl_Fahrstreifen_gesperrt) || 0, bis = tagIso(p.Baustellen_Ende), str = kurz(p['Straßenummner'], 40), ort = kurz(String(p.Ortsangabe || '').replace(/\s+\d+\s*m\.?$/, ''), 100);
      return { titel: [str, ort].filter(Boolean).join(', ') || 'Baustelle', art: sp ? 'Sperrung' : 'Baustelle', sperrung: sp ? (n ? n + ' Fahrstreifen gesperrt' : 'Sperrung') : null,
        von: tagIso(p.Baustellen_Beginn), bis: bis && bis < '2900' ? bis : null, text: kurz(String(p.Verkehrsinformation || '').replace(/([^.!?:\s])[ \t]*\n\s*\n\s*/g, '$1. ').replace(/=\s*und\s*gt;/g, '→').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')), traeger: null, punkt: c, linie: l.length > 1 && g.type === 'LineString' ? l : null }; } },
  SN: { land: 'Sachsen', datei: '/data/sperrungen_sn.json', liste: 'sperrungen',
    quelle: 'Baustelleninformationssystem Sachsen (Landesamt für Straßenbau und Verkehr)', lizenz: 'CC BY 4.0',
    lies(b) { if (!ok(b.punkt)) return null; const sp = /sperrung/i.test(b.art || '');
      return { titel: b.titel, art: sp ? 'Sperrung' : 'Baustelle', sperrung: sp || /beschränkung|verbot/i.test(b.art || '') ? b.art : null, von: b.von, bis: b.bis, text: kurz([b.klasse, b.text].filter(Boolean).join('. ')), traeger: b.traeger || null, punkt: b.punkt, linie: b.linie && b.linie.length > 1 ? b.linie : null }; } },
  SH: { land: 'Schleswig-Holstein', datei: '/data/baustellen_sh.json', liste: 'baustellen',
    quelle: 'Land Schleswig-Holstein, Landesbetrieb Straßenbau und Verkehr (Baustellen Schleswig-Holstein)', lizenz: 'CC BY 4.0',
    lies: ausDatei },
  MUC: { land: 'München', stadt: true, datei: '/data/baustellen_muc.json', liste: 'baustellen',
    quelle: 'Landeshauptstadt München, Mobilitätsreferat (Baustellen, Opendata)', lizenz: 'dl-de/by-2-0', lies: ausDatei },
  IN: { land: 'Ingolstadt', stadt: true, datei: '/data/baustellen_in.json', liste: 'baustellen',
    quelle: 'Stadt Ingolstadt (Baustellen der nächsten 14 Tage)', lizenz: 'CC BY 4.0', lies: ausDatei },
};

// Ausfall merken (28. Dezember 2026): Antwortet ein Dienst nicht, steht das zehn Minuten im Cache des Standorts; so wartet nur der erste Aufruf die Zeitgrenze ab.
const SPERRE = (kz) => 'https://baustellen-ausfall.invalid/' + kz;
const gesperrt = async (kz) => { try { return typeof caches !== 'undefined' && !!(await caches.default.match(SPERRE(kz))); } catch (e) { return false; } };
const sperren = async (kz) => { try { if (typeof caches !== 'undefined') await caches.default.put(SPERRE(kz), new Response('1', { headers: { 'cache-control': 'max-age=600' } })); } catch (e) { /* ohne Cache kein Merken */ } };
async function lade(kz, heute, ctx) {
  const q = QUELLEN[kz]; let d, stand;
  if (!q.datei && await gesperrt(kz)) throw new Error('Dienst antwortete vor Kurzem nicht');
  if (q.datei) { if (!ctx || !ctx.env || !ctx.env.ASSETS) throw new Error('ohne Dateien'); const a = await asset(ctx, q.datei); d = { features: a[q.liste] }; stand = a.meta.abruf; }
  else { const teile = await Promise.all([].concat(q.url).map(async (u) => {
      try { // Zeitgrenze je Quelle (28. Dezember 2026): Ohne sie hielt ein einziger Dienst, der nicht antwortet (Hamburg sperrte Zugriffe), die ganze Antwort und damit v1/ort rund 39 s auf.
      const res = await fetch(u, { cf: { cacheTtlByStatus: { '200-299': 900, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error('HTTP ' + res.status); const j = await res.json(); return Array.isArray(j) ? j : j.features || []; // Dortmund liefert eine Liste von Datensätzen, die übrigen GeoJSON
      } catch (e) { await sperren(kz); throw e; } }));
    d = { features: teile.flat() }; }
  const out = []; let i = 0;
  for (const f of d.features || []) {
    const b = q.lies(f); i++; if (!b) continue;
    if (b.bis && b.bis < heute) continue; // abgelaufene Meldungen nicht zeigen
    out.push({ id: kz + '-' + i, land: kz, ...b, geplant: !!(b.von && b.von > heute) });
  }
  return { out, gesamt: (d.features || []).length, stand };
}

export async function onRequestGet(ctx) {
  const heute = new Date().toISOString().slice(0, 10), kzs = Object.keys(QUELLEN);
  const erg = await Promise.allSettled(kzs.map(k => lade(k, heute, ctx)));
  const baustellen = [], quellen = kzs.map((k, i) => {
    const q = QUELLEN[k], e = erg[i], basis = { kuerzel: k, land: q.land, ...(q.stadt ? { nur_stadt: true } : {}), quelle: q.quelle, lizenz: q.lizenz, abruf: q.datei ? 'zweimal täglich aus einer Datei' : 'bei jedem Aufruf' };
    if (e.status !== 'fulfilled') return { ...basis, fehler: q.datei ? 'Die Datei ist gerade nicht lesbar.' : 'Der Dienst antwortet gerade nicht.' };
    baustellen.push(...e.value.out); return { ...basis, anzahl: e.value.out.length, in_quelle: e.value.gesamt, ...(e.value.stand ? { datei_vom: e.value.stand } : {}) };
  });
  if (!baustellen.length) return json({ error: 'Keiner der Baustellendienste antwortet gerade.', quellen }, 502, 60);
  return json({
    abgerufen: new Date().toISOString(), stand: 'laufend gepflegt von den Ländern; Hamburg, Baden-Württemberg, Berlin und Brandenburg hier höchstens 15 Minuten zwischengespeichert, Sachsen, Schleswig-Holstein, München und Ingolstadt zweimal täglich abgeholt (Feld datei_vom)',
    hinweis: 'Nur Hamburg, Baden-Württemberg, Berlin, Brandenburg, Sachsen, Schleswig-Holstein und die Städte Rostock, München, Ingolstadt, Aachen, Dortmund, Münster, Köln und Frankfurt am Main: Andere Länder bieten ihre Baustellen nicht offen und ohne Anmeldung an. Jedes Land meldet nach eigenen Regeln (Hamburg größere Maßnahmen als Punkt, Baden-Württemberg, Berlin, Brandenburg und Sachsen Abschnitte als Linie, Schleswig-Holstein, Rostock, Ingolstadt, Aachen und Dortmund einen Punkt je Baustelle, Münster nur größere Maßnahmen als Linie, München und Frankfurt am Main eine Fläche, hier als ihr Mittelpunkt, Köln einen Punkt je Baustelle aus dem Verkehrskalender; Rostock, Ingolstadt und Aachen melden auch Baustellen an Gebäuden und Leitungen im Straßenraum; Sachsen meldet Sperrungen und Verkehrsbeschränkungen, auch aus anderem Anlass als Bauarbeiten). Abgelaufene Meldungen sind ausgelassen; "geplant" heißt Beginn in der Zukunft. Autobahnen sind nicht vollständig enthalten.',
    quellen, anzahl: baustellen.length, baustellen,
  }, 200, 900);
}
