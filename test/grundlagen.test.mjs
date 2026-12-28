// node test/grundlagen.test.mjs  (npm test führt alle Dateien aus): Punkt, Kreis, Live-Dienste, Kennzeichnung, Gitter, Radar, Ortsauskunft
import assert from 'node:assert/strict';
import * as punkt from '../functions/api/v1/punkt.js';
import * as kreis from '../functions/api/v1/kreis/[ags].js';
import * as wetter from '../functions/api/live/wetter.js';
import * as pegel from '../functions/api/live/pegel.js';
import { ctx } from './hilfe.mjs';

let r = await punkt.onRequestGet(ctx('/api/v1/punkt?lat=53.5511&lon=9.9937')); let j = await r.json();
assert.equal(j.ags, '02000'); assert.equal(j.name, 'Hamburg'); assert.ok(j.module.length >= 20);
const miete = j.module.find((m) => m.module === 'miete'); assert.equal(miete.unit, '€ je m²'); assert.ok(miete.value > 5 && miete.value < 15);
console.log('punkt Hamburg ok:', j.module.length, 'Module, Miete', miete.value, '| Straftaten', j.module[0].value, j.module[0].unit);
r = await punkt.onRequestGet(ctx('/api/v1/punkt?lat=48.137&lon=11.575')); j = await r.json(); assert.equal(j.ags, '09162'); console.log('punkt München ok:', j.name);
r = await punkt.onRequestGet(ctx('/api/v1/punkt?lat=40&lon=2')); assert.equal(r.status, 400);
r = await punkt.onRequestGet(ctx('/api/v1/punkt')); assert.equal(r.status, 400);
r = await kreis.onRequestGet(ctx('/api/v1/kreis/11000', { ags: '11000' })); j = await r.json(); assert.equal(j.name, 'Berlin');
r = await kreis.onRequestGet(ctx('/api/v1/kreis/abc', { ags: 'abc' })); assert.equal(r.status, 400);
r = await kreis.onRequestGet(ctx('/api/v1/kreis/99999', { ags: '99999' })); assert.equal(r.status, 404);
console.log('kreis ok');

const realFetch = globalThis.fetch;
globalThis.fetch = async (u) => String(u).includes('brightsky')
  ? new Response(JSON.stringify({ weather: { temperature: 4.2, wind_speed_10: 14, precipitation_60: 0.3, condition: 'rain', timestamp: '2026-12-08T15:00:00+00:00' }, sources: [{ station_name: 'Hamburg-Fuhlsbüttel', distance: 8200 }] }))
  : new Response(JSON.stringify([{ longname: 'HAMBURG ST. PAULI', water: { longname: 'ELBE' }, latitude: 53.5456, longitude: 9.97, timeseries: [{ shortname: 'W', unit: 'cm', currentMeasurement: { value: 512, timestamp: '2026-12-08T16:00:00+01:00', stateMnwMhw: 'normal' } }] }, { longname: 'OHNE WERT', timeseries: [] }]));
r = await wetter.onRequestGet(ctx('/api/live/wetter?lat=53.55&lon=9.99')); j = await r.json(); assert.equal(j.temperatur, 4.2); assert.equal(j.zustand, 'Regen');
r = await pegel.onRequestGet(ctx('/api/live/pegel')); j = await r.json(); assert.equal(j.anzahl, 1); assert.equal(j.pegel[0].wert, 512);
globalThis.fetch = async () => { throw new Error('offline'); };
r = await wetter.onRequestGet(ctx('/api/live/wetter?lat=53.55&lon=9.99')); assert.equal(r.status, 502);
globalThis.fetch = realFetch;
console.log('live ok (mit Platzhaltern)');

// Kleine Fallzahlen und geschätzte Vergleichswerte sind gekennzeichnet
r = await kreis.onRequestGet(ctx('/api/v1/kreis/16061', { ags: '16061' })); j = await r.json();
const mitTrend = j.module.filter((m) => m.veraenderung_seit_2019_prozent != null);
assert.ok(mitTrend.length > 0 && mitTrend.every((m) => m.vergleich_2019_geschaetzt === true && m.hinweis_trend));
assert.ok(j.module.filter((m) => m.faelle != null).every((m) => (m.faelle < 20) === (m.kleine_fallzahl === true)));
r = await kreis.onRequestGet(ctx('/api/v1/kreis/02000', { ags: '02000' })); j = await r.json();
assert.ok(j.module.every((m) => !m.vergleich_2019_geschaetzt && !m.kleine_fallzahl));
// Kriminalität aus den Kreistabellen des BKA: Stichproben gegen das Original (PKS 2025 V1.1, PKS 2019 V1.0)
{ const { readFileSync } = await import('node:fs'); const kk = JSON.parse(readFileSync(new URL('../public/data/kreise.json', import.meta.url))), mm = JSON.parse(readFileSync(new URL('../public/data/ebenen.json', import.meta.url))), K = (a) => kk.find((x) => x.ags === a);
  assert.deepEqual(K('01001').v.gesamt, [8637, 5576, 8335]); assert.equal(K('01001').pop, 96326);
  assert.deepEqual(K('16063').v.gesamt, [7406, 4863, 7231], 'Wartburgkreis 2019 = Wartburgkreis + Eisenach'); assert.equal(K('16063').pop19, 165395);
  // Wohnen aus der Regionaltabelle des Zensus: Stichproben gegen das Original; Unfälle amtlich
  assert.equal(K('09162').v.miete[0], 12.89); assert.equal(K('08111').v.einkommen[0], 35035); assert.equal(mm.ebenen.find((e) => e.id === 'einkommen').bund, 30069); assert.equal(mm.ebenen.length, 33); assert.equal(mm.ebenen.filter((e) => e.gruppe === 'Lebensqualität').length, 7); assert.ok(K('07338').v.lq[0] > 50 && /Setzung/.test(mm.ebenen.find((e) => e.id === 'lq').hinweis)); assert.equal(K("06413").v.insolvenzen[0], 14.19); assert.equal(K("15003").v.insolvenzen[0], null); assert.ok(mm.ebenen.find((e) => e.id === 'einkommen').lizenz.includes('Quellenangabe')); assert.equal(K('11000').v.leerstand[0], 1.97); assert.equal(K('01001').v.fernwaerme[0], 92.982); assert.equal(mm.ebenen.find((e) => e.id === 'leerstand').bund, 4.33);
  // Unfälle mit Personenschaden 2025 amtlich je Kreis (Regionalstatistik 46241-01-04-4): Summe gleich Bundeszahl, Braunschweig gegen das Original
  assert.equal(kk.reduce((s, k) => s + k.v.unfall[0], 0), 297364); assert.equal(K('03101').v.unfall[0], 975);
  const un = mm.ebenen.find((e) => e.id === 'unfall'), us = mm.ebenen.find((e) => e.id === 'unfall_schwer');
  assert.ok(un.jahr === 2025 && un.kuerzel === 'Regionalstatistik' && /46241-01-04-4/.test(un.hinweis) && us.jahr === 2025 && /Niedersachsen/.test(us.hinweis));
  assert.ok(kk.every((k) => k.v.unfall_schwer[0] < k.v.unfall[0]), 'schwere Unfälle (Atlas) unter allen Unfällen (amtlich)');
  assert.deepEqual(mm.geschaetzt_2019, ['16061', '16064']); assert.equal(mm.pks.berichtsjahr, 2025); assert.ok(/V1\.1/.test(mm.pks.version) && !/pksR|INKAR/.test(mm.quelle));
  assert.ok(kk.every((k) => k.pop > 30000 && k.pop19 > 30000 && k.v.gesamt.every(Number.isInteger) && k.v.gesamt[1] <= k.v.gesamt[0]));
  const by = await (await kreis.onRequestGet(ctx('/api/v1/kreis/09472', { ags: '09472' }))).json(); assert.ok(by.module.every((m) => !m.vergleich_2019_geschaetzt)); }
