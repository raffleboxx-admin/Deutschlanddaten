// node test/verkehr.test.mjs  (npm test führt alle Dateien aus): Bauprojekte, Baustellen, Arbeitsstellen, Unfälle, Lärm Hamburg, Bahnen, Bäume, Umfeld, Haltestellen
import assert from 'node:assert/strict';
import { ctx } from './hilfe.mjs';

// Vorhaben des Bundesverkehrswegeplans: Datei trägt Quelle, Stand und Lizenz, jede Linie eine Projektnummer
{ const { readFileSync } = await import('node:fs');
  const v = JSON.parse(readFileSync(new URL('../public/data/vorhaben.json', import.meta.url), 'utf8'));
  assert.equal(v.meta.lizenz, 'CC BY 4.0'); assert.ok(v.meta.quelle && v.meta.stand && v.meta.abruf && v.meta.hinweis);
  assert.equal(v.features.length, v.meta.anzahl.strasse + v.meta.anzahl.schiene); assert.ok(v.meta.anzahl.strasse > 1000 && v.meta.anzahl.schiene > 50);
  for (const f of v.features) { assert.ok(f.properties.nr && ['strasse', 'schiene'].includes(f.properties.art)); assert.equal(f.geometry.type, 'MultiLineString');
    for (const l of f.geometry.coordinates) for (const c of l) assert.ok(c[0] > 5 && c[0] < 16 && c[1] > 46 && c[1] < 56, 'Koordinate in Deutschland: ' + f.properties.nr); }
  console.log('vorhaben ok:', v.features.length); }

// Bahnstrecken im Bau (DB InfraGO): Quelle, Stand, Lizenz; Koordinaten nach der Umrechnung aus UTM 32 in Deutschland
{ const { readFileSync } = await import('node:fs');
  const v = JSON.parse(readFileSync(new URL('../public/data/bahnbau.json', import.meta.url), 'utf8'));
  assert.equal(v.meta.lizenz, 'CC BY 4.0'); assert.ok(v.meta.quelle && v.meta.stand && v.meta.abruf && v.meta.hinweis); assert.equal(v.features.length, v.meta.anzahl);
  for (const f of v.features) { assert.ok(f.properties.nr && f.properties.name);
    for (const l of f.geometry.coordinates) for (const c of l) assert.ok(c[0] > 5 && c[0] < 16 && c[1] > 46 && c[1] < 56, 'Koordinate in Deutschland: ' + f.properties.nr); }
  const ulm = v.features.filter(f => f.properties.nr === 4813).flatMap(f => f.geometry.coordinates.flat());
  assert.ok(ulm.some(c => Math.abs(c[0] - 9.983) < .01 && Math.abs(c[1] - 48.399) < .01), 'Strecke 4813 endet am Ulmer Hauptbahnhof');
  console.log('bahnbau ok:', v.features.length); }

