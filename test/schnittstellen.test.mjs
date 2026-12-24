// node test/schnittstellen.test.mjs  (npm test führt alle Dateien aus): Schnittstellenverzeichnis, Bündel, Bodenrichtwert, Lärm, Breitband, Mobilfunk, Gemeinden, Gebäude
import assert from 'node:assert/strict';
import { ctx } from './hilfe.mjs';
import { readFileSync as lesen } from 'node:fs';
const ort = await import('../functions/api/v1/ort.js');

// Schnittstellenverzeichnis: jede Datei unter functions/api steht in lib/openapi.js und umgekehrt; die Beispiele antworten
{
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const { ENDPUNKTE, DATEIEN, beispiel, openapi, uebersicht } = await import('../lib/openapi.js');
  const wurzel = new URL('../functions/api/', import.meta.url), dateien = [];
  const lauf = (d, pre) => { for (const f of readdirSync(new URL(d, wurzel), { withFileTypes: true })) f.isDirectory() ? lauf(d + f.name + '/', pre + f.name + '/') : dateien.push(pre + f.name); };
  lauf('', '');
  const pfadVon = (f) => { const p = f.replace(/\.js$/, '').replace(/\[(\w+)\]/g, '{$1}'); return p === 'index' ? '/api' : '/api/' + p; };
  const ausDateien = dateien.map(pfadVon).sort(), ausListe = ENDPUNKTE.map((e) => e.pfad).sort();
  assert.deepEqual(ausListe, ausDateien, 'lib/openapi.js und functions/api stimmen nicht überein');
  const qj = JSON.parse(readFileSync(new URL('../public/data/quellen.json', import.meta.url), 'utf8')), ids = new Set(qj.quellen.map((q) => q.id));
  const qh = readFileSync(new URL('../public/quellen.html', import.meta.url), 'utf8');
  assert.equal(qj.anzahl, (qh.match(/class="karte[ "]/g) || []).length, 'quellen.json ist älter als quellen.html: python3 tools/quellen/build.py');
  for (const q of qj.quellen) assert.ok(q.nutzung === "offen" || (q.nutzung === "nur nicht kommerziell" && q.nutzungsbedingung), `${q.id}: Klasse der Nutzung fehlt`); assert.ok(qj.quellen.some((q) => q.nutzung === "nur nicht kommerziell"));
  for (const q of qj.quellen) { assert.ok(qh.includes(`id="${q.id}"`)); assert.ok(q.herausgeber && q.lizenz, 'Quelle ohne Herausgeber oder Lizenz: ' + q.id); }
  for (const e of ENDPUNKTE) for (const q of e.quellen) assert.ok(ids.has(q), `${e.pfad}: unbekannte Quelle ${q}`);
  for (const d of DATEIEN) { assert.ok(existsSync(new URL('../public' + d.pfad, import.meta.url)), 'Rohdatei fehlt: ' + d.pfad); if (d.quelle) assert.ok(ids.has(d.quelle), d.pfad); }
  const o = openapi('https://example.test'); assert.equal(o.openapi, '3.1.0'); assert.equal(Object.keys(o.paths).length, ENDPUNKTE.length);
  assert.equal(new Set(Object.values(o.paths).map((p) => p.get.operationId)).size, ENDPUNKTE.length, 'operationId doppelt');
  assert.equal(uebersicht('https://example.test').schnittstellen.length, ENDPUNKTE.length);
  // Felder aus dem Verzeichnis müssen in der Antwort vorkommen (nur Schnittstellen, die ohne fremde Dienste antworten)
  const hat = (obj, pfad) => { let c = [obj]; for (const t of pfad.split('.')) { const arr = t.endsWith('[]'), k = t.replace('[]', ''); c = c.flatMap((x) => { if (x == null || x === 'leer') return x === 'leer' ? ['leer'] : []; const v = x[k]; return v === undefined ? [] : arr ? (Array.isArray(v) ? (v.length ? [v[0]] : ['leer']) : []) : [v]; }); if (!c.length) return false; } return true; };
  const lokal = ['/api/v1/kreise', '/api/v1/bauprojekte', '/api/status', '/api/v1/vergabe', '/api/v1/energie', '/api/v1/haltestellen', '/api/v1/unfaelle', '/api/v1/gitter', '/api/v1/punkt', '/api/v1/kreis/{ags}', '/api/v1/quellen', '/api/v1/baupreise', '/api', '/api/openapi.json', '/api/v1/feed/vergabe', '/api/v1/feed/fristen', '/api/v1/gemeinde', '/api/v1/gemeinden', '/api/v1/breitband', '/api/v1/wuensche', '/api/v1/angebote', '/api/v1/mietenstufe', '/api/v1/fahrzeiten', '/api/v1/abgeordnete', '/api/v1/solarflaeche', '/api/v1/solarkachel'];
  for (const p of lokal) { const e = ENDPUNKTE.find((x) => x.pfad === p), f = dateien.find((d) => pfadVon(d) === p), mod = await import('../functions/api/' + f);
    const res = await mod.onRequestGet(ctx(beispiel(e), p.includes('{ags}') ? { ags: '02000' } : {})); assert.equal(res.status, 200, p);
    assert.equal(res.headers.get('access-control-allow-origin'), '*', p + ' ohne CORS');
    if (!e.format) { const a = await res.json(); for (const feld of e.felder) assert.ok(hat(a, feld), `${p}: Feld ${feld} fehlt in der Antwort`); } }
  // Sammel-Schnittstelle: Vergabe und Energie aus Dateien, Bauwetter fällt ohne Netz aus und meldet das im Block
  const bau = await import('../functions/api/v1/bau.js');
  let rb = await bau.onRequestGet(ctx('/api/v1/bau?lat=53.553&lon=9.9925&umkreis=50&gewerk=tiefbau')), jb = await rb.json();
  assert.equal(rb.status, 200); assert.ok(jb.vergabe.ausschreibungen && jb.vergabe.lizenz); assert.ok(jb.energie.anzahl > 0 && jb.energie.umkreis_km === 25); assert.ok(jb.bauwetter.fehler || jb.bauwetter.tage);
  rb = await bau.onRequestGet(ctx('/api/v1/bau?lat=53.553&lon=9.9925&umkreis=5')); assert.equal(rb.status, 400);
  rb = await bau.onRequestGet(ctx('/api/v1/bau')); assert.equal(rb.status, 400);
  // Planungsleistungen, Abdeckung, CSV und GeoJSON
  const vgm = await import('../functions/api/v1/vergabe.js'), bpm = await import('../functions/api/v1/bauprojekte.js'), enm = await import('../functions/api/v1/energie.js');
  const alleVorab = await (await vgm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&umkreis=100'))).json();
  let pl = await (await vgm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&umkreis=100&gewerk=planung'))).json();
  assert.ok(pl.ausschreibungen.anzahl > 0 && pl.ausschreibungen.liste.every((x) => x.gewerk === 'planung' && /^71/.test(x.cpv)), 'Planungsleistungen');
  const mitPlz = alleVorab.ausschreibungen.liste.filter((x) => x.lage_genau_auf === 'Postleitzahl'); assert.ok(mitPlz.length > 10 && mitPlz.every((x) => /^\d{5}$/.test(x.plz)), 'Lage über Postleitzahl');
  assert.ok(alleVorab.abdeckung.national > 500, 'nationale Bekanntmachungen fehlen: Kurzformat wird nicht gelesen');
  const ab = pl.abdeckung; assert.equal(ab.eu_weit + ab.national + ab.ohne_angabe, ab.offen_bundesweit); assert.ok(Object.keys(ab.je_land).length >= 14 && ab.hinweis);
  let cs = await vgm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&umkreis=100&format=csv')), ct = await cs.text();
  assert.ok(cs.headers.get('content-type').startsWith('text/csv')); assert.ok(ct.includes('# lizenz: CC0') && /\r\ntitel;auftraggeber;/.test(ct)); const zeilenCsv = ct.trim().split('\r\n').filter((z) => !z.startsWith('#') && !z.startsWith('\ufeff#')).length - 1;
  const alleV = await (await vgm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&umkreis=100'))).json(); assert.equal(zeilenCsv, alleV.ausschreibungen.anzahl, 'CSV enthält die ganze Liste');
  assert.equal((await vgm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&format=xml'))).status, 400);
  let gj = await (await enm.onRequestGet(ctx('/api/v1/energie?lat=53.553&lon=9.9925&umkreis=10&format=geojson'))).json(); assert.equal(gj.type, 'FeatureCollection'); assert.ok(gj.lizenz && gj.features.length > 100 && gj.features[0].geometry.type === 'Point' && !('lon' in gj.features[0].properties));
  gj = await (await bpm.onRequestGet(ctx('/api/v1/bauprojekte?lat=53.553&lon=9.9925&umkreis=30&format=geojson'))).json(); assert.ok(gj.features.length > 5 && gj.features.every((f) => f.geometry && f.properties.lizenz && !('_g' in f.properties)));
  const bp = await (await bpm.onRequestGet(ctx('/api/v1/bauprojekte?lat=53.553&lon=9.9925&umkreis=30'))).json(); assert.ok(bp.arbeitsstellen.liste.every((x) => x.entfernung_km <= 30 && !('_g' in x)) && bp.vorhaben.lizenz && bp.bahnbau.stand);
  assert.equal((await bpm.onRequestGet(ctx('/api/v1/bauprojekte?lat=53.553&lon=9.9925&umkreis=500'))).status, 400);
  { const ba = await import('../functions/api/v1/bahn.js');
    const h = await (await ba.onRequestGet(ctx('/api/v1/bahn?lat=53.5511&lon=9.9937'))).json(); assert.ok(h.naechste_strecke && h.naechste_strecke.entfernung_m < 300 && h.naechste_bahnhoefe[0].name === 'Hamburg Jungfernstieg' && h.lizenz === 'CC BY 4.0', 'bahn Hamburg');
    assert.ok(h.bruecken_ueber_strassen.naechste.some((b) => b.bezeichnung === 'EÜ An der Alster' && b.streckennummern.length === 3), 'Brücke je Strecke zusammengefasst');
    const w = await (await ba.onRequestGet(ctx('/api/v1/bahn?lat=52.3&lon=9.6&radius=3000'))).json(); assert.ok(w.bahnuebergaenge.anzahl === 6 && w.bahnuebergaenge.naechste.some((u) => u.streckennummern.length === 2) && w.naechste_bahnhoefe[0].name === 'Lemmie', 'bahn Weetzen');
    assert.equal((await ba.onRequestGet(ctx('/api/v1/bahn?lat=53.551&lon=9.993&radius=9000'))).status, 400);
    console.log('bahn ok: Hamburg nächste Strecke', h.naechste_strecke.streckennummer, 'in', h.naechste_strecke.entfernung_m, 'm; Weetzen', w.bahnuebergaenge.anzahl, 'Bahnübergänge'); }
  { const la = await import('../functions/api/v1/laden.js');
    const h = await (await la.onRequestGet(ctx('/api/v1/laden?lat=53.551&lon=9.993'))).json(); assert.ok(h.standorte_im_umkreis > 10 && h.naechste.length === 5 && h.naechste[0].entfernung_m <= h.naechste[4].entfernung_m && h.naechste_ab_150_kw.max_kw >= 150 && h.lizenz === 'CC BY 4.0' && !('betreiber' in h.naechste[0]), 'laden Hamburg');
    assert.equal((await la.onRequestGet(ctx('/api/v1/laden?lat=53.551&lon=9.993&radius=9000'))).status, 400);
    console.log('laden ok: Hamburg', h.standorte_im_umkreis, 'Standorte,', h.ladepunkte_im_umkreis, 'Ladepunkte, nächste ab 150 kW in', h.naechste_ab_150_kw.entfernung_m, 'm'); }
  { const wi = await import('../functions/api/v1/wirtschaft.js');
    const k = await (await wi.onRequestGet(ctx('/api/v1/wirtschaft?kreis=05315'))).json(); assert.ok(k.ags === '05315' && k.arbeitsmarkt.arbeitslose > 10000 && k.beschaeftigte.saldo === k.beschaeftigte.am_arbeitsort - k.beschaeftigte.am_wohnort && k.insolvenzen.unternehmen > 0 && k.lizenz === 'dl-de/by-2-0', 'wirtschaft Köln');
    const p = await (await wi.onRequestGet(ctx('/api/v1/wirtschaft?lat=53.55&lon=10.0'))).json(); assert.equal(p.ags, '02000');
    assert.equal((await wi.onRequestGet(ctx('/api/v1/wirtschaft?kreis=99999'))).status, 404); assert.equal((await wi.onRequestGet(ctx('/api/v1/wirtschaft?kreis=x'))).status, 400);
    console.log('wirtschaft ok: Köln Quote', k.arbeitsmarkt.quote_prozent, '% · Saldo', k.beschaeftigte.saldo, '· Insolvenzen', k.insolvenzen.unternehmen); }
  { // Bündel: in den gebündelten Ordnern liegen nur Pakete, jedes lesbar (lib/dateien.js, tools/gemeinsam/buendel.py)
    const { BUENDEL, paketLesen, paketFuer } = await import('../lib/dateien.js'), fs = await import('node:fs'); let pakete = 0;
    for (const ordner of Object.keys(BUENDEL)) { const d = new URL('../public' + ordner, import.meta.url);
      for (const f of fs.readdirSync(d)) { if (fs.statSync(new URL(f, d)).isDirectory()) continue; assert.ok(/^pack-[\d_]+\.bin$/.test(f) || !paketFuer(ordner + f), 'lose Datei in gebündeltem Ordner: ' + ordner + f);
        if (f.startsWith('pack-')) { const b = fs.readFileSync(new URL(f, d)); assert.ok(paketLesen(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), f); pakete++; } } }
    assert.deepEqual(paketFuer('/data/umfeld/t/10_11.json'), { paket: '/data/umfeld/t/pack-3_3.bin', name: '10_11.json' }); assert.equal(paketFuer('/data/umfeld/meta.json'), null);
    assert.equal(paketFuer('/data/gemeinden/02000.json').paket, '/data/gemeinden/pack-020.bin');
    console.log('buendel ok:', pakete, 'Pakete'); }
  const st = await (await (await import('../functions/api/status.js')).onRequestGet(ctx('/api/status'))).json(); assert.equal(st.datensaetze.length, 55); assert.ok(st.datensaetze.every((d) => !d.fehler && d.stand), 'Status: jede Datei lesbar und mit Stand');
  const api = readFileSync(new URL('../public/doku.html', import.meta.url), 'utf8'); assert.ok(api.includes('api/openapi.json') && api.includes('id="eps"'));
  const ber = readFileSync(new URL('../public/bericht.html', import.meta.url), 'utf8'); for (const a of ['api/v1/ort', 'api/v1/standort', 'api/v1/bauprojekte', 'api/v1/energie']) assert.ok(ber.includes(a), 'Bericht ohne ' + a);
  assert.ok(readFileSync(new URL('../public/app/app.js', import.meta.url), 'utf8').includes('bericht.html?lat='), 'Ortsauskunft ohne Verweis auf den Bericht');
  for (const s of ['index', 'bau', 'quellen', 'ueber', 'impressum', 'datenschutz']) assert.ok(readFileSync(new URL(`../public/${s}.html`, import.meta.url), 'utf8').includes('href="doku.html"'), s + ' ohne Verweis auf die API');
  // Bodenrichtwert und Schienenlärm: Auswertung ohne Netz mit nachgestellten Antworten der Dienste
  const { bodenrichtwertAm, utm32, LAENDER: BL, OHNE } = await import('../lib/bodenrichtwert.js'), { laermAusGml, schienenlaermAm, KLASSEN } = await import('../lib/laerm.js');
  const [ue, un] = utm32(9, 50); assert.ok(Math.abs(ue - 500000) < 1 && Math.abs(un - 5538630) < 50, 'UTM 32: Mittelmeridian');
  const antw = (t, ok = true) => async () => ({ ok, status: ok ? 200 : 503, text: async () => t });
  const be = JSON.stringify({ features: [{ properties: { brw: 9500, stichtag: '2026-01-01', nutzung: 'M2 - Mischgebiet', gfz: 4.5, brwid: '1001' } }, { properties: { brw: 9000, stichtag: '2025-01-01', nutzung: 'M2 - Mischgebiet', brwid: '1001' } }, { properties: { brw: 0.01, stichtag: '2026-01-01', brwid: '9' } }] });
  let bw = await bodenrichtwertAm(13.405, 52.52, '11000', antw(be)); assert.ok(bw.abgedeckt && bw.land === 'Berlin' && bw.stichtag === '2026-01-01' && bw.werte.length === 1 && bw.werte[0].wert_eur_je_m2 === 9500 && bw.lizenz && bw.quelle, 'Bodenrichtwert: jüngster Stichtag, ohne Platzhalter');
  { let nr = 0; bw = await bodenrichtwertAm(13.405, 52.52, '11000', async () => (nr++ ? { ok: true, text: async () => be } : { ok: false, status: 503 })); assert.ok(nr === 2 && bw.werte.length === 1, 'Bodenrichtwert: zweiter Versuch nach 503'); }
  { const hh = await bodenrichtwertAm(9.9925, 53.553, '02000000', async (u) => new Response(JSON.stringify({ features: u.includes('_mfh/') ? [{ properties: { baublock: '108032', minimaler_normierter_brw: '2400', maximaler_normierter_brw: '3800', stichtag: '01.01.2026', geom: { type: 'Polygon', coordinates: [[[9.99, 53.55], [9.995, 53.55], [9.995, 53.556], [9.99, 53.556], [9.99, 53.55]]] } } }, { properties: { baublock: '1', minimaler_normierter_brw: '9', geom: { type: 'Polygon', coordinates: [[[9.0, 53.0], [9.1, 53.0], [9.1, 53.1], [9.0, 53.0]]] } } }] : [] })));
    assert.ok(hh.abgedeckt && hh.werte.length === 1 && hh.werte[0].wert_eur_je_m2 === 2400 && hh.werte[0].wert_bis_eur_je_m2 === 3800 && hh.werte[0].nutzung === 'Mehrfamilienhäuser' && hh.normiert && hh.stichtag === '2026-01-01', 'Bodenrichtwert: Hamburg normiert'); }
  for (const a of ['09162', '04011', '08111']) { bw = await bodenrichtwertAm(11.5, 48.1, a, async () => { throw new Error('darf nicht abrufen'); }); assert.ok(bw.abgedeckt === false && bw.land && bw.grund.length > 20 && bw.laender_mit_daten.length === Object.keys(BL).length, 'Bodenrichtwert: Land ohne Dienst ' + a); }
  { const h = '<td>Wertermittlungsstichtag</td><td>01.01.2026</td><td>Nummer der Bodenrichtwertzone</td><td>1012</td><td>Bodenrichtwert</td><td>8045 &#8364;/m&sup2;</td><td>Entwicklungszustand</td><td>B</td><td>Beitragsrechtlicher Zustand</td><td>bf</td><td>Nutzungsart</td><td>MK</td><td>Gemeinde</td><td>Mainz</td><td>Gemarkung</td><td>Mainz</td>';
    const rp = await bodenrichtwertAm(8.27, 50.0, '07315', antw(h)); assert.ok(rp.land === 'Rheinland-Pfalz' && rp.werte[0].wert_eur_je_m2 === 8045 && rp.werte[0].nutzung === 'Kerngebiet (MK)' && rp.werte[0].ort === 'Mainz' && rp.stichtag === '2026-01-01', 'Bodenrichtwert Rheinland-Pfalz aus HTML');
    assert.deepEqual((await import('../lib/bodenrichtwert.js')).rpHtml('<html>keine Zone</html>'), []); }
  { // Immobilienrichtwerte NRW: Teilmärkte aus der Ebene, Stichtag, außerhalb NRW kein Abruf
    const ir = await import('../lib/immobilienrichtwert.js'), rufe = [];
    const antwort = JSON.stringify({ type: 'FeatureCollection', features: [{ properties: { GABE: 'Der Gutachterausschuss für Grundstückswerte in der Landeshauptstadt Düsseldorf', STATUS: 'Richtwerte verfuegbar' }, layerName: 'irw_verfuegbarkeit' },
      { properties: { IMRW: '3500', STAG: '01.01.2026', BJ: '1955', WHNFL: ' ', NAME_IRW: 'Mulvanystraße', ORTST: 'Düsseltal', GENA: 'Düsseldorf' }, layerName: 'irw_mehrfamilienhaeuser' },
      { properties: { IMRW: '4600', STAG: '01.01.2026', BJ: '1955', WHNFL: '60-120', NAME_IRW: 'Mulvanystraße', ORTST: 'Düsseltal', GENA: 'Düsseldorf' }, layerName: 'irw_eigentumswohnungen' },
      { properties: { IMRW: '3000', STAG: '01.01.2026' }, layerName: 'irw_gemischt_genutzt' }] });
    let r = await ir.immobilienrichtwertAm(ctx('/api/v1/immobilienrichtwert'), 6.8, 51.25, async (u) => { rufe.push(u); return new Response(antwort); });
    assert.ok(r.abgedeckt && r.lizenz === 'dl-de/zero-2-0' && r.werte.length === 2 && r.werte[0].teilmarkt === 'Eigentumswohnungen' && r.werte[0].wert_eur_je_m2_wohnflaeche === 4600 && r.werte[0].normobjekt.wohnflaeche_m2 === '60-120' && r.werte[1].normobjekt.wohnflaeche_m2 === null && r.stichtag === '2026-01-01' && r.richtwerte_verfuegbar && /Düsseldorf/.test(r.gutachterausschuss) && rufe.length === 1 && /wms_nw_irw.*LAYERS=1,21,18,15,12&/.test(rufe[0]), 'Immobilienrichtwert Düsseldorf');
    // PRTR: Ludwigshafen (BASF) mit Betrieben und Mengen, aufsteigend nach Entfernung; Nordsee ohne; Radius geprüft
    { const em = await import('../functions/api/v1/emissionen.js'); let j = await (await em.onRequestGet(ctx('/api/v1/emissionen?lat=49.5175&lon=8.4295'))).json();
      assert.ok(j.anzahl > 0 && j.berichtsjahr >= 2024 && j.betriebe[0].freisetzungen.length && j.betriebe[0].freisetzungen.every((f) => f.kg_je_jahr > 0 && f.schadstoff), 'PRTR Ludwigshafen');
      assert.ok(j.betriebe.every((b, i, a) => !i || a[i - 1].entfernung_m <= b.entfernung_m) && /thru\.de/.test(j.lizenz));
      j = await (await em.onRequestGet(ctx('/api/v1/emissionen?lat=54.2&lon=7.6'))).json(); assert.equal(j.anzahl, 0);
      assert.equal((await em.onRequestGet(ctx('/api/v1/emissionen?lat=50&lon=8&radius=90000'))).status, 400); }
    // Klima: Garmisch kälter als Köln, Werte plausibel; Bodenwerte aus einer nachgebauten Tagesdatei (gzip), Fehlwert -999 wird null; Nordsee ohne Klimawert
    { const kl = await import('../functions/api/v1/klima.js'), { gzipSync } = await import('node:zlib'), rufe = [];
      const tag = 'Stationsindex;Datum;TS05;TS10;TS20;TS50;TS100;ZFUMI;ZTUMI;BFGS_AG;BFGL_AG;eor\n 1550;20261211; 0.5; 0.8; 1.4; 3.3; 6.1; 0; 0; 90; 101;eor\n 1550;20261212; -0.4; 0.6; 1.3; 3.2; 6.1; 4; -999; 92; 102;eor\n';
      const holen = async (u) => { rufe.push(u); return new Response(gzipSync(Buffer.from(tag))); };
      let j = await (await kl.onRequestGet(ctx('/api/v1/klima?lat=47.49&lon=11.09'), holen)).json(); const g = j.klima_1991_2020.werte;
      assert.ok(g.temperatur_jahr.wert > 5 && g.temperatur_jahr.wert < 9 && g.temperatur_januar.wert < 0 && g.niederschlag_jahr.wert > 1000 && g.schneedeckentage.wert > 50 && j.klima_1991_2020.lizenz === 'CC BY 4.0', 'Klima Garmisch');
      const b = j.boden_aktuell; assert.ok(b.datum === '2026-12-12' && b.frosteindringtiefe_cm === 4 && b.auftauschicht_cm === null && b.bodentemperatur_c['5_cm'] === -0.4 && b.station.name.includes('Garmisch') && /_1550\.txt\.gz$/.test(rufe[0]), 'Bodenwerte');
      j = await (await kl.onRequestGet(ctx('/api/v1/klima?lat=50.94&lon=6.96'), holen)).json(); assert.ok(j.klima_1991_2020.werte.temperatur_jahr.wert > g.temperatur_jahr.wert + 2 && j.klima_1991_2020.werte.heisse_tage.wert > 5, 'Klima Köln');
      j = await (await kl.onRequestGet(ctx('/api/v1/klima?lat=54.9&lon=6.2'), async () => new Response('', { status: 404 }))).json();
      assert.ok(j.klima_1991_2020.werte.temperatur_jahr.wert === null && j.klima_1991_2020.hinweis_zelle && j.boden_aktuell.fehler, 'Klima außerhalb'); }
    // Bundestagswahl 2025: Bund wie amtliches Endergebnis; Köln eigene Gemeinde, Summen stimmen; Schashagen im Briefwahlverbund; Hamburg als eine Gemeinde
    { const wa = await import('../functions/api/v1/wahl.js'), w = async (lat, lon) => (await wa.onRequestGet(ctx(`/api/v1/wahl?lat=${lat}&lon=${lon}`))).json();
      let j = await w(50.94, 6.96); const g = j.gemeinde, b = j.bund;
      assert.ok(b.wahlberechtigte === 60510631 && b.wahlbeteiligung_prozent === 82.5 && b.zweitstimmen[0].partei === 'CDU' && b.zweitstimmen[0].anteil_prozent === 22.6, 'BTW Bund');
      assert.ok(g.name === 'Köln' && g.gilt_fuer === 'ganze Gemeinde' && g.zweitstimmen.reduce((a, x) => a + x.stimmen, 0) === g.gueltige_zweitstimmen && g.erststimmen.reduce((a, x) => a + x.stimmen, 0) === g.gueltige_erststimmen, 'BTW Köln');
      assert.ok(j.kreis.ags === '05315' && j.land.name === 'Nordrhein-Westfalen' && /Quellenangabe/.test(j.lizenz));
      j = await w(54.12, 10.9); assert.ok(j.gemeinde.verbund && j.gemeinde.mitglieder.length > 1 && j.gemeinde.mitglieder.some((m) => m.ags === j.gemeinde.ags), 'BTW Briefwahlverbund');
      j = await w(53.55, 9.99); assert.ok(j.gemeinde.ags === '02000000' && j.gemeinde.wahlberechtigte === j.kreis.wahlberechtigte && j.gemeinde.wahlberechtigte > 1.2e6, 'BTW Hamburg'); }
    // Krankenhäuser: Hamburg-Mitte mit Notaufnahme in der Nähe, Stufe 3 und Kindermodul; Liste aufsteigend; Lage benannt; Radius geprüft
    { const kh = await import('../functions/api/v1/krankenhaus.js'); let j = await (await kh.onRequestGet(ctx('/api/v1/krankenhaus?lat=53.55&lon=9.99'))).json();
      assert.ok(j.naechste_notaufnahme && j.naechste_notaufnahme.notfallstufe >= 1 && j.naechste_notaufnahme.entfernung_m < 5000 && ['osm', 'plz'].includes(j.naechste_notaufnahme.lage), 'Notaufnahme Hamburg');
      assert.ok(j.naechste_stufe_3.notfallstufe === 3 && j.naechste_mit_modul.kinder && j.anzahl > 20 && j.standorte.length === 10 && j.standorte.every((x, i, a) => !i || a[i - 1].entfernung_m <= x.entfernung_m), 'Krankenhäuser Hamburg');
      assert.ok(/Quellenangabe/.test(j.lizenz) && /112/.test(j.hinweis));
      assert.equal((await kh.onRequestGet(ctx('/api/v1/krankenhaus?lat=53.55&lon=9.99&radius=500'))).status, 400); }
    // Grundstücksmarktdaten NRW je Gemeinde: Bonn mit Baulandpreisen und Kaufpreisen aus mindestens drei Kauffällen; außerhalb NRW null
    { const m = await ir.marktdatenNrw(ctx('/api/v1/immobilienrichtwert'), 7.0982, 50.7374); assert.ok(m && m.gefunden && m.gemeinde === 'Bonn' && m.ags === '05314000' && m.lizenz === 'dl-de/zero-2-0', 'Marktdaten Bonn');
      assert.ok(m.baulandpreise_eur_je_m2.mehrfamilienhaus.mittel > 0 && m.kaufpreise.length && m.kaufpreise.every((k) => k.anzahl >= 3 && k.eur_je_m2_wohnflaeche > 0 && k.baujahr));
      assert.equal(await ir.marktdatenNrw(ctx('/api/v1/immobilienrichtwert'), 11.57, 48.14), null); }
    r = await ir.immobilienrichtwertAm(ctx('/api/v1/immobilienrichtwert'), 11.57, 48.14, async () => { throw new Error('kein Abruf'); }); assert.ok(r.abgedeckt === false && r.laender_mit_daten[0] === 'Nordrhein-Westfalen', 'München: nicht abgedeckt');
    assert.throws(() => ir.nrwAusJson('{"error":1}')); }
  { // Wohnlage Berlin: nächste Adresse im Kasten, Hausnummer ohne Nullen, außerhalb Berlins kein Abruf
    const wl = await import('../lib/wohnlage.js'), rufe = [];
    const adr = (x, y, hnr, wol) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x, y] }, properties: { strasse: 'Kollwitzstraße', hnr, wol, plz: '10435', bezname: 'Pankow', plr_name: 'Sredzkistraße' } });
    const { utm } = await import('../lib/bebauungsplan.js'), [x, y] = utm(13.4205, 52.5385, 15);
    let w = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 13.4205, 52.5385, async (u) => { rufe.push(u); return new Response(rufe.length === 1 ? 'Fehler unter Last' : JSON.stringify({ type: 'FeatureCollection', features: [adr(x + 30, y, '088', 'mittel'), adr(x + 5, y - 5, '090', 'gut'), adr(x + 60, y, '001', 'einfach')] })); });
    assert.ok(w.abgedeckt && w.gefunden && w.wohnlage === 'gut' && w.adresse === 'Kollwitzstraße 90' && w.entfernung_m === 7 && w.lizenz === 'dl-de/zero-2-0' && rufe.length === 2 && /_v=1$/.test(rufe[1]) && /EPSG::25833/.test(rufe[0]), 'Wohnlage Berlin, zweiter Versuch');
    w = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 13.4205, 52.5385, async () => new Response('{"type":"FeatureCollection","features":[]}')); assert.ok(w.abgedeckt && !w.gefunden && !('wohnlage' in w));
    w = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 6.96, 50.94, async () => { throw new Error('kein Abruf'); }); assert.ok(w.abgedeckt === false, 'Köln: nicht abgedeckt');
    // Hamburg: Wohnlage aus dem Verzeichnis, Zeilen des Mietenspiegels nur für diese Wohnlage
    const [hx, hy] = utm(9.958, 53.565, 9), hh = [];
    w = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 9.958, 53.565, async (u) => { hh.push(u); return new Response(JSON.stringify(/Wohnlagen/.test(u)
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [hx + 4, hy + 3] }, properties: { strasse: 'Nagels Allee', hausnummer: 4, hausnummer_zusatz: 'a', plz: 22769, stadtteil: 'Eimsbüttel', bezeichnung: 'Normale Wohnlage' } }] }
      : { type: 'FeatureCollection', features: [{ properties: { mittelwert: 13.77, spanne_min: 10.81, spanne_max: 17.17, merkmale: 'bis 31.12.1918|mit Bad und Sammelheizung|Normale Wohnlage|bis unter 41m²' } }, { properties: { mittelwert: 15, spanne_min: 12, spanne_max: 18, merkmale: 'bis 31.12.1918|mit Bad und Sammelheizung|Gute Wohnlage|bis unter 41m²' } }] })); });
    assert.ok(w.abgedeckt && w.stadt === 'Hamburg' && w.wohnlage === 'normal' && w.adresse === 'Nagels Allee 4a' && w.entfernung_m === 5 && w.lizenz === 'dl-de/by-2-0' && /EPSG::25832/.test(hh[0]), 'Wohnlage Hamburg');
    assert.ok(w.mietenspiegel_tabelle.zeilen.length === 1 && w.mietenspiegel_tabelle.zeilen[0].mittelwert_eur_je_m2 === 13.77 && w.mietenspiegel_tabelle.zeilen[0].wohnflaeche === 'bis unter 41m²', 'Mietenspiegel Hamburg: nur die eigene Wohnlage'); }
  assert.equal(Object.keys(BL).length + Object.keys(OHNE).length, 16, 'Bodenrichtwert: jedes Land ist entweder abgedeckt oder begründet nicht');
  await assert.rejects(bodenrichtwertAm(13.4, 52.5, '11000', antw('', false))); await assert.rejects(bodenrichtwertAm(13.4, 52.5, '12054', antw('<ServiceExceptionReport/>')));
  const band = (a, k) => `<app:Isophonenbaender_EK gml:id="x"><app:isophonenart_id>${a}</app:isophonenart_id><app:isophonenklasse_id>${k}</app:isophonenklasse_id></app:Isophonenbaender_EK>`;
  assert.deepEqual(laermAusGml('<wfs:FeatureCollection>' + band(1, 5) + band(1, 7) + band(2, 5) + band(2, 3) + band(4, 6) + '</wfs:FeatureCollection>'), { lden: 7, lnight: 6 }); assert.deepEqual(KLASSEN[7], [70, 74]);
  let sl = await schienenlaermAm(10, 53.55, antw('<wfs:FeatureCollection>' + band(1, 7) + band(2, 5) + '</wfs:FeatureCollection>')); assert.ok(sl.im_laermband && sl.lden.von_db === 70 && sl.lnight.von_db === 65 && sl.lizenz === 'dl-de/by-2-0');
  sl = await schienenlaermAm(10, 53.55, antw('<wfs:FeatureCollection/>')); assert.ok(sl.im_laermband === false && sl.lden === null); await assert.rejects(schienenlaermAm(10, 53.55, antw('<html>Wartung</html>')));
  for (const [d, a] of [['app/ort.js', 'api/v1/bodenrichtwert'], ['app/ort.js', 'api/v1/laerm'], ['bericht', 'api/v1/bodenrichtwert'], ['bericht', 'api/v1/laerm'], ['quellen', 'id="bodenrichtwerte"'], ['quellen', 'id="schienenlaerm"'], ['datenschutz', 'Eisenbahn-Bundesamt']]) assert.ok(readFileSync(new URL(`../public/${d.includes('.') ? d : d + '.html'}`, import.meta.url), 'utf8').includes(a), d + ' ohne ' + a);
  // Breitband: Zellen aus der Originaldatei (Kennung und Werte am 9. Dezember 2026 abgelesen)
  const bbm = await import('../functions/api/v1/breitband.js'), bbw = async (lon, lat) => (await bbm.onRequestGet(ctx(`/api/v1/breitband?lat=${lat}&lon=${lon}`))).json();
  const { breitbandZelle } = await import('../lib/breitband.js'), bmeta = JSON.parse(readFileSync(new URL('../public/data/breitband/meta.json', import.meta.url), 'utf8')), blade = async (p) => { const r = await (await import('../lib/dateien.js')).datei(ctx('/api/v1/breitband'), p); return r.ok ? r.arrayBuffer() : null; };
  for (const [id, soll] of [['100mN59346E5670', [100, 100, 100, 100, 100, 33]], ['100mN53415E6872', [100, 100, 100, 0, 100, 0]], ['100mN56360E3615', [100, 100, 21, 0, 33, 0]], ['100mN56469E9054', [100, 100, 0, 0, null, null]]]) {
    const [, ny, ex] = /N(\d+)E(\d+)/.exec(id).map(Number), R = bmeta.raster, buf = await blade(`/data/breitband/b/${Math.floor(ex / R.block)}_${Math.floor(ny / R.block)}.bin`), k = bmeta.felder.length, n = buf.byteLength / (2 + k), dv = new DataView(buf);
    let pos = -1; for (let i = 0; i < n; i++) if (dv.getUint16(2 * i, true) === (ny % R.block) * R.block + (ex % R.block)) pos = i;
    assert.deepEqual(soll.map((_, i) => { const v = dv.getUint8(2 * n + pos * k + i); return v === 255 ? null : v; }), soll, 'Breitband: Zelle ' + id);
  }
  let bz = await bbw(9.9925, 53.553); assert.ok(bz.in_den_daten && bz.zelle.id === '100mN59342E5657' && bz.werte.hh_100.wert >= 0 && bz.lizenz === 'dl-de/by-2-0' && bz.stand === '2026-06-30' && bz.quelle.includes('Breitbandatlas'), 'Breitband: Hamburg');
  bz = await breitbandZelle(bmeta, 8.0, 54.5, blade); assert.ok(!bz.in_den_daten && bz.hinweis_zelle, 'Breitband: Nordsee ohne Angabe');
  assert.ok(bmeta.zellen > 3.5e6 && bmeta.felder.length === 6);
  { const oo = await (await ort.onRequestGet(ctx('/api/v1/ort?lat=53.553&lon=9.9925'))).json(); assert.ok(oo.breitband && oo.breitband.in_den_daten && oo.breitband.lizenz, 'v1/ort ohne Block breitband'); }
  // Mobilfunk: Zellen aus der Originaldatei (am 9. Dezember 2026 abgelesen: id, 2G, 4G, 5G SA, 5G)
  const { mobilfunkZelle } = await import('../lib/breitband.js'), mmeta = JSON.parse(readFileSync(new URL('../public/data/mobilfunk/meta.json', import.meta.url), 'utf8'));
  const MF_SOLL = [['100mN52360E5933', [3, 0, 1, 1]], ['100mN59342E5657', [3, 3, 3, 3]], ['100mN53415E6872', [3, 4, 3, 3]], ['100mN56469E9054', [2, 2, 1, 1]], ['100mN56360E3615', [3, 3, 3, 3]]];
  for (const [id, soll] of MF_SOLL) { const [, ny, ex] = /N(\d+)E(\d+)/.exec(id).map(Number), R = mmeta.raster, buf = await blade(`/data/mobilfunk/b/${Math.floor(ex / R.block)}_${Math.floor(ny / R.block)}.bin`), dv = new DataView(buf), ziel = (ny % R.block) * R.block + (ex % R.block);
    let v = null, sum = 0; for (let i = 0, pos = 0; i < buf.byteLength; i += 4) { const l = dv.getUint16(i, true); sum += l; pos += l; if (v === null && pos > ziel) v = dv.getUint16(i + 2, true); }
    assert.equal(sum, R.block * R.block, 'Mobilfunk: Blocklänge'); assert.deepEqual(mmeta.felder.map((f) => (v >> f.bits) & 7), soll, 'Mobilfunk: Zelle ' + id); }
  let mz = (await bbw(9.9925, 53.553)).mobilfunk; assert.ok(mz.in_den_daten && mz.zelle.id === '100mN59342E5657' && mz.netze['4g'].anzahl >= 3 && mz.netzbetreiber_gesamt === 4 && mz.lizenz === 'dl-de/by-2-0' && mz.stand === '2026-06-30', 'Mobilfunk: Hamburg');
  mz = await mobilfunkZelle(mmeta, 3.0, 55.5, blade); assert.ok(!mz.in_den_daten && mz.hinweis_zelle, 'Mobilfunk: außerhalb');
  { const oo = await (await ort.onRequestGet(ctx('/api/v1/ort?lat=53.553&lon=9.9925'))).json(); assert.ok(oo.mobilfunk && oo.mobilfunk.in_den_daten, 'v1/ort ohne Block mobilfunk'); }
  // Gemeinden: Werte am 10. Dezember 2026 in den Tabellen der Regionalstatistik abgelesen
  { const gl = await import('../lib/gemeinde.js'), meta = { felder: [{ id: 'hebesatz_gewerbesteuer', name: 'Hebesatz Gewerbesteuer', einheit: '%', zeit: '2023' }], vergleich: { hinweis: 'h', hebesatz_gewerbesteuer: { deutschland: { median: 380, gemeinden: 10746, einwohner_gewichtet: 411 }, land: { '09': { median: 350, gemeinden: 2000, einwohner_gewichtet: 400 } } } } };
    const liste = [300, 350, 400, null].map((w, i) => ({ ags: '0917411' + i, name: 'G' + i, werte: { hebesatz_gewerbesteuer: w } })), a = gl.aufbereiten(liste[0], meta, liste).werte.hebesatz_gewerbesteuer;
    assert.deepEqual(a.vergleich.kreis, { median: 350, gemeinden: 3 }); assert.equal(a.vergleich.land.name, 'Bayern'); assert.equal(a.vergleich.deutschland.median, 380);
    assert.equal(gl.aufbereiten(liste[0], meta, liste.slice(0, 2)).werte.hebesatz_gewerbesteuer.vergleich.kreis, null, 'Kreis-Median erst ab drei Gemeinden');
    assert.equal(gl.aufbereiten(liste[3], meta, liste).werte.hebesatz_gewerbesteuer.vergleich, undefined, 'ohne Wert kein Vergleich');
    const an = (await import('../public/app/antwort.js')).ANTWORT.gemeinde.lies({ gefunden: true, name: 'G0', werte: gl.aufbereiten(liste[0], meta, liste).werte }, 'Hebesatz Gewerbesteuer');
    assert.match(an.t, /im Kreis 350 %, in Bayern 350 %, in Deutschland 380 %/); }
  const gmm = await import('../functions/api/v1/gemeinde.js'), gml = await import('../functions/api/v1/gemeinden.js'), gmj = async (q) => (await gmm.onRequestGet(ctx('/api/v1/gemeinde?' + q))).json();
  let gm = await gmj('lat=49.467&lon=7.167'); assert.ok(gm.gefunden && gm.ags === '10046117' && gm.name === 'St. Wendel' && gm.werte.einwohner.wert === 25365 && gm.werte.einwohner.zeit === '31.12.2025' && gm.werte.hebesatz_gewerbesteuer.wert === 450 && gm.werte.hebesatz_grundsteuer_b.wert === 400 && gm.werte.einwohner_je_km2.wert === 223 && gm.lizenz === 'dl-de/by-2-0', 'Gemeinde St. Wendel');
  gm = await gmj('lat=53.553&lon=9.9925'); assert.ok(gm.ags === '02000000' && gm.werte.einwohner.wert === 1869473 && gm.werte.hebesatz_gewerbesteuer.wert === 470, 'Gemeinde Hamburg');
  gm = await gmj('lat=52.52&lon=13.405'); assert.ok(gm.ags === '11000000' && gm.werte.einwohner.wert === 3700577, 'Gemeinde Berlin');
  gm = await gmj('ags=01051011'); assert.ok(gm.name === 'Brunsbüttel' && gm.werte.einwohner.wert === 12640 && !('g' in gm), 'Gemeinde nach Schlüssel');
  assert.equal((await gmm.onRequestGet(ctx('/api/v1/gemeinde?ags=123'))).status, 400); assert.equal((await gmm.onRequestGet(ctx('/api/v1/gemeinde?ags=99999999'))).status, 404);
  let gl = await (await gml.onRequestGet(ctx('/api/v1/gemeinden?kreis=10046'))).json(); assert.ok(gl.anzahl === 8 && gl.gemeinden.every((x) => !('g' in x) && x.einwohner > 0) && gl.gemeinden.reduce((a, x) => a + x.einwohner, 0) === 87372, 'Gemeinden im Kreis St. Wendel: Summe wie in der Kreiszeile der Tabelle');
  const gcsv = await (await gml.onRequestGet(ctx('/api/v1/gemeinden?kreis=10046&format=csv'))).text(); assert.ok(gcsv.includes('ags;name;bezeichnung;einwohner;flaeche') && gcsv.includes('113,54') && gcsv.includes('# lizenz: dl-de/by-2-0'));
  assert.equal((await gml.onRequestGet(ctx('/api/v1/gemeinden?kreis=1'))).status, 400); assert.equal((await gml.onRequestGet(ctx('/api/v1/gemeinden?kreis=99999'))).status, 404);
  { const oo = await (await ort.onRequestGet(ctx('/api/v1/ort?lat=49.467&lon=7.167'))).json(); assert.ok(oo.gemeinde && oo.gemeinde.gefunden && oo.gemeinde.name === 'St. Wendel', 'v1/ort ohne Block gemeinde'); }
  // jede Gemeinde liegt in der Datei ihres Kreises; Stichprobe: Punkt in jeder zehnten Kreisdatei trifft eine Gemeinde dieses Kreises
  const gmeta = JSON.parse(readFileSync(new URL('../public/data/gemeinden/meta.json', import.meta.url), 'utf8')); assert.ok(gmeta.gemeinden > 10500 && gmeta.kreise.length >= 400);
  console.log('gemeinden ok:', gmeta.gemeinden, 'Gemeinden in', gmeta.kreise.length, 'Kreisen');
  console.log('mobilfunk ok:', mmeta.zellen, 'Zellen');
  console.log('breitband ok:', bmeta.zellen, 'Zellen, Jungfernstieg', JSON.stringify(Object.fromEntries(Object.entries((await bbw(9.9925, 53.553)).werte).map(([a, b]) => [a, b.wert]))));
  console.log('bodenrichtwert/laerm ok:', Object.keys(BL).length, 'Länder mit Dienst');
  { // Hamburger Gebäude: Kennzahlen und Aufbau einer Dachdatei (tools/hamburg/build.py)
    const hm = JSON.parse(readFileSync(new URL('../public/tiles/hh/meta.json', import.meta.url), 'utf8'));
    assert.ok(hm.gebaeude > 380000 && hm.mit_dachflaechen > 200000 && hm.ohne_geometrie === 0); assert.match(hm.stand, /^\d{4}-\d{2}-\d{2}$/); assert.ok(hm.lizenz.includes('dl-de/by-2-0'));
    const b = readFileSync(new URL('../public/tiles/hh/dach/8646_5293.bin', import.meta.url)), dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = 4, pkt = 0;
    for (let i = 0, n = dv.getUint32(0, true); i < n; i++) { const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8; assert.ok(nv > 0 && nv <= 65535 && ni % 3 === 0);
      let mx = 0; for (let k = 0; k < ni; k++) mx = Math.max(mx, dv.getUint16(o + nv * 6 + k * 2, true)); assert.ok(mx < nv, 'Index außerhalb der Punkte'); o += nv * 6 + ni * 2 + (ni % 2) * 2; pkt += nv; }
    assert.equal(o, b.byteLength, 'Dachdatei: Länge passt nicht zum Aufbau'); assert.ok(pkt > 10000);
    assert.ok(existsSync(new URL('../public/tiles/hh/14/8645/5293.pbf', import.meta.url)) && existsSync(new URL('../public/app/dach.js', import.meta.url)));
  }
  console.log('api ok:', ENDPUNKTE.length, 'Schnittstellen,', qj.anzahl, 'Quellen,', DATEIEN.length, 'Rohdateien; bau:', jb.vergabe.ausschreibungen.anzahl, 'Ausschreibungen,', jb.energie.in_planung, 'Anlagen in Planung');
}