console.log('kennzeichnung ok');

// Wetterwarnungen je Kreis (mit Platzhalter für Bright Sky)
const warnungen = await import('../functions/api/live/warnungen.js');
assert.equal(warnungen.kreisVonZelle(807338014), '07338'); assert.equal(warnungen.kreisVonZelle(702000106), '02000'); assert.equal(warnungen.kreisVonZelle(501000001), null);
globalThis.fetch = async () => new Response(JSON.stringify({ alerts: [
  { status: 'actual', severity: 'severe', event_de: 'GLATTEIS', headline_de: 'Amtliche UNWETTERWARNUNG vor GLATTEIS', onset: '2026-12-09T06:00:00+00:00', expires: '2026-12-09T13:00:00+00:00', warn_cell_ids: [807338014, 807338011, 702000106] },
  { status: 'actual', severity: 'minor', event_de: 'FROST', headline_de: 'Amtliche WARNUNG vor FROST', onset: '2026-12-09T00:00:00+00:00', expires: '2026-12-09T09:00:00+00:00', warn_cell_ids: [807338014] },
  { status: 'test', severity: 'extreme', event_de: 'TEST', warn_cell_ids: [811000000] },
] }));
r = await warnungen.onRequestGet(); j = await r.json();
assert.equal(j.anzahl_kreise, 2); assert.equal(j.kreise['07338'].stufe, 3); assert.equal(j.kreise['07338'].warnungen.length, 2); assert.equal(j.kreise['02000'].warnungen[0].ereignis, 'GLATTEIS'); assert.ok(!j.kreise['11000']);
// Rückfall: Bright Sky antwortet nicht, dann die CAP-Dateien des DWD (ZIP mit Deflate); Aufhebungen bleiben weg
{ const { deflateRawSync } = await import('node:zlib');
  const zip = (dateien) => { const teile = [], zentral = []; let off = 0;
    for (const [name, text] of dateien) { const n = Buffer.from(name), roh = Buffer.from(text), d = deflateRawSync(roh), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(roh.length, 22); h.writeUInt16LE(n.length, 26);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(roh.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
      teile.push(h, n, d); zentral.push(c, n); off += 30 + n.length + d.length; }
    const z = Buffer.concat(zentral), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(dateien.length, 8); e.writeUInt16LE(dateien.length, 10); e.writeUInt32LE(z.length, 12); e.writeUInt32LE(off, 16);
    return Buffer.concat([...teile, z, e]); };
  const cap = (typ, sev, zelle) => `<alert><status>Actual</status><msgType>${typ}</msgType><info><event>STURMBÖEN</event><severity>${sev}</severity><headline>Amtliche WARNUNG vor STURMBÖEN</headline><onset>2026-12-14T04:00:00+01:00</onset><expires>2026-12-14T10:00:00+01:00</expires><area><geocode><valueName>WARNCELLID</valueName><value>${zelle}</value></geocode></area></info></alert>`;
  const z = zip([['a.xml', cap('Alert', 'Moderate', 814521440)], ['b.xml', cap('Cancel', 'Severe', 809162000)], ['liesmich.txt', 'x']]);
  const rufe = []; r = await warnungen.onRequestGet({}, async (u) => { rufe.push(u); return /brightsky/.test(u) ? new Response('Bad Gateway', { status: 502 }) : new Response(z); }); j = await r.json();
  assert.ok(rufe.length === 2 && /opendata\.dwd\.de/.test(rufe[1]) && /CAP-Dateien/.test(j.quelle), 'Rückfall DWD');
  assert.ok(j.anzahl_kreise === 1 && j.kreise['14521'].stufe === 2 && j.kreise['14521'].warnungen[0].ereignis === 'STURMBÖEN' && !j.kreise['09162'], 'CAP gelesen, Aufhebung weggelassen'); }
globalThis.fetch = realFetch;
console.log('warnungen ok (mit Platzhalter)');

// Strommix (mit Platzhalter für SMARD): jüngste vollständige Viertelstunde, MWh je Viertelstunde mal vier
const strom = await import('../functions/api/live/strom.js');
assert.equal(strom.juengste([new Map([[1, 5], [2, 6], [3, null]]), new Map([[1, 1], [2, null], [3, null]]), null]), 1);
globalThis.fetch = async (u) => {
  u = String(u);
  if (u.includes('index_quarterhour')) return new Response(JSON.stringify({ timestamps: [100, 200] }));
  if (u.includes('_200.json')) return new Response(JSON.stringify({ series: [[201, null], [202, null]] }));
  if (u.includes('/1227/')) return new Response('', { status: 404 });
  const wert = u.includes('/410/') ? 13000 : u.includes('/4067/') ? 5000 : 500;
  return new Response(JSON.stringify({ series: [[101, wert], [102, u.includes('/410/') ? null : wert], [103, null]] }));
};
r = await strom.onRequestGet(); j = await r.json();
assert.equal(r.status, 200); assert.equal(j.zeit, new Date(101).toISOString()); assert.equal(j.netzlast_mw, 52000); assert.equal(j.traeger[0].name, 'Wind an Land'); assert.equal(j.traeger[0].mw, 20000);
assert.equal(j.traeger.length, 10); assert.deepEqual(j.fehlend, ['Sonstige Konventionelle']); assert.equal(j.erzeugung_mw, 20000 + 9 * 2000);
globalThis.fetch = realFetch;
console.log('strom ok (mit Platzhalter)');

// Luftqualität (mit Platzhalter für das Umweltbundesamt)
const luft = await import('../functions/api/live/luft.js');
assert.equal(luft.fenster(Date.UTC(2026, 11, 9, 5, 41)), 'date_from=2026-12-09&time_from=3&date_to=2026-12-09&time_to=6');
assert.equal(luft.fenster(Date.UTC(2026, 11, 8, 23, 10)), 'date_from=2026-12-08&time_from=21&date_to=2026-12-08&time_to=24');
assert.equal(luft.fenster(Date.UTC(2026, 11, 9, 0, 10)), 'date_from=2026-12-08&time_from=22&date_to=2026-12-09&time_to=1');
globalThis.fetch = async (u) => String(u).includes('/stations/')
  ? new Response(JSON.stringify({ data: { 784: ['784', 'DEHH008', 'Hamburg Sternschanze', 'Hamburg', '', '1984-03-01', null, '9.9679', '53.5641', '6', '1', '1', 'HH', 'Hamburg', 'städtisches Gebiet', 'städtisch', 'Hintergrund', 'Dänenweg', '', '20357'] } }))
  : new Response(JSON.stringify({ data: { 784: { '2026-12-09 03:00:00': ['2026-12-09 04:00:00', 0, 0, [5, 9, 0, '0.9']], '2026-12-09 04:00:00': ['2026-12-09 05:00:00', 1, 0, [9, 2, 0, '0.4'], [5, 28, 1, '1.895']] }, 999: { '2026-12-09 04:00:00': ['2026-12-09 05:00:00', 2, 1, [1, 30, 2, '2.1']] } } }));
r = await luft.onRequestGet(); j = await r.json();
assert.equal(j.anzahl, 1); assert.equal(j.stationen[0].id, 'DEHH008'); assert.equal(j.stationen[0].index, 1); assert.equal(j.stationen[0].klasse, 'gut'); assert.equal(j.stationen[0].werte.no2, 28); assert.equal(j.stationen[0].stunde_ab, '2026-12-09T03:00:00.000Z'); assert.equal(j.stationen[0].lon, 9.9679);
globalThis.fetch = realFetch;
console.log('luft ok (mit Platzhalter)');

// Hochwasserlage (mit Platzhalter für das Hochwasserportal)
const hochwasser = await import('../functions/api/live/hochwasser.js');
globalThis.fetch = async () => new Response(JSON.stringify({ updated: '2026-12-09T06:52:47+01:00', features: [
  { id: 'BB_503050', geometry: { type: 'Point', coordinates: [11.7594, 52.9855] }, properties: { name: 'Wittenberge', water: 'Elbe', timestamp: '2026-12-09 06:30:00', lhpClass: 2, stateId: 'DE-BB', stationLink: 'https://example.test/p' } },
  { id: 'X_1', geometry: { type: 'Point', coordinates: [10, 50] }, properties: { name: 'Ohne Daten', lhpClass: -1 } },
] }));
r = await hochwasser.onRequestGet(); j = await r.json();
assert.equal(j.anzahl, 1); assert.equal(j.ohne_daten, 1); assert.equal(j.pegel[0].klasse, 2); assert.equal(j.pegel[0].klassenname, 'mittleres Hochwasser'); assert.equal(j.pegel[0].land, 'BB'); assert.equal(j.pegel[0].lat, 52.9855);
globalThis.fetch = realFetch;
console.log('hochwasser ok (mit Platzhalter)');

// Zensus-Gitter: Projektion gegen das Rechenbeispiel der EPSG (Guidance Note 7-2) und echte Zellen
const { laea } = await import('../lib/gitter.js');
const gitter = await import('../functions/api/v1/gitter.js');
let [gx, gy] = laea(5, 50); assert.ok(Math.abs(gx - 3962799.45) < 0.01 && Math.abs(gy - 2999718.85) < 0.01, 'LAEA ' + gx + ' ' + gy);
[gx, gy] = laea(10, 52); assert.ok(Math.abs(gx - 4321000) < 1e-6 && Math.abs(gy - 3210000) < 1e-6);
r = await gitter.onRequestGet(ctx('/api/v1/gitter?lat=52.5219&lon=13.4132')); j = await r.json();
assert.match(j.zelle.id, /^CRS3035RES1000mN\d{7}E\d{7}$/); assert.ok(j.werte.einwohner.wert > 3000, 'Berlin Mitte dicht besiedelt'); assert.ok(j.werte.miete.wert > 5 && j.werte.miete.wert < 25); assert.ok(j.lizenz.includes('dl-de/by-2-0')); assert.ok(j.stand.includes('2022'));
const berlin = j;
r = await gitter.onRequestGet(ctx('/api/v1/gitter?lat=54.2&lon=7.6')); j = await r.json(); assert.equal(j.werte.einwohner.wert, null); // Nordsee
r = await gitter.onRequestGet(ctx('/api/v1/gitter?lat=1&lon=1')); assert.equal(r.status, 400);
{ // 100-m-Gitter: Zelle liegt in der 1-km-Zelle, Werte gegen die Originaldatei geprüft (tools/gitter/build100.py)
  const z = berlin.zelle_100m; assert.ok(z && !z.fehler, '100-m-Block fehlt'); assert.match(z.zelle.id, /^CRS3035RES100mN\d+E\d+$/); assert.ok(z.quelle && z.stand && z.lizenz);
  const { zelle100 } = await import('../lib/gitter.js'), { readFileSync: lies, existsSync: da } = await import('node:fs');
  const m100 = JSON.parse(lies(new URL('../public/data/gitter100/meta.json', import.meta.url)));
  const { datei } = await import('../lib/dateien.js'), lade = async (p) => { const r = await datei(ctx('/api/v1/gitter'), p); return r.ok ? r.arrayBuffer() : null; };
  // Zelle CRS3035RES100mN2704400E4340800 der Originaldatei: Leerstand „–“ (genau null)
  const inv = (x, y) => { let lo = [5, 47], hi = [16, 56]; const { laea: L } = { laea }; let lon = 10, lat = 51; for (let i = 0; i < 60; i++) { const [px, py] = L(lon, lat); lon += (x - px) / 70000; lat += (y - py) / 111000; } return [lon, lat]; };
  const [lo1, la1] = inv(4340850, 2704450), a = await zelle100(m100, lo1, la1, lade);
  assert.equal(a.zelle.id, 'CRS3035RES100mN2704400E4340800'); assert.equal(a.in_den_daten, true); assert.equal(a.werte.leerstand.wert, 0);
  const nordsee = await zelle100(m100, 7.6, 54.2, lade); assert.equal(nordsee.in_den_daten, false); assert.ok(nordsee.hinweis_zelle);
  assert.equal(m100.zellen, 3128834);
  console.log('gitter100 ok:', z.zelle.id, z.in_den_daten ? 'Einwohner ' + z.werte.einwohner.wert : 'nichts veröffentlicht');
}
r = await punkt.onRequestGet(ctx('/api/v1/punkt?lat=52.5219&lon=13.4132')); j = await r.json(); assert.equal(j.gitter_1km.zelle.id, berlin.zelle.id);
console.log('gitter ok:', berlin.zelle.id, 'Einwohner', berlin.werte.einwohner.wert, 'Miete', berlin.werte.miete.wert);

// Regenradar (mit Platzhalter für Bright Sky)
const radar = await import('../functions/api/live/radar.js');
const rz = (t, s, v) => ({ timestamp: t, source: 'RADARCOMP::RV::' + s, precipitation_5: v });
const { deflateSync } = await import('node:zlib'); const z16 = (v) => deflateSync(Buffer.from(new Uint16Array([v]).buffer)).toString('base64');
globalThis.fetch = async (u) => new Response(JSON.stringify({ radar: String(u).includes('distance=0')
  ? [rz('2026-12-09T07:20:00+00:00', '2026-12-09T07:20:00+00:00', z16(25)), rz('2026-12-09T07:25:00+00:00', '2026-12-09T07:20:00+00:00', z16(0))]
  : [rz('2026-12-09T07:15:00+00:00', '2026-12-09T07:15:00+00:00', 'ALT'), rz('2026-12-09T07:20:00+00:00', '2026-12-09T07:20:00+00:00', 'NEU'), rz('2026-12-09T07:25:00+00:00', '2026-12-09T07:20:00+00:00', 'PROGNOSE')] }));
r = await radar.onRequestGet(ctx('/api/live/radar')); j = await r.json(); assert.equal(j.daten, 'NEU'); assert.equal(j.zeit, '2026-12-09T07:20:00+00:00'); assert.equal(j.lizenz, 'CC BY 4.0');
r = await radar.onRequestGet(ctx('/api/live/radar?lat=52.52&lon=13.41')); j = await r.json(); assert.equal(j.reihe[0].mm_je_stunde, 3); assert.equal(j.reihe[0].art, 'Messung'); assert.equal(j.reihe[1].art, 'Vorhersage');
r = await radar.onRequestGet(ctx('/api/live/radar?lat=1&lon=1')); assert.equal(r.status, 400);
globalThis.fetch = realFetch;
console.log('radar ok (mit Platzhalter)');

// Ortsauskunft: bündelt die anderen Schnittstellen (Live-Dienste hier nicht erreichbar gestellt)
const ort = await import('../functions/api/v1/ort.js');
globalThis.fetch = async () => { throw new Error('offline'); };
r = await ort.onRequestGet(ctx('/api/v1/ort?lat=52.5219&lon=13.4132')); j = await r.json();
assert.equal(j.kreis.ags, '11000'); assert.equal(j.kreis.name, 'Berlin'); assert.ok(j.nachbarschaft_1km.werte.einwohner.wert > 3000); assert.ok(j.kreiswerte.module.length >= 20);
for (const k of ['wetter', 'warnungen', 'niederschlag', 'luft', 'hochwasser']) assert.ok(j.jetzt[k].fehler, k + ' meldet Ausfall statt eines Werts');
assert.equal(j.starkregen.lizenz, 'dl-de/by-2-0'); assert.ok(!('score' in j) && !('note' in j));
globalThis.fetch = async (u) => { u = String(u);
  if (u.includes('hochwasserzentralen')) return new Response(JSON.stringify({ updated: 'x', features: [{ id: 'A', geometry: { coordinates: [13.4, 52.5] }, properties: { name: 'Nah', water: 'Spree', lhpClass: 1, stateId: 'DE-BE' } }, { id: 'B', geometry: { coordinates: [9, 48] }, properties: { name: 'Fern', lhpClass: 0 } }] }));
  throw new Error('offline'); };
r = await ort.onRequestGet(ctx('/api/v1/ort?lat=52.5219&lon=13.4132')); j = await r.json();
assert.equal(j.jetzt.hochwasser.pegel, 'Nah'); assert.ok(j.jetzt.hochwasser.entfernung_km < 5); assert.equal(j.jetzt.hochwasser.lizenz, 'CC BY 4.0');
r = await ort.onRequestGet(ctx('/api/v1/ort?lat=1&lon=1')); assert.equal(r.status, 400);
globalThis.fetch = realFetch;
console.log('ort ok');

// Prüfschritt Abdeckung: jedes Thema eines Blickwinkels ist ein geprüftes Thema, jedes Land hat zwei Orte, die Bewertung ordnet richtig ein
{
  const A = await import('../tools/pruefung/abdeckung.mjs'), ids = new Set(A.THEMEN.map((t) => t[0]));
  for (const b of A.BLICKWINKEL) for (const t of b[3]) assert.ok(ids.has(t), 'Blickwinkel ' + b[0] + ' nennt unbekanntes Thema ' + t);
  const je = {}; for (const o of A.ORTE) je[o[1]] = (je[o[1]] || 0) + 1;
  assert.equal(Object.keys(je).length, 16); assert.ok(Object.values(je).every((n) => n === 2));
  const brw = A.THEMEN.find((t) => t[0] === 'bodenrichtwert')[4];
  assert.deepEqual(brw({ abgedeckt: false, grund: 'x' }), ['fehlt', 'x']);
  assert.equal(brw({ abgedeckt: false, nur_nicht_kommerziell: [{}] })[0], 'nk');
  assert.equal(brw({ abgedeckt: true, werte: [] })[0], 'leer');
  const e = A.ORTE.flatMap((o) => A.THEMEN.map((t) => ({ land: o[1], ort: o[2], thema: t[0], status: t[0] === 'baeume' && o[1] !== 'HH' ? 'fehlt' : 'ja', text: '' })));
  assert.match(A.tabelle(e), /\| Straßenbäume \| – \| ✓ \|/);
  const ew = Object.fromEntries(A.ORTE.map((o) => [o[1], 1e6]));
  assert.match(A.blickwinkel(e, ew), /\| 1 \| Straßenbäume \| 30 von 32 \| SH, NI.* \| 15,0 \| Mieter und Umziehende \| 15 \|/);
  assert.ok(A.einwohnerJeLand().NW > 17e6);
  console.log('abdeckung ok');
}

// Suche: Thema und Ort aus der Frage, keine Verwechslung mit Straßen- und Ortsnamen; Schnittstelle v1/suche mit und ohne Sprachmodell
{
  const S = await import('../public/app/suche.js'), f = await import('../functions/api/v1/suche.js');
  const v = (q) => { const x = S.verstehen(q); return [x.thema && x.thema.id, x.ort]; };
  assert.deepEqual(v('Schulen in Leipzig'), ['schulen', 'Leipzig']);
  assert.deepEqual(v('Wie viele Schüler pro Klasse in Bremen'), ['schulen', 'Bremen']);
  assert.deepEqual(v('Wie laut ist es in der Kastanienallee Berlin?'), ['laerm', 'Kastanienallee Berlin']);
  assert.deepEqual(v('Ausschreibungen Tiefbau Hannover'), ['auftraege', 'Hannover']);
  assert.deepEqual(v('Kita in der Nähe Potsdam'), ['nahversorgung', 'Potsdam']);
  for (const q of ['Marienplatz 1 München', 'Bahnhofstraße 5 Lauterbach', 'Lautertal', 'Busbahnhof Kiel', 'Bodensee']) assert.equal(v(q)[0], null, q);
  assert.ok(S.themenZu('Bod').some((t) => t.id === 'bodenrichtwert'));
  for (const t of S.THEMEN) { assert.equal(S.verstehen(t.beispiel).thema.id, t.id, 'Beispiel ' + t.beispiel); assert.ok(S.verstehen(t.beispiel).ort, 'Ort im Beispiel ' + t.beispiel); }
  let r = await f.onRequestGet(ctx('/api/v1/suche?q=' + encodeURIComponent('Schulen in Leipzig'))), j = await r.json();
  assert.equal(j.thema.id, 'schulen'); assert.equal(j.ort, 'Leipzig'); assert.equal(j.verstanden_durch, 'regeln'); assert.equal(j.sprachmodell.eingerichtet, false);
  assert.equal((await f.onRequestGet(ctx('/api/v1/suche?q=a'))).status, 400);
  const c = ctx('/api/v1/suche?q=' + encodeURIComponent('wo kann mein kind lernen in kiel')); c.env.AI = { run: async () => ({ response: 'Antwort: {"thema":"schulen","ort":"Kiel"}' }) };
  j = await (await f.onRequestGet(c)).json(); assert.equal(j.thema.id, 'schulen'); assert.equal(j.ort, 'Kiel'); assert.equal(j.verstanden_durch, 'sprachmodell');
  const c2 = ctx('/api/v1/suche?q=' + encodeURIComponent('wo kann mein kind lernen in kiel')); c2.env.AI = { run: async () => ({ response: '{"thema":"erfunden","ort":"Paris"}' }) };
  j = await (await f.onRequestGet(c2)).json(); assert.equal(j.thema, null); assert.notEqual(j.ort, 'Paris');
  { const c3 = ctx('/api/v1/suche?q=' + encodeURIComponent('wo kann mein kind lernen in kiel')); c3.env.AI = { run: async () => ({ response: { thema: 'schulen', ort: 'Kiel' } }) };
    const j3 = await (await f.onRequestGet(c3)).json(); assert.ok(j3.thema.id === 'schulen' && j3.ort === 'Kiel' && j3.sprachmodell.ergebnis === 'zugeordnet', 'Antwort als Objekt');
    const c4 = ctx('/api/v1/suche?q=' + encodeURIComponent('wo kann mein kind lernen in kiel')); c4.env.AI = { run: async () => { throw new Error('weg'); } };
    assert.equal((await (await f.onRequestGet(c4)).json()).sprachmodell.ergebnis, 'nicht erreichbar'); }
  console.log('suche ok');
}

// Schulen: Umkreis aus OpenStreetMap, Kreis aus der Regionalstatistik, Land aus der KMK
{
  const f = await import('../functions/api/v1/schulen.js');
  let r = await f.onRequestGet(ctx('/api/v1/schulen?lat=51.3397&lon=12.3731')), j = await r.json();
  assert.equal(r.status, 200); assert.ok(j.in_der_naehe.anzahl > 5); assert.ok(j.in_der_naehe.schulen.every((x) => x.entfernung_m <= 2000));
  assert.equal(j.kreis.ags, '14713'); assert.ok(j.kreis.schueler_insgesamt > 30000); assert.ok(j.kreis.arten.find((a) => a.id === 'grundschulen').schulen > 50);
  assert.ok(j.kreis.abschluesse.anteil_ohne_abschluss_prozent > 0 && j.kreis.abschluesse.anteil_ohne_abschluss_prozent < 30);
  assert.equal(j.land.land, 'Sachsen'); assert.ok(j.land.schueler_je_klasse.grundschulen > 15 && j.land.schueler_je_klasse.grundschulen < 30);
  assert.ok(j.land.schueler_je_lehrkraft.allgemeinbildend > 8); assert.ok(j.land.deutschland.schueler_je_klasse.grundschulen > 15);
  assert.equal(j.kreis.lizenz, 'dl-de/by-2-0'); assert.match(j.land.quelle, /Kultusministerkonferenz/);
  assert.equal(j.amtlich, undefined, 'Sachsen: kein amtliches Verzeichnis eingebunden');
  j = await (await f.onRequestGet(ctx('/api/v1/schulen?lat=51.25&lon=6.8'))).json(); const A = j.amtlich;
  assert.ok(A.anzahl >= 10 && A.lizenz === 'dl-de/by-2-0' && A.schulen.every((x, i, l) => x.entfernung_m <= 2000 && (!i || l[i - 1].entfernung_m <= x.entfernung_m)) && A.je_schulform.Grundschule >= 5 && A.schulen.every((x) => !('telefon' in x) && !('email' in x)), 'Düsseldorf: amtliche Schulen');
  j = await (await f.onRequestGet(ctx('/api/v1/schulen?lat=52.52&lon=13.405'))).json(); assert.ok(j.amtlich.anzahl >= 20 && j.amtlich.lizenz === 'dl-de/zero-2-0' && j.amtlich.schulen.some((x) => x.traeger === 'privat') && j.amtlich.schulen.every((x) => /Berlin/.test(x.anschrift)), 'Berlin-Mitte: amtliche Schulen');
  j = await (await f.onRequestGet(ctx('/api/v1/schulen?kreis=09162'))).json(); assert.equal(j.in_der_naehe, undefined); assert.equal(j.land.schueler_je_klasse.gymnasien_sek1, null);
  assert.equal((await f.onRequestGet(ctx('/api/v1/schulen?kreis=123'))).status, 400);
  assert.equal((await f.onRequestGet(ctx('/api/v1/schulen?kreis=99999'))).status, 404);
  console.log('schulen ok');
}

// DWD: Waldbrand-Gefahrenindex und Graslandfeuerindex an der nächsten Station
{ const wb = await import('../lib/waldbrand.js');
  const st = wb.stationenAusText('Stationsindex;Hoehe;Breite;Laenge;Name;Bundesland\n3987;81;52.3813;13.0622;Potsdam;Brandenburg\n433;48;52.4675;13.4021;Berlin-Tempelhof;Berlin\n');
  assert.equal(st.length, 2); assert.equal(st[0].name, 'Potsdam');
  const v = wb.vorhersageAusCsv('StationsID;Termin;wbi_0;wbi_1;wbi_2;wbi_3;wbi_4;wbi_5;wbi_6\n3987;20261213;1;1;1;1;1;1;1\n3987;20261214;2;3;4;5;-999;1;1\n', 'wbi');
  assert.equal(v.berechnet, '2026-12-14'); assert.deepEqual(v.tage.map((t) => t.stufe), [2, 3, 4, 5, 1, 1]); assert.equal(v.tage[2].text, 'hohe Gefahr');
  const gz = async (t) => new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(), urls = [];
  const holen = async (u) => { urls.push(u); if (u.endsWith('stations_list.txt')) return new Response(new TextEncoder().encode('Stationsindex;Hoehe;Breite;Laenge;Name;Bundesland\n3987;81;52.3813;13.0622;Potsdam;Brandenburg\n'));
    return u.includes('3987_') ? new Response(await gz(u.includes('woodland') ? 'StationsID;Termin;wbi_0;wbi_1\n3987;20261214;3;4\n' : 'StationsID;Termin;glfi_0\n3987;20261214;2\n')) : new Response('', { status: 404 }); };
  const m = await import('../functions/api/live/waldbrand.js'), r = await m.onRequestGet(ctx('/api/live/waldbrand?lat=52.40&lon=13.10'), holen), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.waldbrand.station.name, 'Potsdam'); assert.equal(j.waldbrand.tage[1].stufe, 4); assert.equal(j.grasland.tage[0].stufe, 2); assert.equal(j.lizenz, 'CC BY 4.0');
  assert.equal((await m.onRequestGet(ctx('/api/live/waldbrand?lat=52.40&lon=13.10'), async () => new Response('', { status: 500 }))).status, 502); }

