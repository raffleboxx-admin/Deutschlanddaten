// node test/bau.test.mjs  (npm test führt alle Dateien aus): Bauwetter, Vergabe, Energieanlagen
import assert from 'node:assert/strict';
import { ctx } from './hilfe.mjs';

// Bauwetter: Auswertung der Arbeitszeit mit festen Schwellen
{ const bw = await import('../functions/api/live/bauwetter.js');
  const st = (tag, h, t, p, g) => ({ timestamp: `${tag}T${String(h).padStart(2, '0')}:00:00+01:00`, temperature: t, precipitation: p, wind_gust_speed: g, wind_speed: g / 2 });
  const stunden = []; for (let h = 0; h < 24; h++) { stunden.push(st('2026-12-10', h, h < 6 ? -2 : 3, 0, 20)); stunden.push(st('2026-12-11', h, 8, 1, 80)); stunden.push(st('2026-12-09', h, 10, 0, 10)); }
  const t = bw.auswerten(stunden, '2026-12-10');
  assert.equal(t.length, 2); assert.equal(t[0].tag, '2026-12-10'); assert.equal(t[0].wochentag, 'Donnerstag'); assert.equal(t[0].stunden_arbeitszeit, 12);
  assert.deepEqual(t[0].merkmale, ['kalt', 'nachtfrost']); assert.equal(t[0].temperatur_min, 3); assert.equal(t[0].temperatur_min_ganzer_tag, -2);
  assert.deepEqual(t[1].merkmale, ['regen', 'sturm']); assert.equal(t[1].niederschlag_mm, 12); assert.equal(t[1].stunden_mit_niederschlag, 12);
  // Rückfall ohne Bright Sky: MOSMIX-KML und Beobachtungs-CSV des DWD, Einheiten umgerechnet (K in °C, m/s in km/h)
  { const dwd = await import('../lib/dwd.js');
    const kml = '<dwd:TimeStep>2026-12-14T06:00:00.000Z</dwd:TimeStep><dwd:TimeStep>2026-12-14T07:00:00.000Z</dwd:TimeStep><dwd:Forecast dwd:elementName="TTT"><dwd:value> 273.15 278.65 </dwd:value></dwd:Forecast><dwd:Forecast dwd:elementName="RR1c"><dwd:value> 0.00 1.20 </dwd:value></dwd:Forecast><dwd:Forecast dwd:elementName="FF"><dwd:value> 5.00 - </dwd:value></dwd:Forecast><dwd:Forecast dwd:elementName="FX1"><dwd:value> 10.00 20.00 </dwd:value></dwd:Forecast>';
    const m = dwd.mosmixAusKml(kml); assert.deepEqual(m[0], { timestamp: '2026-12-14T06:00:00.000Z', temperature: 0, precipitation: 0, wind_speed: 18, wind_gust_speed: 36 }); assert.ok(m[1].temperature === 5.5 && m[1].wind_speed === null && m[1].wind_gust_speed === 72);
    const csv = 'surface observations;Parameter description;cloud_cover_total;dry_bulb_temperature_at_2_meter_above_ground;maximum_wind_speed_last_hour;mean_wind_speed_during last_10_min_at_10_meters_above_ground;precipitation_amount_last_hour\n10147;Unit;%;Grad C;km/h;km/h;mm\nDatum;Uhrzeit (UTC);a;b;c;d;e\n14.12.26;07:00;---;---;---;---;---\n14.12.26;06:00;88;1,2;32;9;0,1\n';
    assert.deepEqual(dwd.beobachtungAusCsv(csv), { zeit: '2026-12-14T06:00:00Z', temperatur: 1.2, wind: 9, boeen: 32, niederschlag: 0.1, bewoelkung: 88 });
    const st = await dwd.naechsteStationen(ctx('/api/live/bauwetter'), 9.99, 53.63, { anzahl: 2 }); assert.ok(st[0].id === '10147' && st[0].entfernung_m < 2000, 'nächste Station Hamburg-Fuhlsbüttel');
    const w = await import('../functions/api/live/wetter.js'); const r = await w.onRequestGet(ctx('/api/live/wetter?lat=53.63&lon=9.99'), async (u) => /brightsky/.test(u) ? new Response('x', { status: 502 }) : /BEOB/.test(u) ? new Response(csv) : new Response('x', { status: 404 }));
    const j = await r.json(); assert.ok(r.status === 200 && j.temperatur === 1.2 && /opendata\.dwd\.de/.test(j.quelle) && j.station, 'Wetter aus DWD-Beobachtung'); }
  // Rückblick: Zeitraumprüfung, Auswertung vergangener Tage, Zählung, CSV (Bright Sky nachgestellt)
  const rb = await import('../functions/api/v1/wetterrueckblick.js');
  assert.deepEqual(rb.zeitraum(null, null, '2026-12-10'), { von: '2026-11-10', bis: '2026-12-09', tage: 30 });
  assert.ok(rb.zeitraum('2026-12-01', '2026-12-10', '2026-12-10').error.includes('gestern')); assert.ok(rb.zeitraum('2026-01-01', '2026-06-01', '2026-12-10').error.includes('92'));
  assert.ok(rb.zeitraum('2026-02-30', '2026-03-02', '2026-12-10').error); assert.ok(rb.zeitraum('2026-03-05', '2026-03-02', '2026-12-10').error); assert.ok(rb.zeitraum('2009-12-01', '2009-12-05', '2026-12-10').error);
  const alt = bw.auswerten(stunden, '2026-12-09', 92, '2026-12-10'); assert.equal(alt.length, 2); assert.equal(alt[0].tag, '2026-12-09');
  const zs = rb.zusammenfassen([{ tag: '2026-12-04', merkmale: ['frost'] }, { tag: '2026-12-05', merkmale: ['regen', 'sturm'] }, { tag: '2026-12-07', merkmale: ['kalt'], lueckenhaft: true }]);
  assert.deepEqual([zs.tage, zs.werktage_mo_bis_fr, zs.je_merkmal.frost, zs.je_merkmal.regen.werktage_mo_bis_fr, zs.tage_mit_frost_regen_oder_sturm, zs.tage_mit_luecken], [3, 2, { tage: 1, werktage_mo_bis_fr: 1 }, 0, { tage: 2, werktage_mo_bis_fr: 1 }, 1]);
  { const echt = globalThis.fetch; let gerufen = '';
    globalThis.fetch = async (u) => { gerufen = String(u); const w = []; for (let h = 0; h < 24; h++) { w.push(st('2026-11-03', h, -1, 0, 20)); if (h < 10) w.push(st('2026-11-04', h, 6, 2, 30)); } return new Response(JSON.stringify({ weather: w, sources: [{ station_name: 'Teststation', dwd_station_id: '00001', distance: 4200, height: 11, observation_type: 'historical' }] })); };
    try {
      let r = await rb.onRequestGet(ctx('/api/v1/wetterrueckblick?lat=53.55&lon=9.99&von=2026-11-03&bis=2026-11-04')), j = await r.json();
      assert.equal(r.status, 200); assert.ok(gerufen.includes('date=2026-11-03') && gerufen.includes('last_date=2026-11-05') && gerufen.includes('lat=53.55'));
      assert.deepEqual(j.tage.map((x) => [x.tag, x.merkmale.join(), x.lueckenhaft]), [['2026-11-03', 'frost', false], ['2026-11-04', 'regen', true]]);
      assert.ok(j.zusammenfassung.je_merkmal.frost.tage === 1 && j.stationen[0].name === 'Teststation' && j.stationen[0].art === 'geprüfte Messung' && j.lizenz === 'CC BY 4.0' && /nicht auf der Baustelle/.test(j.hinweis));
      r = await rb.onRequestGet(ctx('/api/v1/wetterrueckblick?lat=53.55&lon=9.99&von=2026-11-03&bis=2026-11-04&format=csv')); const csv = await r.text();
      assert.ok(r.headers.get('content-type').startsWith('text/csv') && csv.includes('2026-11-03') && csv.includes('# quelle: Deutscher Wetterdienst') && csv.includes('Teststation'));
      assert.equal((await rb.onRequestGet(ctx('/api/v1/wetterrueckblick?lat=53.55&lon=9.99&von=2030-01-01&bis=2030-01-02'))).status, 400);
    } finally { globalThis.fetch = echt; } }
  // Fristen-Kalender
  const fr = await import('../functions/api/v1/feed/fristen.js');
  assert.deepEqual(fr.fristZeilen('2026-12-18T10:00:00+01:00'), ['DTSTART;TZID=Europe/Berlin:20261218T093000', 'DTEND;TZID=Europe/Berlin:20261218T100000']);
  assert.deepEqual(fr.fristZeilen('2026-12-31'), ['DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101']); assert.equal(fr.fristZeilen(null), null); assert.deepEqual(fr.fristZeilen('2026-12-18T00:10')[0], 'DTSTART;TZID=Europe/Berlin:20261218T000000');
  { const r = await fr.onRequestGet(ctx('/api/v1/feed/fristen?lat=53.55&lon=9.99&umkreis=100')), ics = await r.text();
    assert.equal(r.status, 200); assert.ok(r.headers.get('content-type').startsWith('text/calendar') && ics.startsWith('BEGIN:VCALENDAR') && ics.trimEnd().endsWith('END:VCALENDAR') && ics.includes('BEGIN:VTIMEZONE'));
    const n = (ics.match(/BEGIN:VEVENT/g) || []).length; assert.equal(n, (ics.match(/END:VEVENT/g) || []).length); assert.equal(String(n), r.headers.get('x-eintraege')); assert.ok(n > 0 && ics.split('\r\n').every((z) => z.length <= 75), 'Zeilen gefaltet');
    assert.equal(new Set(ics.match(/UID:[^\r]+/g)).size, n, 'UID eindeutig');
    assert.equal((await fr.onRequestGet(ctx('/api/v1/feed/fristen?lat=53.55&lon=9.99&gewerk=gibtsnicht'))).status, 400);
    console.log('wetterrueckblick/fristen ok:', n, 'Fristen im Kalender'); }
  console.log('bauwetter ok'); }