// Kennzahlen aus INKAR (BBSR): Verzeichnis, Werte am Punkt, Auswahl, Fehler
{ const kz = await import('../functions/api/v1/kennzahlen.js'), hol = async (q) => { const r = await kz.onRequestGet(ctx('/api/v1/kennzahlen' + q)); return [r.status, await r.json()]; };
  let [s, j] = await hol('');
  assert.equal(s, 200); assert.ok(j.anzahl > 400 && j.kennzahlen.every((e) => e.kuerzel && e.name && Array.isArray(e.jahre_kreis)), 'Verzeichnis'); assert.ok(j.quelle.startsWith('BBSR Bonn') && j.lizenz && j.veraenderung, 'Namensnennung und Hinweis auf Veränderung');
  assert.ok(j.ausgelassen.kuerzel.length > 30 && !j.kennzahlen.some((e) => j.ausgelassen.kuerzel.includes(e.kuerzel)) && !j.kennzahlen.some((e) => /nexiga|infas|creditreform|immodaten/i.test(e.grundlage || '')), 'Kennzahlen privater Anbieter fehlen');
  [s, j] = await hol('?lat=52.2689&lon=10.5268&suche=Pendler');
  assert.equal(s, 200); assert.equal(j.gemeinde.ags, '03101000'); assert.equal(j.kreis, '03101'); assert.ok(j.kennzahlen.length > 0 && j.kennzahlen.every((e) => /pendler/i.test(e.name + ' ' + (e.beschreibung || ''))), 'Suche wirkt');
  assert.ok(j.kennzahlen.some((e) => e.kreis && typeof e.kreis.wert === 'number' && e.bund), 'Kreiswert und Bund');
  [s, j] = await hol('?kreis=02000&reihe=nein'); assert.equal(s, 200); assert.ok(j.kennzahlen.length > 400 && j.kennzahlen.every((e) => !e.reihe_kreis), 'ohne Reihe');
  assert.equal((await hol('?kreis=2000'))[0], 400); assert.equal((await hol('?gemeinde=0310100'))[0], 400); assert.equal((await hol('?kreis=99999'))[0], 404); assert.equal((await hol('?kuerzel=gibtsnicht'))[0], 400);
  assert.equal((await hol('?lat=95&lon=10'))[0], 400);
  { const [st, d] = await hol('?kuerzel=a_fert_wohn&alle_kreise=ja'); assert.equal(st, 200); assert.equal(Object.keys(d.werte).length, 400); assert.ok(d.werte['02000'] > 0 && d.bund && d.jahre.length && /BBSR/.test(d.quelle));
    assert.equal((await hol('?alle_kreise=ja'))[0], 400); }
  console.log('kennzahlen ok');
}