// DWD: Warnungen am Punkt (Gemeinde) und Biowetter
{ const { warnungenAmPunkt } = await import('../functions/api/live/warnungen.js'), { biowetterAus } = await import('../functions/api/live/gesundheit.js');
  const w = warnungenAmPunkt([{ properties: { NAME: 'Gemeinde X', EVENT: 'FROST', SEVERITY: 'Minor', HEADLINE: 'Amtliche WARNUNG vor FROST', ONSET: '2026-12-14T18:00:00Z', EXPIRES: '2026-12-15T08:00:00Z' } },
    { properties: { NAME: 'Gemeinde X', EVENT: 'SCHNEEFALL', SEVERITY: 'Moderate', HEADLINE: 'Amtliche WARNUNG vor SCHNEEFALL', ONSET: '2026-12-13T08:00:00Z', EXPIRES: '2026-12-15T08:00:00Z', DESCRIPTION: 'Es schneit.' } },
    { properties: { NAME: 'Gemeinde X', EVENT: 'SCHNEEFALL', SEVERITY: 'Moderate', ONSET: '2026-12-13T08:00:00Z', EXPIRES: '2026-12-15T08:00:00Z' } }, { properties: { EVENT: 'TEST', SEVERITY: 'Unknown' } }]);
  assert.deepEqual(w.map((x) => x.ereignis + x.stufe), ['SCHNEEFALL2', 'FROST1']); assert.equal(w[0].beschreibung, 'Es schneit.');
  const f = (d, t, n, v) => ({ properties: { FORECAST_DATE: d + 'T00:00:00Z', FORECAST_TIME: t, PARAMETER_NAME: n, PARAMETER_VALUE: v, GEN: 'Schwaben, Oberbayern' } });
  const b = biowetterAus([f('2026-12-13', 0, 'Asthma', 'hohe Gefährdung'), f('2026-12-14', 12, 'Asthma', 'kein Einfluss'), f('2026-12-14', 0, 'Asthma', 'geringe Gefährdung'), f('2026-12-14', 0, 'rheumatische Beschwerden (degenerativ)', 'hohe Gefährdung')], '2026-12-14');
  assert.equal(b.gebiet, 'Schwaben, Oberbayern'); assert.deepEqual(b.vorhersage.map((v) => v.tageszeit + v.gefaehrdung.length), ['vormittags2', 'nachmittags0']);
  assert.equal(b.vorhersage[0].gefaehrdung[0].stufe, 'hohe Gefährdung'); assert.equal(biowetterAus([]), null);
  const wm = await import('../functions/api/live/warnungen.js'), urls = [];
  const r = await wm.onRequestGet(ctx('/api/live/warnungen?lat=47.73&lon=12.07'), async (u) => { urls.push(u); return new Response(JSON.stringify({ features: [] })); });
  const j = await r.json(); assert.ok(r.status === 200 && j.anzahl === 0 && j.gilt_fuer.includes('Gemeinde') && urls[0].includes('Warnungen_Gemeinden') && urls[0].includes(encodeURIComponent('POINT(47.7300 12.0700)')));
  assert.equal((await wm.onRequestGet(ctx('/api/live/warnungen?lat=40&lon=12'), async () => new Response('{}'))).status, 400);
  console.log('dwd punkt ok'); }