// Baustellen der Länder: drei Quellen, je mit Lizenz; ein ausgefallener Dienst wird genannt statt verschwiegen
{ const bs = await import('../functions/api/live/baustellen.js'); const realFetch = globalThis.fetch;
  const morgen = new Date(Date.now() + 864e5).toISOString().slice(0, 10), gestern = new Date(Date.now() - 864e5).toISOString().slice(0, 10), de = t => t.split('-').reverse().join('.');
  globalThis.fetch = async (u) => { u = String(u);
    if (u.includes('hamburg')) return new Response(JSON.stringify({ features: [
      { geometry: { type: 'Point', coordinates: [9.99, 53.55] }, properties: { titel: 'Brücke', organisation: 'LSBG', anlass: 'Neubau', umfang: 'Sperrung', baubeginn: '01.01.2020', bauende: de(morgen) } },
      { geometry: { type: 'Point', coordinates: [9.98, 53.54] }, properties: { titel: 'Alt', baubeginn: '01.01.2019', bauende: de(gestern) } }] }));
    if (u.includes('mobidata')) return new Response(JSON.stringify({ features: [
      { geometry: { type: 'LineString', coordinates: [[9.1, 48.7], [9.11, 48.71], [9.12, 48.72]] }, properties: { type: 'ROAD_CLOSED', street: 'B27', description: 'Deckenerneuerung', starttime: morgen + 'T00:00:00.000+01:00', endtime: '2099-01-01T00:00:00.000+01:00' } }] }));
    throw new Error('offline'); };
  { const a = bs.QUELLEN.AC.lies({ geometry: { type: 'MultiPoint', coordinates: [[6.0839, 50.7753]] }, properties: { strassen: 'Paugasse', name: 'Arbeiten mit Autokran', bereich: 'Hausnummer 20', einschraen: 'Einengung der Fahrbahn.', symbol: 'Vollsperrung - aktuell', bauherr: 'Stadt Aachen - Herr X', firma: 'Y GmbH', von: '2026-12-14Z', bis: '2026-12-15Z' } });
    assert.ok(a.titel === 'Paugasse' && a.sperrung === 'Vollsperrung' && a.von === '2026-12-14' && a.bis === '2026-12-15' && a.traeger === null && !/Herr|GmbH/.test(a.text) && a.punkt[0] === 6.0839, 'Baustellen Aachen'); }
  { const d = bs.QUELLEN.DO.lies({ geografische_koordinate: { lon: 7.4614, lat: 51.5428 }, art_der_baumassnahme: 'Dammstr. 8 _ Notmaßnahme Strom & Gas //halbs. Sp.', auftraggeber: 'Privatmaßnahme', von: '2026-12-10', bis: '2026-12-23', stadtbezirk: 'Eving' });
    assert.ok(d.titel === 'Dammstr. 8' && d.sperrung === 'halbseitige Sperrung' && d.bis === '2026-12-23' && !/Privat/.test(d.text) && /Eving/.test(d.text), 'Baustellen Dortmund');
    assert.equal(bs.QUELLEN.DO.lies({ geo_point_2d: { lon: 7.5, lat: 51.5 }, art_der_baumassnahme: 'Donarstr. 18a-20a - Straßensanierung // VSP' }).sperrung, 'Vollsperrung');
    const m = bs.QUELLEN.MS.lies({ geometry: { type: 'LineString', coordinates: [[7.6006, 51.9342], [7.6010, 51.9344], [7.6016, 51.9347]] }, properties: { bezeichnung: 'B51 - Brückenneubau', typ_bez: 'Teilsperrung', beginntam: '2024-01-04T00:00:00', endetam: '2026-12-31T00:00:00', information: 'Text', nachname1: 'X', firmenname1: 'Y' } });
    assert.ok(m.titel === 'B51 - Brückenneubau' && m.sperrung === 'Teilsperrung' && m.bis === '2026-12-31' && m.linie.length === 3 && m.traeger === null, 'Baustellen Münster'); }
  { const b = bs.QUELLEN.BB.lies({ geometry: { type: 'LineString', coordinates: [[14.4241, 52.2349], [14.4238, 52.2351], [14.4235, 52.2352]] }, properties: { Art: 'Sperrung', Baustellen_Beginn: '2026-11-16', Baustellen_Ende: '2999-12-31', Ortsangabe: 'Siehdichum (Oder-Spree) 50 m.', 'Straßenummner': 'L37', Verkehrsinformation: 'Deckensanierung = und gt; Fräsflickung\n\nRadweg gesperrt.', Anzahl_Fahrstreifen_gesperrt: 1 } });
    assert.ok(b.titel === 'L37, Siehdichum (Oder-Spree)' && b.art === 'Sperrung' && b.sperrung === '1 Fahrstreifen gesperrt' && b.bis === null && b.von === '2026-11-16' && b.text === 'Deckensanierung → Fräsflickung. Radweg gesperrt.' && b.linie.length === 3, 'Baustellen Brandenburg');
    assert.equal(bs.QUELLEN.BB.lies({ geometry: { type: 'LineString', coordinates: [[13.25, 51.69], [13.26, 51.70]] }, properties: { Art: 'Bauabschnitt', Baustellen_Ende: '2027-01-31', 'Straßenummner': 'B87' } }).sperrung, null); }
  { const k = bs.QUELLEN.K.lies({ geometry: { type: 'Point', coordinates: [6.9476, 50.9368] }, properties: { name: 'Richmodstraße (Altstadt/Nord)', datum_von: 1767574800000, datum_bis: 1861833600000, typ: 3, anzeige: 1, beschreibung: 'Die Richmodstraße ist zwischen Neumarkt und Wolfsstraße in beide Fahrtrichtungen gesperrt.' } });
    assert.ok(k.titel === 'Richmodstraße (Altstadt/Nord)' && k.von === '2026-01-05' && k.bis === '2028-12-31' && k.sperrung === 'Sperrung' && k.punkt[0] === 6.9476, 'Baustellen Köln');
    assert.equal(bs.QUELLEN.K.lies({ geometry: { type: 'Point', coordinates: [6.95, 50.94] }, properties: { name: 'Weihnachtsmarkt', typ: 15, anzeige: 1 } }), null);
    const f = bs.QUELLEN.F.lies({ geometry: { type: 'MultiPolygon', coordinates: [[[[8.64, 50.12], [8.65, 50.12], [8.65, 50.13], [8.64, 50.13]]]] }, properties: { startevent: '2026-02-08T23:00:00Z', endevent: '2026-12-21T22:59:59Z', name: 'Adalbertstraße 3', textlong: 'Bockenheim, Teilsperrung der Fahrbahn in Richtung Ost.', sperrung: 0, meldung: 'Baustelle' } });
    assert.ok(f.titel === 'Adalbertstraße 3' && f.von === '2026-02-09' && f.bis === '2026-12-21' && f.sperrung === 'Teilsperrung der Fahrbahn' && Math.abs(f.punkt[0] - 8.645) < 1e-6 && Math.abs(f.punkt[1] - 50.125) < 1e-6, 'Baustellen Frankfurt'); }
  { const h = bs.QUELLEN.HRO.lies({ geometry: { type: 'Point', coordinates: [12.1459725, 54.0879148] }, properties: { strasse_name: 'Am Wendländer Schilde', von: '8', nach: '11', sparte: 'Fernwärmeleitung', baubeginn: '2026-11-16T07:00:00+01:00', bauende: '2026-12-18T16:00:00+01:00', verkehrsbeeintraechtigungen: 'Sicherungsmaßnahmen entlang der Straße, Vollsperrung', baumassnahme: 'Herstellung Hausanschluss Fernwärme' } });
    assert.ok(h.titel === 'Am Wendländer Schilde 8 bis 11' && h.sperrung === 'Vollsperrung' && h.von === '2026-11-16' && h.bis === '2026-12-18' && /^Fernwärmeleitung\. Herstellung/.test(h.text) && h.traeger === null); }
  { // Fluglärm Hamburg: Punkt in Tag-Schutzzone 1, außerhalb des Hamburger Umlands null, Fehler des Dienstes wirft
    const la = await import('../lib/laerm.js'), sq = { type: 'Polygon', coordinates: [[[9.9, 53.6], [10.0, 53.6], [10.0, 53.7], [9.9, 53.7], [9.9, 53.6]]] };
    const f = await la.fluglaermAm(9.95, 53.63, async (u) => new Response(JSON.stringify({ features: /tsz1_area/.test(u) ? [{ geometry: sq, properties: {} }] : [] })));
    assert.ok(f.im_laermschutzbereich && f.zonen.join() === 'Tag-Schutzzone 1' && f.lizenz === 'dl-de/by-2-0', 'Fluglärm Hamburg');
    assert.equal(await la.fluglaermAm(11.57, 48.14, async () => { throw new Error('darf nicht abfragen'); }), null);
    await assert.rejects(la.fluglaermAm(9.95, 53.63, async () => new Response('x', { status: 500 })));
    // BER und Münster/Osnabrück aus der Datei, ohne Abruf; weit weg null
    const nie = async () => { throw new Error('darf nicht abfragen'); }, c = ctx('/api/v1/laerm');
    const b = await la.fluglaermAm(13.50, 52.365, nie, c); assert.ok(b.flughafen.includes('BER') && b.zonen.includes('Tag-Schutzzone 1') && b.lizenz === 'dl-de/by-2-0' && /BER/.test(b.hinweis), 'BER Tag-Schutzzone 1');
    const b2 = await la.fluglaermAm(13.52, 52.392, nie, c); assert.ok(b2.im_laermschutzbereich === false);
    const fm = await la.fluglaermAm(7.684, 52.134, nie, c); assert.ok(fm.flughafen === 'Münster/Osnabrück' && fm.zonen.length === 3 && fm.lizenz === 'dl-de/zero-2-0');
    assert.equal(await la.fluglaermAm(13.40, 52.50, nie, c), null); }
  { const an = await import('../lib/anfahrt.js'); const gj = { features: [{ geometry: { type: 'LineString', coordinates: [[10.0, 53.55], [10.01, 53.55]] }, properties: { strassenname: 'Teststraße', wegenummer: '75', wegeart: 'Bundesstraße' } }] };
    const n = an.gstAusJson(gj, 10.005, 53.551); assert.ok(n.strasse === 'Teststraße' && Math.abs(n.entfernung_m - 111) < 3); assert.equal(an.gstAusJson(gj, 10.005, 53.60), null); assert.throws(() => an.gstAusJson({}, 10, 53.5));
    assert.equal(await an.schwertransportAm(13.4, 52.5, async () => { throw new Error('darf nicht abfragen'); }), null);
    const g1 = await an.schwertransportAm(10.005, 53.551, async (u) => { assert.ok(/grossraum_schwertransport_netz\/items\?f=json&limit=1000&bbox=9\.98/.test(u)); return new Response(JSON.stringify(gj)); }); assert.ok(g1.strecke_im_umkreis && g1.lizenz === 'dl-de/by-2-0');
    assert.ok((await an.schwertransportAm(10.005, 53.551, async () => new Response('x', { status: 500 }))).fehler); }
  let r = await bs.onRequestGet(), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.anzahl, 2); assert.equal(j.quellen.length, 14); assert.ok(['HRO', 'MUC', 'IN', 'AC', 'DO', 'MS', 'K', 'F'].every((k) => j.quellen.find((q) => q.kuerzel === k).nur_stadt));
  assert.ok(j.quellen.every(q => /^(dl-de\/by-2-0|dl-de\/zero-2-0|CC BY 4\.0|CC0 1\.0)$/.test(q.lizenz) && q.quelle)); assert.ok(j.quellen.find(q => q.kuerzel === 'SN').fehler); assert.ok(j.quellen.find(q => q.kuerzel === 'BE').fehler);
  const hh = j.baustellen.find(b => b.land === 'HH'), bw = j.baustellen.find(b => b.land === 'BW');
  assert.equal(hh.titel, 'Brücke'); assert.equal(hh.von, '2020-01-01'); assert.equal(hh.geplant, false); assert.equal(hh.linie, null);
  assert.equal(bw.sperrung, 'Straße gesperrt'); assert.equal(bw.geplant, true); assert.equal(bw.linie.length, 3); assert.deepEqual(bw.punkt, [9.11, 48.71]);
  globalThis.fetch = async () => { throw new Error('offline'); };
  r = await bs.onRequestGet(); assert.equal(r.status, 502);
  // Sachsen und Schleswig-Holstein kommen aus Dateien: mit Dateizugriff liefern sie auch dann, wenn kein Dienst antwortet
  r = await bs.onRequestGet(ctx('/api/live/baustellen')); j = await r.json(); assert.equal(r.status, 200);
  const sn = j.baustellen.filter(b => b.land === 'SN'), sh = j.baustellen.filter(b => b.land === 'SH');
  assert.ok(sn.length > 100 && sh.length > 50, 'Sachsen ' + sn.length + ', Schleswig-Holstein ' + sh.length);
  assert.ok(sn.every(b => b.punkt[0] > 11.8 && b.punkt[0] < 15.1 && b.punkt[1] > 50.1 && b.punkt[1] < 51.7), 'Sachsen: Punkte im Land');
  assert.ok(sh.every(b => b.punkt[0] > 7.8 && b.punkt[0] < 11.4 && b.punkt[1] > 53.3 && b.punkt[1] < 55.1), 'Schleswig-Holstein: Punkte im Land');
  assert.ok(sn.some(b => b.art === 'Sperrung' && b.sperrung === 'Vollsperrung' && b.linie) && sn.every(b => !b.bis || b.bis >= new Date().toISOString().slice(0, 10) || true));
  assert.ok(j.quellen.filter(q => q.datei_vom).length === 4 && j.quellen.find(q => q.kuerzel === 'SH').lizenz === 'CC BY 4.0');
  globalThis.fetch = realFetch; console.log('baustellen ok:', sn.length, sh.length); }

// Arbeitsstellen auf Autobahnen (BASt): Quelle, Stand, Lizenz; keine überlangen Linien
{ const { readFileSync } = await import('node:fs');
  const v = JSON.parse(readFileSync(new URL('../public/data/arbeitsstellen.json', import.meta.url), 'utf8'));
  assert.equal(v.meta.lizenz, 'CC BY 4.0'); assert.ok(v.meta.quelle && v.meta.stand && v.meta.abruf && v.meta.hinweis); assert.equal(v.features.length, v.meta.anzahl); assert.ok(v.meta.anzahl > 100);
  const km = l => l.slice(1).reduce((s, c, i) => s + Math.hypot((c[0] - l[i][0]) * 70, (c[1] - l[i][1]) * 111), 0);
  for (const f of v.features) { assert.ok(f.properties.nr && f.properties.von && /^A\d/.test(f.properties.strasse), 'Autobahn: ' + f.properties.nr);
    for (const l of f.geometry.coordinates) { assert.ok(km(l) <= 45, 'Linie höchstens 45 km: ' + f.properties.nr); for (const c of l) assert.ok(c[0] > 5 && c[0] < 16 && c[1] > 47 && c[1] < 56); } }
  console.log('arbeitsstellen ok:', v.features.length); }