// Gebäude im 100-m-Gitter (Zensus 2022): Umgebung in Braunschweig, Anteile ergeben 100 %, Meer ohne Daten, Fehler
{ const gb = await import('../functions/api/v1/gebaeude.js'), hol = async (q) => { const r = await gb.onRequestGet(ctx('/api/v1/gebaeude' + q)); return [r.status, await r.json()]; };
  let [s, j] = await hol('?lat=52.2689&lon=10.5268');
  assert.equal(s, 200); assert.equal(j.zelle.id, 'CRS3035RES100mN3240000E4356900'); assert.equal(j.zelle.werte.baujahr.verteilung[0].merkmal, 'a1949bis1978', 'Zelle wie in der Originaldatei');
  assert.equal(j.umgebung.zellen_mit_gebaeuden, 8); assert.equal(j.umgebung.werte.heizungsart.gebaeude, 64);
  for (const w of Object.values(j.umgebung.werte)) { const p = w.verteilung.reduce((a, v) => a + v.anteil_prozent, 0); assert.ok(Math.abs(p - 100) < 0.5, w.name + ' ' + p); }
  assert.ok(j.lizenz.includes('dl-de/by-2-0') && j.quelle.includes('Zensus 2022'));
  [s, j] = await hol('?lat=54.5&lon=7.0'); assert.equal(s, 200); assert.equal(j.zelle.in_den_daten, false); assert.equal(j.umgebung.zellen_mit_gebaeuden, 0);
  assert.equal((await hol('?lat=95&lon=7'))[0], 400);
  console.log('gebaeude ok'); }