// Öffentliche Bauaufträge im Umkreis: Auswahl nach Kreis, offen nach Frist, Quelle und Lizenz genannt
{ const vg = await import('../lib/vergabe.js'); const api = await import('../functions/api/v1/vergabe.js'); const { readFileSync } = await import('node:fs');
  const d = { hinweis: 'h', quelle: 'q', stand: 's', lizenz: 'CC0', tage: ['2026-12-01', '2026-12-08'], kreise: { DE600: [9.99, 53.55, 'Hamburg'], DE212: [11.57, 48.14, 'München'] },
    ausschreibungen: [{ id: 'a', tag: '2026-12-01', titel: 'Offen', nuts: 'DE600', frist: '2026-12-20T10:00' }, { id: 'b', tag: '2026-12-01', titel: 'Abgelaufen', nuts: 'DE600', frist: '2026-12-05' },
      { id: 'c', tag: '2026-12-08', titel: 'Ohne Frist', nuts: 'DE600' }, { id: 'e', tag: '2026-10-01', titel: 'Alt ohne Frist', nuts: 'DE600' }, { id: 'f', tag: '2026-12-08', titel: 'Fern', nuts: 'DE212', frist: '2026-12-30' }, { id: 'g', tag: '2026-12-08', titel: 'Ohne Kreis', nuts: null, frist: '2026-12-30' }],
    zuschlaege: [{ id: 'z', tag: '2026-12-08', titel: 'Vergeben', nuts: 'DE600', auftragnehmer: ['Bau GmbH'], wert: 1000 }, { id: 'y', tag: '2026-12-08', titel: 'Fern vergeben', nuts: 'DE212', auftragnehmer: [] }] };
  const r = vg.vergabeImUmkreis(d, 9.99, 53.55, 50, 40, new Date('2026-12-09T12:00:00Z'));
  assert.deepEqual(r.ausschreibungen.liste.map(x => x.titel), ['Offen', 'Ohne Frist']); assert.equal(vg.vergabeImUmkreis(d, 9.99, 53.55, 50, 40, new Date('2026-12-20T09:30:00Z')).ausschreibungen.liste.some(x => x.titel === 'Offen'), false, 'Frist 10 Uhr Ortszeit ist um 10:30 Uhr abgelaufen'); assert.equal(r.ausschreibungen.neu_seit_7_tagen, 1); assert.equal(r.bundesweit.ausschreibungen_offen, 4); assert.equal(r.bundesweit.ohne_kreisangabe, 1);
  assert.equal(r.zuschlaege.anzahl, 1); assert.equal(r.zuschlaege.summe_wert_eur, 1000); assert.ok(r.ausschreibungen.liste[0].link.endsWith('noticeId=a')); assert.equal(r.lizenz, 'CC0');
  const echt = JSON.parse(readFileSync(new URL('../public/data/vergabe.json', import.meta.url), 'utf8'));
  assert.equal(echt.lizenz, 'CC0'); assert.ok(echt.ausschreibungen.length > 500 && echt.zuschlaege.length > 500); assert.ok(echt.ausschreibungen.every(x => x.id && x.tag && x.titel)); assert.ok(echt.ausschreibungen.filter(x => x.unterlagen).every(x => /^https?:\/\//.test(x.unterlagen)));
  const j = await (await api.onRequestGet(ctx('/api/v1/vergabe?lat=53.55&lon=9.99'))).json(); assert.equal(j.umkreis_km, 50); assert.ok(j.quelle && j.stand && j.hinweis); assert.ok(j.ausschreibungen.liste.every(x => x.entfernung_km <= 50));
  assert.equal((await api.onRequestGet(ctx('/api/v1/vergabe?lat=53.55&lon=9.99&umkreis=900'))).status, 400);
  console.log('vergabe ok:', echt.ausschreibungen.length, 'Ausschreibungen,', echt.zuschlaege.length, 'Zuschläge'); }

// Gewerke, Vorinformationen, Marktübersicht, Feed und Kalender
{ const vg = await import('../lib/vergabe.js'); const api = await import('../functions/api/v1/vergabe.js'); const feed = await import('../functions/api/v1/feed/vergabe.js');
  assert.equal(vg.gewerk({ cpv: '45311000', titel: 'x' }), 'elektro'); assert.equal(vg.gewerk({ cpv: '45234100', titel: 'x' }), 'gleis'); assert.equal(vg.gewerk({ cpv: '45233120', titel: 'x' }), 'tiefbau');
  assert.equal(vg.gewerk({ cpv: '45000000', titel: 'Neubau Kita, Los 7 Trockenbauarbeiten' }), 'ausbau'); assert.equal(vg.gewerk({ cpv: '45000000', titel: 'Vorhaben' }), 'sonstiges');
  const alle = await (await api.onRequestGet(ctx('/api/v1/vergabe?lat=53.55&lon=9.99'))).json(), el = await (await api.onRequestGet(ctx('/api/v1/vergabe?lat=53.55&lon=9.99&gewerk=elektro'))).json();
  assert.equal(Object.entries(alle.gewerke).reduce((s, [k, g]) => s + (k === 'planung' ? 0 : g.offen), 0), alle.ausschreibungen.anzahl); assert.equal(el.ausschreibungen.anzahl, alle.gewerke.elektro.offen); assert.ok(el.ausschreibungen.liste.every(x => x.gewerk === 'elektro'));
  assert.ok(Array.isArray(alle.markt.auftragnehmer) && alle.markt.auftragnehmer.length <= 8 && alle.markt.hinweis); assert.ok('anzahl' in alle.vorinformationen);
  assert.equal((await api.onRequestGet(ctx('/api/v1/vergabe?lat=53.55&lon=9.99&gewerk=unsinn'))).status, 400);
  const f = await feed.onRequestGet(ctx('/api/v1/feed/vergabe?lat=53.55&lon=9.99&gewerk=elektro')), xml = await f.text();
  assert.equal(f.status, 200); assert.ok(/atom\+xml/.test(f.headers.get('content-type'))); assert.ok(xml.startsWith('<?xml') && xml.includes('<entry>') && xml.includes('CC0')); assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(xml), 'Feed ist sauber maskiert');
  const { readFileSync, existsSync } = await import('node:fs');
  for (const s of ['quellen', 'impressum', 'datenschutz', 'ueber', 'bau']) assert.ok(existsSync(new URL(`../public/${s}.html`, import.meta.url)), s + '.html fehlt');
  const idx = ['index.html', 'app/app.js', 'app/ort.js', 'app/hilfen.js', 'app/karte.css'].map((f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8')).join('\n'); assert.ok(!/fonts\.googleapis|unpkg\.com|cdnjs\.cloudflare/.test(idx), 'keine Schriften oder Bibliotheken von Dritten');
  const q = readFileSync(new URL('../public/quellen.html', import.meta.url), 'utf8'); for (const a of ['vergabe', 'bauwetter', 'bemessungsregen', 'satzungen', 'waermeplanung', 'wasserrecht', 'bodenkarte', 'bohrungen', 'altlasten', 'grundwasser', 'zaehlstellen', 'georisiko', 'ueberflutungstiefen', 'haltestellen', 'unfaelle', 'baugrund', 'hochwassergefahr', 'schutzgebiete', 'wasserschutz', 'starkregen', 'gelaendehoehe', 'radon', 'bebauungsplan', 'flurstueck', 'denkmal', 'anfahrt', 'baupreise', 'baustoffpreise', 'baumarkt', 'baugenehmigungen', 'energieanlagen', 'leitungen']) assert.ok(q.includes(`id="${a}"`), 'Anker ' + a);
  console.log('gewerke/feed/seiten ok:', alle.ausschreibungen.anzahl, 'offen,', el.ausschreibungen.anzahl, 'Elektro,', alle.vorinformationen.anzahl, 'angekündigt'); }


// Energieanlagen aus dem Marktstammdatenregister: Umkreisabfrage und Zählung je Kreis
{ const en = await import('../functions/api/v1/energie.js'); const { readFileSync } = await import('node:fs');
  const meta = JSON.parse(readFileSync(new URL('../public/data/energie/meta.json', import.meta.url), 'utf8'));
  assert.ok(meta.anzahl > 100000 && meta.lizenz === 'dl-de/by-2-0' && meta.quelle && meta.stand); assert.equal(Object.keys(meta.solar_je_kreis).length, 400);
  assert.ok(Object.values(meta.solar_je_kreis).every((v) => v[0] > 0 && v[1] <= v[0]), 'jeder Kreis hat Solaranlagen');
  let r = await en.onRequestGet(ctx('/api/v1/energie?lat=53.55&lon=9.99&umkreis=10')), j = await r.json();
  assert.equal(r.status, 200); assert.ok(j.anzahl > 10 && j.solar_im_kreis.ags === '02000' && j.solar_im_kreis.solaranlagen_in_betrieb > 20000);
  assert.ok(j.anlagen.every((a, i, l) => a.entfernung_km <= 10 && a.leistung_kw >= 100 && a.status === 'in Betrieb' && (!i || l[i - 1].entfernung_km <= a.entfernung_km)));
  assert.ok(j.geplant.every((a) => a.status === 'in Planung')); assert.equal(j.in_planung, Object.values(j.je_energietraeger).reduce((s, e) => s + e.in_planung, 0));
  assert.equal((await en.onRequestGet(ctx('/api/v1/energie?lat=53.55&lon=9.99&umkreis=90'))).status, 400);
  console.log('energie ok:', meta.anzahl, 'Punkte,', j.anzahl, 'im Umkreis von 10 km um Hamburg,', j.in_planung, 'in Planung'); }

// vergabe.NRW: nationale Bekanntmachung (XML der Plattformen) → Eintrag; Kontaktdaten werden nicht übernommen; Verweis auf die Plattform, wenn die Bekanntmachung keinen nennt
{ const { spawnSync } = await import('node:child_process');
  const py = `
import sys, json; sys.path.insert(0, 'tools/vergabe'); import nrw
def x(regel, typ, label, frist='<RECEIPT_TENDER><YEAR>2027</YEAR><MONTH>1</MONTH><DAY>12</DAY><HOUR>10</HOUR><MIN>30</MIN></RECEIPT_TENDER>', url='<URL_PARTICIPATION>https://www.vergabe-westfalen.de/VMPSatellite/notice/X1</URL_PARTICIPATION>', wurzel='NOTICE_NAT'):
    return ('<%s><CONTRACTING_BODY><ADDRESS_CONTRACTING_BODY><OFFICIALNAME>Stadt Bielefeld</OFFICIALNAME><TOWN>Bielefeld</TOWN><POSTAL_CODE>33602</POSTAL_CODE><E_MAIL>person@example.org</E_MAIL><CONTACT_POINT>Frau Muster</CONTACT_POINT></ADDRESS_CONTRACTING_BODY><ADDRESS_TENDERS_REQUEST>%s</ADDRESS_TENDERS_REQUEST></CONTRACTING_BODY><OBJECT_CONTRACT><TITLE>Neubau Kita, Rohbau</TITLE><CPV_CODES><CPV_CODE>45210000</CPV_CODE></CPV_CODES><PLACE_OF_FULLFILMENT><MAINPLACE><TOWN>Bielefeld</TOWN><POSTAL_CODE>33607</POSTAL_CODE></MAINPLACE></PLACE_OF_FULLFILMENT></OBJECT_CONTRACT><PROCEDURE><CONTRACTING_RULE>%s</CONTRACTING_RULE><TYPE_OF_TENDER>%s</TYPE_OF_TENDER><PROCEDURE_TYPE_LABEL>%s</PROCEDURE_TYPE_LABEL><PUBLICATION_ID>ABC</PUBLICATION_ID>%s</PROCEDURE></%s>' % (wurzel, url, regel, typ, label, frist, wurzel)).encode()
plz = {'33602': 1, '33607': 1}
b = lambda r: nrw.bekanntmachung(r, 'Vergabemarktplatz Westfalen', plz, {}, '2026-12-13')
print(json.dumps([b(x('VOB', 'WORKS', 'Öffentliche Ausschreibung')), b(x('VOB', 'WORKS', 'Ex ante Veröffentlichung', frist='', url='')), b(x('VgV', 'WORKS', 'Öffentliche Ausschreibung')),
  b(x('VOB', 'SUPPLIES', 'Öffentliche Ausschreibung')), b(x('VOB', 'WORKS', 'Öffentliche Ausschreibung', frist='<RECEIPT_TENDER><YEAR>2026</YEAR><MONTH>12</MONTH><DAY>1</DAY></RECEIPT_TENDER>')),
  b(x('VOB', 'WORKS', 'Öffentliche Ausschreibung', wurzel='F02_2014')), b(b'<!DOCTYPE x [<!ENTITY a "b">]><NOTICE_NAT/>')]))
`;
  const r = spawnSync('python3', ['-I', '-c', py], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); const [a, e, ...rest] = JSON.parse(r.stdout);
  assert.deepEqual([a.id, a.plz, a.frist, a.art, a.schwelle, a.land, a.verfahren, a.vergaberegel, a.herkunft, a.link], ['nrw-ABC', '33607', '2027-01-12T10:30', 'bau', 'national', 'A', 'Öffentliche Ausschreibung', 'VOB/A', 'nrw', 'https://www.vergabe-westfalen.de/VMPSatellite/notice/X1']);
  assert.ok(!JSON.stringify(a).includes('example.org') && !JSON.stringify(a).includes('Muster'), 'keine Kontaktdaten');
  assert.deepEqual([e.verfahren, e.frist, e.link], ['Beabsichtigte Beschränkte Ausschreibung', null, null]);
  assert.deepEqual(rest, [null, null, null, null, null], 'VgV, Lieferungen, abgelaufene Frist, EU-Formular und DOCTYPE fallen weg');
  const vg = await import('../lib/vergabe.js');
  const d = { orte: { '33607': [8.55, 52.02, 'Bielefeld', 'Bielefeld'] }, kreise: {}, tage: ['2026-12-13'], zuschlaege: [], vorinformationen: [], quellen_zusatz: [{ name: 'vergabe.NRW' }],
    ausschreibungen: [{ ...a, tag: '2026-12-13' }, { ...e, tag: '2026-12-13', plattform: 'Vergabemarktplatz Westfalen' }] };
  const l = vg.vergabeImUmkreis(d, 8.55, 52.02, 20, 40, new Date('2026-12-13T12:00:00Z')).ausschreibungen.liste, z = vg.vergabeImUmkreis(d, 8.55, 52.02, 20, 40, new Date('2026-12-13T12:00:00Z'));
  assert.deepEqual(l.map((x) => [x.link, x.link_fuehrt_zu.split(';')[0], x.quelle]), [['https://www.vergabe-westfalen.de/VMPSatellite/notice/X1', 'Bekanntmachung', 'Vergabemarktplatz Westfalen (vergabe.NRW)'], ['https://www.vergabe-westfalen.de/', 'Startseite der Vergabeplattform', 'Vergabemarktplatz Westfalen (vergabe.NRW)']]);
  assert.equal(l[1].beabsichtigt, true); assert.deepEqual(z.quellen_zusatz, [{ name: 'vergabe.NRW' }]);
  const echt = JSON.parse((await import('node:fs')).readFileSync(new URL('../public/data/vergabe.json', import.meta.url), 'utf8'));
  assert.ok(echt.quellen_zusatz?.[0]?.lizenz === 'dl-de/zero-2-0' && echt.ausschreibungen.some((x) => x.herkunft === 'nrw'), 'vergabe.json enthält die NRW-Einträge mit Lizenz');
  for (const x of echt.ausschreibungen.filter((x) => x.herkunft === 'nrw')) assert.ok(vg.PLATTFORM_SEITE[x.plattform], x.plattform);
}

// Vergabe aus D1: Import (tools/vergabe/d1.mjs) in SQLite, Abfrage über lib/vergabedb.js liefert dasselbe wie die Datei; Zuschläge bleiben über das Fenster hinaus
{ const { DatabaseSync } = await import('node:sqlite'), { importSql } = await import('../tools/vergabe/d1.mjs'), vdb = await import('../lib/vergabedb.js'), vg = await import('../lib/vergabe.js');
  const fs = await import('node:fs'), echt = JSON.parse(fs.readFileSync(new URL('../public/data/vergabe.json', import.meta.url), 'utf8'));
  const sqlite = new DatabaseSync(':memory:'), geschrieben = () => sqlite.prepare('SELECT total_changes() AS n').get().n;
  const D1 = { prepare: (sql) => { const st = sqlite.prepare(sql); const mit = (a) => ({ all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) }); return { ...mit([]), bind: (...a) => mit(a) }; }, batch: async (l) => Promise.all(l.map((s) => s.all())) };
  const jetzt = new Date(Date.parse(echt.tage[echt.tage.length - 1] + 'T12:00:00Z') + 864e5);
  sqlite.exec(importSql(echt, jetzt)); const n1 = geschrieben();
  sqlite.exec(importSql(echt, jetzt)); assert.ok(geschrieben() - n1 <= 3, 'zweiter Import ohne Änderung schreibt nur meta, nicht ' + (geschrieben() - n1));
  const ctxDb = { env: { VERGABE_DB: D1 } }, ctxDatei = (await import('./hilfe.mjs')).ctx('/');
  for (const [lon, lat, km] of [[9.99, 53.55, 50], [7.4653, 51.5136, 30], [11.58, 48.14, 200], [13.4, 52.52, 10]]) {
    const a = vg.vergabeImUmkreis(await vdb.vergabeDaten(ctxDb, lon, lat, km, jetzt), lon, lat, km, 5000, jetzt), b = vg.vergabeImUmkreis(await vdb.vergabeDaten(ctxDatei, lon, lat, km, jetzt), lon, lat, km, 5000, jetzt);
    assert.equal(a.speicher, 'd1'); assert.equal(b.speicher, 'datei');
    assert.deepEqual(a.ausschreibungen.liste.map((x) => x.link + x.entfernung_km), b.ausschreibungen.liste.map((x) => x.link + x.entfernung_km), 'Ausschreibungen gleich bei ' + lat);
    assert.deepEqual([a.zuschlaege.anzahl, a.vorinformationen.anzahl, a.abdeckung, a.bundesweit, a.markt], [b.zuschlaege.anzahl, b.vorinformationen.anzahl, b.abdeckung, b.bundesweit, b.markt], 'Zahlen gleich bei ' + lat);
  }
  // Nächster Lauf: eine Ausschreibung fehlt in der Quelle, das Fenster rückt weiter; der alte Zuschlag bleibt mit seit abrufbar
  const weg = echt.ausschreibungen.find((x) => x.plz && echt.orte[x.plz] && x.frist && x.frist > jetzt.toISOString()), alt = echt.zuschlaege.find((x) => x.tag === echt.tage[0] && x.plz && echt.orte[x.plz]);
  const neu = { ...echt, tage: [...echt.tage.slice(1), '2099-01-01'].slice(0, -1), ausschreibungen: echt.ausschreibungen.filter((x) => x !== weg), zuschlaege: echt.zuschlaege.filter((x) => x.tag !== echt.tage[0]) };
  sqlite.exec(importSql(neu, jetzt));
  const [wl, wb] = echt.orte[weg.plz], r = vg.vergabeImUmkreis(await vdb.vergabeDaten(ctxDb, wl, wb, 10, jetzt), wl, wb, 10, 5000, jetzt);
  assert.ok(!r.ausschreibungen.liste.some((x) => x.titel === weg.titel && x.plz === weg.plz) || echt.ausschreibungen.filter((x) => x.titel === weg.titel).length > 1, 'aus der Quelle verschwundene Ausschreibung fehlt');
  const [zl, zb] = echt.orte[alt.plz], h = await vdb.vergabeDaten(ctxDb, zl, zb, 10, jetzt, echt.tage[0]), hz = vg.vergabeImUmkreis(h, zl, zb, 10, 5000, jetzt);
  assert.ok(h.zuschlaege.some((x) => x.id === alt.id), 'Zuschlag aus dem alten Fenster bleibt'); assert.equal(hz.zuschlaege.zeitraum.von, echt.tage[0]);
  assert.equal(vdb.seitPruefen('2026-02-30'), null); assert.equal(vdb.seitPruefen('2026-02-03'), '2026-02-03');
  // Ohne Bindung oder bei Fehler: Datei
  assert.equal((await vdb.vergabeDaten({ ...ctxDatei, env: { ...ctxDatei.env, VERGABE_DB: { prepare: () => { throw new Error('weg'); } } } }, 10, 51, 50, jetzt)).speicher, 'datei');
  console.log('vergabe d1 ok');
}

// v1/vergabe: Parameter seit und Felder speicher, zuschlaege.zeitraum (ohne Datenbank: Datei)
{ const vm = await import('../functions/api/v1/vergabe.js'), h = async (q) => { const r = await vm.onRequestGet(ctx('/api/v1/vergabe?lat=53.553&lon=9.9925&umkreis=50' + q)); return [r.status, await r.json()]; };
  const [s0, j0] = await h(''), [s1, j1] = await h('&seit=2099-01-01');
  assert.equal(s0, 200); assert.equal(j0.speicher, 'datei'); assert.ok(j0.zuschlaege.zeitraum.von && j0.zuschlaege.zeitraum.bis >= j0.zuschlaege.zeitraum.von);
  assert.equal(s1, 200); assert.equal(j1.zuschlaege.anzahl, 0); assert.equal((await h('&seit=2026-02-30'))[0], 400); assert.equal((await h('&seit=gestern'))[0], 400);
  console.log('vergabe seit ok'); }

// Solarpotenzial Hamburg: Gebäude, in dessen Grundriss der Punkt liegt; Abruf gestellt
{ const sm = await import('../functions/api/v1/solar.js'), urls = [];
  const geb = (x0, y0, p) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x0 + 0.0002, y0], [x0 + 0.0002, y0 + 0.0002], [x0, y0 + 0.0002], [x0, y0]]] }, properties: p });
  const holen = async (u) => { urls.push(u); return new Response(JSON.stringify({ type: 'FeatureCollection', features: [geb(9.9890, 53.5510, { address: 'Nachbar 1, Hamburg', eignung: 'Eignung 5 (bedingt geeignet)', power: 2 }), geb(9.98975, 53.55155, { address: ' Neuer Wall 42, Hamburg ', eignung: 'Eignung 2 (geeignet, hohe Einstrahlung)', power: 11.04, pvarea: 102.94, modulecount: 34, calcurl_pv: 'https://example.org/solar?building_id=1' })] }), { headers: { 'content-type': 'application/json' } }); };
  const h = async (q) => { const r = await sm.onRequestGet(ctx('/api/v1/solar?' + q), holen); return [r.status, await r.json()]; };
  const [s, j] = await h('lat=53.55165&lon=9.98985');
  assert.equal(s, 200); assert.equal(j.gefunden, true); assert.equal(j.anschrift, 'Neuer Wall 42, Hamburg'); assert.equal(j.eignungsklasse, 2); assert.equal(j.leistung_kwp, 11); assert.equal(j.module, 34); assert.equal(j.lizenz, 'dl-de/by-2-0');
  assert.ok(urls[0].startsWith('https://api.hamburg.de/datasets/v1/solarpotenzialanalyse/collections/gebaeude/items?') && urls[0].includes('bbox='));
  assert.equal((await h('lat=53.5530&lon=9.9950'))[1].gefunden, false);
  const [, m] = await h('lat=48.14&lon=11.58'); assert.equal(m.abgedeckt, false); assert.equal(urls.length, 2);
  assert.equal((await h('lat=x&lon=1'))[0], 400);
  console.log('solar ok'); }