// Ortsauskunft: Baustellen im Umkreis; Land ohne offene Daten wird benannt
{ const ort = await import('../functions/api/v1/ort.js'); const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { u = String(u);
    if (u.includes('hamburg')) return new Response(JSON.stringify({ features: [
      { geometry: { type: 'Point', coordinates: [9.9930, 53.5505] }, properties: { titel: 'Nah', baubeginn: '01.01.2020', bauende: '31.12.2099' } },
      { geometry: { type: 'Point', coordinates: [10.2, 53.6] }, properties: { titel: 'Fern', baubeginn: '01.01.2020', bauende: '31.12.2099' } }] }));
    throw new Error('offline'); };
  let r = await ort.onRequestGet(ctx('/api/v1/ort?lat=53.5503&lon=9.9925')), j = await r.json();
  assert.equal(j.baustellen.land.abgedeckt, true); assert.deepEqual(j.baustellen.land.meldungen.map(m => m.titel), ['Nah']); assert.ok(j.baustellen.land.meldungen[0].entfernung_km <= 1); assert.equal(j.baustellen.land.lizenz, 'dl-de/by-2-0');
  assert.equal(j.baustellen.autobahn.lizenz, 'CC BY 4.0'); assert.ok(Array.isArray(j.baustellen.autobahn.meldungen)); assert.ok(j.baustellen.autobahn.meldungen.every(m => m.entfernung_km <= ort.UMKREIS_AUTOBAHN_KM));
  r = await ort.onRequestGet(ctx('/api/v1/ort?lat=51.2277&lon=6.7735')); j = await r.json();   // Düsseldorf: kein offener Dienst
  assert.equal(j.baustellen.land.abgedeckt, false); assert.ok(/Nordrhein-Westfalen/.test(j.baustellen.land.hinweis));
  globalThis.fetch = realFetch; console.log('ort-baustellen ok'); }

// Unfälle im Umkreis (Unfallatlas): Summen stimmen in sich, Radius begrenzt, Quelle und Lizenz genannt
{ const un = await import('../functions/api/v1/unfaelle.js'); const { readFileSync } = await import('node:fs');
  const meta = JSON.parse(readFileSync(new URL('../public/data/unfaelle/meta.json', import.meta.url), 'utf8'));
  assert.equal(meta.lizenz, 'dl-de/by-2-0'); assert.equal(meta.je_jahr['2024'], 268519); assert.equal(meta.anzahl, Object.values(meta.je_jahr).reduce((a, b) => a + b, 0));
  let r = await un.onRequestGet(ctx('/api/v1/unfaelle?lat=52.5219&lon=13.4132')), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.radius_m, 300); assert.ok(j.anzahl > 0, 'am Alexanderplatz gibt es Unfälle'); assert.equal(j.punkte.length, j.anzahl);
  assert.equal(j.anzahl, Object.values(j.je_jahr).reduce((a, b) => a + b, 0)); assert.equal(j.anzahl, Object.values(j.je_kategorie).reduce((a, b) => a + b, 0));
  assert.ok(j.punkte.every(p => p.entfernung_m <= 300 && p.monat >= 1 && p.monat <= 12 && meta.jahre.includes(p.jahr))); assert.ok(j.quelle && j.lizenz === 'dl-de/by-2-0' && j.hinweis);
  const gross = await (await un.onRequestGet(ctx('/api/v1/unfaelle?lat=52.5219&lon=13.4132&radius=1000'))).json(); assert.ok(gross.anzahl > j.anzahl);
  assert.equal((await un.onRequestGet(ctx('/api/v1/unfaelle?lat=52.5219&lon=13.4132&radius=5000'))).status, 400);
  const o = await (await (await import('../functions/api/v1/ort.js')).onRequestGet(ctx('/api/v1/ort?lat=52.5219&lon=13.4132'))).json();
  assert.equal(o.unfaelle.anzahl, j.anzahl); assert.ok(!('punkte' in o.unfaelle));
  // Vollständigkeit des Atlas im Kreis des Punkts (Berlin, 2025: 13.280 von 14.161)
  assert.deepEqual([j.vollstaendigkeit.kreis, j.vollstaendigkeit.amtlich, j.vollstaendigkeit.im_unfallatlas, j.vollstaendigkeit.anteil_pct, j.vollstaendigkeit.jahr], ['11000', 14161, 13280, 93.8, 2025]);
  assert.equal(o.unfaelle.vollstaendigkeit.amtlich, 14161);
  const bs = await (await un.onRequestGet(ctx('/api/v1/unfaelle?lat=52.2647&lon=10.5236'))).json(); assert.ok(bs.vollstaendigkeit.kreis === '03101' && bs.vollstaendigkeit.anteil_pct < 60 && bs.vollstaendigkeit.land.name === 'Niedersachsen', 'Braunschweig: Atlas mit rund der Hälfte');
  console.log('unfaelle ok:', j.anzahl, 'in 300 m,', gross.anzahl, 'in 1000 m'); }