{ const ka = await import('../functions/api/v1/karte.js'), hol = async (q) => { const r = await ka.onRequestGet(ctx('/api/v1/karte' + q)); return [r.status, await r.json()]; };
  { const [st, d] = await hol('?ebene=windgebiete&bbox=9.5,53.9,10.5,54.4'); assert.equal(st, 200); assert.equal(d.type, 'FeatureCollection'); assert.ok(d.anzahl > 10 && d.features[0].geometry.type === 'MultiPolygon' && d.lizenz === 'CC0 1.0');
    const [x, y] = d.features[0].geometry.coordinates[0][0][0]; assert.ok(x > 9 && x < 11 && y > 53.5 && y < 54.7); }
  { const [st, d] = await hol('?ebene=regionalplan&bbox=11.6,50.6,12.0,50.8'); assert.equal(st, 200); assert.ok(d.features.some((f) => f.properties.nummer === 'W-24')); }
  { const [st, d] = await hol('?ebene=krankenhaus&bbox=9.8,53.4,10.3,53.7'); assert.equal(st, 200); assert.ok(d.anzahl > 10 && d.features.every((f) => f.geometry.coordinates[0] >= 9.8 && f.geometry.coordinates[0] <= 10.3)); }
  { const [st, d] = await hol('?ebene=laden&bbox=9.9,53.5,10.1,53.6'); assert.equal(st, 200); assert.ok(d.anzahl > 50 && d.features[0].properties.max_kw > 0); }
  for (const e of ['wasserschutz', 'industrie', 'lkwparken', 'erdbeben']) { const [st, d] = await hol('?ebene=' + e + '&bbox=12.9,52.3,13.8,52.7'); assert.equal(st, 200, e); assert.ok(Array.isArray(d.features) && d.quelle && d.lizenz, e); }
  assert.equal((await hol('?ebene=laden&bbox=6,48,12,54'))[0], 400); assert.equal((await hol('?ebene=xyz&bbox=9,53,10,54'))[0], 400); assert.equal((await hol('?ebene=laden&bbox=0,0,1,1'))[0], 400);
  console.log('karte ok'); }