// Wärmekataster und Wärmepumpenpotenzial Hamburg (Teil von v1/waerme); Abruf gestellt
{ const { hamburgWaermeExtra } = await import('../lib/waermehh.js');
  const fl = (p) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[9.95, 53.57], [9.96, 53.57], [9.96, 53.58], [9.95, 53.58], [9.95, 53.57]]] }, properties: p });
  const P = { nw_spez_geb_unsaniert: { anzahl_einheiten: 7, beheizte_wohnflaeche: 2051, spez_waermebedarf_unsaniert: 146 }, nw_spez_geb_saniert: { wohnflaeche: 2051, spez_waermebedarf_saniert: 93 },
    waermedichte_baubl_unsaniert: { baublocknr: '306002', waermedichte_im_baublock_unsanierte_geb: 111.5 }, waermedichte_baubl_saniert: { baublocknr: '306002', waermedichte_im_baublock_sanierte_geb: 75.5 },
    luftwaermepumpenpotenzial: { gebietskennung: 1261, potenzial_luftwaermepumpen: 56 } };
  const holen = async (u) => { const k = u.match(/collections\/(\w+)\/items/)[1]; if (k === 'erdwaermepumpenpotenzial') return new Response('x', { status: 503 }); return new Response(JSON.stringify({ features: P[k] ? [fl(P[k])] : [] })); };
  const e = await hamburgWaermeExtra(9.958, 53.5745, holen);
  assert.equal(e.waermebedarf.wohngebaeude.unsaniert, 146); assert.equal(e.waermebedarf.wohngebaeude.saniert, 93); assert.equal(e.waermebedarf.baublock.saniert, 75.5);
  assert.equal(e.waermepumpe.luft_prozent, 56); assert.equal(e.waermepumpe.erdwaerme_prozent, null); assert.deepEqual(e.ausgefallen, ['Wärmepumpenpotenzial']);
  assert.equal(e.quellen_hamburg.lizenz, 'dl-de/by-2-0');
  console.log('waerme hamburg ok'); }