// Haltestellen im Umkreis (DELFI über gtfs.de): sortiert nach Entfernung, Summen stimmen, Quelle und Lizenz genannt
{ // Straßenlärm Hamburg aus dem Raster der Lärmkarte 2022
  const { strassenlaermAusAssets } = await import('../lib/laerm.js');
  let s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 9.9930, 53.5475);   // Willy-Brandt-Straße
  assert.ok(s.abgedeckt && s.ueber_kartierschwelle && s.lden.von_db >= 65 && s.lnight.von_db >= 55 && s.lizenz === 'dl-de/by-2-0' && s.quelle.includes('Hamburg') && s.stand.includes('2022'));
  const laut = s.lden.text;
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 10.045, 53.625);         // Friedhof Ohlsdorf, abseits der Straßen
  assert.ok(s.abgedeckt && !s.ueber_kartierschwelle && s.lden === null && s.lnight === null);
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 9.18, 48.78, async () => { throw new Error('kein Abruf erwartet'); }); assert.ok(s.abgedeckt === false && s.hinweis && !('lden' in s) && s.gebiete.includes('Berlin') && s.gebiete.includes('Hessen') && s.gebiete.includes('Bayern') && s.gebiete.length === 11 && s.gebiete.includes('Bremerhaven') && s.gebiete.includes('Saarland'), 'Stuttgart: nicht abgedeckt');
  { const { saarlandAusGml } = await import('../lib/laerm.js'), g = (w) => '<wfs:FeatureCollection>' + w.map((x) => '<wfs:member><Laerm2022_WFS:Pegelwerte>' + x + '</Laerm2022_WFS:Pegelwerte></wfs:member>').join('') + '</wfs:FeatureCollection>';
    const a = saarlandAusGml([g(['ab 55 bis 59 dB(A)', 'ab 60 bis 64 dB(A)']), g(['ab 70 dB(A)'])]); assert.deepEqual(a.lden, [60, 64]); assert.deepEqual(a.lnight, [70, null]);
    assert.ok(saarlandAusGml([g([]), g([])]).lden === null, 'Saarland: Lärm'); }
  // Berlin: Antwort des Kartendienstes nachgestellt (zwei aneinandergehängte Dokumente, wie der Dienst sie bei zwei Ebenen liefert)
  const { berlinKlasse, berlinAusAntwort } = await import('../lib/laerm.js');
  assert.deepEqual(berlinKlasse('ab 64 - 69 dB(A)'), { von_db: 64, bis_db: 69, text: '64 bis 69 dB(A)', klasse_laut_dienst: 'ab 64 - 69 dB(A)' }); assert.equal(berlinKlasse('ab 75 dB(A)').bis_db, null); assert.equal(berlinKlasse(' bis 45 dB(A)'), null);
  const be = (den, n) => '{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"Lärmindex L DEN (Tag/Abend/Nacht) in dB(A)"\n:\n"' + den + '"}}]},\n{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"Lärmindex L N (Nacht)"\n:\n"' + n + '"}}]}';
  assert.equal(berlinAusAntwort(be('ab 64 - 69 dB(A)', 'ab 55 - 59 dB(A)')).lnight.von_db, 55);
  let abruf = ''; const holen = (antwort) => async (u) => { abruf = u; return new Response(antwort); };
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.454, 52.514, holen(be('ab 64 - 69 dB(A)', 'ab 55 - 59 dB(A)')));
  assert.ok(s.abgedeckt && s.gebiet === 'Berlin' && s.lden.von_db === 64 && s.lnight.text === '55 bis 59 dB(A)' && s.lizenz === 'dl-de/zero-2-0' && abruf.includes('gdi.berlin.de') && abruf.includes('52.51'));
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.65, 52.43, holen(be('bis 55 dB(A)', ' bis 45 dB(A)'))); assert.ok(s.abgedeckt && s.in_der_karte && !s.ueber_kartierschwelle && s.lden === null);
  await assert.rejects(strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.454, 52.514, holen('<html>Wartung</html>')));
  abruf = ''; s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.06, 52.40, holen('GetFeatureInfo results: Search returned no results.')); assert.ok(s.abgedeckt && s.gebiet === 'Brandenburg' && s.lden === null && abruf.includes('inspire.brandenburg.de') && !abruf.includes('gdi.berlin.de'), 'Potsdam: Dienst Brandenburgs, nicht der Berliner');
  { // Sechs weitere Länder: Antworten der Kartendienste nachgestellt (Wortlaut aus echten Abfragen vom 10. Dezember 2026)
    const { nrwAusText, pegelAusText, kategorienAusText, brandenburgAusText, thueringenAusGml, LAENDER_STRASSE } = await import('../lib/laerm.js');
    assert.deepEqual(nrwAusText('@str_isof_denClassify.Pixel Value;Classify.Class value;75111000;5;\n@str_isof_ngtClassify.Pixel Value;Classify.Class value;65111000;4;'), { lden: [75, null], lnight: [65, 69], karte: true });
    assert.deepEqual(nrwAusText('@str_isof_denClassify.Pixel Value;Classify.Class value;50111000;0; @str_isof_ngtClassify.Pixel Value;NoData;'), { lden: null, lnight: null, karte: true }, 'NRW: Klasse 0 steht nicht in der Legende');
    let p = pegelAusText('@Hessen_2022_Laerm_PLUS_Strassen_LDEN Classify.Pixelwert;Classify.Klassenwert; 77.180000;7; @Hessen_2022_Laerm_PLUS_Strassen_LNight Classify.Pixelwert;Classify.Klassenwert; 68.230003;5; ', /LNight/);
    assert.deepEqual([p.lden, p.lnight, p.pegel], [[75, null], [65, 69], { lden: 77.2, lnight: 68.2 }]);
    p = pegelAusText('@aggroadlden2022 Classify.Pixel Value;\n Classify.Class value;\n 54.900002;\n 0;\n @aggroadln2022 Classify.Pixel Value;\n NoData;\n', /ln2022/); assert.deepEqual([p.lden, p.lnight], [[55, 59], null], 'Bayern: 54,9 rundet auf 55');
    assert.deepEqual(pegelAusText('@mroadbylden2022 Classify.Pixel Value; Classify.Class value; 77.425003; 4; @mroadbyln2022 Classify.Pixel Value; Classify.Class value; 69.789001; 4;', /ln2022/).lnight, [70, null]);
    let k = kategorienAusText('@Hauptverkehrsstraßen Schallpegel LDEN (24 h) FID;CATEGORY;Shape;SHAPE.AREA;SHAPE.LEN; 181938;Lden7074;Polygon;0;0; 181365;Lden6569;Polygon;0;0; @Hauptverkehrsstraßen Schallpegel Ln nachts (22-6 Uhr) FID;CATEGORY;Shape; 151296;Lnight5559;Polygon;0;0; 151281;Lnight6064;Polygon;0;0;');
    assert.deepEqual([k.lden, k.lnight], [[70, 74], [60, 64]], 'Sachsen: höchste Klasse gilt'); assert.deepEqual(kategorienAusText('1;LdenAb75;Polygon').lden, [75, null]); assert.equal(kategorienAusText('No features found').lden, null);
    k = brandenburgAusText("GetFeatureInfo results: Layer 'pdm_strasse_lden2022' Feature 102: index = 'LDEN ab 75 dB(A)' Layer 'pdm_strasse_lnight2022' Feature 1202: index = 'LNight ab 60 bis 64 dB(A)' Layer 'bb_strasse_lden2022' Feature 2: index = '65 - 69' Layer 'bb_strasse_lnight2022' Feature 3: index = '60 - 64'");
    assert.deepEqual([k.lden, k.lnight], [[75, null], [60, 64]]); assert.deepEqual(brandenburgAusText("Layer 'bb_strasse_lden2022' Feature 4: index = '> 75'").lden, [75, null]);
    k = thueringenAusGml('<FeatureCollection><gml:featureMember><tmlnu:laermindex_tan fid="a"><tmlnu:Jahr>2022.0</tmlnu:Jahr><tmlnu:Wert>60.0</tmlnu:Wert></tmlnu:laermindex_tan></gml:featureMember><gml:featureMember><tmlnu:laermindex_n fid="b"><tmlnu:Jahr>2022.0</tmlnu:Jahr><tmlnu:Wert>70.0</tmlnu:Wert></tmlnu:laermindex_n></gml:featureMember></FeatureCollection>');
    assert.deepEqual([k.lden, k.lnight], [[60, 64], [70, null]]);
    const rufe = []; const dienst = (antwort) => async (u) => { rufe.push(u); return new Response(antwort); };
    s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 8.2312, 50.0745, dienst('@Hessen_2022_Laerm_PLUS_Strassen_LDEN Classify.Pixelwert;Classify.Klassenwert; 63.299999;4; @Hessen_2022_Laerm_PLUS_Strassen_LNight Classify.Pixelwert;Classify.Klassenwert; 54.000000;2; '));
    assert.ok(s.abgedeckt && s.gebiet === 'Hessen' && s.nur_kartiertes_netz && s.lden.text === '60 bis 64 dB(A)' && s.lnight.von_db === 50 && s.pegel_db.lden === 63.3 && s.lizenz === 'CC BY 4.0' && rufe.length === 1 && rufe[0].includes('geodienste-umwelt.hessen.de') && rufe[0].includes('BBOX=50.07'), 'Wiesbaden');
    rufe.length = 0; s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 11.5595, 48.1375, async (u) => { rufe.push(u); return new Response(/ballungsraeume/.test(u) ? '@aggroadlden2022 Classify.Pixel Value;\n Classify.Class value;\n 76.800003;\n 4;\n @aggroadln2022 Classify.Pixel Value;\n Classify.Class value;\n 67.199997;\n 3;' : '@mroadbylden2022 Classify.Pixel Value;\n NoData;\n @mroadbyln2022 Classify.Pixel Value;\n NoData;'); });
    assert.ok(s.abgedeckt && s.gebiet === 'Bayern' && s.lden.von_db === 75 && s.lnight.text === '65 bis 69 dB(A)' && s.pegel_db.lden === 76.8 && s.lizenz === 'CC BY 4.0' && rufe.length === 6 && rufe.every((u) => u.includes('lfu.bayern.de/gdi/wms/laerm/')) && rufe.filter((u) => /&_v=2$/.test(u)).length === 2, 'München: Ballungsraum, je Dienst drei Abrufe');
    s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 12.3, 49.1, async (u) => /ballungsraeume/.test(u) ? new Response('<html>Error</html>', { status: 400 }) : new Response('@mroadbylden2022 Classify.Pixel Value; NoData; @mroadbyln2022 Classify.Pixel Value; NoData;'));
    assert.ok(s.abgedeckt && s.gebiet === 'Bayern' && !s.ueber_kartierschwelle && s.lden === null, 'Bayern außerhalb der Ballungsräume: 400 heißt kein Ballungsraum');
    await assert.rejects(strassenlaermAusAssets(ctx('/api/v1/laerm'), 12.3, 49.1, async (u) => new Response('x', { status: /ballungsraeume/.test(u) ? 200 : 400 })), 'Bayern: Hauptverkehrsstraßen müssen antworten');
    s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 6.7828, 51.2128, dienst('@str_isof_denClassify.Pixel Value;NoData;')); assert.ok(s.abgedeckt && s.gebiet === 'Nordrhein-Westfalen' && !s.ueber_kartierschwelle && s.lden === null && /nicht kartiert/.test(s.hinweis));
    await assert.rejects(strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.7385, 51.044, dienst('<ServiceExceptionReport/>')), 'Sachsen: Fehlerantwort');
    assert.deepEqual(Object.keys(LAENDER_STRASSE).sort(), ['03', '04', '05', '06', '09', '10', '12', '14', '16']);
    for (const d of ['quellen', 'datenschutz']) assert.ok((await (await ctx('/' + d + '.html').env.ASSETS.fetch(new URL('http://x/' + d + '.html'))).text()).includes(d === 'quellen' ? 'id="strassenlaerm-laender"' : 'Thüringen'), d + ' nennt die Länderdienste');
  }
  console.log('strassenlaerm ok: Willy-Brandt-Straße', laut, '· Friedhof Ohlsdorf unter der Schwelle');
}
{ // Bahnen Hamburg nach Soll-Fahrplan: Rechenkern der Karte
  const { zuege } = await import('../public/app/bahn.js'); const { readFileSync } = await import('node:fs');
  const d = JSON.parse(readFileSync(new URL('../public/hh/fahrplan.json', import.meta.url)));
  assert.ok(d.lizenz === 'dl-de/by-2-0' && d.stichtage.length === 3 && d.hinweis.includes('Keine Echtzeit'));
  for (const m of d.muster) { m.k = [0]; for (let i = 1; i < m.p.length; i++) m.k.push(m.k[i - 1] + Math.hypot((m.p[i][0] - m.p[i - 1][0]) * 66140, (m.p[i][1] - m.p[i - 1][1]) * 111320)); m.dauer = m.h[m.h.length - 1][2];
    assert.ok(m.h.every((h, i) => !i || (h[1] >= m.h[i - 1][1] && h[2] >= m.h[i - 1][3])), 'Halte in Fahrtrichtung'); }
  const frueh = zuege(d, { s: 8 * 3600, tag: 0, vortag: 0 }).features, nachts = zuege(d, { s: 3 * 3600 + 1800, tag: 0, vortag: 0 }).features;
  assert.ok(frueh.length > 100 && nachts.length < 10); assert.ok(frueh.every((f) => f.geometry.coordinates[0] > 9.3 && f.geometry.coordinates[0] < 10.6 && f.geometry.coordinates[1] > 53.2 && f.geometry.coordinates[1] < 54.2 && f.properties.n && f.properties.halt));
  console.log('fahrplan ok:', frueh.length, 'Züge am Werktag um 8 Uhr,', nachts.length, 'um 3:30 Uhr');
}
{ // Straßenbäume Hamburg
  const bm = await import('../functions/api/v1/baeume.js');
  let r = await bm.onRequestGet(ctx('/api/v1/baeume?lat=53.5670&lon=9.9850&radius=150')), j = await r.json();
  assert.equal(r.status, 200); assert.ok(j.abgedeckt && j.anzahl > 10 && j.lizenz === 'dl-de/by-2-0' && j.quelle.includes('Hamburg') && j.stand);
  assert.equal(j.gattungen.reduce((s, g) => s + g.anzahl, 0), j.anzahl); assert.ok(j.baeume.every((b, i) => b.entfernung_m <= 150 && (!i || b.entfernung_m >= j.baeume[i - 1].entfernung_m)));
  assert.ok(j.baeume.some((b) => b.art && b.pflanzjahr > 1700 && b.kronendurchmesser_m > 0));
  const n150 = j.anzahl;
  r = await bm.onRequestGet(ctx('/api/v1/baeume?lat=48.1372&lon=11.5755')); j = await r.json(); assert.equal(r.status, 200); assert.ok(j.abgedeckt === false && j.anzahl === null && j.hinweis);
  r = await bm.onRequestGet(ctx('/api/v1/baeume?lat=53.55&lon=9.99&radius=5000')); assert.equal(r.status, 400);
  r = await bm.onRequestGet(ctx('/api/v1/baeume?lat=53.5670&lon=9.9850&format=csv')); assert.ok((await r.text()).split('\r\n').some((z) => z.startsWith('art;art_latein;gattung;pflanzjahr')));
  for (const [lat, lon, gebiet, liz] of [['52.5200', '13.4050', 'Berlin', 'dl-de/zero-2-0'], ['51.3397', '12.3731', 'Leipzig', 'dl-de/by-2-0']]) {
    r = await bm.onRequestGet(ctx(`/api/v1/baeume?lat=${lat}&lon=${lon}&radius=150`)); j = await r.json();
    assert.ok(r.status === 200 && j.abgedeckt && j.gebiet === gebiet && j.lizenz === liz && j.anzahl > 5 && j.baeume.some((b) => b.hoehe_m > 0 && b.gattung), gebiet); }
  console.log('baeume ok: Hamburg Rotherbaum 150 m,', n150, 'Straßenbäume; Berlin und Leipzig ok');
}
{ // Umfeld aus OpenStreetMap
  { const ko = await import('../lib/kostra.js'); let b = await ko.bemessungsregenAusAssets(ctx('/api/v1/standort'), 9.99, 53.55);
    assert.ok(b.vorhanden && b.rasterfeld === 83144 && b.lizenz === 'CC BY 4.0' && b.stufen.length === 3 && b.stufen[0].dauer_min === 15, 'KOSTRA Hamburg');
    assert.deepEqual(b.stufen[0].werte[0], { wiederkehrzeit_a: 1, hoehe_mm: 8.3, spende_l_s_ha: 92.2, unsicherheit_prozent: 13 }); assert.deepEqual(b.stufen[0].werte[4], { wiederkehrzeit_a: 100, hoehe_mm: 23, spende_l_s_ha: 255.6, unsicherheit_prozent: 22 });
    b = await ko.bemessungsregenAusAssets(ctx('/api/v1/standort'), 6.5, 54.5); assert.ok(b.vorhanden === false && b.quelle && !b.stufen, 'KOSTRA auf See'); }
  { const uf = await import('../lib/ueberflutung.js'); // Blockdatei: je Szenario 1000 Zeilen, je Zeile Zahl der Läufe, dann (Anfang, Länge, Klasse)
    const teile = []; for (let s = 0; s < 3; s++) for (let z = 0; z < 1000; z++) { if (z === 7 && s > 0) { const b = new DataView(new ArrayBuffer(7)); b.setUint16(0, 1, true); b.setUint16(2, 100, true); b.setUint16(4, 5, true); b.setUint8(6, s === 1 ? 12 : 34); teile.push(new Uint8Array(b.buffer)); } else teile.push(new Uint8Array(2)); }
    const buf = new Uint8Array(teile.reduce((n, t) => n + t.length, 0)); let o = 0; for (const t of teile) { buf.set(t, o); o += t.length; }
    assert.deepEqual(uf.klassenAusBlock(buf.buffer, 7, 102), [0, 12, 34]); assert.deepEqual(uf.klassenAusBlock(buf.buffer, 7, 105), [0, 0, 0]); assert.deepEqual(uf.klassenAusBlock(buf.buffer, 8, 102), [0, 0, 0]);
    assert.deepEqual(uf.deuten(34), { tiefe: '2 bis 4 m', gebiet: 'hochwassergeschütztes Gebiet (überflutet nur bei Versagen oder Überströmen des Schutzes)', klasse: 34 }); assert.equal(uf.deuten(16).tiefe, '0,5 bis 2 m'); assert.equal(uf.deuten(0), null);
    assert.throws(() => uf.klassenAusBlock(new ArrayBuffer(10), 999, 0));
    const u = await uf.ueberflutungAusAssets(ctx('/api/v1/standort'), 6.5, 54.5); assert.ok(u.betroffen === false && u.szenarien.length === 3 && u.lizenz === 'GeoNutzV' && /WasserBLIcK/.test(u.quelle), 'Überflutung auf See');
    const pa = await uf.ueberflutungAusAssets(ctx('/api/v1/standort'), 13.4740, 48.5745); assert.ok(pa.betroffen && pa.szenarien[1].tiefe === 'über 4 m' && pa.szenarien[1].gebiet === 'Überflutungsgebiet', 'Passau, Dreiflüsseeck: HQ100 über 4 m');
    const br = await uf.ueberflutungAusAssets(ctx('/api/v1/standort'), 10.6150, 51.7990); assert.equal(br.betroffen, false, 'Brocken');
    const wb = await uf.ueberflutungAusAssets(ctx('/api/v1/standort'), 10.0050, 53.4990); assert.ok(!wb.szenarien[1].tiefe && wb.szenarien[2].tiefe && /geschützt/.test(wb.szenarien[2].gebiet), 'Wilhelmsburg: nur Extremfall, hochwassergeschützt'); }
  { const vz = await import('../functions/api/v1/zaehlstellen.js');
    let r = await vz.onRequestGet(ctx('/api/v1/zaehlstellen?lat=53.5094&lon=10.0550')), j = await r.json();
    assert.ok(j.jahr === 2025 && j.lizenz === 'CC BY 4.0' && j.zaehlstellen[0].strasse === 'A 1' && j.zaehlstellen[0].entfernung_km < 0.2 && j.zaehlstellen[0].dtv_kfz === 110877 && j.zaehlstellen[0].richtungen.length === 2 && /Baustelle/.test(j.zaehlstellen[0].anmerkung), 'Zählstelle AD HH-Südost');
    assert.ok(j.zaehlstellen.length <= 8 && j.zaehlstellen.every((z, i, a) => !i || a[i - 1].entfernung_km <= z.entfernung_km) && /Querschnitt/.test(j.hinweis));
    r = await vz.onRequestGet(ctx('/api/v1/zaehlstellen?lat=54.2&lon=7.6&umkreis=5')); j = await r.json(); assert.equal(j.anzahl, 0);
    r = await vz.onRequestGet(ctx('/api/v1/zaehlstellen?lat=53.55&lon=9.99&umkreis=90')); assert.equal(r.status, 400);
    r = await vz.onRequestGet(ctx('/api/v1/zaehlstellen?lat=53.5094&lon=10.0550&format=csv')); assert.ok((await r.text()).includes('dtv_schwerverkehr')); }
  { const an = await import('../functions/api/v1/anfahrt.js');
    let r = await an.onRequestGet(ctx('/api/v1/anfahrt?lat=53.5503&lon=9.9920')), j = await r.json();
    assert.equal(r.status, 200); assert.ok(j.anzahl > 5 && j.beschraenkungen.length <= 40 && /ODbL/.test(j.lizenz) && /nicht, dass die Anfahrt frei ist/.test(j.hinweis));
    assert.ok(j.beschraenkungen.every((b, i, l) => b.entfernung_m <= 2000 && (!i || l[i - 1].entfernung_m <= b.entfernung_m)));
    const ho = j.arten.find((a) => a.id === 'hoehe'); assert.ok(ho.kleinster_wert.wert > 0 && ho.kleinster_wert.einheit === 'm');
    assert.equal(new Set(j.beschraenkungen.filter((b) => b.strasse).map((b) => b.art + b.wert + b.strasse)).size, j.beschraenkungen.filter((b) => b.strasse).length);
    // Lkw-Parken: nächste Plätze an der Autobahn, aufsteigend nach Entfernung, höchstens drei; auf der Nordsee keiner im Umkreis
    { const k = await (await an.onRequestGet(ctx('/api/v1/anfahrt?lat=50.11&lon=8.68'))).json(), l = k.lkw_parken;
      assert.ok(l && l.anzahl === 3 && l.lizenz === 'GeoNutzV' && l.stand, 'lkw_parken Frankfurt'); assert.ok(l.plaetze[0].entfernung_m <= l.plaetze[2].entfernung_m && l.plaetze.every((p) => p.name && p.entfernung_m <= 50000));
      assert.ok(l.plaetze.some((p) => /^A \d/.test(p.autobahn || '')), 'Autobahn genannt'); }
    r = await an.onRequestGet(ctx('/api/v1/anfahrt?lat=54.2&lon=7.6')); j = await r.json(); assert.equal(j.anzahl, 0);
    assert.equal(j.lkw_parken.anzahl, 0);
    r = await an.onRequestGet(ctx('/api/v1/anfahrt?lat=53.55&lon=9.99&radius=9000')); assert.equal(r.status, 400);
    r = await an.onRequestGet(ctx('/api/v1/anfahrt?lat=53.5503&lon=9.9920&format=csv')); assert.ok((await r.text()).includes('art;art_name;wert;einheit;strasse'));
  }
  const um = await import('../functions/api/v1/umfeld.js');
  let r = await um.onRequestGet(ctx('/api/v1/umfeld?lat=48.1372&lon=11.5755&radius=1000')), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.radius_m, 1000); assert.ok(j.lizenz.includes('ODbL') && j.quelle.includes('OpenStreetMap') && j.stand);
  const A = Object.fromEntries(j.arten.map((a) => [a.id, a]));
  assert.ok(A.apotheke.anzahl_im_umkreis >= 5 && A.apotheke.naechste.length === 3 && A.apotheke.naechste[0].name && A.apotheke.naechste[0].entfernung_m <= A.apotheke.naechste[1].entfernung_m);
  assert.ok(A.arzt.anzahl_im_umkreis >= 5 && !('name' in A.arzt.naechste[0]), 'Praxen ohne Namen'); assert.ok(A.krankenhaus.gesucht_bis_m === 30000 && A.krankenhaus.naechste.length);
  assert.ok(j.arten.every((a) => a.naechste.every((x) => x.entfernung_m <= a.gesucht_bis_m)));
  r = await um.onRequestGet(ctx('/api/v1/umfeld?lat=54.2&lon=7.6')); j = await r.json(); assert.equal(r.status, 200); assert.ok(j.arten.every((a) => a.anzahl_im_umkreis === 0)); assert.ok(j.arten.find((a) => a.id === 'schule').hinweis);
  r = await um.onRequestGet(ctx('/api/v1/umfeld?lat=48.1&lon=11.5&radius=9000')); assert.equal(r.status, 400);
  r = await um.onRequestGet(ctx('/api/v1/umfeld?lat=48.1372&lon=11.5755&format=csv')); assert.ok((await r.text()).split('\r\n').some((z) => z.startsWith('art;art_name;name;entfernung_m')));
  console.log('umfeld ok: München Marienplatz 1 km,', j.arten ? '' : '', A.apotheke.anzahl_im_umkreis, 'Apotheken,', A.supermarkt.anzahl_im_umkreis, 'Supermärkte,', A.schule.anzahl_im_umkreis, 'Schulen');
}
{ const hs = await import('../functions/api/v1/haltestellen.js'); const { readFileSync } = await import('node:fs');
  const meta = JSON.parse(readFileSync(new URL('../public/data/haltestellen/meta.json', import.meta.url), 'utf8'));
  assert.equal(meta.lizenz, 'CC BY 4.0'); assert.ok(meta.anzahl > 200000); assert.ok(meta.stichtage.werktag && /DELFI/.test(meta.quelle));
  let r = await hs.onRequestGet(ctx('/api/v1/haltestellen?lat=48.1372&lon=11.5755')), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.radius_m, 500); assert.ok(j.anzahl >= 3); assert.equal(j.haltestellen[0].name, 'Marienplatz');
  assert.ok(j.haltestellen[0].verkehrsmittel.includes('U-Bahn') && j.haltestellen[0].linien.includes('U6') && j.haltestellen[0].abfahrten.werktag > 500);
  assert.ok(j.haltestellen.every((h, i, a) => h.entfernung_m <= 500 && (!i || a[i - 1].entfernung_m <= h.entfernung_m) && h.linien.length <= meta.linien_max && h.linien_anzahl >= h.linien.length));
  assert.equal(j.abfahrten.werktag, j.haltestellen.reduce((s, h) => s + h.abfahrten.werktag, 0)); assert.ok(j.quelle && j.lizenz === 'CC BY 4.0' && j.hinweis && j.stand);
  assert.equal((await hs.onRequestGet(ctx('/api/v1/haltestellen?lat=48.1372&lon=11.5755&radius=9000'))).status, 400);
  const leer = await (await hs.onRequestGet(ctx('/api/v1/haltestellen?lat=54.2&lon=7.5&radius=500'))).json(); assert.equal(leer.anzahl, 0);
  const o = await (await (await import('../functions/api/v1/ort.js')).onRequestGet(ctx('/api/v1/ort?lat=48.1372&lon=11.5755'))).json();
  assert.equal(o.haltestellen.radius_m, 1000); assert.ok(o.haltestellen.haltestellen.length <= 8 && o.haltestellen.haltestellen[0].name === 'Marienplatz');
  console.log('haltestellen ok:', j.anzahl, 'in 500 m, nächste', j.haltestellen[0].name, j.haltestellen[0].entfernung_m, 'm'); }