{ const w = await import('../lib/wmskarte.js'), fn = await import('../functions/api/v1/wms.js');
  const v = w.verzeichnis(); assert.equal(v.dienste.length, w.DIENSTE.length); assert.equal(new Set(w.DIENSTE.map((d) => d.id)).size, w.DIENSTE.length, 'Kennung doppelt');
  for (const d of w.DIENSTE) { assert.ok(w.THEMEN[d.thema] && w.LAND[d.land], d.id); const vb = v.dienste.find((x) => x.id === d.id).bounds; assert.ok(Array.isArray(vb) && vb[0] < vb[2] && vb[1] < vb[3], d.id + ': Ausdehnung'); assert.ok(typeof d.quelle === 'string' && d.quelle.length > 10 && d.lizenz, d.id + ': Quelle und Lizenz');
    assert.ok(!/Nutzungsbedingungen|kommerziell/i.test(d.lizenz), d.id + ': keine NK-Quelle'); assert.ok(d.minzoom >= (d.foto ? 5 : 7) && d.maxzoom <= 18 && d.minzoom < d.maxzoom, d.id); }
  // Kachel 14/8510/5469 liegt im Bergischen Land; Rechteck in Web-Mercator und Adresse
  const r = w.kachelRechteck(14, 8510, 5469); assert.ok(Math.abs(r[2] - r[0] - 2445.98) < 0.1 && r[0] > 770000 && r[0] < 780000 && r[1] > 6650000 && r[1] < 6670000);
  const u = w.kachelUrl(w.DIENST.nw_uesg, 14, 8510, 5469); assert.ok(/REQUEST=GetMap&LAYERS=6&STYLES=&CRS=EPSG:3857&BBOX=[\d.]+,[\d.]+,[\d.]+,[\d.]+&WIDTH=256/.test(u), u);
  assert.ok(/\/export\?bbox=.*bboxSR=3857.*layers=show:5,7&f=image$/.test(w.kachelUrl(w.DIENST.ni_wsg, 12, 2160, 1340)));
  const u4 = w.kachelUrl({ ...w.DIENST.nw_uesg, crs: '4326' }, 14, 8510, 5469), bb = /BBOX=([^&]+)/.exec(u4)[1].split(',').map(Number); assert.ok(bb[0] > 51.1 && bb[0] < 51.3 && bb[1] > 6.9 && bb[1] < 7.1, u4);
  // Bild wird weitergereicht; ohne Bild zweiter Versuch mit Zusatz, dann leere Kachel
  const png = new Uint8Array([137, 80, 78, 71]), gefragt = [];
  let k = await w.kachel(w.DIENST.nw_uesg, 14, 8510, 5469, async (a) => { gefragt.push(a); return new Response(png, { headers: { 'content-type': 'image/png' } }); });
  assert.equal(k.headers.get('content-type'), 'image/png'); assert.deepEqual(new Uint8Array(await k.arrayBuffer()), png); assert.equal(gefragt.length, 1);
  k = await w.kachel(w.DIENST.nw_uesg, 14, 8510, 5469, async (a) => { gefragt.push(a); return new Response('<ServiceException/>', { headers: { 'content-type': 'text/xml' } }); });
  assert.equal(gefragt.length, 3); assert.ok(gefragt[2].endsWith('&_v=1')); assert.ok(k.headers.get('x-kachel') && (await k.arrayBuffer()).byteLength < 100);
  const hol = (q) => fn.onRequestGet(ctx('/api/v1/wms' + q));
  let a = await hol(''); assert.equal(a.status, 200); const j = await a.json(); assert.ok(j.themen.length === 11 && j.dienste[0].kachel.includes('{z}'));
  assert.equal((await hol('?dienst=gibtsnicht&z=1&x=0&y=0')).status, 400); assert.equal((await hol('?dienst=nw_uesg&z=3&x=9&y=0')).status, 400);
  a = await hol('?dienst=nw_brw&z=8&x=133&y=85'); assert.equal(a.status, 200); assert.ok(/Zoomstufe/.test(a.headers.get('x-kachel')));
  assert.deepEqual(v.dienste.find((x) => x.id === 'dd_bplan').bounds, [13.58, 50.97, 13.97, 51.18]); assert.equal(w.DIENST.he_bplan_06432005.kreis, '06432'); assert.ok(/CRS=EPSG:4326&BBOX=5/.test(w.kachelUrl(w.DIENST.bb_dk, 14, 8786, 5390)));
  console.log('wms ok:', w.DIENSTE.length, 'Dienste'); }

// Ortssuche v1/adresse: Photon zuerst, bei Ausfall Nominatim im Format von Photon; Umkehrsuche grenzt Entfernung und Hausnummer ein
{ const a = await import('../functions/api/v1/adresse.js');
  const nomi = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [13.4132, 52.5219] }, properties: { name: 'Alexanderplatz', addresstype: 'square', type: 'square', address: { road: 'Alexanderplatz', postcode: '10178', city: 'Berlin', state: 'Berlin', country_code: 'de' } } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [19.9, 50.0] }, properties: { name: 'Krakau', address: { city: 'Kraków', country_code: 'pl' } } }] };
  const holen = (photonGeht) => async (u) => { if (u.startsWith('https://photon')) { if (!photonGeht) throw new Error('weg'); return new Response(JSON.stringify({ features: [{ geometry: { type: 'Point', coordinates: [13.41, 52.52] }, properties: { name: 'Alexanderplatz', countrycode: 'DE' } }] })); }
    if (u.startsWith('https://nominatim')) return new Response(JSON.stringify(nomi)); throw new Error(u); };
  let r = await a.onRequestGet(ctx('/api/v1/adresse?q=Alexanderplatz'), holen(true)), j = await r.json();
  assert.equal(j.dienst, 'Photon (komoot)'); assert.equal(j.features.length, 1);
  r = await a.onRequestGet(ctx('/api/v1/adresse?q=Alexanderplatz'), holen(false)); j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.dienst, 'Nominatim (OpenStreetMap)'); assert.equal(j.ausgefallen.length, 1); assert.equal(j.features.length, 1, 'nur Deutschland');
  const p = j.features[0].properties; assert.equal(p.street, 'Alexanderplatz'); assert.equal(p.city, 'Berlin'); assert.equal(p.countrycode, 'DE'); assert.equal(p.postcode, '10178');
  r = await a.onRequestGet(ctx('/api/v1/adresse?lat=52.5219&lon=13.4132&ebene=street&radius=0.3'), holen(false)); j = await r.json(); assert.equal(j.features.length, 1);
  r = await a.onRequestGet(ctx('/api/v1/adresse?lat=52.5219&lon=13.4132&ebene=house&radius=0.05'), holen(false)); j = await r.json(); assert.equal(j.features.length, 0, 'ohne Hausnummer keine Adresse');
  r = await a.onRequestGet(ctx('/api/v1/adresse?lat=52.60&lon=13.4132&ebene=street&radius=0.3'), holen(false)); j = await r.json(); assert.equal(j.features.length, 0, 'zu weit');
  assert.equal((await a.onRequestGet(ctx('/api/v1/adresse?q=x'), holen(true))).status, 400); assert.equal((await a.onRequestGet(ctx('/api/v1/adresse?lat=40&lon=2'), holen(true))).status, 400);
  r = await a.onRequestGet(ctx('/api/v1/adresse?q=Berlin'), async () => { throw new Error('offline'); }); assert.equal(r.status, 502); assert.equal((await r.json()).ausgefallen.length, 2);
  console.log('adresse ok'); }