// Gebäudeeignung Wärme Berlin (Teil von v1/waerme); Abruf gestellt
{ const { berlinGebaeudeWaerme } = await import('../lib/waermehh.js'), urls = [];
  const g = (x, y, p) => ({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: [[[[x, y], [x + 0.0002, y], [x + 0.0002, y + 0.0002], [x, y + 0.0002], [x, y]]]] }, properties: p });
  const holen = async (u) => { urls.push(u); return new Response(JSON.stringify({ type: 'FeatureCollection', features: [g(13.4198, 52.5400, { typ_ist: 'Wohngebäude - dezentrale Versorgung', typ_mod1: 'Wohngebäude - zentrale Versorgung', k2_w_l: 'K10 - Wohngebäude inkl. Mischnutzungen (nachrichtlich, ohne Beurteilung)', nwbz: 231065 }), g(13.4210, 52.5400, { typ_ist: 'Nichtwohngebäude', typ_mod1: 'Nichtwohngebäude', k2_w_l: 'K01 - beheizt', nwbz: 5000 })] })); };
  const w = await berlinGebaeudeWaerme(13.4199, 52.5401, holen), n = await berlinGebaeudeWaerme(13.4211, 52.5401, holen), l = await berlinGebaeudeWaerme(13.43, 52.55, holen);
  assert.equal(w.gefunden, true); assert.equal(w.eignung_heute, 'dezentrale Versorgung'); assert.equal(w.eignung_modernisiert, 'zentrale Versorgung'); assert.equal(w.waermerelevanz, null); assert.equal(w.nutzwaermebedarf_kwh_jahr, 231065);
  assert.equal(n.gebaeudeart, 'Nichtwohngebäude'); assert.equal(n.waermerelevanz, 'beheizt'); assert.equal(n.eignung_heute, null);
  assert.equal(l.gefunden, false); assert.equal(w.lizenz, 'dl-de/zero-2-0'); assert.ok(urls[0].includes('typeNames=gebaeudeeignung_waerme:a_waermeversorg_gebaeudedaten_2022') && urls[0].includes(',EPSG:4326'));
  console.log('waerme berlin ok'); }