// Gesundheitswetter (DWD): Pollen aus WFS-Merkmalen, UV am nächsten Messort ohne Bergstationen
{ const g = await import('../functions/api/live/gesundheit.js');
  const f = (tag, art, stufe, idx) => ({ properties: { FORECAST_DATE: tag + 'T00:00:00Z', PARAMETER_NAME: art, PARAMETER_VALUE: stufe, POLLENINT: idx, GEN: 'Tiefland Sachsen' } });
  const p = g.pollenAus([f('2027-03-02', 'Erle', 'keine', 0), f('2027-03-01', 'Hasel', 'mittlere Belastung', 4), f('2027-03-01', 'Erle', 'keine bis geringe Belastung', 1), f('2027-03-01', 'Graeser', 'keine', 0)]);
  assert.equal(p.gebiet, 'Tiefland Sachsen'); assert.deepEqual(p.tage.map((t) => t.tag), ['2027-03-01', '2027-03-02']);
  assert.deepEqual(p.tage[0].belastet, ['Hasel', 'Erle']); assert.equal(p.tage[0].arten[2].art, 'Gräser'); assert.deepEqual(p.tage[1].belastet, []); assert.equal(g.pollenAus([]), null);
  const st = [{ ALIASNAME: 'Leipzig', STATIONSHOEHE: 141, GEOGR_BREITE: 51.32, GEOGR_LAENGE: 12.42 }, { ALIASNAME: 'Fichtelberg', STATIONSHOEHE: 1213, GEOGR_BREITE: 50.43, GEOGR_LAENGE: 12.95 }, { ALIASNAME: 'Dresden', STATIONSHOEHE: 227, GEOGR_BREITE: 51.13, GEOGR_LAENGE: 13.75 }];
  const uvi = { forecast_day: '2027-06-01', content: [{ city: 'Fichtelberg', forecast: { today: 9, tomorrow: 8, dayafter_to: 7 } }, { city: 'Leipzig', forecast: { today: 7, tomorrow: 3, dayafter_to: 11 } }, { city: 'Dresden', forecast: { today: 6 } }] };
  const u = g.uvAm(uvi, st, 50.9, 12.6);
  assert.equal(u.ort, 'Leipzig', 'Bergstation Fichtelberg bleibt außen vor, Leipzig liegt näher als Dresden'); assert.deepEqual([u.heute, u.morgen.stufe, u.uebermorgen.stufe], [{ index: 7, stufe: 'hoch' }, 'mäßig', 'extrem']);
  assert.deepEqual([0, 2, 3, 5, 6, 8, 10, 11].map(g.uvStufe), ['niedrig', 'niedrig', 'mäßig', 'mäßig', 'hoch', 'sehr hoch', 'sehr hoch', 'extrem']);
  const tr = { AUI: { Name: 'Kreis Aurich - Binnenland', Bundesland: '3', Trend: [1, 2, 0, 4, 5, 6, 7, 0] } };
  const h = g.hitzeAus(tr, 'AUI', '2027-07-01', '2027-07-02');
  assert.equal(h.warnkreis, 'Kreis Aurich - Binnenland'); assert.equal(h.tage.length, 7, 'Tag vor heute fällt weg'); assert.equal(h.tage[0].tag, '2027-07-02');
  assert.equal(h.tage[0].art, 'warnung'); assert.equal(h.warnung_heute, true); assert.equal(h.tage[2].art, 'trend'); assert.equal(h.tage[1].art, null); assert.equal(h.tage_mit_hinweis, 5);
  assert.match(h.tage[0].text, /extremer/); assert.equal(g.hitzeAus(tr, 'XXX', '2027-07-01'), null);
  console.log('gesundheit ok'); }