// Vergleich: Ort, Kreis und Deutschland je Thema mit gleichem Maßstab
{
  const { vergleichBauen, imBlock } = await import('../lib/vergleich.js');
  assert.ok(imBlock(13.4214, 52.5206, 13.4232, 52.5219) && !imBlock(13.4214, 52.5206, 13.47, 52.5206));
  const V = { kreis: { gigabit: 93.8, oepnv: 97.9, supermarkt: 99.8, apotheke: 99.4, arzt: 98.8, kita: 100, schule: 99.9, unfaelle: 14161, flaeche_km2: 891.12 }, bund: { gigabit: 78.3, oepnv: 66.4, supermarkt: 83.9, apotheke: 78, arzt: 76.6, kita: 89.9, schule: 87.3, unfaelle: 297364, flaeche_km2: 357676.98 } };
  const mod = [{ module: 'miete', status: 'ok', value: 7.67, bund: 7.28 }, { module: 'leerstand', status: 'ok', value: 1.97, bund: 4.33 }];
  const v = vergleichBauen({ lon: 13.4214, lat: 52.5206, V, mod, Z100: { werte: { miete: { wert: 6.44 }, leerstand: { wert: null } } }, G: { werte: { leerstand: { wert: 1.46 } } },
    BB: { in_den_daten: true, werte: { hh_1000: { wert: 100 } }, quelle: 'BNetzA', lizenz: 'dl-de/by-2-0', stand: '2026-06-30' },
    U: { radius_m: 300, jahre: [2023, 2024, 2025], anzahl: 27 }, HS: { radius_m: 1000, abfahrten: { werktag: 14792 }, quelle: 'DELFI', lizenz: 'CC BY 4.0' },
    UM: { radius_m: 2000, arten: [{ id: 'supermarkt', gesucht_bis_m: 2000, naechste: [{ entfernung_m: 189, lat: 52.52188, lon: 13.42324 }] }, { id: 'apotheke', gesucht_bis_m: 2000, naechste: [] }] } });
  const t = v.themen;
  assert.deepEqual(t.miete.map((z) => [z.hier.wert, z.hier.gilt_fuer, z.kreis.wert, z.bund.wert]), [[6.44, '100-m-Zelle', 7.67, 7.28], [1.46, '1-km-Zelle', 1.97, 4.33]]);
  const u = t.unfaelle[0]; assert.equal(u.hier.wert, 31.8); assert.equal(u.kreis.wert, 15.9); assert.equal(u.bund.wert, 0.8);
  assert.equal(t.internet[0].hier.wert, 100); assert.equal(t.internet[0].bund.wert, 78.3);
  assert.match(t.nahverkehr[0].hier.text, /^ja, 14\.792/);
  assert.deepEqual(t.nahversorgung.map((z) => z.hier.text), ['ja, 189 m', 'nein, keine im Umkreis von 2 km']);
  assert.ok(!t.bodenrichtwert && !t.schulen, 'ohne INKAR keine Zeilen');
  for (const zs of Object.values(t)) for (const z of zs) assert.ok(z.quelle && z.lizenz, 'Quelle und Lizenz je Zeile: ' + z.name);
}