// Regionalplan Bayern (RISBY): Auswertung der FeatureInfo und Abdeckung; Abruf gestellt
{ const rp = await import('../lib/regionalplan.js'), urls = [];
  const xml = '<?xml version="1.0"?><FeatureInfoResponse xmlns="http://www.esri.com/wms"><FIELDS OBJECTID="1" PROJEKTNR="0/110036/00/00" SIGNATUR="R15TRW" TEXT="CHA 36" SUCHNAME="Vorranggebiet für Windenergie - CHA 36 nordwestlich Obernried" Shape="Polygon"></FIELDS><FIELDS OBJECTID="2" PROJEKTNR="0/110005/00/00" SIGNATUR="R11NBL" TEXT="" SUCHNAME="Landschaftliches Vorbehaltsgebiet"></FIELDS><FIELDS OBJECTID="3" PROJEKTNR="0/110005/00/00" SIGNATUR="R11NBL" TEXT="" SUCHNAME="Landschaftliches Vorbehaltsgebiet"></FIELDS><FIELDS OBJECTID="4" PROJEKTNR="0/140416/00/00" SIGNATUR="R21NRG" TEXT="var" SUCHNAME="Regionaler Grünzug 3"></FIELDS><FIELDS OBJECTID="5" SIGNATUR="R99X" SUCHNAME="unbekannt"></FIELDS></FeatureInfoResponse>';
  const f = rp.festlegungenAusXml(xml);
  assert.deepEqual(f.map((x) => x.thema + '|' + x.festlegung + '|' + x.nummer + '|' + x.region), ['Windenergie|Vorranggebiet|CHA 36|11', 'Natur und Landschaft|Landschaftliches Vorbehaltsgebiet|null|11', 'Freiraum|Regionaler Grünzug|null|14']);
  assert.ok(/ausgeschlossen/.test(f[0].bedeutung) && /Gewicht/.test(f[1].bedeutung)); assert.throws(() => rp.festlegungenAusXml('<html>'));
  const r = await rp.regionalplanAm(ctx('/x'), 12.6605, 49.3275, async (u) => { urls.push(u); return new Response(xml); });
  assert.ok(r.abgedeckt && r.wind.vorranggebiet && !r.wind.vorbehaltsgebiet && r.anzahl === 3 && r.lizenz === 'CC BY 4.0' && urls[0].startsWith('https://risby.bayern.de/RisGate/servlet/Regionalplanung?') && urls[0].includes('R15TRW_XF') && urls[0].includes('INFO_FORMAT=text/xml'));
  { const h = await rp.regionalplanAm(ctx('/x'), 10.0, 53.55, async () => { throw new Error('kein Abruf'); });   // Hamburg: nur Windenergiegebiete aus der Datei, ohne Abruf
    assert.ok(h.abgedeckt && h.land === 'Hamburg' && h.lizenz === 'CC0 1.0' && Array.isArray(h.windgebiete.bauleitplanung)); }
  { const m = await rp.regionalplanAm(ctx('/x'), 13.154, 53.908, async () => { throw new Error('kein Abruf'); });   // Gebiet aus dem Datensatz (Mecklenburg-Vorpommern)
    assert.ok(m.wind.windenergiegebiet && m.festlegungen[0].thema === 'Windenergie' && /Eignung/.test(m.festlegungen[0].festlegung) && /nicht gemeldet/.test(m.hinweis)); }
  const wb = [['R', 'sh', 'Teilplan Wind', 'Planungsraum II', null, 'Vorranggebiet', '2020-12-31', 20.4, 'nein', [[[0, 0, 1000, 0, 1000, 1000, 0, 1000, 0, 0]]]], ['B', 'sh', 'FNP X', 'Nordfriesland', null, 'Flächennutzungsplan', null, 3, null, [[[5000, 5000, 6000, 5000, 6000, 6000, 5000, 5000]]]]];
  assert.deepEqual(rp.windImBlock(wb, 500, 500).map((e) => e.ebene + '|' + e.kategorie), ['Regionalplanung|Vorranggebiet']); assert.equal(rp.windImBlock(wb, 5500, 5500)[0].ebene, 'Bauleitplanung'); assert.equal(rp.windImBlock(wb, 3000, 3000).length, 0);
  const blk = [['Münster', 'April 2025', 22.1, [[[0, 0, 1000, 0, 1000, 1000, 0, 1000, 0, 0]]]], ['Detmold', 'April 2025', 5, [[[5000, 5000, 6000, 5000, 6000, 6000, 5000, 5000]]]]];
  const nw = rp.nwImBlock(blk, 500, 500);
  assert.equal(nw.length, 1); assert.equal(nw[0].region, 'Münster'); assert.equal(nw[0].festlegung, 'Windenergiebereich'); assert.equal(rp.nwImBlock(blk, 2000, 2000).length, 0);
  { // Landesdienste Baden-Württemberg, Sachsen, Saarland
    const gml = '<wfs:FeatureCollection xmlns:planAtlas-="x"><gml:featureMember><planAtlas-:pg_8141_gruenzug fid="1"><planAtlas-:oa_nr_t>Regionale Grünzüge</planAtlas-:oa_nr_t><planAtlas-:kategori_t>Vorranggebiet</planAtlas-:kategori_t><planAtlas-:bindung_t>Ziel</planAtlas-:bindung_t><planAtlas-:status_t>Verbindlicher Plan</planAtlas-:status_t><planAtlas-:erst_id_t>RV Heilbronn-Franken</planAtlas-:erst_id_t><planAtlas-:inkraft>2006-06-27</planAtlas-:inkraft><planAtlas-:nr>6</planAtlas-:nr></planAtlas-:pg_8141_gruenzug></gml:featureMember><gml:featureMember><planAtlas-:pg_8141_gruenzug fid="2"><planAtlas-:oa_nr_t>Regionale Grünzüge</planAtlas-:oa_nr_t><planAtlas-:kategori_t>Vorranggebiet</planAtlas-:kategori_t><planAtlas-:bindung_t>Ziel</planAtlas-:bindung_t><planAtlas-:status_t>Verbindlicher Plan</planAtlas-:status_t><planAtlas-:erst_id_t>RV Heilbronn-Franken</planAtlas-:erst_id_t><planAtlas-:inkraft>2006-06-27</planAtlas-:inkraft><planAtlas-:nr>6</planAtlas-:nr></planAtlas-:pg_8141_gruenzug></gml:featureMember><gml:featureMember><planAtlas-:pg_8174_windenergie fid="3"><planAtlas-:oa_nr_t>Standorte für regionalbedeutsame Windkraftanlagen</planAtlas-:oa_nr_t><planAtlas-:kategori_t>Vorbehaltsgebiet</planAtlas-:kategori_t><planAtlas-:bindung_t>Grundsatz</planAtlas-:bindung_t><planAtlas-:status_t>Plan im Verfahren</planAtlas-:status_t><planAtlas-:erst_id_t>RV Heilbronn-Franken</planAtlas-:erst_id_t></planAtlas-:pg_8174_windenergie></gml:featureMember></wfs:FeatureCollection>';
    const b = rp.bwAusGml(gml);
    assert.equal(b.length, 2); assert.equal(b[0].stand, 'in Kraft seit 27.06.2006'); assert.equal(b[0].bindung, 'Ziel der Raumordnung'); assert.ok(/ausgeschlossen/.test(b[0].bedeutung));
    assert.equal(b[1].planstatus, 'Plan im Verfahren'); assert.equal(b[1].bindung, 'Grundsatz der Raumordnung'); assert.throws(() => rp.bwAusGml('<ServiceExceptionReport/>'));
    const sn = rp.snAusJson(JSON.stringify({ type: 'FeatureCollection', features: [{ properties: { Inhalt: 'VRG Waldmehrung', Urheber: 'PV Region Chemnitz', Datenherkunft: 'Regionalplan, wirksam', Datum_der_Veröffentlichung: '23.01.2025', Art: 'ZielDerRaumordnung', Name: '26' } }, { properties: { Inhalt: '' } }] }), 'freiraum');
    assert.deepEqual(sn.map((x) => x.thema + '|' + x.festlegung + '|' + x.stand + '|' + x.bindung), ['Freiraum|Vorranggebiet Waldmehrung|veröffentlicht 23.01.2025|Ziel der Raumordnung']); assert.throws(() => rp.snAusJson('<?xml?>', 'freiraum'));
    const he = rp.heAusGml('<FeatureCollection><gml:featureMember><mittelhessen:siedlung_b xmlns:mittelhessen="x" gml:id="siedlung_b.437"><mittelhessen:gemeindena>Marburg</mittelhessen:gemeindena></mittelhessen:siedlung_b></gml:featureMember><gml:featureMember><mittelhessen:vorbehalt_ldw xmlns:mittelhessen="x" gml:id="vorbehalt_ldw.1"><mittelhessen:id2>1</mittelhessen:id2></mittelhessen:vorbehalt_ldw></gml:featureMember><gml:featureMember><mittelhessen:unbekannt xmlns:mittelhessen="x" gml:id="u.1"></mittelhessen:unbekannt></gml:featureMember></FeatureCollection>', 'Regionalplan Mittelhessen');
    assert.deepEqual(he.map((x) => x.thema + '|' + x.festlegung + '|' + x.bindung + '|' + x.region), ['Siedlung|Vorranggebiet Siedlung Bestand|Ziel der Raumordnung|Regionalplan Mittelhessen', 'Landwirtschaft|Vorbehaltsgebiet Landwirtschaft|Grundsatz der Raumordnung|Regionalplan Mittelhessen']); assert.throws(() => rp.heAusGml('<ServiceExceptionReport/>', 'x'));
    for (const [rb, [, , eb]] of Object.entries(rp.HE_REGIONEN)) { assert.match(rb, /^06[456]$/); for (const e of eb.split(',')) assert.ok(rp.HE_EBENEN[e], e); }
    assert.equal(rp.LANDESDIENSTE.he.teile.filter((t) => t.fuer('06534')).length, 1);
    const bb = rp.bbAusJson(JSON.stringify({ features: [{ layerName: '[G] 1.1 Vorbehaltsgebiete Siedlung', properties: { plan: 'x' } }, { layerName: 'Z 6.1 Vorranggebiet Freiraumverbund', properties: { verfstand: 'Satzungsbeschluss', genehmigun: 'genehmigt am 24. September 2024' } }, { layerName: '[Z] 2.2.1. Vorranggebiete Rohstoffgewinnung', properties: {} }, { layerName: 'Nr. VR Rohstoffgewinnungsgebiet', properties: {} }] }), 'Plan');
    assert.deepEqual(bb.map((x) => [x.thema, x.festlegung, x.bindung, x.nummer].join('|')), ['Siedlung|Vorbehaltsgebiet Siedlung|Grundsatz der Raumordnung|1.1', 'Freiraum|Vorranggebiet Freiraumverbund|Ziel der Raumordnung|6.1', 'Rohstoffe|Vorranggebiet Rohstoffgewinnung|Ziel der Raumordnung|2.2.1']);
    assert.equal(bb[1].planstatus, 'Satzungsbeschluss; genehmigt am 24. September 2024'); assert.equal(bb[0].planstatus, null); assert.throws(() => rp.bbAusJson('{}', 'x'));
    assert.ok(rp.LANDESDIENSTE.bb.teile.filter((x) => x.fuer('12060')).length === 1 && rp.LANDESDIENSTE.bb.teile.filter((x) => x.fuer('12052')).length === 0, 'Cottbus ohne Plan, Barnim mit einem');
    const sl = rp.slAusJson(JSON.stringify({ type: 'FeatureCollection', features: [{ layerName: 'VG_Windenergie-VE', properties: { GEB__NR: '19', ORTLICHKEIT: 'Schwarzerden' } }, { layerName: 'GVG_X', properties: {} }] }));
    assert.deepEqual(sl.map((x) => x.thema + '|' + x.nummer + '|' + x.bezeichnung), ['Windenergie|19|Schwarzerden']);
    const u2 = [], bw = await rp.regionalplanAm(ctx('/x'), 9.4067, 49.3004, async (u) => { u2.push(u); return new Response(gml); });
    assert.ok(bw.abgedeckt && bw.land === 'Baden-Württemberg' && !bw.nur_wind && bw.anzahl === 2 && bw.lizenz === 'dl-de/by-2-0' && bw.wind.festlegung_windenergie && u2[0].includes('pg_8141_gruenzug') && u2[0].includes('INFO_FORMAT=text/xml'));
    await assert.rejects(rp.regionalplanAm(ctx('/x'), 6.99, 49.24, async () => new Response('kaputt', { status: 500 })));
    const s2 = [], sa = await rp.regionalplanAm(ctx('/x'), 13.5517, 50.8142, async (u) => { s2.push(u); if (u.includes('wasser')) return new Response('x', { status: 503 }); return new Response('{"type":"FeatureCollection","features":[]}'); });
    assert.ok(sa.land === 'Sachsen' && sa.anzahl === 0 && sa.teilweise_ausgefallen && s2.length >= 5); }
  { // Thüringen aus der Datei
    const th = await rp.regionalplanAm(ctx('/x'), 11.792, 50.706, async () => { throw new Error('kein Abruf'); });
    assert.ok(th.abgedeckt && th.land === 'Thüringen' && !th.nur_wind && th.lizenz === 'CC BY 4.0' && th.wind.festlegung_windenergie);
    assert.deepEqual(th.festlegungen.map((x) => x.thema + '|' + x.nummer + '|' + x.bezeichnung + '|' + x.bindung), ['Windenergie|W-24|Schmieritz|Ziel der Raumordnung']);
    const blk = [['N', 'Rohstoffe', 'Vorbehaltsgebiet', 'K-1', 'X', [[[0, 0, 1000, 0, 1000, 1000, 0, 1000, 0, 0]]]]];
    assert.equal(rp.thImBlock(blk, 500, 500, { N: 'Regionalplan Nordthüringen (2012)' })[0].region, 'Regionalplan Nordthüringen (2012)'); assert.equal(rp.thImBlock(blk, 500, 500)[0].bindung, 'Grundsatz der Raumordnung'); assert.equal(rp.thImBlock(blk, 2000, 2000).length, 0); }
  console.log('regionalplan ok'); }
{ const zv = await import('../lib/zwangsversteigerung.js'), urls = [];
  assert.deepEqual(zv.plzAusPhoton({ features: [{ properties: { countrycode: 'DE', postcode: '20251', city: 'Hamburg' } }] }), { plz: '20251', ort: 'Hamburg' });
  assert.equal(zv.plzAusPhoton({ features: [{ properties: { countrycode: 'AT', postcode: '6020' } }] }), null); assert.equal(zv.plzAusPhoton({ features: [] }), null);
  const r = await zv.zwangsversteigerungAm(ctx('/x'), 9.979, 53.588, async (u) => { urls.push(u); return new Response(JSON.stringify({ features: [{ properties: { countrycode: 'DE', postcode: '20251' } }] })); });
  assert.ok(r.abgedeckt && r.plz === '20251' && r.verweise.zustaendiges_gericht.endsWith('ang=zvg&plzort=20251') && r.portal_auswahl.bundesland === 'hh' && urls[0].startsWith('https://photon.komoot.io/reverse?'));
  console.log('zwangsversteigerung ok'); }