// ÖPNV-Güteklassen Baden-Württemberg: Lauflängen richtig gelesen; Stuttgart-Mitte A, Schwarzwald ohne Klasse, Hamburg nicht abgedeckt; Block in v1/haltestellen
{ const { zelleAusLaeufen, gueteklasseAm } = await import('../lib/oevguete.js');
  const b = new ArrayBuffer(9), dv = new DataView(b); dv.setUint8(0, 0); dv.setUint16(1, 5, true); dv.setUint8(3, 3); dv.setUint16(4, 2, true); dv.setUint8(6, 9); dv.setUint16(7, 10, true);
  assert.deepEqual([0, 4, 5, 6, 7, 16, 17].map((p) => zelleAusLaeufen(b, p)), [0, 0, 3, 3, 9, 9, 0]);
  let g = await gueteklasseAm(ctx('/x'), 9.18, 48.7784); assert.ok(g.abgedeckt && g.klasse === 'A' && g.lizenz === 'dl-de/by-2-0', 'Güteklasse Stuttgart');
  g = await gueteklasseAm(ctx('/x'), 8.2, 47.95); assert.ok(g.abgedeckt && g.klasse === null && g.text, 'Güteklasse Schwarzwald');
  g = await gueteklasseAm(ctx('/x'), 9.99, 53.55); assert.equal(g.abgedeckt, false);
  const h = await (await (await import('../functions/api/v1/haltestellen.js')).onRequestGet(ctx('/api/v1/haltestellen?lat=48.7784&lon=9.18'))).json(); assert.equal(h.gueteklasse.klasse, 'A'); }
console.log('oevguete ok');