// Wohnungsmarkt: Deutschland-Reihen mit Vorjahresvergleich, Kreisblock aus Bestand, Neubau und Bauland
{
  const wm = await import('../functions/api/v1/wohnungsmarkt.js');
  const r = { name: 'x', einheit: 'Index', zeit: ['2024-Q1', '2024-Q2', '2025-Q1', '2025-Q2'], werte: [100, 120, 110, 114.4] };
  const l = wm.lage(r);
  assert.equal(l.veraenderung_vorjahr_prozent, -4.7, 'Vorjahr: gleiches Quartal ein Jahr davor');
  assert.equal(l.hoechststand.zeit, '2024-Q2'); assert.equal(l.zeit_text, '2. Quartal 2025');
  const m = { zeit: Array.from({ length: 24 }, (_, i) => '20' + (24 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0')), werte: [...Array(12).fill(100), ...Array(12).fill(110)] };
  assert.deepEqual([wm.zwoelfMonate(m).veraenderung_prozent, wm.zwoelfMonate(m).gegenueber_2021_prozent], [10, 10]);
  const res = await wm.onRequestGet(ctx('/api/v1/wohnungsmarkt?kreis=09162&reihen=nein')), j = await res.json();
  assert.equal(res.status, 200);
  for (const k of ['kaufpreise', 'mieten', 'baugenehmigungen']) assert.ok(j.deutschland[k].wert > 0 && j.deutschland[k].zeit && !j.deutschland[k].reihe, k);
  assert.ok(j.kreis.bestand.wohnungen > 500000 && j.kreis.neubau.jahr && j.kreis.bauland.jahr && j.lizenz && j.quelle, 'Kreis München');
  assert.equal((await wm.onRequestGet(ctx('/api/v1/wohnungsmarkt?kreis=1234'))).status, 400);
  const de = await (await wm.onRequestGet(ctx('/api/v1/wohnungsmarkt'))).json();
  assert.ok(de.kreis === null && de.deutschland.mieten.reihe.werte.length > 100, 'ohne Ort nur Deutschland, mit Reihen');
}

// Wohnlage aus Dateien: Wuppertal und Bielefeld (Flächen), Dortmund (Mieten je Stadtbezirk)
{
  const wl = await import('../lib/wohnlage.js');
  const q = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
  assert.equal(wl.flaecheAm([{ b: [0, 0, 2, 2], p: [[q]], w: 'gut' }], 1, 1).w, 'gut');
  assert.equal(wl.flaecheAm([{ b: [0, 0, 2, 2], p: [[q]], w: 'gut' }], 3, 1), null);
  const w = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 7.1466, 51.2562);
  assert.ok(w.abgedeckt && w.stadt === 'Wuppertal' && w.art === 'wohnlagenflaeche' && w.lizenz === 'dl-de/by-2-0', 'Wuppertal');
  assert.ok(!w.gefunden || ['einfach', 'mittel', 'gut', 'exklusiv'].includes(w.wohnlage));
  const b = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 8.5325, 52.0205);
  assert.ok(b.stadt === 'Bielefeld' && b.lizenz === 'CC BY 4.0' && (!b.gefunden || b.stufen.includes(b.wohnlage)), 'Bielefeld');
  const d = await wl.wohnlageAm(ctx('/api/v1/wohnlage'), 7.4653, 51.5136);
  assert.ok(d.stadt === 'Dortmund' && d.gefunden && d.art === 'mieten_stadtbezirk' && d.mieten.alle.median > 4 && d.mieten.alle.anzahl >= 100 && d.stadt_gesamt.alle.anzahl > 2000, 'Dortmund');
  console.log('wohnlage Dateien ok:', w.wohnlage, b.wohnlage, d.stadtbezirk);
}
// Grün und Hitze: Rechnung im 100-m-Raster mit künstlichen Blöcken, Einstufung der Stadtklima-Werte, v1/gruen mit echten Dateien
{
  const { gruenUm, hitzeUndGruen } = await import('../lib/gruen.js');
  const sk = await import('../lib/stadtklima.js');
  const R = { x0: 0, y0: 0, zelle_m: 100, block: 100 }, b = new Uint8Array(2500);
  const setze = (e, cx, cy) => { const p = cy * 100 + cx; b[e * 1250 + (p >> 3)] |= 1 << (p & 7); };
  setze(0, 53, 50); setze(1, 50, 60); // Grün 300 m östlich, Wald 1 km nördlich
  const g = await gruenUm(R, 5050, 5050, async (bx, by) => (bx === 0 && by === 0 ? b : null));
  assert.equal(g.gruenflaeche_m, 250); assert.equal(g.wald_m, 950); assert.ok(g.anteil_gruen_prozent > 0 && g.anteil_wald_prozent === 0, JSON.stringify(g));
  const g2 = await gruenUm(R, 5350, 5050, async () => b); assert.equal(g2.gruenflaeche_m, 0, 'im Park');
  assert.equal(sk.petStufe(45.6), 'extreme Wärmebelastung'); assert.equal(sk.petStufe(30), 'mäßige Wärmebelastung'); assert.equal(sk.petStufe(null), null);
  assert.equal(sk.klartext('> 39 °C - <= 41 °C - starke Belastung'), 'starke Belastung');
  assert.equal(await sk.stadtklimaAm(11.575, 48.137), null, 'München nicht angebunden');
  const { existsSync } = await import('node:fs');
  if (existsSync(new URL('../public/data/gruen/meta.json', import.meta.url))) {
    const h = await hitzeUndGruen(ctx('/api/v1/gruen'), 13.3600, 52.5130); // Tiergarten
    assert.equal(h.gruen.gruenflaeche_m, 0, 'Tiergarten ist Park'); assert.ok(h.gruen.who_empfehlung_erfuellt && h.gruen.lizenz === 'ODbL 1.0');
    assert.ok(h.hitze.heisse_tage > 5 && h.hitze.sommertage > h.hitze.heisse_tage, 'Hitze');
    assert.ok(h.deutschland && h.deutschland.einwohner_mit_gruen_300m_prozent > 30 && h.deutschland.einwohner_mit_gruen_300m_prozent < 100, 'Deutschland');
    console.log('gruen ok:', JSON.stringify(h.gruen).slice(0, 120), h.hitze.heisse_tage, JSON.stringify(h.deutschland));
  }
}
// Spielplätze und Schwimmbäder im Umfeld (1.160.0): neue Arten hinten angefügt, Bäder bis 30 km
{
  const { umfeldAusAssets } = await import('../lib/umfeld.js');
  const u = await umfeldAusAssets(ctx('/api/v1/umfeld'), 13.4132, 52.5219), A = Object.fromEntries(u.arten.map((a) => [a.id, a]));
  assert.ok(A.spielplatz.anzahl_im_umkreis > 20 && A.spielplatz.naechste[0].entfernung_m < 1000, 'Spielplätze am Alexanderplatz');
  assert.ok(A.schwimmbad.gesucht_bis_m === 30000 && A.schwimmbad.naechste.length && !A.schwimmbad.naechste.some((x) => /ha?mm?am|sauna/i.test(x.name || '')), 'Schwimmbäder ohne Saunen');
  assert.ok(A.supermarkt.naechste.length && A.kita.naechste.length, 'alte Arten unverändert');
  console.log('umfeld spielplatz/schwimmbad ok:', A.spielplatz.anzahl_im_umkreis, A.schwimmbad.naechste[0].name);
}
// Wohngeld-Mietenstufe: Gemeinde einzeln, Kreis als Rückfall, Entwurf 2027; vollständige Zuordnung
{ const m = await import('../functions/api/v1/mietenstufe.js'), W = await import('../lib/wohngeld.js'), J = JSON.parse(lesen(new URL('../public/data/mietenstufen.json', import.meta.url), 'utf8'));
  const st = async (la, lo) => (await m.onRequestGet(ctx(`/api/v1/mietenstufe?lat=${la}&lon=${lo}`))).json();
  const hh = await st(53.553, 9.9925), mu = await st(48.137, 11.575), fa = await st(49.0, 12.6);
  assert.ok(hh.gefunden && hh.mietenstufe.stufe === 'VI' && hh.mietenstufe_2027.stufe === 'V' && hh.mietenstufe_2027.aenderung === 'niedriger', 'Hamburg VI, Entwurf V');
  assert.equal(mu.mietenstufe.stufe, 'VII', 'München VII');
  assert.ok(fa.gefunden && /^Kreis/.test(fa.mietenstufe.gilt_fuer), 'kleine Gemeinde über den Kreis');
  assert.equal(J.unklar.length, 0, 'alle Zeilen der Anlage zugeordnet');
  assert.ok(Object.keys(J.stufen['2023'].gemeinden).length > 1550 && Object.keys(J.stufen['2027'].kreise).length > 270);
  assert.equal(W.stufeFuer(J.stufen['2023'], '99999999'), null);
  assert.equal((await m.onRequestGet(ctx('/api/v1/mietenstufe?lat=1&lon=1'))).status, 400);
  console.log('mietenstufe ok:', hh.mietenstufe.stufe, mu.mietenstufe.stufe, fa.gemeinde, fa.mietenstufe.stufe);
}
// Freie Flächen und Leerstand: offene Börsen, Verweise; keine Kontaktdaten
{ const a = await import('../functions/api/v1/angebote.js'), J = JSON.parse(lesen(new URL('../public/data/angebote.json', import.meta.url), 'utf8'));
  const an = async (q) => { const r = await a.onRequestGet(ctx('/api/v1/angebote?' + q)); return [r.status, await r.json()]; };
  const [, ge] = await an('lat=51.5095&lon=7.0957'), [, hh] = await an('lat=53.553&lon=9.9925'), [, sl] = await an('lat=49.34&lon=7.03&radius=10000');
  assert.ok(ge.abgedeckt && ge.anzahl_leerstand > 50 && ge.eintraege[0].entfernung_m < 200 && /Gelsenkirchen/.test(ge.eintraege[0].ort) && ge.eintraege[0].lizenz, 'Gelsenkirchen');
  assert.ok(!hh.abgedeckt && hh.anzahl === 0 && hh.grund && hh.verweise.some((v) => /zvg-portal/.test(v.url)), 'Hamburg ohne Börse, mit Verweisen');
  assert.ok(sl.abgedeckt && sl.anzahl_gewerbeflaechen > 0 && sl.radius_m === 10000, 'Saarland');
  const [, kl] = await an('lat=51.7886&lon=6.1386');
  assert.ok(kl.abgedeckt && kl.anzahl_baugrundstuecke > 0 && kl.eintraege.some((e) => e.art === 'baugrundstueck' && /Kaufpreis/.test(e.zusatz) && /^https:/.test(e.link)), 'Kreis Kleve: Baugrundstücke mit Preis');
  assert.ok(!J.eintraege.some((e) => e[0] === 'kle' && /vermarktet/.test(e[7] || '')), 'verkaufte Grundstücke weggelassen');
  assert.equal((await an('lat=51.5&lon=7.1&radius=99999'))[0], 400);
  assert.ok(!JSON.stringify(J.eintraege).match(/\+49|@|Telefon/), 'keine Kontaktdaten');
  assert.ok(Object.values(J.quellen).every((q) => q.lizenz && q.kreise.length), 'Quellen mit Lizenz und Gebiet');
  const k = await import('../lib/karte.js'), f = await k.karte(ctx('/api/v1/karte'), 'angebote', [6.9, 51.45, 7.2, 51.6]);
  assert.ok(f.features.length > 100 && f.lizenz, 'Kartenebene');
  console.log('angebote ok:', ge.anzahl, ge.eintraege[0].ort, sl.eintraege[0].titel);
}
// Fahrzeiten aus dem Deutschlandatlas: Gemeindewert mit Kreis- und Deutschlandmittel, keine Platzhalter (-9999)
{ const m = await import('../functions/api/v1/fahrzeiten.js'), M = JSON.parse(lesen(new URL('../public/data/fahrzeiten/meta.json', import.meta.url), 'utf8'));
  const fz = async (la, lo) => (await m.onRequestGet(ctx(`/api/v1/fahrzeiten?lat=${la}&lon=${lo}`))).json();
  const gr = await fz(51.09, 6.585), ru = await fz(54.30, 13.40), H = (j, id) => j.werte.find((w) => w.id === id);
  assert.ok(gr.gefunden && gr.gemeinde === 'Grevenbroich' && H(gr, 'hausarzt').minuten > 0 && H(gr, 'hausarzt').kreis_minuten > 0 && H(gr, 'hausarzt').deutschland_minuten > 0, 'Grevenbroich');
  assert.ok(ru.gefunden && H(ru, 'notaufnahme').minuten > H(gr, 'notaufnahme').minuten, 'Rügen weiter zur Notaufnahme als Grevenbroich');
  assert.ok(M.deutschland.every((v) => v === null || (v > 0 && v < 60)), 'Deutschlandmittel ohne Platzhalter');
  assert.ok(/Quellenangabe gestattet/.test(M.lizenz) && M.werte.every((w) => w.jahr && w.beschreibung), 'Bedingung und Beschreibung je Kennzahl');
  assert.equal((await m.onRequestGet(ctx('/api/v1/fahrzeiten?lat=40&lon=10'))).status, 400);
  console.log('fahrzeiten ok:', gr.gemeinde, H(gr, 'hausarzt').minuten, ru.gemeinde, H(ru, 'notaufnahme').minuten);
}
// Abgeordnete: Wahlkreis am Punkt, Direktmandat oder ausdrücklicher Hinweis, Stimmen je Abstimmung, nur Angaben zum Mandat
{ const m = await import('../functions/api/v1/abgeordnete.js'), M = JSON.parse(lesen(new URL('../public/data/abgeordnete/meta.json', import.meta.url), 'utf8'));
  const ab = async (la, lo) => (await m.onRequestGet(ctx(`/api/v1/abgeordnete?lat=${la}&lon=${lo}`))).json();
  const hh = await ab(53.5503, 9.9354), mu = await ab(48.1372, 11.5755), see = await ab(54.5, 7.0);
  assert.ok(hh.gefunden && hh.wahlkreis.nummer === 19 && /Altona/.test(hh.wahlkreis.name), 'Hamburg-Altona');
  assert.ok(mu.gefunden && mu.wahlkreis.land === 'Bayern' && (mu.direktmandat || mu.ohne_direktmandat), 'München: Direktmandat oder Hinweis');
  const alle = [hh.direktmandat, ...hh.weitere_abgeordnete].filter(Boolean);
  assert.ok(alle.length && alle.every((a) => a.stimmen.length === hh.abstimmungen.length && a.fraktion && /^https:\/\/www\.abgeordnetenwatch\.de\//.test(a.link)), 'Stimmen und Link je Abgeordnetem');
  assert.ok(!see.gefunden && see.grund, 'Meer: kein Wahlkreis');
  assert.equal(Object.keys(M.wahlkreise).length, 299); assert.ok(M.abgeordnete.length >= 600 && M.abgeordnete.length <= 640, 'Zahl der Abgeordneten');
  assert.ok(M.abgeordnete.every((a) => Object.keys(a).every((k) => ['name', 'fraktion', 'wahlkreis', 'mandat', 'landesliste', 'link', 'stimmen'].includes(k))), 'nur Angaben zum Mandat');
  assert.ok(M.quellen.some((q) => q.lizenz === 'CC0 1.0') && M.quellen.some((q) => /Namensnennung/.test(q.lizenz)), 'Lizenzen');
  console.log('abgeordnete ok:', hh.wahlkreis.name, hh.direktmandat && hh.direktmandat.name, mu.wahlkreis.name);
}
// Flächensuche Freiflächen-Solar: Zelle im Streifen und im benachteiligten Gebiet, Kachel als PNG, Fehlanzeige außerhalb, ohne Live-Dienste
{ const m = await import('../lib/solarflaeche.js'), k = await import('../functions/api/v1/solarkachel.js'), M = JSON.parse(lesen(new URL('../public/data/solarflaeche/meta.json', import.meta.url), 'utf8'));
  const tot = async () => new Response('{}', { status: 503 });
  const bb = await m.solarflaecheAm(ctx('/api/v1/solarflaeche'), 13.11, 52.013, tot);
  assert.ok(bb.gefunden && bb.kulisse.streifen_500m && bb.kulisse.streifen_200m && bb.kulisse.benachteiligt === true && bb.ergebnis === 'in_kulisse', 'Brandenburg: Streifen und benachteiligtes Gebiet');
  assert.ok(bb.schutzgebiete.fehler && bb.umspannwerk && bb.umspannwerk.entfernung_km < 50 && bb.umspannwerk.spannung_kv >= 110, 'Umspannwerk, Dienstausfall gemeldet');
  const by = await m.solarflaecheAm(ctx('/api/v1/solarflaeche'), 11.70, 48.30, tot);
  assert.ok(by.gefunden && by.kulisse.benachteiligt === null && /nicht als offene Daten/.test(by.kulisse.benachteiligt_hinweis), 'Bayern: benachteiligte Gebiete nicht offen');
  const see = await m.solarflaecheAm(ctx('/api/v1/solarflaeche'), 7.0, 54.5, tot); assert.ok(!see.gefunden, 'Meer');
  const kr = await k.onRequestGet(ctx('/api/v1/solarkachel?z=9&x=274&y=168')); assert.ok(kr.status === 200 && kr.headers.get('content-type') === 'image/png');
  assert.equal((await k.onRequestGet(ctx('/api/v1/solarkachel?z=5&x=0&y=0'))).status, 204); assert.equal((await k.onRequestGet(ctx('/api/v1/solarkachel?z=12&x=1&y=1'))).status, 400);
  assert.ok(M.flaeche_km2.deutschland > 350000 && M.flaeche_km2.deutschland < 362000 && M.flaeche_km2.streifen_500m_ohne_ausschluss > 10000, 'Flächen plausibel');
  console.log('solarflaeche ok:', bb.ergebnis, bb.umspannwerk.entfernung_km, M.flaeche_km2);
}
{ const m = await import('../lib/solarflaeche.js');
  const ffh = async () => new Response(JSON.stringify({ features: [{ layerName: 'Fauna_Flora_Habitat_Gebiete', properties: { name: 'Testgebiet' } }] }), { status: 200 });
  const s = await m.solarflaecheAm(ctx('/api/v1/solarflaeche'), 13.11, 52.013, ffh);
  assert.ok(s.ergebnis === 'kulisse_mit_ausschluss' && s.ausschluesse_am_punkt.length && /FFH/.test(s.ergebnis_text), 'FFH-Gebiet am Punkt ist Ausschluss: ' + s.ergebnis_text);
}
// Luftbild: Jahrgänge NRW aus GetFeatureInfo, Dienst des Landes, Hamburg nur Satellit, Jahrgang in v1/wms
{ const m = await import('../lib/luftbild.js'), w = await import('../lib/wmskarte.js'), wms = await import('../functions/api/v1/wms.js');
  const gfi = "GetFeatureInfo results:\n\nLayer 'nw_hist_dop_info'\n  Feature 1: \n    Bildflugdatum = '2023-06-04'\n    Bodenauflösung Originalbild [m/Pixel] = '0.1'\n  Feature 2: \n    Bildflugdatum = '1952-05-21'\n    Bodenauflösung Originalbild [m/Pixel] = '0.400000000000000'\n  Feature 3: \n    Bildflugdatum = '1952-04-02'\n";
  const j = m.liesJahrgaenge(gfi);
  assert.deepEqual(j.map((x) => x.jahr), [2023, 1952]); assert.equal(j[1].datum, '1952-04-02', 'frühester Bildflug des Jahres');
  const holen = async () => new Response(gfi, { status: 200 });
  const nw = await m.luftbildAm(ctx('/api/v1/luftbild'), 7.466, 51.514, holen);
  assert.equal(nw.luftbild.dienst, 'nw_dop'); assert.equal(nw.zeitreise.jahrgaenge.length, 2); assert.ok(/jahr=\{jahr\}/.test(nw.zeitreise.kachel));
  const hh = await m.luftbildAm(ctx('/api/v1/luftbild'), 10.0, 53.55, holen);
  assert.equal(hh.luftbild, null); assert.ok(hh.luftbild_fehlt && hh.satellit.dienst === 'de_sen2' && !hh.zeitreise);
  assert.ok(!(await m.luftbildAm(ctx('/api/v1/luftbild'), 2.35, 48.85, holen)).gefunden, 'Paris');
  assert.equal(w.mitJahr(w.DIENST.nw_hist, '1960').ebenen, 'nw_hist_dop_1960'); assert.equal(w.mitJahr(w.DIENST.nw_hist, '1965'), null);
  assert.ok(/FORMAT=image\/jpeg&TRANSPARENT=FALSE/.test(w.kachelUrl(w.DIENST.de_sen2, 12, 2190, 1340)));
  assert.equal((await wms.onRequestGet(ctx('/api/v1/wms?dienst=nw_hist&jahr=1890&z=17&x=1&y=1'))).status, 400);
  const v = w.verzeichnis(); assert.ok(v.dienste.filter((d) => d.thema === 'luftbild').every((d) => d.foto && d.legenden === 0));
  assert.equal(new Set(v.dienste.filter((d) => d.thema === 'luftbild' && d.land !== 'Deutschland').map((d) => d.land)).size, 15);
  console.log('luftbild ok:', j.length, hh.luftbild_fehlt);
}
// Aufzüge (FaSta): ohne Geheimnisse nicht eingerichtet, mit Geheimnissen Abruf mit Kopfzeilen, Ordnung nach Bahnhof
{ const m = await import('../lib/aufzuege.js');
  assert.equal((await m.aufzuegeAm(ctx('/api/v1/aufzuege'), 10.006, 53.553)).eingerichtet, false);
  const anl = [{ equipmentnumber: 1, type: 'ELEVATOR', state: 'INACTIVE', stateExplanation: 'not available', description: 'zu Gleis 5/6', geocoordX: 10.0065, geocoordY: 53.5532, stationnumber: 2514, operationalResumeDate: '2026-12-22' },
    { equipmentnumber: 2, type: 'ESCALATOR', state: 'ACTIVE', geocoordX: 10.0066, geocoordY: 53.5531, stationnumber: 2514 }, { equipmentnumber: 3, type: 'ELEVATOR', state: 'ACTIVE', geocoordX: 10.2, geocoordY: 53.6, stationnumber: 9 }];
  const gesehen = []; const holen = async (u, o) => { gesehen.push([u, o.headers['DB-Client-ID'], o.headers['DB-Api-Key']]); return new Response(JSON.stringify(/stations\//.test(u) ? { stationnumber: 2514, name: 'Hamburg Hbf' } : anl)); };
  const c = ctx('/api/v1/aufzuege'); c.env = { ...(c.env || {}), DB_CLIENT_ID: 'id', DB_API_KEY: 'k' };
  const d = await m.aufzuegeAm(c, 10.006, 53.553, holen);
  assert.ok(d.eingerichtet && d.stationen.length === 1 && d.stationen[0].name === 'Hamburg Hbf' && d.stationen[0].ausser_betrieb === 1, JSON.stringify(d));
  assert.ok(/facilities\?area=[\d.]+,[\d.]+,[\d.]+,[\d.]+$/.test(gesehen[0][0]) && gesehen[0][1] === 'id' && gesehen[0][2] === 'k');
  console.log('aufzuege ok');
}
// Fahrraddiebstahl Berlin: Planungsraum am Punkt, Werte und Berlin, außerhalb Berlins Fehlanzeige
{ const f = await import('../functions/api/v1/fahrraddiebstahl.js');
  const a = await (await f.onRequestGet(ctx('/api/v1/fahrraddiebstahl?lat=52.5065&lon=13.3326'))).json();
  assert.ok(a.gefunden && a.planungsraum.name === 'Breitscheidplatz' && a.faelle > 0 && a.berlin.faelle > 5000 && a.planungsraum.id.length === 8, JSON.stringify(a).slice(0, 300));
  assert.ok(/CC BY/.test(a.lizenz) && a.zeitraum.length === 2);
  assert.equal((await (await f.onRequestGet(ctx('/api/v1/fahrraddiebstahl?lat=53.55&lon=10.0'))).json()).gefunden, false);
  const { ANTWORT } = await import('../public/app/antwort.js'); assert.ok(/Fahrraddiebstähle/.test(ANTWORT.fahrraddiebstahl.lies(a).t));
  console.log('fahrraddiebstahl ok:', a.faelle);
}
// Rechenzentrum: Vorprüfung setzt Bausteine zusammen; ohne Netz (Dienste tot) trotzdem Antwort ohne Eignungsurteil
{ const m = await import('../lib/rechenzentrum.js'), tot = async () => { throw new Error('offline'); };
  const r = await m.rechenzentrumAm(ctx('/api/v1/rechenzentrum'), 8.66, 50.10, tot);
  assert.ok(r.gefunden && r.strom.umspannwerk && r.strom.umspannwerk.entfernung_km < 5 && r.strom.umspannwerke_ab_110kv_10km > 5, JSON.stringify(r.strom).slice(0, 200));
  assert.ok(r.kuehlung.temperatur_jahr > 8 && r.fehlt.includes('freie Netzanschlusskapazität') && !('note' in r) && !('eignung' in r));
  assert.equal((await m.rechenzentrumAm(ctx('/api/v1/rechenzentrum'), 7.0, 54.5, tot)).gefunden, false);
  const { ANTWORT } = await import('../public/app/antwort.js'); assert.ok(/Stromnetz hier noch Leistung frei hat, ist nicht veröffentlicht/.test(ANTWORT.rechenzentrum.lies(r).t));
  console.log('rechenzentrum ok');
}
// Angebote: dieselbe Fläche aus derselben Quelle (interkommunales Gebiet je Gemeinde) zählt nur einmal
{ const { imUmkreis } = await import('../lib/angebote.js');
  const e = (ort) => ['rkn', 'gewerbeflaeche', 'Industriepark', ort, 6.54301, 51.0918, 83000, '', ''];
  const t = imUmkreis({ eintraege: [e('Grevenbroich'), e('Jüchen'), ['rkn', 'gewerbeflaeche', 'B', 'Grevenbroich', 6.55, 51.09, 500, '', '']] }, 6.54, 51.09, 5000);
  assert.equal(t.length, 2); assert.equal(t.find(([x]) => x[6] === 83000)[0][3], 'Grevenbroich / Jüchen');
}

// Wohnbau: Vorprüfung ohne Netz (alle fremden Dienste fallen aus) liefert trotzdem eine Antwort mit Gründen; FNP-Parser SH/MV
{ const m = await import('../lib/wohnbau.js'), tot = async () => { throw new Error('offline'); };
  const r = await m.wohnbauAm(ctx('/api/v1/wohnbau'), 9.816, 54.542, tot);
  assert.equal(r.gefunden, true); assert.ok(r.fehlt.length >= 3 && /kein Eignungsurteil/.test(r.hinweis));
  assert.ok(r.planungsrecht.flaechennutzungsplan.abgedeckt === false && r.fahrzeiten.werte.hausarzt, 'FNP-Ausfall als Grund, Fahrzeiten aus den Dateien');
  assert.equal((await m.wohnbauAm(ctx('/api/v1/wohnbau'), 7.0, 54.5, tot)).gefunden, false);
  const f = await import('../lib/fnp.js');
  const sh = f.shAusGml('<wfs:FeatureCollection><wfs:member><xplan:FP_BebauungsFlaeche gml:id="a"><xplan:xpPlanName>11AeFNP_Rieseby</xplan:xpPlanName><xplan:allgArtDerBaulNutzungWert>Wohnbauflaeche</xplan:allgArtDerBaulNutzungWert></xplan:FP_BebauungsFlaeche></wfs:member><wfs:member><xplan:FP_Gruen gml:id="b"></xplan:FP_Gruen></wfs:member></wfs:FeatureCollection>');
  assert.deepEqual(sh.map((x) => x.darstellung), ['Wohnbaufläche', 'Grünfläche']);
  const mv = f.mvAusGml('<wfs:FeatureCollection><sm:F_Plan_wfs><sm:anzeigename>FPlan Laage Nr. 0</sm:anzeigename><sm:rechtsstand_text>Wirksamkeit</sm:rechtsstand_text><sm:link>https://www.bauportal-mv.de/x?a=1&amp;b=2</sm:link></sm:F_Plan_wfs></wfs:FeatureCollection>');
  assert.equal(mv[0].plan, 'FPlan Laage'); assert.equal(mv[0].link, 'https://www.bauportal-mv.de/x?a=1&b=2');
  const { ANTWORT } = await import('../public/app/antwort.js'); assert.ok(/keiner offenen Quelle/.test(ANTWORT.wohnbau.lies(r).t));
  console.log('wohnbau ok');
}

// Baulücken einzelner Städte (lib/bauluecken.js): Parser ohne Netz, ohne Eigentümernamen; außerhalb der Städte ein Grund
{ const m = await import('../lib/bauluecken.js');
  const k = m.koelnAusJson(JSON.stringify({ features: [{ properties: { Potenzialtyp: 'Baulücke', 'Flächengröße_in_m2': '412', 'Zulässigkeit_von_Vorhaben': '§ 34 BauGB', Stadtteil: 'Ehrenfeld', Eigentum: 'privat' } }] }));
  assert.deepEqual([k[0].art, k[0].flaeche_m2, k[0].eigentum], ['Baulücke', 412, 'privat']);
  const kr = m.krefeldAusGml('<wfs:FeatureCollection><wfs:member><gis:skre_bauluecken><gis:ART>Baulücke</gis:ART><gis:GROESSE_QM>593</gis:GROESSE_QM><gis:AKT_SITUATION>Garten</gis:AKT_SITUATION><gis:EIGENTUMSART>privat</gis:EIGENTUMSART></gis:skre_bauluecken></wfs:member></wfs:FeatureCollection>');
  assert.equal(kr[0].flaeche_m2, 593); assert.match(kr[0].hinweis, /Garten/);
  const d = m.duesseldorfAusJson(JSON.stringify({ features: [{ properties: { potenzial: 'Wohnbaufläche', area: '1.42', pdf: 'https://maps.duesseldorf.de/x.html' }, geometry: { type: 'Polygon', coordinates: [[[6.8462, 51.198], [6.847, 51.198], [6.847, 51.199], [6.8462, 51.198]]] } },
    { properties: { potenzial: 'weit weg' }, geometry: { type: 'Polygon', coordinates: [[[6.7, 51.3], [6.71, 51.3], [6.71, 51.31], [6.7, 51.3]]] } }] }), 6.8462, 51.198);
  assert.equal(d.length, 1); assert.equal(d[0].flaeche_m2, 14200);
  const f = m.ffoAusJson(JSON.stringify({ features: [{ properties: { datensubtyp: '2 - klassische Baulücke', flaeche_qm: '522', planungsrecht: '§ 34 BauGB (Innenbereich)', hausnummer: 'Null', strasse: 'Maulbeerweg ' } }] }));
  assert.equal(f[0].art, 'klassische Baulücke'); assert.equal(f[0].ort, 'Maulbeerweg');
  assert.equal((await m.baulueckenAm('05162', 6.6, 51.2)).abgedeckt, false);
  assert.ok(Object.values(m.STAEDTE).every((x) => /^(dl-de\/(zero|by)-2-0|CC BY 4\.0)$/.test(x.lizenz)));
  console.log('bauluecken ok');
}