// Kopfleiste: alle Seiten tragen dieselben Reiter (geschrieben von tools/seiten/kopf.py)
{
  const fs = await import('node:fs');
  const pub = new URL('../public/', import.meta.url);
  const reiter = (s) => [...s.matchAll(/<nav(?: class="meta")?>(.*?)<\/nav>/g)].map((m) => [...m[1].matchAll(/href="([^"]+)"/g)].map((h) => h[1]).join(' '));
  let soll = null;
  for (const f of fs.readdirSync(pub).filter((f) => f.endsWith('.html') && !['bericht.html', 'mitnehmen.html'].includes(f) && !/^google[0-9a-f]+\.html$/.test(f))) {
    const navs = reiter(fs.readFileSync(new URL(f, pub), 'utf8'));
    assert.ok(navs.length >= 1, f + ': keine Kopfleiste');
    for (const n of navs) { soll ??= n; assert.equal(n, soll, f + ': Reiter weichen ab, python3 tools/seiten/kopf.py laufen lassen'); }
  }
  console.log('Kopfleiste einheitlich ok:', soll.split(' ').length, 'Reiter');
}
// Antwortzeile je Suchthema (public/app/antwort.js): jedes Thema der Suche hat eine, und sie beantwortet die gefragte Größe
{ const { ANTWORT } = await import('../public/app/antwort.js'), { THEMEN } = await import('../public/app/suche.js');
  for (const t of THEMEN) assert.ok(ANTWORT[t.id] && (ANTWORT[t.id].url || ANTWORT[t.id].ort), 'Antwortzeile fehlt für ' + t.id);
  const pt = { lat: 50.9375, lon: 6.9603 };
  assert.ok(ANTWORT.gemeinde.url(pt, 'Hebesatz Gewerbesteuer Köln').includes('v1/gemeinde'));
  const g = ANTWORT.gemeinde.lies({ gefunden: true, name: 'Köln', werte: { hebesatz_gewerbesteuer: { name: 'Hebesatz Gewerbesteuer', wert: 475, zeit: '2023' }, einwohner: { name: 'Einwohner', wert: 1, zeit: 'x' } } }, 'Hebesatz Gewerbesteuer Köln');
  assert.ok(/475 %/.test(g.t) && !/Einwohner/.test(g.t), 'nur der gefragte Hebesatz');
  const i = ANTWORT.internet.lies({ in_den_daten: true, werte: { hh_1000: { wert: 100 }, hh_glasfaser_1000: { wert: 0 } } }, 'Glasfaser in Erfurt');
  assert.ok(/^Glasfaser bis ins Haus: <b>0 %/.test(i.t), 'Glasfaser, nicht Gigabit');
  assert.ok(ANTWORT.auftraege.url(pt, 'Ausschreibungen Tiefbau Hannover').includes('gewerk=tiefbau'));
  assert.ok(ANTWORT.nahversorgung.lies({ arten: [{ id: 'kita', name: 'Kita', gesucht_bis_m: 2000, anzahl_im_umkreis: 3, naechste: [{ name: 'Kita Sonne', entfernung_m: 432 }] }] }, 'Kita in der Nähe Potsdam').t.startsWith('Nächste Kita: <b>Kita Sonne</b>, 430 m'));
  assert.ok(ANTWORT.baugrund.url(pt, 'Grundwasser Hamburg').includes('v1/grundwasser') && ANTWORT.baugrund.url(pt, 'Altlasten Hannover').includes('v1/altlasten'));
  assert.ok(ANTWORT.planung.lies({ abgedeckt: false }, 'Bebauungsplan X').leer, 'Fehlanzeige statt Lücke');
  console.log('antwortzeilen ok:', THEMEN.length);
}
{ const { ANTWORT } = await import('../public/app/antwort.js');
  const m = ANTWORT.miete.lies({ werte: { miete: { wert: 10.45 } }, zelle_100m: { in_den_daten: false, werte: {} } }, 'Miete in Hamburg-Altona');
  assert.ok(/10,5 € je m²<\/b> in der 1-km-Zelle/.test(m.t) && !/0,0/.test(m.t), 'leere 100-m-Zelle ergibt keine 0,0 €');
}
{ const { verstehen } = await import('../public/app/suche.js'), { ANTWORT } = await import('../public/app/antwort.js');
  const v = verstehen('Wie weit zum Hausarzt in Garz');
  assert.ok(v.thema.id === 'fahrzeiten' && v.ort === 'Garz', 'Frage nach der Fahrzeit');
  assert.equal(verstehen('Hausarzt in Prenzlau').thema.id, 'nahversorgung'); assert.equal(verstehen('Weiterstadt Lärm').ort, 'Weiterstadt');
  const d = { gefunden: true, gemeinde: 'Garz/Rügen', werte: [{ id: 'hausarzt', ziel: 'Hausarztpraxis', minuten: 6.2, kreis_minuten: 4.2, deutschland_minuten: 3.1 }, { id: 'notaufnahme', ziel: 'Notaufnahme (zentrale Notaufnahme oder Notfallambulanz)', minuten: 21.4, kreis_minuten: 16, deutschland_minuten: 11.1 }] };
  const t = ANTWORT.fahrzeiten.lies(d, 'Wie weit zum Hausarzt in Garz').t;
  assert.ok(/Hausarztpraxis: <b>6,2 Min\.<\/b>/.test(t) && !/Notaufnahme/.test(t), 'nur der gefragte Weg: ' + t);
  assert.ok(/Notaufnahme: <b>21,4 Min\.<\/b>/.test(ANTWORT.fahrzeiten.lies(d, 'Notaufnahme Garz').t));
}
// Versionsanzeige: /api/version liefert die Version aus lib/openapi.js; jede Seite außer den Druckseiten hat die Fußzeile
{ const v = await import('../functions/api/version.js'), { VERSION } = await import('../lib/openapi.js'), fs = await import('node:fs');
  const j = await (await v.onRequestGet()).json(); assert.ok(j.version === VERSION && j.datum && j.aenderung, 'api/version');
  for (const f of fs.readdirSync(new URL('../public/', import.meta.url)).filter((x) => x.endsWith('.html') && !['bericht.html', 'mitnehmen.html'].includes(x) && !/^google[0-9a-f]+\.html$/.test(x)))
    assert.ok(/data-version/.test(fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8')), 'Fußzeile mit Version fehlt in ' + f);
}
{ const { verstehen } = await import('../public/app/suche.js'), { ANTWORT } = await import('../public/app/antwort.js');
  const v = verstehen('Luftbild Dortmund Innenstadt'); assert.ok(v.thema.id === 'luftbild' && v.ort === 'Dortmund Innenstadt');
  const t = ANTWORT.luftbild.lies({ gefunden: true, luftbild: { name: 'Luftbild Nordrhein-Westfalen (DOP, 10 cm)' }, zeitreise: { jahrgaenge: [{ jahr: 2023 }, { jahr: 1952 }] } }).t;
  assert.ok(/2 Jahrgängen/.test(t) && /1952/.test(t), t);
}
// Ortssuche: steht eine Verwaltungsgrenze vorn und die Stadt gleichen Namens dahinter, kommt die Stadt nach vorn (Freiburg)
{ const { stadtZuerst } = await import('../functions/api/v1/adresse.js');
  const f = (name, k, v) => ({ properties: { name, osm_key: k, osm_value: v } });
  const r = stadtZuerst([f('Freiburg', 'boundary', 'political'), f('Freiburg', 'shop', 'bakery'), f('Freiburg im Breisgau', 'place', 'city')], 'Freiburg');
  assert.equal(r[0].properties.name, 'Freiburg im Breisgau');
  assert.equal(stadtZuerst([f('Kastanienallee', 'highway', 'residential'), f('Berlin', 'place', 'city')], 'Kastanienallee Berlin')[0].properties.name, 'Kastanienallee');
  assert.equal(stadtZuerst([f('Freiburg', 'boundary', 'political'), f('Freiburg im Breisgau', 'place', 'city')], 'Freiburg 12')[0].properties.osm_key, 'boundary');
}
// Seiten je Ort für Suchmaschinen (/ort/…): Übersicht, Land, Kreis, Gemeinde, 404; Sitemap und robots.txt; Kopfleiste wie auf den übrigen Seiten
{ const m = await import('../functions/ort/[[pfad]].js'), fs = await import('node:fs'), { NAV } = await import('../lib/seitenkopf.js');
  const hol = async (p) => { const t = p.replace(/^\/ort\/?/, '').split('/').filter(Boolean), r = await m.onRequestGet(ctx(p, { pfad: t })); return [r.status, await r.text()]; };
  let [s, h] = await hol('/ort/'); assert.equal(s, 200); assert.ok(/Nordrhein-Westfalen/.test(h) && /href="\/ort\/l\/05-nordrhein-westfalen"/.test(h));
  [s, h] = await hol('/ort/l/05-nordrhein-westfalen'); assert.equal(s, 200); assert.ok(/href="\/ort\/k\/05162-rhein-kreis-neuss"/.test(h));
  [s, h] = await hol('/ort/k/05162-rhein-kreis-neuss'); assert.equal(s, 200); assert.ok(/href="\/ort\/05162016-kaarst"/.test(h));
  [s, h] = await hol('/ort/05162016-kaarst'); assert.equal(s, 200);
  assert.ok(/<title>Kaarst:/.test(h) && /<meta name="description" content="[^"]{80,}/.test(h) && /<link rel="canonical" href="https:\/\/[^"]+\/ort\/05162016-kaarst">/.test(h), 'Titel, Beschreibung, kanonische Adresse');
  assert.ok(/Hebesatz Grundsteuer B/.test(h) && /href="\/#o-51\.\d+,6\.\d+"/.test(h) && /application\/ld\+json/.test(h), 'Zahlen, Link in die Karte, strukturierte Daten');
  assert.ok(h.includes(NAV) && !/undefined|NaN|\[object/.test(h));
  [s] = await hol('/ort/99999999-nirgendwo'); assert.equal(s, 404);
  const smi = fs.readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8'), rb = fs.readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');
  const teile = [...smi.matchAll(/<loc>https:\/\/[^/]+\/(sitemap-[\w]+\.xml)<\/loc>/g)].map((m) => m[1]), sm = teile.map((t) => fs.readFileSync(new URL('../public/' + t, import.meta.url), 'utf8')).join('');
  assert.ok(/<sitemapindex/.test(smi) && teile.length === 17, 'Sitemap-Verzeichnis mit einer Datei je Land');
  assert.ok(sm.includes('/ort/05162016-kaarst</loc>') && (sm.match(/<url>/g) || []).length > 11000 && !/\.html<\/loc>/.test(sm), 'Sitemap mit allen Gemeinden, ohne umgeleitete .html-Adressen');
  assert.ok(/Sitemap: https:\/\/\S+\/sitemap\.xml/.test(rb) && /Disallow: \/api\//.test(rb));
  const idx = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), texte = (x) => [...x.matchAll(/>([^<]+)<\/a>/g)].map((a) => a[1]).join('|');
  assert.equal(texte(NAV), texte(/<nav class="meta">(.*?)<\/nav>/.exec(idx)[1]), 'Kopfleiste der Ortsseiten weicht ab: python3 tools/seiten/kopf.py');
}

// Vor dem Kauf: Prüfliste verlinkt Themen in die Karte (?q=), die Karte führt die Suche aus einem Link aus; Abschnitt zur Datenlage mit Blogbeitrag
{
  const fs = await import('node:fs'), lies = (p) => fs.readFileSync(new URL('../public/' + p, import.meta.url), 'utf8');
  const vk = lies('vor-dem-kauf.html'), app = lies('app/app.js');
  assert.ok((vk.match(/class="knopf" data-t="/g) || []).length >= 10, 'Prüfliste mit mindestens zehn Themen');
  assert.ok(/get\('q'\)/.test(app), 'app.js liest ?q= aus dem Link');
  assert.ok(vk.includes('id="warum"') && vk.includes('blog-was-ki-nicht-herbeischafft.html'), 'Abschnitt „Warum nicht überall alles da ist“ mit Verweis');
  assert.ok(lies('blog.html').includes('blog-was-ki-nicht-herbeischafft.html') && lies('sitemap-seiten.xml').includes('/vor-dem-kauf</loc>'));
  console.log('Vor dem Kauf ok');
}

// Nutzung zählen (lib/nutzung.js): nur Schnittstelle, Herkunftsklasse, Status; ohne Bindung nichts; Middleware reicht durch
{
  const n = await import('../lib/nutzung.js'), mw = await import('../functions/_middleware.js');
  assert.equal(n.schnittstelle('/api/v1/ort'), 'v1/ort'); assert.equal(n.schnittstelle('/api/live/wetter'), 'live/wetter');
  assert.equal(n.schnittstelle('/ort/05162016-kaarst'), 'ort/gemeinde'); assert.equal(n.schnittstelle('/ort/k/05162-rhein-kreis-neuss'), 'ort/kreis');
  assert.equal(n.herkunft('opendata-client'), 'pruefung'); assert.equal(n.herkunft('Mozilla/5.0 (compatible; Googlebot/2.1)'), 'crawler');
  assert.equal(n.herkunft('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari'), 'browser'); assert.equal(n.herkunft(''), 'skript');
  const punkte = [], env = { NUTZUNG: { writeDataPoint: (d) => punkte.push(d) } };
  const req = new Request('https://x/api/v1/ort?lat=51.2&lon=6.6', { headers: { 'user-agent': 'Mozilla/5.0 Firefox' } });
  const r = await mw.onRequest({ env, request: req, next: async () => new Response('ok', { status: 200 }) });
  assert.equal(await r.text(), 'ok'); assert.equal(punkte.length, 1);
  assert.deepEqual(punkte[0].blobs, ['v1/ort', 'browser', '200'], 'nur Schnittstelle, Herkunft, Status');
  assert.ok(!JSON.stringify(punkte).includes('51.2'), 'keine Koordinaten in der Zählung');
  assert.equal(n.zaehlen({}, req, 200), false, 'ohne Bindung keine Zählung');
  console.log('Nutzung zählen ok');
}

// Landtag am Punkt (lib/abgeordnete.js): Grenzen offen nur in einigen Ländern; Bremen/Saarland aus Kreisen; sonst Grund statt Wahlkreis
{
  const ab = await import('../functions/api/v1/abgeordnete.js'), hol = async (lat, lon) => (await (await ab.onRequestGet(ctx(`/api/v1/abgeordnete?lat=${lat}&lon=${lon}`))).json()).landtag;
  let l = await hol(52.5219, 13.4132); assert.ok(l.gefunden && l.wahlkreis.name.startsWith('Mitte'), 'Berlin Mitte'); assert.ok(l.quellen.some((q) => /CC BY/.test(q.lizenz)));
  l = await hol(49.3133, 6.7516); assert.ok(l.gefunden && l.wahlkreis.name === 'Saarlouis', 'Saarland aus Kreisen');
  l = await hol(53.5396, 8.5809); assert.ok(l.gefunden && l.wahlkreis.name === 'Bremerhaven');
  l = await hol(50.9375, 6.9603); assert.ok(!l.gefunden && /offenen Lizenz/.test(l.grund) && l.abgeordnete_im_landtag > 100, 'NRW ohne offene Grenzen');
  console.log('Landtag am Punkt ok');
}

// Wächter, Aufrufe, Wochenbericht (24. Dezember 2026): reine Funktionen ohne Netz
{
  const w = await import('../tools/pruefung/waechter.mjs'), a = await import('../tools/betrieb/aufrufe.mjs'), wb = await import('../tools/betrieb/wochenbericht.mjs');
  const alt = [{ land: 'NW', ort: 'Düsseldorf', thema: 'boden', status: 'ja' }, { land: 'HH', ort: 'Hamburg-Mitte', thema: 'denkmal', status: 'leer' }, { land: 'BY', ort: 'München', thema: 'boden', status: 'fehlt' }];
  const neu = [{ land: 'NW', ort: 'Düsseldorf', thema: 'boden', status: 'fehler', text: 'x' }, { land: 'HH', ort: 'Hamburg-Mitte', thema: 'denkmal', status: 'ja' }, { land: 'BY', ort: 'München', thema: 'boden', status: 'ja' }];
  const v = w.veraenderungen(alt, neu); assert.deepEqual(v.schlechter.map((x) => x.land + x.vorher), ['NWja']); assert.deepEqual(v.besser.map((x) => x.land), ['BY']);
  const g1 = w.merken({}, v.schlechter, '2026-12-24'), g2 = w.merken(g1, v.schlechter, '2026-12-25'); assert.equal(g2['NW|boden'].seit, '2026-12-24'); assert.equal(g2['NW|boden'].zuletzt, '2026-12-25'); assert.deepEqual(w.merken(g2, [], '2026-12-26'), {});
  assert.ok(w.PFADE.length >= 10 && w.PFADE.every((p) => p.startsWith('/api/v1/')));
  assert.match(a.tabelle([{ tag: '2026-12-21', aufrufe: 18781, fehler: 0 }], { '2026-12-21': ['abdeckung'] }), /\| 21\.12\.2026 \| 18\.781 \| 0 \| abdeckung \|/);
  const av = wb.abdeckungsVergleich({ ergebnis: alt }, { ergebnis: neu }, [{ id: 'boden', name: 'Bodenkarte' }]); assert.equal(av.schlechter[0], 'NW Düsseldorf: Bodenkarte (ja → fehler)'); assert.equal(av.ja_neu, 2);
  { const ab = await import('../tools/pruefung/abdeckung.mjs'), u = ab.uebernehmen([{ land: 'HH', ort: 'A', thema: 'x', status: 'fehler', text: 'f' }, { land: 'HH', ort: 'A', thema: 'y', status: 'fehler', text: 'f' }, { land: 'HH', ort: 'A', thema: 'z', status: 'ja', text: 'neu' }],
      { stand: '2026-12-21', ergebnis: [{ land: 'HH', ort: 'A', thema: 'x', status: 'ja', text: 'ok' }, { land: 'HH', ort: 'A', thema: 'y', status: 'fehlt', text: '-' }, { land: 'HH', ort: 'A', thema: 'z', status: 'fehler', text: 'alt' }] });
    assert.deepEqual(u.map((x) => x.status + (x.uebernommen || '')), ['ja2026-12-21', 'fehler', 'ja'], 'neuer Fehler übernimmt den letzten guten Stand, sonst nichts'); assert.equal(u[0].fehler_jetzt, 'f'); }
  console.log('waechter, aufrufe, wochenbericht ok');
}