// Solarkataster NRW (v1/solar): GML auswerten, Gebäude am Punkt summieren; Abruf gestellt
{ const sl = await import('../lib/solar.js'), urls = [];
  const ft = (box, p) => '<sk_potentiale_photovoltaik_dachflaechen_feature><gml:boundedBy><gml:Box srsName="EPSG:4326"><gml:coordinates>' + box + '</gml:coordinates></gml:Box></gml:boundedBy>' + Object.entries(p).map(([k, v]) => `<${k}>${v}</${k}>`).join('') + '</sk_potentiale_photovoltaik_dachflaechen_feature>';
  const gml = '<?xml version="1.0"?><msGMLOutput><sk_potentiale_photovoltaik_dachflaechen_layer>'
    + ft('6.773496,51.227679 6.773574,51.227731', { geb_id: 'G1', mod_id: 'M1', richtung: 331, himmel_kat: 'Nord', neigung: 34, dachtyp: 'geneigt', modarea: 12, kw: 0.87, str: 477, kwh_kwp: 548, radabs: 678, gradprz: 59, jahr: 2022, gem_gn: 'Düsseldorf' })
    + ft('6.773500,51.227600 6.773600,51.227670', { geb_id: 'G1', mod_id: 'M2', richtung: 151, himmel_kat: 'Süd', neigung: 34, dachtyp: 'geneigt', modarea: 60, kw: 6.1, str: 5200, kwh_kwp: 852 })
    + ft('6.773496,51.227679 6.773574,51.227731', { geb_id: 'G1', mod_id: 'M1', kw: 0.87, str: 477 })
    + ft('6.774000,51.228000 6.774100,51.228100', { geb_id: 'G2', mod_id: 'M9', kw: 20, str: 18000 }) + '</sk_potentiale_photovoltaik_dachflaechen_layer></msGMLOutput>';
  assert.equal(sl.nwFlaechen(gml).length, 4); assert.throws(() => sl.nwFlaechen('<html>'));
  const r = await sl.solarAm(ctx('/x'), 6.77353, 51.2277, async (u) => { urls.push(u); return new Response(gml); });
  assert.ok(r.gefunden && r.land === 'Nordrhein-Westfalen' && r.anzahl_dachflaechen === 2 && r.leistung_kwp === 7 && r.stromertrag_kwh_jahr === 5677 && r.modulflaeche_m2 === 72 && r.lizenz === 'dl-de/zero-2-0');
  assert.ok(r.dachflaeche_am_punkt.himmelsrichtung === 'Nord' && r.dachflaeche_am_punkt.ertrag_kwh_je_kwp === 548 && r.befliegung === '2022');
  assert.ok(urls.length === 1 && urls[0].startsWith('https://www.wms.nrw.de/umwelt/energieatlas?') && urls[0].includes('INFO_FORMAT=application/vnd.ogc.gml') && urls[0].includes('WIDTH=31'));
  assert.equal((await sl.solarAm(ctx('/x'), 6.80, 51.25, async () => new Response('<msGMLOutput></msGMLOutput>'))).gefunden, false);
  console.log('solar nrw ok'); }