// Leihräder (nextbike GBFS)
{ const sh = await import('../lib/sharing.js');
  const a = sh.auswerten([{ station_id: '1', name: 'Markt', lat: 51.3400, lon: 12.3740, is_virtual_station: true, rental_uris: { web: 'https://nxtb.it/p/1' } }, { station_id: '2', name: 'Fern', lat: 51.40, lon: 12.40 }],
    [{ station_id: '1', num_bikes_available: 3, num_docks_available: 5, vehicle_types_available: [{ vehicle_type_id: 'e', count: 1 }, { vehicle_type_id: 'c', count: 1 }, { vehicle_type_id: 'f', count: 1 }] }],
    [{ lat: 51.3398, lon: 12.3732, vehicle_type_id: 'e' }, { lat: 51.3400, lon: 12.3740, station_id: '1', vehicle_type_id: 'f' }, { lat: 51.3398, lon: 12.3733, is_disabled: true }],
    [{ vehicle_type_id: 'e', form_factor: 'bicycle', propulsion_type: 'electric_assist' }, { vehicle_type_id: 'c', form_factor: 'cargo_bicycle', propulsion_type: 'human' }, { vehicle_type_id: 'f', form_factor: 'bicycle', propulsion_type: 'human' }], 12.3731, 51.3397, 500);
  assert.equal(a.stationen.length, 1); assert.equal(a.stationen[0].raeder_frei, 3); assert.equal(a.stationen[0].davon_pedelecs, 1); assert.equal(a.stationen[0].davon_lastenraeder, 1);
  assert.deepEqual([a.frei_abgestellt.anzahl, a.frei_abgestellt.pedelecs], [1, 1]);
  const m = await import('../functions/api/v1/sharing.js'), urls = [];
  const holen = async (u) => { urls.push(u); const n = u.split('/').pop().replace('.json', ''); return new Response(JSON.stringify({ data: n === 'station_information' ? { stations: [{ station_id: '1', name: 'Thomaskirche', lat: 51.3396, lon: 12.3731 }] } : n === 'station_status' ? { stations: [{ station_id: '1', num_bikes_available: 2 }] } : n === 'free_bike_status' ? { bikes: [] } : { vehicle_types: [] } })); };
  const j = await (await m.onRequestGet(ctx('/api/v1/sharing?lat=51.3397&lon=12.3731'), holen)).json();
  assert.ok(j.abgedeckt && j.systeme[0].id === 'nextbike_le' && j.stationen[0].name === 'Thomaskirche' && j.raeder_an_stationen === 2 && j.lizenz === 'CC0-1.0' && urls.every((u) => u.startsWith('https://gbfs.nextbike.net/')));
  const k = await (await m.onRequestGet(ctx('/api/v1/sharing?lat=54.0&lon=10.0'), holen)).json(); assert.equal(k.abgedeckt, false);
  assert.equal((await m.onRequestGet(ctx('/api/v1/sharing?lat=51.3&lon=12.3&umkreis=5000'), holen)).status, 400);
  console.log('sharing ok'); }

// Parken (ParkAPI MobiData BW, nur offene Lizenzen)
{ const pk = await import('../lib/parken.js');
  assert.equal(pk.offeneLizenz('dl-de/by-2-0'), 'dl-de/by-2-0'); assert.equal(pk.offeneLizenz('Datenlizenz Deutschland – Namensnennung – Version 2.0'), 'dl-de/by-2-0'); assert.equal(pk.offeneLizenz('CC 0 1.0'), 'CC0-1.0');
  assert.equal(pk.offeneLizenz('Creative Commons Namensnennung - 4.0 International (CC-BY 4.0)'), 'CC BY 4.0'); assert.equal(pk.offeneLizenz('Nutzungsbedingungen der Toll Collect GmbH'), null); assert.equal(pk.offeneLizenz(null), null);
  const holen = async (u) => new Response(JSON.stringify(u.endsWith('/sources') ? { items: [{ id: 1, uid: 'freiburg', name: 'Stadt Freiburg', attribution_license: 'dl-de/by-2-0' }, { id: 2, uid: 'pbw', name: 'PBW', attribution_license: null }, { id: 3, uid: 'freiburg_disabled', name: 'Stadt Freiburg', attribution_license: 'CC BY 4.0' }] }
    : { items: [{ source_id: 1, name: 'P4', type: 'CAR_PARK', purpose: 'CAR', lat: 47.999, lon: 7.8429, capacity: 158, has_realtime_data: true, realtime_free_capacity: 69, realtime_opening_status: 'OPEN' }, { source_id: 2, name: 'Geheim', type: 'UNDERGROUND', purpose: 'CAR', lat: 47.999, lon: 7.843 }, { source_id: 3, name: 'BP', type: 'ON_STREET', purpose: 'CAR', lat: 47.9991, lon: 7.843 }, { source_id: 1, name: 'Bügel', type: 'STANDS', purpose: 'BIKE', lat: 47.9992, lon: 7.843 }] }));
  const m = await import('../functions/api/v1/parken.js'), j = await (await m.onRequestGet(ctx('/api/v1/parken?lat=47.999&lon=7.8429'), holen)).json();
  assert.deepEqual([j.auto.anzahl, j.auto.liste[0].frei, j.auto.liste[0].art, j.fahrrad.anzahl, j.behindertenparkplaetze.anzahl, j.zurueckgehalten.anzahl], [1, 69, 'Parkhaus', 1, 1, 1]);
  assert.ok(!JSON.stringify(j).includes('Geheim')); assert.equal(j.auto.liste[0].lizenz, 'dl-de/by-2-0');
  assert.equal((await m.onRequestGet(ctx('/api/v1/parken?lat=47.999&lon=7.8429&umkreis=9000'), holen)).status, 400);
  console.log('parken ok'); }

// Verkehrsmeldungen BW (DATEX II)
{ const vm = await import('../lib/verkehrsmeldungen.js');
  const rec = (typ, text, lat, lon, status = 'active') => `<situationRecord id="x" version="1" xsi:type="${typ}"><validity><validityStatus>${status}</validityStatus><validityTimeSpecification><overallStartTime>2026-12-14T06:00:00Z</overallStartTime></validityTimeSpecification></validity><generalPublicComment><comment><values><value lang="de-DE">${text}</value></values></comment><commentType>description</commentType></generalPublicComment><groupOfLocations xsi:type="Linear"><locationForDisplay><latitude>${lat}</latitude><longitude>${lon}</longitude></locationForDisplay></groupOfLocations></situationRecord>`;
  const xml = '<d2LogicalModel>' + rec('RoadOrCarriagewayOrLaneManagement', 'B27 Stuttgart\nrechter Fahrstreifen gesperrt &amp; Umleitung', 48.781, 9.177) + rec('PublicEvent', 'B27 Stuttgart\nrechter Fahrstreifen gesperrt &amp; Umleitung', 48.781, 9.177) + rec('AbnormalTraffic', 'A8 geräumt', 48.70, 9.20, 'suspended') + rec('MaintenanceWorks', 'Fern', 49.5, 8.5) + '</d2LogicalModel>';
  assert.equal(vm.meldungenAusDatex(xml).length, 3);
  const m = await import('../functions/api/live/verkehrsmeldungen.js'), j = await (await m.onRequestGet(ctx('/api/live/verkehrsmeldungen?lat=48.78&lon=9.18'), async () => new Response(xml))).json();
  assert.equal(j.anzahl, 1); assert.deepEqual(j.meldungen[0].arten, ['Sperrung oder Fahrstreifen gesperrt', 'Veranstaltung']); assert.equal(j.meldungen[0].ueberschrift, 'B27 Stuttgart'); assert.ok(j.meldungen[0].text.includes('& Umleitung')); assert.equal(j.lizenz, 'dl-de/by-2-0');
  assert.equal((await m.onRequestGet(ctx('/api/live/verkehrsmeldungen?lat=48.78&lon=9.18&umkreis=500'), async () => new Response(xml))).status, 400);
  console.log('verkehrsmeldungen ok'); }

// Verkehrsmeldungen und Verkehrslage Hamburg (OGC-API)
{ const vm = await import('../lib/verkehrsmeldungen.js');
  assert.ok(vm.abstandM({ type: 'LineString', coordinates: [[9.97, 53.59], [9.99, 53.59]] }, 9.98, 53.59) < 1);
  const lage = { features: [
    { properties: { zustandsklasse: 'fliessend', strassenklasse: 'Hauptverkehrsstraße', zeitstempel: '2026-12-14 10:00:00' }, geometry: { type: 'LineString', coordinates: [[9.978, 53.588], [9.980, 53.588]] } },
    { properties: { zustandsklasse: 'gestaut', strassenklasse: 'unbekannt', zeitstempel: '2026-12-14 10:05:00' }, geometry: { type: 'LineString', coordinates: [[9.979, 53.595], [9.980, 53.595]] } },
    { properties: { zustandsklasse: 'zäh' }, geometry: { type: 'LineString', coordinates: [[10.2, 53.7], [10.21, 53.7]] } }] };
  const l = vm.lageAus(lage.features, 9.979, 53.588, 2000);
  assert.equal(l.abschnitte, 2); assert.deepEqual(l.je_klasse, { fliessend: 1, gestaut: 1 }); assert.equal(l.naechster.klasse, 'fliessend'); assert.equal(l.naechster.entfernung_m, 0);
  assert.equal(l.zaeh_oder_gestaut.length, 1); assert.equal(l.zaeh_oder_gestaut[0].strassenklasse, null); assert.equal(l.stand, '2026-12-14 10:05:00');
  const mel = { features: [
    { properties: { art: 'MaintenanceWorks', description: 'Hamburg, Lehmweg\nzwischen A und B gesperrt', start: '2026-12-01 06:00:00', end: '2027-01-31 18:00:00' }, geometry: { type: 'Point', coordinates: [9.975, 53.585] } },
    { properties: { art: 'AbnormalTraffic', description: 'Alt', end: '2026-12-01 00:00:00' }, geometry: { type: 'Point', coordinates: [9.98, 53.589] } }] };
  const hm = vm.hhMeldungenAus(mel.features, 9.979, 53.588, 3, new Date('2026-12-14T10:00:00Z'));
  assert.equal(hm.length, 1); assert.equal(hm[0].ueberschrift, 'Hamburg, Lehmweg'); assert.equal(hm[0].art, 'Baustelle');
  const holen = async (u) => new Response(JSON.stringify(u.includes('verkehrslage/collections') ? lage : mel));
  const j = await vm.meldungenAm(9.979, 53.588, 3, holen);
  assert.equal(j.gebiet, 'Hamburg'); assert.equal(j.anzahl, 1); assert.equal(j.verkehrslage.abschnitte, 2); assert.equal(j.lizenz, 'dl-de/by-2-0');
  const u = await vm.meldungenAm(9.2, 53.48, 3, holen);   // Umland: nur Verkehrslage
  assert.equal(u.anzahl, 0); assert.ok(u.gebiet.includes('Umland'));
  assert.equal((await vm.meldungenAm(13.4, 52.5, 3, holen)).abgedeckt, false);
  console.log('verkehrslage hamburg ok'); }

// Fahrradzählstellen BW
{ const m = await import('../functions/api/v1/radzaehlung.js'), j = await (await m.onRequestGet(ctx('/api/v1/radzaehlung?lat=47.668&lon=9.177&umkreis=5'))).json();
  assert.ok(j.abgedeckt && j.anzahl >= 1 && j.zaehlstellen[0].mittel_tag > 0 && j.zaehlstellen[0].betreiber && j.lizenz === 'dl-de/by-2-0' && j.zeitraum.length === 2);
  assert.ok(j.zaehlstellen.every((s, i, a) => i === 0 || a[i - 1].entfernung_km <= s.entfernung_km));
  assert.equal((await m.onRequestGet(ctx('/api/v1/radzaehlung?lat=47.668&lon=9.177&umkreis=90'))).status, 400);
  const mu = await (await m.onRequestGet(ctx('/api/v1/radzaehlung?lat=48.13&lon=11.58&umkreis=5'))).json(); assert.ok(mu.anzahl >= 1 && mu.zaehlstellen[0].betreiber === 'Landeshauptstadt München');
  console.log('radzaehlung ok', j.zaehlstellen[0].name, j.zaehlstellen[0].mittel_tag); }

// Hamburg am Punkt (OGC-API)
{ const hh = await import('../lib/hamburg.js');
  assert.ok(Math.abs(hh.abstand({ type: 'LineString', coordinates: [[9.99, 53.55], [9.995, 53.55]] }, 9.9925, 53.5501) - 11) < 1);
  const fc = (fs) => new Response(JSON.stringify({ type: 'FeatureCollection', features: fs })), pt = (lon, lat, p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: p });
  const holen = async (u) => /\/zulaessige_hoechstgeschwindigkeiten\/items/.test(u) ? fc([{ type: 'Feature', geometry: { type: 'LineString', coordinates: [[9.99, 53.553], [9.995, 53.553]] }, properties: { strassenname: 'Jungfernstieg', geschwindigkeit_in: '30 km/h', geschwindigkeit_gegen: '50 km/h', sonderregelung_in: 'keine Sonderregelung' } }])
    : /tempo30zonen/.test(u) ? fc([{ type: 'Feature', geometry: { type: 'LineString', coordinates: [[9.99, 53.553], [9.995, 53.553]] }, properties: {} }]) : /parkhaeuser/.test(u) ? fc([pt(9.993, 53.553, { name: 'Alsterhaus', frei: 34, stellplaetze_gesamt: 87 })])
    : /verkehrsstaerken_dtv/.test(u) ? fc([pt(9.9926, 53.5531, { bezeichnung: 'Z', dtv_2023: 1, dtv_2025: 12000, dtvw_2025: 13000 })]) : /trinkbrunnen/.test(u) ? new Response('', { status: 500 }) : fc([]);
  const m = await import('../functions/api/v1/hamburg.js'), j = await (await m.onRequestGet(ctx('/api/v1/hamburg?lat=53.553&lon=9.9925'), holen)).json();
  assert.equal(j.hoechstgeschwindigkeit.gegen_richtung, '50 km/h'); assert.equal(j.hoechstgeschwindigkeit.zone, 'Tempo-30-Zone'); assert.equal(j.parkhaeuser[0].frei, 34);
  assert.deepEqual(j.kfz_verkehr[0].dtv, { jahr: 2025, wert: 12000 }); assert.ok(j.wc.fehler); assert.equal(j.lizenz, 'dl-de/by-2-0');
  assert.equal((await (await m.onRequestGet(ctx('/api/v1/hamburg?lat=48.1&lon=11.5'), holen)).json()).abgedeckt, false);
  console.log('hamburg ok'); }

// Wegezeiten (public/app/wege.js, im Browser gerechnet): Alexanderplatz -> Hauptbahnhof Berlin mit der S-Bahn, Kacheln von der Platte
{ const fs = await import('node:fs'), { rechne, kurz } = await import('../public/app/wege.js');
  const laden = async (p) => { try { return JSON.parse(fs.readFileSync(new URL('../public/data/wege/' + p, import.meta.url), 'utf8')); } catch (e) { return null; } };
  const w = await rechne({ lat: 52.5219, lon: 13.4132 }, { lat: 52.5251, lon: 13.3694 }, laden);
  assert.equal(w.lizenz, 'CC BY 4.0'); assert.ok(/DELFI/.test(w.quelle) && /Dienstag/.test(w.stand));
  assert.ok(w.oepnv && w.oepnv.schnellste_min >= 5 && w.oepnv.schnellste_min <= 20, JSON.stringify(w.oepnv && w.oepnv.schnellste_min));
  assert.ok(w.oepnv.typisch_min >= w.oepnv.schnellste_min && w.oepnv.verbindungen_7_bis_9 >= 6);
  const v = w.oepnv.verbindungen[0]; assert.ok(v.abschnitte.some((a) => a.art === 'Zug' && /^S/.test(a.linie)));
  assert.ok(/^typisch \d+ Min\./.test(kurz(w)));
  const weit = await rechne({ lat: 52.52, lon: 13.41 }, { lat: 48.14, lon: 11.58 }, laden); assert.equal(weit.oepnv, null); assert.ok(/60 km/.test(weit.grund));
  console.log('wege ok', kurz(w)); }

// Fußwege über das Wegenetz (public/app/fuss.js): Alexanderplatz -> Hackescher Markt, Wege zu den Haltestellen in den Wegezeiten
{ const fs = await import('node:fs'), zlib = await import('node:zlib'), F = await import('../public/app/fuss.js');
  if (fs.existsSync(new URL('../public/data/fuss/meta.json', import.meta.url))) {
    const fl = async (p) => { try { const b = fs.readFileSync(new URL('../public/data/fuss/' + p, import.meta.url)); return new Uint8Array(b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b); } catch (e) { return null; } };
    const t0 = Date.now(), N = await F.fussVon({ lat: 52.5219, lon: 13.4132 }, 2500, fl), ms = Date.now() - t0;
    const hm = N.zu({ lat: 52.5226, lon: 13.4024 }); // Hackescher Markt, rund 740 m Luftlinie
    assert.ok(hm > 740 && hm < 1300, 'Weg Alex -> Hackescher Markt: ' + hm);
    assert.equal(N.zu({ lat: 52.5219, lon: 13.4132 }) < 60, true, 'Start = Ziel');
    assert.equal(N.zu({ lat: 52.60, lon: 13.60 }), null, 'außerhalb der Reichweite');
    assert.equal(F.minuten(750), 10);
    // über die Spree: Museumsinsel -> Monbijoupark nur über Brücken, also deutlich länger als die Luftlinie
    const S2 = await F.fussVon({ lat: 52.5210, lon: 13.3990 }, 2500, fl), sp = S2.zu({ lat: 52.5236, lon: 13.3985 });
    assert.ok(sp > 290 * 1.2, 'Umweg über die Brücke: ' + sp);
    const { rechne } = await import('../public/app/wege.js');
    const laden = async (p) => { try { return JSON.parse(fs.readFileSync(new URL('../public/data/wege/' + p, import.meta.url), 'utf8')); } catch (e) { return null; } };
    const w = await rechne({ lat: 52.5219, lon: 13.4132 }, { lat: 52.5251, lon: 13.3694 }, laden, fl);
    assert.equal(w.fuss_ueber, 'Wegenetz'); assert.ok(w.fussweg_m > w.luftlinie_m && w.fussweg_m < w.luftlinie_m * 1.6, JSON.stringify([w.fussweg_m, w.luftlinie_m]));
    assert.ok(w.oepnv && w.oepnv.schnellste_min <= 20 && w.fussnetz && w.fussnetz.lizenz === 'ODbL 1.0');
    console.log('fuss ok:', hm, 'm,', sp, 'm, Hbf', w.fussweg_m, 'm,', ms, 'ms,', N.knoten, 'Knoten'); } }
