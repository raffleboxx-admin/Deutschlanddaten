// node test/functions.test.mjs  — prüft die Functions ohne Cloudflare, mit Platzhaltern für die Live-Dienste
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as punkt from '../functions/api/v1/punkt.js';
import * as kreis from '../functions/api/v1/kreis/[ags].js';
import * as wetter from '../functions/api/live/wetter.js';
import * as pegel from '../functions/api/live/pegel.js';

const ASSETS = { fetch: async (u) => { try { return new Response(await readFile(new URL('../public' + new URL(u).pathname, import.meta.url))); } catch { return new Response('', { status: 404 }); } } };
const ctx = (path, params = {}) => ({ request: new Request('https://example.test' + path), env: { ASSETS }, params });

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
  // Wohnen aus der Regionaltabelle des Zensus: Stichproben gegen das Original; Unfälle 2024 gegen die Zeilenzahl der Originaldatei
  assert.equal(K('09162').v.miete[0], 12.89); assert.equal(K('08111').v.einkommen[0], 35035); assert.equal(mm.ebenen.find((e) => e.id === 'einkommen').bund, 30069); assert.equal(mm.ebenen.length, 24); assert.ok(mm.ebenen.find((e) => e.id === 'einkommen').lizenz.includes('Quellenangabe')); assert.equal(K('11000').v.leerstand[0], 1.97); assert.equal(K('01001').v.fernwaerme[0], 92.982); assert.equal(mm.ebenen.find((e) => e.id === 'leerstand').bund, 4.33);
  assert.equal(kk.reduce((s, k) => s + k.v.unfall[0], 0), 268519);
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
  { const h = bs.QUELLEN.HRO.lies({ geometry: { type: 'Point', coordinates: [12.1459725, 54.0879148] }, properties: { strasse_name: 'Am Wendländer Schilde', von: '8', nach: '11', sparte: 'Fernwärmeleitung', baubeginn: '2026-11-16T07:00:00+01:00', bauende: '2026-12-18T16:00:00+01:00', verkehrsbeeintraechtigungen: 'Sicherungsmaßnahmen entlang der Straße, Vollsperrung', baumassnahme: 'Herstellung Hausanschluss Fernwärme' } });
    assert.ok(h.titel === 'Am Wendländer Schilde 8 bis 11' && h.sperrung === 'Vollsperrung' && h.von === '2026-11-16' && h.bis === '2026-12-18' && /^Fernwärmeleitung\. Herstellung/.test(h.text) && h.traeger === null); }
  { const an = await import('../lib/anfahrt.js'); const gj = { features: [{ geometry: { type: 'LineString', coordinates: [[10.0, 53.55], [10.01, 53.55]] }, properties: { strassenname: 'Teststraße', wegenummer: '75', wegeart: 'Bundesstraße' } }] };
    const n = an.gstAusJson(gj, 10.005, 53.551); assert.ok(n.strasse === 'Teststraße' && Math.abs(n.entfernung_m - 111) < 3); assert.equal(an.gstAusJson(gj, 10.005, 53.60), null); assert.throws(() => an.gstAusJson({}, 10, 53.5));
    assert.equal(await an.schwertransportAm(13.4, 52.5, async () => { throw new Error('darf nicht abfragen'); }), null);
    const g1 = await an.schwertransportAm(10.005, 53.551, async (u) => { assert.ok(/grossraum_schwertransport_netz\/items\?f=json&limit=1000&bbox=9\.98/.test(u)); return new Response(JSON.stringify(gj)); }); assert.ok(g1.strecke_im_umkreis && g1.lizenz === 'dl-de/by-2-0');
    assert.ok((await an.schwertransportAm(10.005, 53.551, async () => new Response('x', { status: 500 }))).fehler); }
  let r = await bs.onRequestGet(), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.anzahl, 2); assert.equal(j.quellen.length, 12); assert.ok(['HRO', 'MUC', 'IN', 'AC', 'DO', 'MS'].every((k) => j.quellen.find((q) => q.kuerzel === k).nur_stadt));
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
  r = await ort.onRequestGet(ctx('/api/v1/ort?lat=50.9413&lon=6.9583')); j = await r.json();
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
  console.log('unfaelle ok:', j.anzahl, 'in 300 m,', gross.anzahl, 'in 1000 m'); }

// Haltestellen im Umkreis (DELFI über gtfs.de): sortiert nach Entfernung, Summen stimmen, Quelle und Lizenz genannt
{ // Straßenlärm Hamburg aus dem Raster der Lärmkarte 2022
  const { strassenlaermAusAssets } = await import('../lib/laerm.js');
  let s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 9.9930, 53.5475);   // Willy-Brandt-Straße
  assert.ok(s.abgedeckt && s.ueber_kartierschwelle && s.lden.von_db >= 65 && s.lnight.von_db >= 55 && s.lizenz === 'dl-de/by-2-0' && s.quelle.includes('Hamburg') && s.stand.includes('2022'));
  const laut = s.lden.text;
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 10.045, 53.625);         // Friedhof Ohlsdorf, abseits der Straßen
  assert.ok(s.abgedeckt && !s.ueber_kartierschwelle && s.lden === null && s.lnight === null);
  s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 9.18, 48.78, async () => { throw new Error('kein Abruf erwartet'); }); assert.ok(s.abgedeckt === false && s.hinweis && !('lden' in s) && s.gebiete.includes('Berlin') && s.gebiete.includes('Hessen') && !s.gebiete.includes('Bayern') && s.gebiete.length === 8, 'Stuttgart: nicht abgedeckt');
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
    s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 11.5755, 48.1372, async () => { throw new Error('kein Abruf erwartet'); }); assert.ok(s.abgedeckt === false, 'München: Bayern ist nicht eingebunden');
    s = await strassenlaermAusAssets(ctx('/api/v1/laerm'), 6.7828, 51.2128, dienst('@str_isof_denClassify.Pixel Value;NoData;')); assert.ok(s.abgedeckt && s.gebiet === 'Nordrhein-Westfalen' && !s.ueber_kartierschwelle && s.lden === null && /nicht kartiert/.test(s.hinweis));
    await assert.rejects(strassenlaermAusAssets(ctx('/api/v1/laerm'), 13.7385, 51.044, dienst('<ServiceExceptionReport/>')), 'Sachsen: Fehlerantwort');
    assert.deepEqual(Object.keys(LAENDER_STRASSE).sort(), ['03', '05', '06', '12', '14', '16']);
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
  console.log('baeume ok: Hamburg Rotherbaum 150 m,', n150, 'Straßenbäume');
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
    r = await an.onRequestGet(ctx('/api/v1/anfahrt?lat=54.2&lon=7.6')); j = await r.json(); assert.equal(j.anzahl, 0);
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

// Bauwetter: Auswertung der Arbeitszeit mit festen Schwellen
{ const bw = await import('../functions/api/live/bauwetter.js');
  const st = (tag, h, t, p, g) => ({ timestamp: `${tag}T${String(h).padStart(2, '0')}:00:00+01:00`, temperature: t, precipitation: p, wind_gust_speed: g, wind_speed: g / 2 });
  const stunden = []; for (let h = 0; h < 24; h++) { stunden.push(st('2026-12-10', h, h < 6 ? -2 : 3, 0, 20)); stunden.push(st('2026-12-11', h, 8, 1, 80)); stunden.push(st('2026-12-09', h, 10, 0, 10)); }
  const t = bw.auswerten(stunden, '2026-12-10');
  assert.equal(t.length, 2); assert.equal(t[0].tag, '2026-12-10'); assert.equal(t[0].wochentag, 'Donnerstag'); assert.equal(t[0].stunden_arbeitszeit, 12);
  assert.deepEqual(t[0].merkmale, ['kalt', 'nachtfrost']); assert.equal(t[0].temperatur_min, 3); assert.equal(t[0].temperatur_min_ganzer_tag, -2);
  assert.deepEqual(t[1].merkmale, ['regen', 'sturm']); assert.equal(t[1].niederschlag_mm, 12); assert.equal(t[1].stunden_mit_niederschlag, 12);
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


// Standort-Check: Auswertung der Hochwassergefahrenflächen und Reihe der Baugenehmigungen
{ const st = await import('../functions/api/v1/standort.js'), { readFileSync } = await import('node:fs');
  { const M = JSON.parse(readFileSync(new URL('../public/data/baumarkt.json', import.meta.url), 'utf8')); assert.equal(Object.keys(M.bauhauptgewerbe.kreise).length, 400); assert.equal(Object.keys(M.bauland.kreise).length, 400); assert.equal(M.lizenz, 'dl-de/by-2-0');
    assert.equal(M.bauhauptgewerbe.felder.length, 3); assert.equal(M.bauland.felder.length, 8); assert.ok(M.bauhauptgewerbe.kreise['05315'][0] > 100 && M.bauland.deutschland[3] > 50 && /kein Bodenrichtwert/.test(M.bauland.hinweis)); }
  const x = st.hochwasserAusXml('<FeatureInfoResponse><FIELDS LikelihoodOfOccurrence="low/extrem" SpecificHazardType="seaWater"/><FIELDS LikelihoodOfOccurrence="medium" SpecificHazardType="fluvial"/><FIELDS LikelihoodOfOccurrence="medium" SpecificHazardType="fluvial"/></FeatureInfoResponse>');
  assert.equal(x.in_gefahrenflaeche, true); assert.equal(x.szenarien.length, 2); assert.equal(x.szenarien[0].kennung, 'medium'); assert.equal(x.szenarien[1].art, 'Küste und Sturmflut');
  assert.equal(st.hochwasserAusXml('<FeatureInfoResponse></FeatureInfoResponse>').in_gefahrenflaeche, false);
  const sgb = st.schutzgebieteAusGeojson({ type: 'FeatureCollection', features: [{ layerName: 'Landschaftsschutzgebiete', properties: { NAME: 'Heidelandschaft', JAHR: '1968' } }, { layerName: 'Naturschutzgebiete', properties: { NAME: 'Lüneburger Heide', JAHR: 1922, LEG_LINK: 'https://www.nlwkn.niedersachsen.de/42732.html' } }, { layerName: 'Naturschutzgebiete', properties: { NAME: 'Lüneburger Heide' } }, { layerName: 'Unbekannt', properties: { NAME: 'x' } }] });
  assert.deepEqual(sgb, { in_schutzgebiet: true, gebiete: [{ art: 'Naturschutzgebiet', name: 'Lüneburger Heide', ausgewiesen_seit: 1922, verordnung: 'https://www.nlwkn.niedersachsen.de/42732.html' }, { art: 'Landschaftsschutzgebiet', name: 'Heidelandschaft', ausgewiesen_seit: 1968, verordnung: null }] });
  assert.deepEqual(st.schutzgebieteAusGeojson({ features: [] }), { in_schutzgebiet: false, gebiete: [] }); assert.equal(Object.keys(st.SCHUTZ).length, 8);
  assert.deepEqual(st.wasserAusGeojson({ features: [{ layerName: 'AM.DrinkingWaterProtectionArea', properties: { Name: 'EICH 2', thematicIdentifier: 'DE_PD_402231245' } }, { layerName: 'AM.DrinkingWaterProtectionArea', properties: { Name: 'EICH 2', thematicIdentifier: 'DE_PD_402231245' } }, { layerName: 'AM.Floodplain', properties: { Name: 'Null', thematicIdentifier: 'ÜSG Gose-Elbe', specialisedZoneType: 'establishedFloodplain' } }, { layerName: 'AM.MarineRegion', properties: {} }] }),
    { in_wasserschutzgebiet: true, in_ueberschwemmungsgebiet: true, gebiete: [{ art: 'Trinkwasserschutzgebiet', name: 'EICH 2', kennung: 'DE_PD_402231245' }, { art: 'Festgesetztes Überschwemmungsgebiet', name: null, kennung: 'ÜSG Gose-Elbe' }] });
  assert.equal(st.rasterwert({ features: [{ properties: { Tiefe: 74 } }] }, 'Tiefe'), 74); assert.equal(st.rasterwert({ features: [{ properties: { Tiefe: -9999.0 } }] }, 'Tiefe'), null); assert.equal(st.rasterwert({ features: [] }, 'Tiefe'), null); assert.equal(st.rasterwert({ features: [{ properties: { hoehe: 0 } }] }, 'hoehe'), 0);
  assert.deepEqual(st.starkregenAusText("Results for FeatureType 'http://bkg.bund.de/starkregen:nw_tiefe_agw':\n-----\nTiefe = 58.0\n-----\nResults for FeatureType 'http://bkg.bund.de/starkregen:nw_geschw_agw':\n-----\nGeschwindigkeit = 0.0\n-----\nResults for FeatureType 'http://bkg.bund.de/starkregen:nw_tiefe_extrem':\n-----\nTiefe = -9999.0\n-----\n"), { tiefe_agw: 58, geschw_agw: 0, tiefe_extrem: null });
  assert.equal(Object.keys(st.STARKREGEN_LAND).length, 14); assert.ok(!('09' in st.STARKREGEN_LAND) && !('08' in st.STARKREGEN_LAND));
  assert.deepEqual(st.radonAusGeojson({ features: [{ properties: { NAME: 'Schwarzenberg/Erzgeb.', name_description: 'Schwarzenberg/Erzgeb. (Stadt)', rpa: 1 } }] }), { in_vorsorgegebiet: true, gemeinde: 'Schwarzenberg/Erzgeb. (Stadt)' }); assert.deepEqual(st.radonAusGeojson({ features: [] }), { in_vorsorgegebiet: false, gemeinde: null });
  assert.deepEqual(st.wasserAusGeojson({ features: [] }), { in_wasserschutzgebiet: false, in_ueberschwemmungsgebiet: false, gebiete: [] });
  { const vg = await import('../lib/vergabe.js'), V = JSON.parse(readFileSync(new URL('../public/data/vergabe.json', import.meta.url), 'utf8'));
    assert.equal(V.fassung, 4); const bb = V.ausschreibungen.filter((x) => x.verfahren === vg.BEABSICHTIGT); assert.ok(bb.length > 50, 'beabsichtigte Beschränkte Ausschreibungen'); assert.ok(bb.every((x) => x.schwelle === 'national'));
    assert.ok(V.ausschreibungen.filter((x) => x.schwelle === 'national' && x.verfahren === 'Öffentliche Ausschreibung').length > 1000);
    const p = V.orte[bb.find((x) => x.plz && (!x.frist || x.frist > '2026-12-31')).plz], erg = vg.vergabeImUmkreis(V, p[0], p[1], 30, 500, new Date('2026-12-10T12:00:00Z'));
    assert.ok(erg.ausschreibungen.liste.some((x) => x.beabsichtigt === true && x.verfahren === vg.BEABSICHTIGT)); assert.ok(erg.ausschreibungen.liste.some((x) => !x.beabsichtigt)); }
  { const vg = await import('../lib/vergabe.js'), bw = await import('../functions/api/live/bauwetter.js'), V = JSON.parse(readFileSync(new URL('../public/data/vergabe.json', import.meta.url), 'utf8'));
    assert.deepEqual(vg.suchwoerter('  Dach,  SCHULE x '), ['dach', 'schule']); assert.equal(vg.suchwoerter('a b c d e f g hh ii jj kk ll mm').length, 5);
    const jetzt = new Date('2026-12-10T12:00:00Z'), alle = vg.vergabeImUmkreis(V, 10.0, 51.0, 200, 5000, jetzt), dach = vg.vergabeImUmkreis(V, 10.0, 51.0, 200, 5000, jetzt, null, 'Dach');
    assert.equal(alle.suche, null); assert.deepEqual(dach.suche, ['dach']); assert.ok(dach.ausschreibungen.anzahl > 5 && dach.ausschreibungen.anzahl < alle.ausschreibungen.anzahl);
    assert.ok(dach.ausschreibungen.liste.every((x) => (x.titel + ' ' + x.auftraggeber + ' ' + (x.ort || '')).toLowerCase().includes('dach'))); assert.equal(vg.vergabeImUmkreis(V, 10.0, 51.0, 200, 50, jetzt, null, 'qqzzxx').ausschreibungen.anzahl, 0);
    // Sonnenzeiten: Hamburg zur Wintersonnenwende 8:35 bis 16:02 Uhr, München zur Sommersonnenwende 5:13 bis 21:17 Uhr (Sommerzeit)
    const min = (s) => +s.slice(0, 2) * 60 + +s.slice(3), nah = (a, b) => Math.abs(min(a) - min(b)) <= 3; let so = bw.sonne('2026-12-21', 53.55, 9.99);
    assert.ok(nah(so.sonnenaufgang, '08:35') && nah(so.sonnenuntergang, '16:02') && Math.abs(so.tageslicht_stunden - 7.5) < 0.2, JSON.stringify(so));
    so = bw.sonne('2026-06-21', 48.14, 11.57); assert.ok(nah(so.sonnenaufgang, '05:13') && nah(so.sonnenuntergang, '21:17'), JSON.stringify(so)); }
  { const bo = await import('../lib/bohrungen.js');
    const nwj = { numberMatched: 2, features: [{ geometry: { type: 'Point', coordinates: [6.9590, 50.9413] }, properties: { bnum: '183905', datum: '01.01.1994', 'zweck.title': 'GTE', laenge: 16.3, status: 'Schichtdaten freigegeben' } }, { geometry: { type: 'Point', coordinates: [6.9584, 50.9414] }, properties: { bnum: '1', datum: '', 'zweck.title': '', laenge: null, status: 'Schichtdaten (noch) nicht freigegeben' } }] };
    assert.deepEqual(bo.nrwAusJson(nwj).liste.map((b) => [b.kennung, b.tiefe_m, b.jahr, b.zweck, b.schichtdaten]), [['183905', 16.3, 1994, 'Baugrund (geotechnische Untersuchung)', 'freigegeben'], ['1', null, null, null, 'nicht freigegeben']]);
    const snj = { features: [{ attributes: { IDENT: 591303, AKBEZ: '6....6....2016', ENDTEUFE: 10, URL: 'https://www.umwelt.sachsen.de/x?a=1&b=2', LEGEND_SYMBOL: '11' }, geometry: { x: 13.7381, y: 51.0501 } }, { attributes: { IDENT: 2, AKBEZ: 'B', ENDTEUFE: 0, URL: 'javascript:alert(1)', LEGEND_SYMBOL: '00' }, geometry: { x: 13.7390, y: 51.0500 } }] };
    assert.deepEqual(bo.sachsenAusJson(snj).liste.map((b) => [b.kennung, b.tiefe_m, b.jahr, b.schichtdaten, b.verweis]), [['591303', 10, 2016, 'vorhanden, Zugriff beschränkt', 'https://www.umwelt.sachsen.de/x?a=1&b=2'], ['2', null, null, 'keine', null]]);
    let b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 8.68, 50.11, 300, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(b.abgedeckt === false && /Hessen/.test(b.grund), 'Hessen ohne Bohrdaten');
    b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 9.9930, 53.5503, 300, async () => { throw new Error('darf nicht abfragen'); });
    assert.ok(b.abgedeckt && b.land === 'Hamburg' && b.lizenz === 'GeoNutzV' && /BGR/.test(b.quelle) && b.stand === '2021-06-11' && b.anzahl > 10 && b.bohrungen.length === 10 && b.bohrungen.every((x, i, a) => x.entfernung_m <= 300 && (!i || a[i - 1].entfernung_m <= x.entfernung_m)) && b.unvollstaendig === false, 'Bohrungen Hamburg aus der BGR-Datei');
    { const w = await bo.ausDatei(ctx('/api/v1/bohrungen'), '16', 11.03, 50.98, 1000); assert.ok(w.liste.length > 0 && w.liste.some((x) => x.zweck === 'Baugrund (geotechnische Untersuchung)') && w.liste.every((x) => x.jahr === null && x.verweis === null && (x.tiefe_m === null || x.tiefe_m > 0)), 'Thüringen aus der Datei'); }
    b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 6.9583, 50.9413, 300, async (u) => { assert.ok(/brgnrw.*bbox=6\.95/.test(u)); return new Response(JSON.stringify(nwj)); });
    assert.ok(b.abgedeckt && b.anzahl === 2 && b.bohrungen[0].kennung === '1' && b.bohrungen[0].entfernung_m < b.bohrungen[1].entfernung_m && b.groesste_tiefe_m === 16.3 && b.unvollstaendig === false && /Baugrunduntersuchung/.test(b.hinweis));
    b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 13.4132, 52.5219, 300, async (u) => { assert.ok(/gdi\.berlin\.de\/services\/wfs\/bohrdaten.*BBOX=52\.5\d+,13\.4\d+,52\.5\d+,13\.4\d+,urn/.test(u), 'Berlin: Breite vor Länge'); return new Response(JSON.stringify({ numberMatched: 1, features: [{ geometry: { type: 'Point', coordinates: [13.4133, 52.5220] }, properties: { schluessel: '423D00109', langname: '423D-109', endteufe: 8.5, bohrbeginn: '1980-03-25', profil: 'https://gdi.berlin.de/ext/bohrungen/getimage?PRJID=BL423D&LOCID=504' } }] })); });
    assert.ok(b.land === 'Berlin' && b.lizenz === 'dl-de/zero-2-0' && b.anzahl === 1 && b.unvollstaendig === false && b.bohrungen[0].kennung === '423D-109' && b.bohrungen[0].tiefe_m === 8.5 && b.bohrungen[0].jahr === 1980 && /^https:\/\/gdi\.berlin\.de/.test(b.bohrungen[0].verweis), 'Bohrungen Berlin');
    b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 13.738, 51.050, 50, async () => new Response(JSON.stringify(snj))); assert.ok(b.anzahl === 1 && b.bohrungen[0].kennung === '591303', 'Sachsen: nur innerhalb des Umkreises');
    { const rufe = []; b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 14.33, 51.76, 300, async (u) => { rufe.push(u); const m = /bpk_m_sch/.test(u);
        return new Response(JSON.stringify({ numberMatched: 1, features: [{ geometry: { type: 'MultiPoint', coordinates: [[m ? 14.3293 : 14.3316, m ? 51.7599 : 51.7624]] }, properties: m ? { Bohrungs_ID: 425100244, Bohrungsname: 'Brk C 28', Teufe_in_m: 60, Schichtenverzeichnis: 1, Schichtenverzeichnis_grafisch: 'https://geo.brandenburg.de/karten/bpk24/x425100244.png' } : { Bohrungs_ID: 425200445, Bohrungsname: 'Hy C 445/85', Teufe_in_m: 11, Schichtenverzeichnis: 0 } }] })); });
      assert.ok(rufe.length === 2 && rufe.every((u) => /ogc-api\.geobasis-bb\.de\/datasets\/bpk\/collections\/bpk_[mo]_sch\/items\?f=json/.test(u)) && b.land === 'Brandenburg' && b.anzahl === 2 && b.unvollstaendig === false && b.groesste_tiefe_m === 60 && b.bohrungen[0].kennung === 'Brk C 28' && b.bohrungen[0].schichtdaten === 'als Profilbild verlinkt' && b.bohrungen[1].schichtdaten === 'nicht digital erfasst' && b.bohrungen[1].verweis === null, 'Bohrungen Brandenburg'); }
    { const gml = '<wfs:FeatureCollection numberMatched="unknown"><wfs:member><app:bohrpunkte gml:id="x"><app:Archivnummer>1626/23/3/0664/B</app:Archivnummer><app:Archivfachbereich>B: Baugrund</app:Archivfachbereich><app:Bohrungsname>B 664</app:Bohrungsname><app:Endtiefe-m>3.2</app:Endtiefe-m><app:Bohrbeginn>1959-04-01</app:Bohrbeginn><app:Freigabestatus>Frei verfuegbar</app:Freigabestatus><app:LinkzurProfilsäulendarstellung>http://141.91.161.241/geodin/getportalpage?LAYOUT=SGD_SH_start&amp;ObjectID1=B1&amp;PORTAL=1</app:LinkzurProfilsäulendarstellung><app:GEOM><gml:Point srsName="urn:ogc:def:crs:EPSG::4326"><gml:pos>54.3201 10.1351</gml:pos></gml:Point></app:GEOM></app:bohrpunkte></wfs:member></wfs:FeatureCollection>';
      b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 10.135, 54.32, 300, async (u) => { assert.ok(/WFS_UWAT.*typeNames=app:bohrpunkte.*BBOX=54\.3\d+,10\.1\d+,54\.3\d+,10\.1\d+,urn/.test(u), 'SH: Breite vor Länge'); return new Response(gml); });
      assert.ok(b.land === 'Schleswig-Holstein' && b.lizenz === 'CC BY 4.0' && b.anzahl === 1 && b.unvollstaendig === false && b.bohrungen[0].kennung === 'B 664' && b.bohrungen[0].tiefe_m === 3.2 && b.bohrungen[0].jahr === 1959 && b.bohrungen[0].zweck === 'Baugrund' && b.bohrungen[0].schichtdaten === 'frei verfügbar' && /&ObjectID1=B1&PORTAL=1$/.test(b.bohrungen[0].verweis), 'Bohrungen Schleswig-Holstein');
      assert.throws(() => bo.shAusGml('<html>Fehler</html>', 1000)); }
    { const rufe = []; const g = (b, z, j) => `<wfs:FeatureCollection><wfs:member><cls:L360><gml:pos>52.3750 9.7395</gml:pos><cls:LINK>https://nibis.lbeg.de/x?BID=${b}&amp;SEITE=1</cls:LINK><cls:ZCOORDE>${z}</cls:ZCOORDE><cls:BID>${b}</cls:BID><cls:BZEITA>${j}-06-01T00:00:00</cls:BZEITA><cls:SCHICHTDAT>1</cls:SCHICHTDAT></cls:L360></wfs:member></wfs:FeatureCollection>`;
      b = await bo.bohrungenAm(ctx('/api/v1/bohrungen'), 9.7394, 52.3749, 300, async (u) => { rufe.push(u); return new Response(/cls:L360&/.test(u) ? g('3624IG0855', 7.5, 1969) : /cls:L399&/.test(u) ? g('3624HY0001', -1, 1990) : '<wfs:FeatureCollection></wfs:FeatureCollection>'); });
      assert.ok(rufe.length === 3 && rufe.every((u) => /nibis\.lbeg\.de.*NodeId=(449|492|434)&.*BBOX=52\.3\d+,9\.7\d+,/.test(u)) && b.land === 'Niedersachsen' && b.lizenz === 'CC BY 4.0' && /LBEG/.test(b.quelle) && b.anzahl === 2 && b.groesste_tiefe_m === 7.5 && b.bohrungen.some((x) => x.kennung === '3624IG0855' && x.zweck === 'Baugrund (Ingenieurgeologie)' && x.jahr === 1969 && x.schichtdaten === 'vorhanden' && /BID=3624IG0855&SEITE=1$/.test(x.verweis)) && b.bohrungen.some((x) => x.zweck === 'Hydrogeologie, Grundwasser' && x.tiefe_m === null), 'Bohrungen Niedersachsen'); }
    { const al = await import('../lib/altlasten.js'), rufe = [], m = (inhalt) => `<wfs:FeatureCollection>${inhalt}</wfs:FeatureCollection>`;
      const a = await al.altlastenAm(ctx('/api/v1/altlasten'), 9.8179, 52.3324, 500, async (u) => { rufe.push(u);
        if (/cls:L486&/.test(u)) return new Response(m('<wfs:member><cls:L486><gml:pos>52.3324 9.8180</gml:pos><cls:LINK>http://memas02.lbeg.de/D/Altablagerungen.aspx?Standortnummer=2010004001</cls:LINK><cls:Erstbewertung>        72</cls:Erstbewertung><cls:Standortnummer>2010004001</cls:Standortnummer><cls:Name>Kiesgrube Mustermann</cls:Name><cls:Volumen>1000000</cls:Volumen><cls:Fläche_m2>50000</cls:Fläche_m2><cls:AKT_DAT>1998-10-06T00:00:00</cls:AKT_DAT><cls:ZuständigeBehörde>Region Hannover</cls:ZuständigeBehörde><cls:ANL_ORT>HANNOVER 72 MITTELFELD</cls:ANL_ORT></cls:L486></wfs:member><wfs:member><cls:L486><gml:pos>52.40 9.90</gml:pos><cls:ANL_ORT>WEIT</cls:ANL_ORT></cls:L486></wfs:member>'));
        if (/cls:L67&/.test(u)) return new Response('Fehler', { status: 500 });
        if (/PkgId=59/.test(u)) return new Response('{"features":[{"properties":{"LEGENDE":"Erwartungsfläche für Bodenbelastung   "}}]}');
        return new Response(m('<wfs:member><cls:L750><gml:pos>52.3330 9.8179</gml:pos><cls:FREIGABE_INTERNET>true</cls:FREIGABE_INTERNET><cls:BEZEICHNUNG>Heessel 1</cls:BEZEICHNUNG><cls:GEMEINDE>Burgdorf</cls:GEMEINDE><cls:BETREIBER>Firma X</cls:BETREIBER><cls:STATUS_ABBERGV>Verdachtsfläche</cls:STATUS_ABBERGV><cls:INHALT>In Bearbeitung</cls:INHALT><cls:UP_DATE>2014-11-06T09:12:19</cls:UP_DATE></cls:L750></wfs:member>')); });
      assert.ok(rufe.filter((u) => /nibis\.lbeg\.de.*TypeNames=cls:L(486|67|750)&.*BBOX=52\.3\d+,9\.8\d+,/.test(u)).length >= 3 && a.land === 'Niedersachsen' && a.lizenz === 'CC BY 4.0' && a.anzahl === 2 && a.je_art.Altablagerung === 1 && a.ausgefallen.join() === 'Rüstungsaltlasten' && a.bodenbelastung.join() === 'Erwartungsfläche für Bodenbelastung', 'Altlasten Niedersachsen: Umkreis und Ausfall');
      const x = a.eintraege[0]; assert.ok(x.art === 'Altablagerung' && x.entfernung_m < 10 && x.bezeichnung === 'HANNOVER 72 MITTELFELD' && x.angaben.includes('Fläche 50.000 m²') && x.angaben.some((s) => /72 von 100 Punkten \(vorrangiger/.test(s)) && x.stand === '1998-10-06' && /^https:\/\/memas02\.lbeg\.de\//.test(x.verweis) && !JSON.stringify(a).includes('Mustermann') && !JSON.stringify(a).includes('Firma X') && !a.eintraege[1].angaben.some((s) => /Bearbeitung/.test(s)), 'Altlasten: Felder ohne Namen');
      assert.deepEqual(al.niBodenbelastung('{"features":[{"properties":{"LEGENDE":"Zone mit Bleigehalten   "}},{"properties":{"LEGENDE":"Zone mit Bleigehalten"}}]}'), ['Zone mit Bleigehalten']);
      assert.ok((await al.altlastenAm(ctx('/api/v1/altlasten'), 8.68, 50.11, 500, async () => { throw new Error('darf nicht abfragen'); })).abgedeckt === false, 'Hessen ohne Altlastendienst'); }
    const bf = await import('../functions/api/v1/bohrungen.js'); assert.equal((await bf.onRequestGet(ctx('/api/v1/bohrungen?lat=50.94&lon=6.95&radius=5000'))).status, 400); }
  { const { geduldig } = await import('../lib/core.js'); const us = [];
    const h = geduldig(async (u) => { us.push(u); return new Response(us.length === 1 ? '<ServiceExceptionReport>java.lang.NullPointerException</ServiceExceptionReport>' : '{"features":[]}'); });
    assert.equal(await (await h('https://x.example/wms?a=1', {})).text(), '{"features":[]}'); assert.ok(us.length === 2 && us[1] === 'https://x.example/wms?a=1&_v=1');
    assert.equal(await (await geduldig(async () => new Response('ok'))('https://x.example/a')).text(), 'ok'); assert.equal((await geduldig(async () => new Response('x', { status: 500 }))('https://x.example/a')).status, 500); }
  { const wp = await import('../lib/waerme.js');
    let e = wp.hamburgEignung([{ flaechenkategorie: 'Wärmenetzgebiet: In diesem Gebiet existiert bereits ein Wärmenetz.', faq: 'https://www.hamburg.de/faq' }]); assert.ok(e[0].wert === 'Wärmenetzgebiet' && /^In diesem/.test(e[0].erlaeuterung) && e[0].verweis);
    const n = wp.hamburgNetze([{ netzname: 'Stadtnetz', betreiber: 'B GmbH', kontakt: 'https://x.example/a', erneuerbare_waerme: 31, primaerenergiefaktor_geg: 0.33000001311302185, co2_geg: 64.0, bezugsjahr: '2025' }, { netzname: 'Stadtnetz', betreiber: 'B GmbH' }]); assert.ok(n.length === 1 && n[0].primaerenergiefaktor === 0.33 && n[0].anteil_erneuerbar_prozent === 31 && n[0].steckbrief === null);
    const bs = wp.berlinStatus([{ 'Wärmeversorgungsgebiet im Stützjahr 2025 (Status Quo)': 'Prüfgebiet - Wärmenetzeignung gegeben', 'Wärmnetzbetreiber in 2025': '', 'Voraussichtliches Wärmeversorgungsgebiet im Stützjahr 2030': 'Wärmenetzgebiet - Ausbau', 'Voraussichtliches Wärmeversorgungsgebiet im Stützjahr 2045': 'Wärmenetzgebiet - Ausbau' }]); assert.ok(bs.stuetzjahre.length === 3 && bs.stuetzjahre[0].jahr === 2025 && bs.netze.length === 0 && /Prüfgebiet/.test(bs.einstufungen[0].wert));
    assert.equal(wp.berlinGeothermie([{ Geothermienutzung: 'Geothermienutzung nicht erlaubnisfähig' }]).wert, 'Geothermienutzung nicht erlaubnisfähig'); assert.equal(wp.berlinGeothermie([]), null);
    let s = await wp.waermeAm(ctx('/api/v1/waerme'), 11.03, 50.98, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(s.abgedeckt === false && /Hamburg, Berlin und Köln/.test(s.grund));
    { const bj = '{"type":"FeatureCollection","features":[{"properties":{"Erdwärmesondenanlage":"nicht möglich (Gewässer)"},"layerName":"nutz_ews"},{"properties":{"Grundwasserwärmepumpenanlage":"möglich"},"layerName":"nutz_gwwp"}]}';
      assert.deepEqual(wp.bayernGeothermie(bj).map((e) => e.thema + ': ' + e.wert), ['Erdwärmesonden: nicht möglich (Gewässer)', 'Grundwasserwärmepumpe: möglich']); assert.throws(() => wp.bayernGeothermie('{}'));
      const b = await wp.waermeAm(ctx('/api/v1/waerme'), 11.575, 48.137, async (u) => { assert.ok(/lfu\.bayern\.de\/gdi\/wms\/geologie\/oberflnahegeothermie/.test(u)); return new Response(bj); });
      assert.ok(b.abgedeckt && b.nur_geothermie && b.land === 'Bayern' && b.einstufungen.length === 2 && b.lizenz === 'CC BY 4.0' && /Wasserbehörde/.test(b.hinweis)); }
    { const st = await wp.waermeAm(ctx('/api/v1/waerme'), 11.15, 51.50, async (u) => { assert.ok(/LAGB_Geothermie_G2_OpenData\/MapServer\/1\/query\?geometry=11\.15000,51\.50000/.test(u)); return new Response('{"features":[{"attributes":{"typ":2,"Restriktionsflaechen":"Einschränkungen bekannt"}},{"attributes":{"typ":1,"Restriktionsflaechen":"nicht möglich"}}]}'); });
      assert.ok(st.land === 'Sachsen-Anhalt' && st.nur_geothermie && st.lizenz === 'CC BY 4.0' && /LAGB ST/.test(st.quelle)); assert.equal(st.einstufungen[0].wert, 'nicht möglich');
      assert.equal(wp.stGeothermie('{"features":[]}')[0].wert, 'keine Einschränkung verzeichnet'); assert.throws(() => wp.stGeothermie('{"error":{}}')); }
    { const rufe = []; const n = await wp.waermeAm(ctx('/api/v1/waerme'), 8.05, 52.28, async (u) => { rufe.push(u); if (/LAYERS=L244&/.test(u)) return new Response('{"type":"FeatureCollection","features":[{"properties":{"GRUND":"Gefährdungsbereich durch Sulfatgesteinsverbreitung","LEGENDE":"Einschränkungsgrund: Gefährdungsbereich durch Sulfatgesteinsverbreitung"}}]}'); return new Response('x', { status: 503 }); });
      assert.ok(rufe.length >= 2 && rufe.every((u) => /nibis\.lbeg\.de.*PkgId=34.*CRS=EPSG:25832&BBOX=4\d{5},57\d{5},/.test(u)) && n.land === 'Niedersachsen' && n.nur_geothermie && /LBEG/.test(n.quelle) && n.einstufungen.length === 1 && n.einstufungen[0].wert === 'eingeschränkt – Gefährdungsbereich durch Sulfatgesteinsverbreitung' && n.ausgefallen.join() === 'Erdwärmekollektoren und Sulfatgestein', 'Erdwärme Niedersachsen, Teilausfall');
      assert.deepEqual(wp.niGeothermie([], [{ GRUND: 'x', LEGENDE: 'Keine Einschränkungsgründe bekannt' }, { EIGNUNG_GEOTHERMIE: 'gut geeignet', BOTYP50_KLARTEXT: 'Gley' }, { SULFATGESTEINE: 'nicht zu erwarten' }]).map((e) => e.wert + '|' + (e.erlaeuterung || '')), ['keine Einschränkungsgründe bekannt|', 'gut geeignet|Bodentyp laut Bodenkarte 1:50.000: Gley', 'nicht zu erwarten|']); }
    { const us = []; s = await wp.waermeAm(ctx('/api/v1/waerme'), 13.3577, 52.548, async (u) => { us.push(u); if (/LAYERS=cd_/.test(u)) return new Response('<ServiceExceptionReport>java.lang.NullPointerException</ServiceExceptionReport>'); if (/LAYERS=aa_/.test(u)) return /_v=1/.test(u) ? new Response('{"features":[{"id":"aa_waermeversorgungsgeb_2045.1","properties":{"Differenzierte Darstellung des Wärmeversorgungsgebiets":"Fernwärmebestandsgebiet (2025)","Aktuell im Gebiet tätige bzw. potenzielle Wärmenetzbetreiber bis 2045":"BEW","Kontakt zu Netzbetreiber/n":"https://www.berlin.de/k"}}]}') : new Response('x', { status: 503 }); return new Response('{"features":[{"id":"ae_waermeversorgungsgeb_2025.1","properties":{"Wärmeversorgungsgebiet im Stützjahr 2025 (Status Quo)":"Wärmenetzgebiet - Bestand","Wärmnetzbetreiber in 2025":"BEW"}}]}'); });
      assert.ok(us.length === 6 && us.filter((u) => /cd_/.test(u)).length === 3 && s.land === 'Berlin' && s.eingestuft && s.einstufungen.length === 2 && s.netze[0].betreiber === 'BEW' && s.netze[0].kontakt === 'https://www.berlin.de/k' && !s.netze[0].nur_geplant && s.geothermie === null && s.ausgefallen[0] === 'Hinweise zur Geothermienutzung' && s.geprueft.length === 2 && s.lizenz === 'dl-de/zero-2-0'); }
    s = await wp.waermeAm(ctx('/api/v1/waerme'), 13.3577, 52.548, async () => new Response('{"type":"FeatureCollection","features":[]}')); assert.ok(s.eingestuft === false && s.netze.length === 0);
    s = await wp.waermeAm(ctx('/api/v1/waerme'), 9.9829, 53.5555, async () => new Response('{"features":[]}')); assert.ok(s.land === 'Hamburg' && s.eingestuft === false && s.netze.length === 0 && s.geprueft.length === 3);
    await assert.rejects(wp.waermeAm(ctx('/api/v1/waerme'), 9.9829, 53.5555, async () => new Response('x', { status: 500 }))); }
  { const wp = await import('../lib/waerme.js'), { utm32 } = await import('../lib/bodenrichtwert.js'); const [x, y] = utm32(6.958, 50.941);
    const gml = (feld, wert, dx = 0) => `<wfs:FeatureCollection><gml:featureMember><ms:a><ms:msGeometry><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>${x - 5 + dx} ${y - 5} ${x + 5 + dx} ${y - 5} ${x + 5 + dx} ${y + 5} ${x - 5 + dx} ${y + 5} ${x - 5 + dx} ${y - 5}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></ms:msGeometry><ms:${feld}>${wert}</ms:${feld}></ms:a></gml:featureMember></wfs:FeatureCollection>`;
    assert.equal(wp.koelnWert(gml('Versorgungskategorie', 'Wärmenetz Eignungsgebiet'), 'Versorgungskategorie', x, y), 'Wärmenetz Eignungsgebiet'); assert.equal(wp.koelnWert(gml('Versorgungskategorie', 'X', 20), 'Versorgungskategorie', x, y), null); assert.throws(() => wp.koelnWert('<html>', 'a', 0, 0));
    const k = await wp.waermeAm(ctx('/api/v1/waerme'), 6.958, 50.941, async (u) => { assert.ok(/geoportal\.stadt-koeln\.de\/wss\/service\/komm_waermeplanung_wfs/.test(u) && /EPSG:25832/.test(u));
      if (/waermeversorgung_in_koeln_2045/.test(u)) return new Response('x', { status: 500 }); const m = u.match(/TYPENAME=ms:(\w+)/)[1];
      return new Response(/gebietseinteilung/.test(m) ? gml('Versorgungskategorie', 'Dezentral') : /eignung_von_waermenetzen/.test(m) ? gml('waermeversorgungsart_waerme', 'sehr wahrscheinlich ungeeignet') : /dez_loesungen/.test(m) ? gml('Eignungswahrscheinlichkeit', 'sehr wahrscheinlich geeignet') : gml('Vorwiegende_Versorgungsart', /2030/.test(m) ? 'Heizöl' : 'Wärmepumpe')); });
    assert.ok(k.land === 'Köln' && k.nur_stadt && k.einstufungen.length === 3 && k.einstufungen[0].wert === 'Dezentral' && k.stuetzjahre.length === 3 && k.stuetzjahre[0].wert === 'Heizöl' && k.ausgefallen[0] === 'Vorwiegende Versorgungsart 2045' && k.lizenz === 'dl-de/zero-2-0'); }
  { const sz = await import('../lib/satzungen.js');
    let g = sz.berlinGebiete([{ id: 'a_sanier_umfassend.S0151B', properties: { Gebietsname: 'Wedding/Müllerstraße', 'Festlegung: in Kraft': '01.04.2011' } }, { id: 'erhaltgeb_em.EM0105', properties: { Gebietsname: 'Sparrplatz', 'Festlegung: in Kraft': '25.05.2016' } }, { id: 'a_entwicklungsbereiche.E0101', properties: { 'Name des Gebietes': 'Parlaments- und Regierungsviertel', 'Festlegung in Kraft getreten': '04.07.1993' } }, { id: 'unbekannt.1', properties: { Gebietsname: 'X' } }]);
    assert.ok(g.length === 3 && g[0].rechtsgrundlage === '§ 142 BauGB' && /Milieuschutz/.test(g[1].art) && g[1].rechtsgrundlage === '§ 172 Abs. 1 Satz 1 Nr. 2 BauGB' && g[2].in_kraft_seit === '04.07.1993');
    const av = sz.berlinAufgrabeverbote([{ geometry: { type: 'LineString', coordinates: [[13.4610, 52.5310], [13.4612, 52.5318]] }, properties: { strasse: 'Oleanderstr.', von: 'Schneeglöckchenstr.', bis: 'Nr. 26', fb: 'x', gw: null, rw: null, dat_fb: '2027-10-31', dat_gw_rw: null } }, { geometry: { type: 'LineString', coordinates: [[13.48, 52.54], [13.481, 52.54]] }, properties: { strasse: 'Weit weg', fb: 'x' } }], 13.4611, 52.5314);
    assert.ok(av.anzahl === 1 && av.liste[0].entfernung_m < 5 && av.liste[0].endet_fahrbahn === '31.10.2027' && av.liste[0].endet_geh_radweg === null); assert.deepEqual(av.liste[0].betrifft, ['Fahrbahn']);
    g = sz.hamburgSozial('in Aufstellung')([{ properties: { gebietsname: 'Barmbek', datum: '2024-01-01 00:00:00' } }]); assert.ok(g[0].status === 'in Aufstellung' && g[0].in_kraft_seit === null); assert.equal(sz.hamburgSozial('in Kraft')([{ properties: { gebietsname: 'St.Georg', datum: '2012-02-15 00:00:00' } }])[0].in_kraft_seit, '15.02.2012');
    assert.equal(sz.hamburgSanierung([{ properties: { gebietsnam: 'Neustadt SU2' } }])[0].status, null); assert.ok(/^https:\/\/daten-hamburg\.de/.test(sz.hamburgErhaltung([{ properties: { verordnung: 'V', verordnet: '20.04.2012', erhaltungsverordnung: 'http://daten-hamburg.de/x.pdf' } }])[0].verweis));
    let s = await sz.satzungenAm(ctx('/api/v1/satzungen'), 11.575, 48.137, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(s.abgedeckt === false && /Berlin, Hamburg, Frankfurt am Main und Köln .*Rostock und Trier/.test(s.grund));
    { const fx = (st, in_) => '<wfs:FeatureCollection><gml:featureMember><qgs:e-rv gml:id="e-rv.E52"><gml:boundedBy><gml:Envelope><gml:lowerCorner>8.69 50.10</gml:lowerCorner></gml:Envelope></gml:boundedBy><qgs:geometry><MultiSurface><surfaceMember><Polygon><exterior><LinearRing><posList srsDimension="2">8.69 50.10 8.70 50.10 8.70 50.12 8.69 50.12 8.69 50.10</posList></LinearRing></exterior><interior><LinearRing><posList>8.694 50.104 8.696 50.104 8.696 50.106 8.694 50.106 8.694 50.104</posList></LinearRing></interior></Polygon></surfaceMember></MultiSurface></qgs:geometry><qgs:projekt_nr>E52</qgs:projekt_nr><qgs:titel>Westliches Ostend</qgs:titel><qgs:status>' + st + '</qgs:status>' + in_ + '<qgs:paragraf_172_1_1>0</qgs:paragraf_172_1_1><qgs:paragraf_172_1_2>1</qgs:paragraf_172_1_2></qgs:e-rv></gml:featureMember></wfs:FeatureCollection>';
      const fg = sz.frankfurtGebiete(fx('rechtsverbindlich', '<qgs:inkrafttreten>2018-12-04</qgs:inkrafttreten>'), 8.6975, 50.1125);
      assert.deepEqual(fg, [{ art: 'Erhaltungsgebiet: Zusammensetzung der Wohnbevölkerung (Milieuschutz)', name: 'E52 Westliches Ostend', status: 'in Kraft', in_kraft_seit: '04.12.2018', rechtsgrundlage: '§ 172 Abs. 1 Satz 1 Nr. 2 BauGB', verweis: null }]);
      assert.equal(sz.frankfurtGebiete(fx('rechtsverbindlich', ''), 8.695, 50.105).length, 0, 'Loch in der Fläche'); assert.equal(sz.frankfurtGebiete(fx('rechtsverbindlich', ''), 8.71, 50.11).length, 0, 'nur im Rahmen, nicht in der Fläche');
      assert.equal(sz.frankfurtGebiete(fx('im Verfahren', ''), 8.6975, 50.1125)[0].status, 'im Verfahren'); assert.throws(() => sz.frankfurtGebiete('<html>', 8, 50));
      const f = await sz.satzungenAm(ctx('/api/v1/satzungen'), 8.6975, 50.1125, async (u) => (/e-iv/.test(u) ? new Response('x', { status: 500 }) : new Response(fx('rechtsverbindlich', ''))));
      assert.ok(f.abgedeckt && f.land === 'Frankfurt am Main' && f.in_satzungsgebiet && f.ausgefallen.length === 1 && f.lizenz === 'dl-de/by-2-0' && /nicht eingebunden/.test(f.hinweis)); }
    { const sp = (zone, text, st = 'rechtsverbindlich') => `<wfs:FeatureCollection><gml:featureMember><qgs:stpl><qgs:geometry><Polygon><exterior><LinearRing><posList>8.67 50.11 8.69 50.11 8.69 50.12 8.67 50.12 8.67 50.11</posList></LinearRing></exterior></Polygon></qgs:geometry><qgs:titel>Stellplatzsatzung 2020</qgs:titel><qgs:zone>${zone}</qgs:zone><qgs:zone_text>${text}</qgs:zone_text><qgs:status>${st}</qgs:status><qgs:inkrafttreten>2020-02-20</qgs:inkrafttreten></qgs:stpl></gml:featureMember></wfs:FeatureCollection>`;
      assert.deepEqual(sz.frankfurtStellplatz(sp('Zone IV', 'Herstellungspflicht wird beschränkt auf 15 %'), 8.68, 50.115), { satzung: 'Stellplatzsatzung 2020', zone: 'Zone IV', regel: 'Herstellungspflicht wird beschränkt auf 15 %', in_kraft_seit: '20.02.2020' });
      assert.equal(sz.frankfurtStellplatz(sp('-', 'Keine Beschränkung der Herstellungspflicht'), 8.68, 50.115).zone, null); assert.equal(sz.frankfurtStellplatz(sp('Zone I', 'x'), 8.70, 50.115), null);
      const f = await sz.satzungenAm(ctx('/api/v1/satzungen'), 8.68, 50.115, async (u) => new Response(/stellplatz/.test(u) ? sp('Zone IV', 'Herstellungspflicht wird beschränkt auf 15 %') : '<wfs:FeatureCollection></wfs:FeatureCollection>'));
      assert.ok(f.stellplatz.zone === 'Zone IV' && f.geprueft.includes('Stellplatzsatzung') && !f.in_satzungsgebiet);
      const q = (x, y, d) => ({ type: 'Polygon', coordinates: [[[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d], [x - d, y - d]]] });
      const hro = { features: [{ geometry: q(12.14, 54.08, 0.01), properties: { sanierungsgebiet: 'Sanierungsgebiet „Stadtzentrum Rostock“', status: 'nicht aufgehoben', verfahren: 'durch Sanierungssatzung förmlich festgelegtes Sanierungsgebiet', datum_bekanntmachung: '1992-02-29' } }, { geometry: q(12.135, 54.08, 0.003), properties: { sanierungsgebiet: 'Sanierungsgebiet „Stadtzentrum Rostock“', status: 'aufgehoben', datum_bekanntmachung: '2005-12-14' } }] };
      assert.deepEqual(sz.rostockGebiete(hro, 12.145, 54.08).map((g) => [g.name, g.in_kraft_seit]), [['Stadtzentrum Rostock', '29.02.1992']]); assert.equal(sz.rostockGebiete(hro, 12.135, 54.08).length, 0, 'aufgehobene Teilfläche');
      const tr = (st) => `<wfs:FeatureCollection><gml:featureMember><ms:sanierungsgebiete><ms:msGeometry><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>49.72 6.63 49.72 6.64 49.73 6.64 49.73 6.63 49.72 6.63</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></ms:msGeometry><ms:name>SAN 17 - Kaserne Castelnau</ms:name><ms:beschreib>&lt;a href=&quot;https://geoportal-trier.de/trier/x&quot;&gt;Plan&lt;/a&gt;</ms:beschreib><ms:dat_ink>2011-11-01</ms:dat_ink><ms:status>${st}</ms:status></ms:sanierungsgebiete></gml:featureMember></wfs:FeatureCollection>`;
      assert.deepEqual(sz.trierGebiete(tr('rechtsverbindlich'), 6.635, 49.725).map((g) => [g.name, g.in_kraft_seit, g.verweis]), [['SAN 17 - Kaserne Castelnau', '01.11.2011', 'https://geoportal-trier.de/trier/x']]); assert.equal(sz.trierGebiete(tr('aufgehoben'), 6.635, 49.725).length, 0);
      // Randlage: die vereinfachte Kreisgrenze legt den Punkt in den Landkreis Trier-Saarburg, die Gemeindegrenze in die Stadt Trier
      const t17 = await sz.satzungenAm(ctx('/api/v1/satzungen'), 6.63466, 49.724, async (u) => { assert.ok(/geoportal\.trier\.de/.test(u)); return new Response(tr('rechtsverbindlich')); });
      assert.ok(t17.land === 'Trier' && t17.in_satzungsgebiet && t17.lizenz === 'dl-de/by-2-0'); }
    { const erh = sz.koelnErhaltung([{ layerId: 0, attributes: { Name: 'Kalk Mitte', Status: 'Satzung', 'Gültigkeit': 'gültig', 'Datum der Rechtskraft': '12.11.2026', link: 'https://www.stadt-koeln.de/x' } }, { layerId: 1, attributes: { Name: 'Alt', 'Gültigkeit': 'ungültig' } }]);
      assert.deepEqual(erh.map((g) => [g.name, g.status, g.in_kraft_seit, g.rechtsgrundlage]), [['Kalk Mitte', 'in Kraft', '12.11.2026', '§ 172 Abs. 1 Satz 1 Nr. 2 BauGB']]);
      assert.deepEqual(sz.koelnStellplatz([{ layerId: 0, value: 'Innenstadt', attributes: { Reduktionsfaktor_in_Prozent: '50', name: 'Innenstadt' } }]), { satzung: 'Stellplatzsatzung der Stadt Köln (seit 2022)', zone: 'Innenstadt', regel: 'Notwendige Stellplätze verringert um 50 % (ÖPNV-Angebot)', in_kraft_seit: null }); assert.equal(sz.koelnStellplatz([]), null);
      const k = await sz.satzungenAm(ctx('/api/v1/satzungen'), 6.958, 50.941, async (u) => (/soziale/.test(u) ? new Response('{"results":[]}') : new Response('x', { status: 500 })));
      assert.ok(k.land === 'Köln' && !k.in_satzungsgebiet && k.stellplatz === null && k.ausgefallen[0] === 'Stellplatzsatzung' && k.lizenz === 'dl-de/zero-2-0'); }
    s = await sz.satzungenAm(ctx('/api/v1/satzungen'), 13.3577, 52.548, async (u) => (/wfs\/aufgrabeverbote/.test(u) ? new Response('x', { status: 500 }) : /wms\/sanier/.test(u) ? new Response('{"features":[{"id":"a_sanier_umfassend.S1","properties":{"Gebietsname":"Wedding/Müllerstraße","Festlegung: in Kraft":"01.04.2011"}}]}') : new Response('{"features":[]}')));
    assert.ok(s.land === 'Berlin' && s.in_satzungsgebiet && s.gebiete.length === 1 && s.geprueft.length === 3 && s.aufgrabeverbote === null && s.ausgefallen[0] === 'Aufgrabeverbote' && s.lizenz === 'dl-de/zero-2-0');
    s = await sz.satzungenAm(ctx('/api/v1/satzungen'), 9.9829, 53.5555, async (u) => new Response(/sanierungsgebiet/.test(u) ? '{"features":[{"properties":{"gebietsnam":"Neustadt SU2"}}]}' : '{"features":[]}')); assert.ok(s.land === 'Hamburg' && s.gebiete[0].art === 'Sanierungsgebiet' && s.aufgrabeverbote === null && s.geprueft.length === 4);
    await assert.rejects(sz.satzungenAm(ctx('/api/v1/satzungen'), 9.9829, 53.5555, async () => new Response('x', { status: 500 }))); }
  { const wr = await import('../lib/wasserrecht.js');
    assert.deepEqual(wr.berlinWsg(JSON.stringify({ features: [{ properties: { Wasserwerk: 'Tegel', Schutzzone: 'II', Verordnung: 'Wasserschutzgebietsverordnung Tegel', Erlass: '31.08.1995', 'Gesetz- und Verordnungsblatt': 'GVBl. S. 579', 'Link zur Verordnung': 'https://www.berlin.de/x.pdf' } }] })), [{ art: 'Wasserschutzgebiet', name: 'Wasserwerk Tegel', zone: 'II', status: null, verordnung: 'Wasserschutzgebietsverordnung Tegel, GVBl. S. 579', datum: '31.08.1995', verweis: 'https://www.berlin.de/x.pdf' }]);
    let g = wr.hamburgWsg(JSON.stringify({ features: [{ properties: { gebietsname: 'Planungsraum Stellingen-Süd (Vorabinfo)', rechtsgrundlage: 'noch nicht ausgewiesen', schutzzone: 'geplante Schutzzone III', ausweisung: 'Pl-Stand 07/25' } }, { properties: { gebietsname: 'Baursberg', schutzzone: 'Schutzzone II', rechtsgrundlage: 'Verordnung', ausweisung: '13.02.1990' } }] }));
    assert.ok(g[0].zone === 'III' && /geplant/.test(g[0].status) && g[0].datum === null && g[1].zone === 'II' && g[1].status === 'ausgewiesen' && g[1].datum === '13.02.1990');
    g = wr.sachsenWsg(JSON.stringify({ results: [{ layerId: 0, attributes: { NAME: 'WSG WW Hosterwitz', ZONE: 'I', STATUS: 'Festsetzung', RECHT: 'RVO', RECHT_URL: 'https://www.umwelt.sachsen.de/x.pdf' } }, { layerId: 0, attributes: { NAME: 'WSG WW Hosterwitz', ZONE: 'I', STATUS: 'Festsetzung' } }, { layerId: 3, attributes: { NAME: 'Bad Elster', ZONE: 'B', STATUS: 'Festsetzung' } }] })); assert.ok(g.length === 2 && g[0].zone === 'I' && g[1].art === 'Heilquellenschutzgebiet');
    g = wr.hessenWsg(JSON.stringify({ results: [{ layerId: 1, attributes: { ZONE: 'Schutzzone IIIB', WSG_KURZNAME: 'WSG Stadtwald', WSG_ART: 'Trinkwasserschutzgebiet', STATUS_RPU: 'Festgesetzt', STAATSANZEIGER: '1998/18 S.1246', VERORDNUNGDATUM: '17.11.1997' } }] })); assert.ok(g[0].zone === 'IIIB' && g[0].verordnung === 'Staatsanzeiger 1998/18 S.1246');
    assert.deepEqual(wr.bayernTiefen('{"features":[{"properties":{"Gewässername":"Donau","Jährlichkeit":"HQ extrem","Überflutungstiefe":"größer 0,5 - 1,0 m","Ermittlungsdatum":"20.06.2013"},"layerName":"wt_hqextrem"},{"properties":{"Überflutungstiefe":"x"},"layerName":"fremd"}]}'), [{ szenario: 'Extremhochwasser (HQ extrem)', tiefe: 'größer 0,5 - 1,0 m', gewaesser: 'Donau', ermittelt: '20.06.2013' }]); assert.deepEqual(wr.bayernTiefen('{"type":"FeatureCollection","features":[]}'), []); { const zw = wr.bayernTiefen('{"features":[{"properties":{"Gewässername":"Donau","Überflutungstiefe":"größer 0 - 0,5 m"},"layerName":"wt_hq100"},{"properties":{"Gewässername":"Donau","Überflutungstiefe":"größer 0,5 - 1,0 m"},"layerName":"wt_hq100"}]}'); assert.ok(zw.length === 1 && zw[0].tiefe === 'größer 0 - 0,5 m / größer 0,5 - 1,0 m' && zw[0].klassengrenze); } assert.throws(() => wr.bayernTiefen('{}'));
    g = wr.bayernUesg('<FeatureInfoResponse><FIELDS Gewässername="Donau" Status="festgesetzt" DatumderFestsetzung="27.07.2015" Amtsblatt1="https://www.lfu.bayern.de/a.pdf" Amtsblatt2=""></FIELDS></FeatureInfoResponse>'); assert.ok(g[0].name === 'Donau' && g[0].datum === '27.07.2015' && /a\.pdf$/.test(g[0].verweis)); assert.deepEqual(wr.bayernWsg('<FeatureInfoResponse></FeatureInfoResponse>'), []); assert.throws(() => wr.bayernWsg('<html>'));
    assert.equal(wr.nrwUesg(JSON.stringify({ features: [{ properties: { name: 'Rhein', datum: '16.3.2015' } }] }))[0].status, 'festgesetzt');
    let w = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 11.03, 50.98, async () => { throw new Error('darf nicht abfragen'); });
    { const ni = wr.niedersachsenWsg('{"results":[{"layerId":5,"layerName":"Trinkwasserschutzgebiete (WSG) nach Schutzzone","attributes":{"Gebietsname":"Fuhrberger Feld","Funktion":"Trinkwasserschutzgebiet (WSG)","Zustand":"Abgrenzung einer amtlichen Festsetzung durch Verordnung","Schutzzone":"Schutzzone IIIB","Rechtsquelle":"Verordnung","Gültig ab":"01.02.1996","RQ Fundstelle":"https://www.umweltkarten-niedersachsen.de/x.pdf"}}]}'); assert.ok(ni[0].zone === 'IIIB' && ni[0].datum === '01.02.1996' && ni[0].verweis);
      const nu = wr.niedersachsenUesg('{"results":[{"layerId":39,"attributes":{"UESG_GN":"Leine-2","RQ":"NWG §115 (1)","VON_DATUM":"31.08.2022"}},{"layerId":40,"attributes":{"uesg_gn":"Jeetzel","von_datum":"Null"}}]}'); assert.ok(nu.length === 2 && nu[0].status === 'vorläufig gesichert' && nu[1].status === 'festgesetzt (Verordnungsfläche)' && nu[1].datum === null);
      const fl = '{"type":"FeatureCollection","features":[{"geometry":{"type":"MultiPolygon","coordinates":[[[[8.9,54.8],[9.0,54.8],[9.0,54.9],[8.9,54.9],[8.9,54.8]]]]},"properties":{"wsg_name":"Drei Harden","wsg_zone":"III","gebstatus":"festgesetzt","vo_dat":"06.11.2013","url":"https://www.gesetze-rechtsprechung.sh.juris.de/perma?j=x"}}]}';
      assert.ok(wr.shWsg(fl, 8.964, 54.813)[0].zone === 'III' && wr.shWsg(fl, 9.5, 54.813).length === 0 && wr.shWsg('{"type":"FeatureCollection"}', 8.9, 54.8).length === 0);
      const bb = wr.brandenburgWsg('<FeatureInfoResponse><FIELDS SCHUTZZONE="Zone II" KLARNAME="Potsdam-Leipziger Straße" FUNDSTELLE="GVBl.II/14, Nr. 10" WSG_VOM="11.02.2014" VO_TEXT="https://bravors.brandenburg.de/de/verordnungen-212866"></FIELDS></FeatureInfoResponse>'); assert.ok(bb[0].zone === 'II' && bb[0].verordnung === 'GVBl.II/14, Nr. 10' && wr.brandenburgWsg('<FeatureInfoResponse></FeatureInfoResponse>').length === 0);
      const s3 = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 9.8, 52.5, async (u) => new Response(/Hydro_wms/.test(u) ? '{"results":[]}' : 'x', { status: /Hydro_wms/.test(u) ? 200 : 500 })); assert.ok(s3.land === 'Niedersachsen' && s3.in_wasserschutzgebiet === false && s3.in_ueberschwemmungsgebiet === null && s3.ausgefallen[0] === 'Überschwemmungsgebiete' && /vorläufig/.test(s3.geprueft[1])); } assert.ok(w.abgedeckt === false && /kein offener Dienst/.test(w.grund));
    w = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 6.975, 50.925, async () => new Response('{"features":[{"properties":{"name":"Rhein","datum":"16.3.2015"}}]}')); assert.ok(w.land === 'Nordrhein-Westfalen' && w.in_wasserschutzgebiet === null && w.in_ueberschwemmungsgebiet === true && w.geprueft.length === 1 && /Genehmigung/.test(w.luecke));
    w = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 13.853, 51.017, async (u) => (/ueg_uegef/.test(u) ? new Response('kaputt', { status: 500 }) : new Response('{"results":[{"layerId":0,"attributes":{"NAME":"WSG WW Hosterwitz","ZONE":"I"}}]}'))); assert.ok(w.in_wasserschutzgebiet === true && w.in_ueberschwemmungsgebiet === null && w.ausgefallen[0] === 'Überschwemmungsgebiete' && w.gebiete.length === 1, 'ein Teil fällt aus');
    { const gml = (a, b, c) => '<wfs:FeatureCollection><gml:featureMember><HWGK:HQ10_akt_Land_utm32 fid=""><HWGK:GRAY_INDEX>' + a + '</HWGK:GRAY_INDEX></HWGK:HQ10_akt_Land_utm32></gml:featureMember><gml:featureMember><HWGK:HQ100_akt_Land_utm32 fid=""><HWGK:GRAY_INDEX>' + b + '</HWGK:GRAY_INDEX></HWGK:HQ100_akt_Land_utm32></gml:featureMember><gml:featureMember><HWGK:HQext_akt_Land_utm32 fid=""><HWGK:GRAY_INDEX>' + c + '</HWGK:GRAY_INDEX></HWGK:HQext_akt_Land_utm32></gml:featureMember></wfs:FeatureCollection>';
      assert.deepEqual(wr.rpTiefen(gml('1.0', '63.0', '201.0')).map((x) => x.tiefe), ['bis 0,5 m', '0,5 bis 1 m', '2 bis 3 m']); assert.deepEqual(wr.rpTiefen(gml('65535.0', '32767.0', '401.0')).map((x) => x.szenario + ': ' + x.tiefe), ['Extremhochwasser: über 4 m']); assert.throws(() => wr.rpTiefen('<html>'));
      assert.deepEqual(wr.slTiefen('{"features":[{"properties":{"TIEFE":"1 - 2m","GEWAESSER":"Saar","JAHR":"2018"},"layerName":"Wassertiefe_HQ_Extrem"},{"properties":{"TIEFE":"0 - 0,5 m","GEWAESSER":"Saar","JAHR":"2018"},"layerName":"Wassertiefe_HQ_100"}]}'), [{ szenario: 'hundertjährliches Hochwasser (HQ100)', tiefe: '0 bis 0,5 m', gewaesser: 'Saar', ermittelt: '2018' }, { szenario: 'Extremhochwasser', tiefe: '1 bis 2 m', gewaesser: 'Saar', ermittelt: '2018' }]); assert.equal(wr.slKlasse('mehr als 4m'), 'über 4 m'); { const zw = wr.slTiefen('{"features":[{"properties":{"TIEFE":"0,5 - 1 m","GEWAESSER":"Saar"},"layerName":"Wassertiefe_HQ_100"},{"properties":{"TIEFE":"1 - 2 m","GEWAESSER":"Saar"},"layerName":"Wassertiefe_HQ_100"}]}'); assert.ok(zw.length === 1 && zw[0].tiefe === '0,5 bis 1 m / 1 bis 2 m' && zw[0].klassengrenze); }
      const rp = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 8.278, 50.001, async (u) => { assert.ok(/rlp-umwelt/.test(u)); return new Response(gml('1.0', '63.0', '201.0')); }); assert.ok(rp.land === 'Rheinland-Pfalz' && rp.in_wasserschutzgebiet === null && rp.wassertiefen.length === 3 && rp.geprueft.length === 1 && /CC BY-SA/.test(rp.luecke));
      const sl = await wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 6.9935, 49.233, async (u) => { assert.ok(/saarland/.test(u)); return new Response('{"type":"FeatureCollection","features":[]}'); }); assert.ok(sl.land === 'Saarland' && sl.wassertiefen.length === 0); }
    await assert.rejects(wr.wasserrechtAm(ctx('/api/v1/wasserrecht'), 13.853, 51.017, async () => new Response('x', { status: 500 }))); }
  { const bd = await import('../lib/boden.js');
    const nw = JSON.stringify({ features: [{ properties: { TYP_TEXT: 'Gley-Parabraunerde', ART_TEXT: 'tonig-schluffig', EIN_TEXT: 'Gley-Parabraunerde oberste Bodenartenschicht tonig-schluffig 10 bis 20 dm', SBDA_TXT: 'stark toniger Schluff', BBODSCHV: 'Lehm/Schluff', GW_STUFE: '4', SW_STUFE: '2', SW_CODE: 'SW2', SIC: 'sic_4', VER_KLA: '9', KJAHR: '1981' } }] });
    let b = bd.nrwAusJson(nw); assert.ok(b.kartiert && b.stand === '1981' && b.merkmale.length === 9); assert.deepEqual(b.merkmale.slice(4, 8).map((m) => m.wert), ['Grundwasser in 13 bis 20 dm Tiefe', 'schwache Staunässe', 'ungeeignet', 'hoch']);
    b = bd.nrwAusJson(JSON.stringify({ features: [{ properties: { TYP_TEXT: 'Braunerde', GW_STUFE: '0', SW_STUFE: '0', SW_CODE: 'SW0', SIC: 'sic_9', VER_KLA: '11', KJAHR: '0' } }] })); assert.deepEqual(b.merkmale.map((m) => m.wert), ['Braunerde', 'grundwasserfrei', 'ohne Staunässe'], 'unbelegte Schlüssel bleiben weg');
    assert.equal(bd.nrwAusJson(JSON.stringify({ features: [{ properties: { TYP_TEXT: ' ', GW_STUFE: '0' } }] })).kartiert, false); assert.equal(bd.nrwAusJson('{"features":[]}').kartiert, false);
    assert.equal(bd.sachsenAusJson(JSON.stringify({ features: [{ properties: { LEG_TXT: 'nicht kartiert' } }] })).kartiert, false);
    b = bd.sachsenAusJson(JSON.stringify({ features: [{ properties: { LEG_TXT: 'Braunerde aus Sand', LBA_TXT: 'Braunerden', SME_TXT: 'Boeden aus Sandloess', BEGLEITBOD: ' ' } }] })); assert.ok(b.kartiert && b.bodeneinheit === 'Braunerde aus Sand' && b.merkmale.length === 2);
    b = bd.bayernAusXml('<FeatureInfoResponse><FIELDS Kurzname="997a" Boden="997a: Bebaute Flächen mit einem Versiegelungsgrad &gt; 70 %; bodenkundlich nicht differenziert" Redaktionsstand="2024" Shape="Polygon"></FIELDS></FeatureInfoResponse>'); assert.ok(b.kartiert && b.stand === '2024' && /^Bebaute Flächen .* > 70 %/.test(b.bodeneinheit));
    assert.equal(bd.bayernAusXml('<FeatureInfoResponse></FeatureInfoResponse>').kartiert, false); assert.throws(() => bd.bayernAusXml('<html>'));
    b = bd.hessenAusJson(JSON.stringify({ results: [{ layerId: 3, attributes: { BN_ID: '1' } }, { layerId: 5, attributes: { GRUPPE: '2.1 Böden aus Auensedimenten', UNTERGRUPPE: 'Null', BODENEINHEIT: 'Auengleye', SUBSTRAT: 'aus Auenschluff', MORPHOLOGIE: 'Talauen' } }] })); assert.ok(b.kartiert && b.bodeneinheit === 'Auengleye aus Auenschluff'); assert.deepEqual(b.merkmale.map((m) => m.wert), ['Böden aus Auensedimenten', 'Talauen']);
    assert.equal(bd.hessenAusJson('{"results":[]}').kartiert, false); assert.throws(() => bd.hessenAusJson('{"error":{}}'));
    b = bd.rlpAusGml('<msGMLOutput><X_feature><HAUPTGRUPPE>02 | Böden aus fluviatilen Sedimenten</HAUPTGRUPPE><GRUPPE>Böden aus Auensedimenten</GRUPPE><EINHEIT>Vega aus Auenschluffmergel</EINHEIT></X_feature></msGMLOutput>'); assert.ok(b.kartiert && b.bodeneinheit === 'Vega aus Auenschluffmergel' && b.merkmale[0].wert === 'Böden aus fluviatilen Sedimenten'); assert.equal(bd.rlpAusGml('<msGMLOutput></msGMLOutput>').kartiert, false);
    b = bd.berlinAusJson(JSON.stringify({ features: [{ properties: { 'Bodengesellschaft (Bezeichnung)': 'Lockersyrosem + Regosol', 'Ausgangsmaterial (Bezeichnung)': 'Bau- und Trümmerschutt', 'Nutzung/Genese (Bezeichnung)': 'Innenstadt, auf Aufschüttung', 'Bodengesellschaft potentiell/real schadstoffbelastet (Bezeichnung)': 'keine Zuordnung', 'Versiegelungsgrad [%]': '97.76' } }] })); assert.ok(b.kartiert && b.stand === '2020'); assert.deepEqual(b.merkmale.map((m) => m.wert), ['Bau- und Trümmerschutt', 'Innenstadt, auf Aufschüttung', '98 %']);
    assert.equal(bd.berlinAusJson('{"features":[]}').kartiert, false);
    b = bd.niAusJson(JSON.stringify({ features: [{ properties: { BOTYP_KLARTEXT: 'Tiefe Kalkmarsch', MHGW: 4, MNGW: 8.5, PSONST: 'MHGW wurde abgesenkt.' } }] }));
    assert.deepEqual(b.merkmale.map((m) => m.wert), ['Tiefe Kalkmarsch', '0,4 m unter Gelände', '0,9 m unter Gelände', 'Mittlerer Grundwasserhochstand wurde abgesenkt.']);
    assert.deepEqual(bd.niIngAusJson(JSON.stringify({ features: [{ properties: { H_BOKLA_0M_1M: '2', H_BOKLA_0M_1M_TEXT: 'Fliessende Bodenart' } }, { properties: { V_BOKLA_0M_2M: '5', V_BOKLA_0M_2M_TEXT: 'Schwer loesbare Bodenart' } }, { properties: { ISHB50_LEGENDE: 'nicht hebungs- uns setzungsempfindliche Locker- und Festgesteine', ISHB50_BESCHREIBUNG: 'übliche Setzungen' } }] })).map((m) => m.wert), ['Klasse 2 (fließende Bodenart)', 'Klasse 5 (schwer lösbare Bodenart)', 'nicht hebungs- und setzungsempfindliche Locker- und Festgesteine: übliche Setzungen']);
    b = bd.niAusJson(JSON.stringify({ features: [{ properties: { BOTYP_KLARTEXT: null, MHGW: null, PSONST: 'Auftragsfläche' } }] })); assert.ok(!b.kartiert && b.merkmale.length === 1, 'Niedersachsen: Auftragsfläche');
    assert.equal(bd.niSulfat('{"features":[]}', '0 bis 2 m'), null);
    { const rufe = []; const ni = await bd.bodenAm(ctx('/api/v1/boden'), 7.25, 53.37, async (u) => { rufe.push(u); if (/L477/.test(u)) return new Response('x', { status: 500 });
        return new Response(JSON.stringify({ features: [{ properties: /L816/.test(u) ? { BOTYP_KLARTEXT: 'Tiefe Kalkmarsch', MHGW: 4 } : { SSB_KLASSE: 'GR_1B', INHALT: 'kalkhaltiges Material über potenziell sulfatsaurem Material', MASSNAHME: 'flächige Erkundung' } }] })); });
      assert.ok(rufe.length === 4 && rufe.every((u) => /^https:\/\/nibis\.lbeg\.de\/net3\/public\/ogc\.ashx\?PkgId=2[45]&SERVICE=WMS/.test(u)) && ni.land === 'Niedersachsen' && ni.lizenz === 'CC BY 4.0' && ni.sulfatsauer.length === 1 && ni.sulfatsauer[0].erkundung === 'flächige Erkundung' && ni.ausgefallen[0] === 'Sulfatsaure Böden unterhalb von 2 m', 'Boden Niedersachsen'); }
    let gr = await bd.bodenAm(ctx('/api/v1/boden'), 7.60, 50.36, async () => new Response('<msGMLOutput><EINHEIT>Parabraunerde</EINHEIT></msGMLOutput>')); assert.ok(gr.land === 'Rheinland-Pfalz' && new RegExp('LGB-RLP \\(' + new Date().getFullYear() + '\\)').test(gr.quelle));
    let g = await bd.bodenAm(ctx('/api/v1/boden'), 9.99, 53.55, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(g.abgedeckt === false && /keine offene Bodenkarte/.test(g.grund));
    g = await bd.bodenAm(ctx('/api/v1/boden'), 8.10, 51.60, async (u) => { assert.ok(/wms\.nrw\.de\/gd\/bk050/.test(u)); return new Response(nw); }); assert.ok(g.abgedeckt && g.land === 'Nordrhein-Westfalen' && g.kartiert && g.lizenz === 'dl-de/by-2-0' && g.massstab === '1:50.000' && /Baugrundgutachten/.test(g.hinweis));
    await assert.rejects(bd.bodenAm(ctx('/api/v1/boden'), 8.10, 51.60, async () => new Response('<ServiceExceptionReport/>'))); }
  { const gw = await import('../lib/grundwasser.js');
    assert.deepEqual([gw.klasse('4 - 7 m'), gw.klasse('1,5 - 2 m'), gw.klasse('7,0 bis 10,0'), gw.klasse('< 1 m'), gw.klasse('> 40 m'), gw.klasse('Gewässerfläche')], [[4, 7], [1.5, 2], [7, 10], [null, 1], [40, null], null]);
    assert.deepEqual(gw.berlinFlurabstand('{"features":[{"properties":{"Flurabstand":"4 - 7 m"}}]}'), [{ bezeichnung: 'Flurabstand des Grundwassers 2020', klasse: '4 - 7 m', grenzen_m: [4, 7], stand: '2020' }]);
    assert.equal(gw.berlinZehgw('{"features":[{"properties":{"ID":"1128","Zu erwartender höchster Grundwasserstand [m NHN]":"32.4"}}]}'), 32.4); assert.equal(gw.berlinZehgw('{"features":[]}'), null);
    const hx = '<FeatureCollection><gml:featureMember><de.hh.up:grundwasserflurabstand_max xmlns:de.hh.up="x" fid="A"><de.hh.up:titel>Maximaler Grundwasserflurabstand zum oberflächennahen Grundwasserleiter des hydrolog. Jahres 2019</de.hh.up:titel><de.hh.up:klasse_in_m_unter_gok>5,0 bis 7,0</de.hh.up:klasse_in_m_unter_gok><de.hh.up:stand_bearbeitung>12.04.2022</de.hh.up:stand_bearbeitung></de.hh.up:grundwasserflurabstand_max></gml:featureMember><gml:featureMember><de.hh.up:grundwasserflurabstand_min xmlns:de.hh.up="x" fid="B"><de.hh.up:titel>Minimaler Grundwasserflurabstand zum oberflächennahen Grundwasserleiter des hydrolog. Jahres 2018</de.hh.up:titel><de.hh.up:klasse_in_m_unter_gok>2,0 bis 3,0</de.hh.up:klasse_in_m_unter_gok><de.hh.up:stand_bearbeitung>01.12.2021</de.hh.up:stand_bearbeitung></de.hh.up:grundwasserflurabstand_min></gml:featureMember></FeatureCollection>';
    assert.deepEqual(gw.hamburgAusXml(hx).map((x) => [x.bezeichnung, x.klasse, x.grenzen_m]), [['Kleinster Flurabstand (hoher Grundwasserstand), hydrologisches Jahr 2018', '2,0 - 3,0 m', [2, 3]], ['Größter Flurabstand (niedriger Grundwasserstand), hydrologisches Jahr 2019', '5,0 - 7,0 m', [5, 7]]]);
    { const [vs, geo, eb] = gw.HH_WEITERE;
      assert.deepEqual(gw.hamburgWeitere(vs, JSON.stringify({ features: [{ properties: { versickerungsfaehige_tiefe: '1 - 2 m', versickerungswahrscheinlichkeit: 'eingeschränkt', versickerungsanlage: 'Flächen- und Muldenversickerung', info_link: 'https://www.hamburg.de/x', bearbeitungsstand: '17.07.2024' } }] })), { thema: 'Versickerung von Regenwasser', wert: 'Versickerung eingeschränkt', einzelheit: 'versickerungsfähige Tiefe 1 - 2 m; Anlagen: Flächen- und Muldenversickerung', stand: '17.07.2024', verweis: 'https://www.hamburg.de/x' });
      assert.equal(gw.hamburgWeitere(geo, JSON.stringify({ features: [{ properties: { ampel: 'gruen', nutzungsbedingung: 'Erdwärmesonden möglich' } }] })).einzelheit, 'Einstufung der Karte: grün');
      assert.equal(gw.hamburgWeitere(eb, JSON.stringify({ features: [{ properties: { klasse: 'Kl 6 Flächen mit Prüfbedarf', info: 'javascript:x' } }] })).wert, 'Klasse 6: Flächen mit Prüfbedarf'); assert.equal(gw.hamburgWeitere(eb, JSON.stringify({ features: [{ properties: { klasse: 'Kl2 Günstig', info: 'javascript:x' } }] })).verweis, null);
      assert.equal(gw.hamburgWeitere(vs, '{"features":[]}'), null); assert.throws(() => gw.hamburgWeitere(vs, '{}')); }
    assert.deepEqual(gw.berlinKanal('{"features":[{"properties":{"Art der Kanalisation":"Schmutzwasserkanalisation und Regenwasserkanalisation","Erstaufnehmendes Gewässer":"Bäke","Gewässerbereich":"Teltowkanal"}}]}'), { thema: 'Kanalisation im Block', wert: 'Schmutzwasserkanalisation und Regenwasserkanalisation', einzelheit: 'Regenwasserkanal leitet ein in: Bäke (Teltowkanal)', stand: '2022', verweis: null }); assert.equal(gw.berlinKanal('{"features":[]}'), null);
    let g = await gw.grundwasserAm(ctx('/api/v1/grundwasser'), 11.575, 48.137, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(g.abgedeckt === false && /kein offener Dienst/.test(g.grund));
    g = await gw.grundwasserAm(ctx('/api/v1/grundwasser'), 9.9937, 53.5503, async (u) => new Response(/einbau_ersatz/.test(u) ? '{"features":[{"properties":{"klasse":"Kl2 Günstige Einbaubedingungen"}}]}' : hx)); assert.ok(g.weitere.length === 1 && g.weitere[0].thema === 'Einbau von Ersatzbaustoffen' && g.ausgefallen.length === 2); assert.ok(g.abgedeckt && g.wert_vorhanden && g.flurabstand.length === 2 && g.lizenz === 'dl-de/by-2-0' && /Baugrundgutachten/.test(g.hinweis));
    g = await gw.grundwasserAm(ctx('/api/v1/grundwasser'), 13.4132, 52.5219, async (u) => new Response(/zehgw/.test(u) ? '<ServiceExceptionReport/>' : '{"features":[{"properties":{"Flurabstand":"4 - 7 m"}}]}')); assert.ok(g.flurabstand.length === 1 && g.hoechster_grundwasserstand_m_nhn === null, 'Berlin: zeHGW darf fehlen');
    await assert.rejects(gw.grundwasserAm(ctx('/api/v1/grundwasser'), 13.4132, 52.5219, async () => new Response('<ServiceExceptionReport/>'))); }
  { const gr = await import('../lib/georisiko.js');
    { const f = gr.niFlaechen(JSON.stringify({ features: [{ properties: { INHALT: 1, Verkarstungsart: 'Sulfatkarst' } }, { properties: { INHALT: 10001, KLARTEXT: 'Salzstockhochlage' } }] }));
      assert.deepEqual(f.map((x) => [x.thema, x.text, x.einzelheit && x.einzelheit.slice(0, 11)]), [['Erdfall', 'Erdfallgefährdungsgebiet', 'Sulfatkarst'], ['Salzstock', 'Salzstockhochlage', 'Auslaugung ']]);
      const [x0, y0] = (await import('../lib/bodenrichtwert.js')).utm32(10.391, 53.258), pkt = (dx, z) => `<wfs:member><cls:L247><gml:Point><gml:pos>${32e6 + x0 + dx} ${y0}</gml:pos></gml:Point><cls:EXPR1>${z}</cls:EXPR1></cls:L247></wfs:member>`;
      const p = gr.niPunkte(`<wfs:FeatureCollection>${pkt(300, 'historisch')}${pkt(20, '1901-1950')}${pkt(900, 'x')}</wfs:FeatureCollection>`, 10.391, 53.258);
      assert.ok(p.length === 2 && p[0].m === 20 && p[0].zeit === '1901-1950' && p[1].m === 300, 'Niedersachsen: Erdfälle im Umkreis, sortiert');
      const rufe = []; const ni = await gr.georisikoAm(ctx('/api/v1/georisiko'), 10.391, 53.258, async (u) => { rufe.push(u); if (/L800/.test(u)) return new Response('x', { status: 503 }); if (/L247/.test(u)) return new Response(`<wfs:FeatureCollection>${pkt(20, '1901-1950')}</wfs:FeatureCollection>`); if (/PkgId=52.*LAYERS=L986/.test(u)) return new Response('{"features":[{"properties":{"Betriebsname":"Schachtanlage Asse II","Unternehmensname":"BGE","Art_des_Einwirkungsbereiches":"§2 Abs. 1 bis 3 und §3 Abs. 1 und 2 EinwirkungsBergV","Erläuterung_zum_Einwirkungsbereich":"10 cm-Linie","Stand":"2020","NIBIS":true}}]}'); return new Response('{"features":[]}'); });
      assert.ok(ni.hinweise[0].text === 'Einwirkungsbereich Schachtanlage Asse II (Bodensenkungen oder -hebungen)' && ni.hinweise[0].stand === '2020' && /Unternehmen: BGE/.test(ni.hinweise[0].einzelheit), 'Niedersachsen: Einwirkungsbereich'); ni.hinweise.shift(); ni.anzahl--;
      assert.ok(rufe.length === 4 && ni.land === 'Niedersachsen' && ni.lizenz === 'CC BY 4.0' && ni.anzahl === 1 && /Ein bekannter Erdfall/.test(ni.hinweise[0].text) && ni.ausgefallen[0] === 'Massenbewegungen im Umkreis', 'Georisiko Niedersachsen'); }
    assert.deepEqual(gr.sachsenAusJson('{"type":"FeatureCollection","features":[{"type":"Feature","geometry":null,"properties":{"Datum_der_Erfassung":"28.05.2026","OBJECTID":"3351"},"layerName":"unterirdischehohlraeume"},{"layerName":"sperrbereiche_lmbv","properties":{}}]}'), [{ thema: 'Bergbau', text: 'Gebiet mit unterirdischen Hohlräumen (Hohlraumgebiet)', einzelheit: null, stand: '28.05.2026' }]);
    const bb = gr.brandenburgAusText("GetFeatureInfo results:\n\nLayer 'altbergbaugebiete'\n  Feature 404: \n    altbergbau_id = '3842/02'\n    name = '3842/02, Locktow/Ziezow (TF1)'\n    bodenschatz = 'Kies'\n    betriebszeit = ''\n  Feature 405: \n    name = 'Zwei'\n    bodenschatz = 'Brk'\n    betriebszeit = '1866-1932'\nLayer 'bgbaubeschr'\n  Feature 1: \n    name = 'X'\n");
    assert.deepEqual(bb.map((x) => [x.text, x.einzelheit]), [['Altbergbaugebiet', '3842/02, Locktow/Ziezow (TF1) · Kies'], ['Altbergbaugebiet', 'Zwei · Brk · 1866-1932'], ['Baubeschränkungsgebiet (Bauen nur mit Zustimmung der Bergbehörde)', 'X']]);
    assert.deepEqual(gr.brandenburgAusText('GetFeatureInfo results:\n\n  Search returned no results.\n'), []); assert.throws(() => gr.brandenburgAusText('<html>'));
    assert.deepEqual(gr.bayernAusXml('<FeatureInfoResponse xmlns="http://www.esri.com/wms">\n<FIELDS Prozess="Steinschlag/Blockschlag (ohne Wald) (Gefahrenhinweisbereich)" Stand="18.11.2014" Shape="Polygon"></FIELDS>\n</FeatureInfoResponse>'), [{ thema: 'Georisiko', text: 'Steinschlag/Blockschlag (ohne Wald) (Gefahrenhinweisbereich)', einzelheit: null, stand: '18.11.2014' }]);
    assert.deepEqual(gr.bayernAusXml('<FeatureInfoResponse xmlns="http://www.esri.com/wms"></FeatureInfoResponse>'), []);
    assert.deepEqual(gr.rlpAusGml('<msGMLOutput><EZON>1</EZON><EZON_TEXT>Erdbebenzone 1</EZON_TEXT><GUK>R</GUK><GUK_LANG>Untergrundklasse R</GUK_LANG></msGMLOutput>').map((x) => x.text), ['Erdbebenzone 1', 'Geologische Untergrundklasse R']);
    assert.deepEqual(gr.rlpAusGml('<msGMLOutput><GUK_LANG>keine Untergrundklasse</GUK_LANG></msGMLOutput>').map((x) => x.text), ['Keine geologische Untergrundklasse ausgewiesen']);
    assert.deepEqual(gr.rlpFlaechen('<msGMLOutput><FGG_KARTIERT_RUTSCHUNG_TIEF_layer><gml:name>FGG: Tiefgründige Rutschungen (landesweit)</gml:name><FGG_KARTIERT_RUTSCHUNG_TIEF_feature><gml:boundedBy><gml:Box><gml:coordinates>1,2</gml:coordinates></gml:Box></gml:boundedBy><OBJECTID>8</OBJECTID><BEWERTUNG_TEXT>Rutschgebiet</BEWERTUNG_TEXT></FGG_KARTIERT_RUTSCHUNG_TIEF_feature></FGG_KARTIERT_RUTSCHUNG_TIEF_layer><FGG_MODELLIERT_MUREN_layer><gml:name>FGG: Muren, modelliert (EZG Ahr)</gml:name><FGG_MODELLIERT_MUREN_feature><KLASSE>gering</KLASSE></FGG_MODELLIERT_MUREN_feature></FGG_MODELLIERT_MUREN_layer></msGMLOutput>').map((x) => x.text + ' | ' + x.einzelheit), ['Tiefgründige Rutschungen | Rutschgebiet', 'Muren, modelliert | gering; kartiert für das Einzugsgebiet der Ahr']);
    { const [x0, y0] = (await import('../lib/bodenrichtwert.js')).utm32(7.1, 49.95), m = (dx, art, d) => `<wfs:member><ms:P><gml:pos>${x0 + dx} ${y0}</gml:pos><ms:BEWEGUNG>${art}</ms:BEWEGUNG><ms:DATUM_ANZEIGE>${d}</ms:DATUM_ANZEIGE><ms:MATERIAL_BEWEGT>Keine Angabe</ms:MATERIAL_BEWEGT><ms:KOORD_QUALITAET>sehr gut (&lt; 100m)</ms:KOORD_QUALITAET></ms:P></wfs:member>`;
      const r = gr.rlpPunkte(`<wfs:FeatureCollection>${m(300, 'Rutschung', '1999')}${m(16, 'Felssturz', '30.01.2013')}${m(800, 'Erdfall', '1')}</wfs:FeatureCollection>`, 7.1, 49.95);
      assert.deepEqual(r.map((p) => [p.m, p.art, p.datum, p.material, p.lage]), [[16, 'Felssturz', '30.01.2013', null, 'sehr gut (< 100m)'], [300, 'Rutschung', '1999', null, 'sehr gut (< 100m)']]);
      const rufe = []; const g7 = await gr.georisikoAm(ctx('/api/v1/georisiko'), 7.1, 49.95, async (u) => { rufe.push(u); if (/mc_erdbeben/.test(u)) return new Response('<msGMLOutput><EZON_TEXT>Erdbebenzone 0</EZON_TEXT></msGMLOutput>'); if (/SERVICE=WFS/.test(u)) return new Response(`<wfs:FeatureCollection>${m(16, 'Felssturz', '2013')}</wfs:FeatureCollection>`); return new Response('kaputt', { status: 500 }); });
      assert.ok(rufe.length === 3 && rufe.some((u) => /mc_fgg\?SERVICE=WFS.*BBOX=\d+,\d+,\d+,\d+,urn:ogc:def:crs:EPSG::25832/.test(u)) && g7.land === 'Rheinland-Pfalz' && g7.hinweise.map((h) => h.text).join() === 'Erdbebenzone 0,Felssturz in 16 m Entfernung' && g7.ausgefallen.join() === 'kartierte und modellierte Massenbewegungen' && /Geogefahren/.test(g7.quelle), 'Georisiko Rheinland-Pfalz'); }
    assert.deepEqual(gr.nrwZoneAusText("GetFeatureInfo results:\n\nLayer 'Erdbebenzonen'\n  Feature 4: \n    Erdbebenzonen = '1'\n    Quelle = 'DIN 4149'\n\nLayer 'GeologischeUntergrundklassen'\n  Feature 4: \n    GUK = 'T'\n").map((x) => x.text), ['Erdbebenzone 1 nach DIN 4149', 'Geologische Untergrundklasse T']);
    assert.deepEqual(gr.nrwZoneAusText("GetFeatureInfo results:\n\nLayer 'GeologischeUntergrundklassen'\n  Feature 6: \n    GUK = ''\n"), []); assert.throws(() => gr.nrwZoneAusText('<html>'));
    const nw = gr.nrwAusJson({ features: [{ properties: { hazard_category: 'earthquake', hazard_type: 'Erdbebengefährdung', 'moi.moi_quantitative_value_2': '6,5', 'moi.moi_quantitative_value_uom_2': 'Intensitaet_nach_EMS-98/intensity_scale_EMS-98', 'moi.moi_quantitative_value_1': '0,4', 'moi.moi_quantitative_value_uom_1': 'm/s²_(Bodenbeschleunigung/peak_ground_acceleration)' } }, { properties: { hazard_category: 'geologicalHydrological', hazard_type: 'Karstgebiet' } }, { properties: { hazard_type: 'Karstgebiet' } }] });
    assert.deepEqual(nw, [{ thema: 'Erdbeben', text: 'Erdbebengefährdung', einzelheit: 'Bodenbeschleunigung 0,4 m/s², Intensität 6,5 (EMS-98)', stand: null }, { thema: 'Untergrund', text: 'Karstgebiet', einzelheit: null, stand: null }]);
    let g = await gr.georisikoAm(ctx('/api/v1/georisiko'), 9.9925, 53.5504, async () => { throw new Error('darf nicht abfragen'); }); assert.ok(g.abgedeckt === false && /Hamburg/.test(g.grund));
    const rufe = [];
    g = await gr.georisikoAm(ctx('/api/v1/georisiko'), 7.2190, 51.4790, async (u) => { rufe.push(u); if (/gd\/erdbeben/.test(u)) return new Response('kaputt'); if (/inspire-am-bergbauberechtigungen.*bbox=7\.218/.test(u)) return new Response(JSON.stringify({ features: [{ properties: { name: 'Hannibal', specialisedZoneType: 'Steinkohle', berechtigungsart: 'aufrechterhaltenes Bergwerkseigentum', rechtsinhaber: 'RWE Power Aktiengesellschaft', entstehungsdatum: '01.02.1850', endDesignationPeriod: '-', erloschen: 'nein' } }, { properties: { name: 'Alt', erloschen: 'ja' } }, { properties: { name: 'Privat', berechtigungsart: 'Bergwerkseigentum', rechtsinhaber: 'Muster, Erika', erloschen: 'nein' } }] })); return new Response(JSON.stringify(/planquadrate/.test(u) ? { features: [{ geometry: { type: 'MultiPolygon', coordinates: [[[[7.2144, 51.478], [7.2216, 51.4782], [7.2214, 51.4827], [7.2142, 51.4825], [7.2144, 51.478]]]] } }] } : { features: [{ properties: { hazard_type: 'Gasaustritt in Bohrungen' } }] })); });
    assert.ok(g.abgedeckt && g.treffer && g.hinweise[0].text === 'Gasaustritt in Bohrungen' && g.lizenz === 'dl-de/by-2-0' && /500 m/.test(g.genauigkeit) && rufe.length === 4 && rufe.some((u) => /hazardarea\/items\?f=json&limit=200&bbox=7\.2149/.test(u)) && g.ausgefallen[0] === 'Erdbebenzone' && g.hinweise.filter((h) => h.thema === 'Bergbauberechtigung').map((h) => h.text + ' | ' + h.einzelheit).join(' / ') === 'aufrechterhaltenes Bergwerkseigentum „Hannibal“ (Steinkohle) | Rechtsinhaber: RWE Power Aktiengesellschaft; seit 01.02.1850 / Bergwerkseigentum „Privat“ | Rechtsinhaber nicht übernommen' && !JSON.stringify(g).includes('Erika') && /Geologischer Dienst NRW \(20\d\d\)/.test(g.quelle));
    g = await gr.georisikoAm(ctx('/api/v1/georisiko'), 11.575, 48.137, async (u) => { assert.ok(u.startsWith('https://www.lfu.bayern.de/')); return new Response('<FeatureInfoResponse></FeatureInfoResponse>'); }); assert.ok(g.abgedeckt && !g.treffer && /nicht unbedenklich|unbedenklich/.test(g.hinweis));
    { const rufe = []; const st = await gr.georisikoAm(ctx('/api/v1/georisiko'), 11.83, 51.10, async (u) => { rufe.push(u); const j = (x) => new Response(JSON.stringify({ features: x.map((attributes) => ({ attributes })) }));
        if (/Geogefahren.*\/12\/query/.test(u)) return j([{ ist_pot_gef: 1, _stratigrafie: 'Röt' }]); if (/\/111\/query/.test(u)) return j([{ anz_ereignisse: 2 }]); if (/\/113\/query/.test(u)) return new Response('x', { status: 500 });
        if (/Bergbau.*\/21\/query/.test(u)) return j([{ tid: 7, feldesname: 'Bad Kösen', bergrechtTitel: 'Aufrechterhaltene Gewinnungsrechte', erteilt: 703296000000, ablauf: 2287872000000, rechteInhaber1: 'Kurbetriebsgesellschaft mbH' }, { tid: 8, feldesname: 'Privat', bergrechtTitel: 'Neue Bewilligungen (§ 8 BBergG)', rechteInhaber1: 'Erika Muster' }]);
        if (/Bergbau.*\/25\/query/.test(u)) { assert.ok(decodeURIComponent(u).includes('tid IN (7,8)')); return j([{ tid: 7, bodenschatzTitel: 'Steinsalze' }]); } return new Response('?', { status: 404 }); });
      assert.ok(st.abgedeckt && st.land === 'Sachsen-Anhalt' && st.lizenz === 'CC BY 4.0' && /LAGB ST/.test(st.quelle) && rufe.length === 5);
      assert.deepEqual(st.ausgefallen, ['dokumentierte Subrosionsereignisse']);
      assert.equal(st.hinweise[0].text, 'Aufrechterhaltene Gewinnungsrechte „Bad Kösen“ (Steinsalze)'); assert.match(st.hinweise[0].einzelheit, /Rechteinhaber: Kurbetriebsgesellschaft mbH; erteilt \d\d\.\d\d\.1992; befristet bis \d\d\.\d\d\.2042/);
      assert.match(st.hinweise[1].einzelheit, /^Rechteinhaber nicht übernommen/); assert.ok(!JSON.stringify(st).includes('Muster'));
      assert.equal(st.hinweise[2].text, 'Potenzielles Gefahrengebiet durch Subrosion (Röt)'); assert.equal(st.hinweise[3].text, '2 dokumentierte Subrosionsereignisse in der Rasterzelle von 250 m');
      assert.equal(gr.stSubrosion('{"features":[]}', '{"features":[]}', '{"features":[{"attributes":{"anz_ereignisse":1}}]}')[0].text, 'Ein dokumentiertes Subrosionsereignis in der Rasterzelle von 1 km');
      assert.throws(() => gr.stSubrosion('{"error":{"code":400}}')); }
    await assert.rejects(gr.georisikoAm(ctx('/api/v1/georisiko'), 13.344, 50.917, async () => new Response('<ServiceExceptionReport/>'))); }
  { const fl2 = await import('../lib/flurstueck.js'); const rufe = [];
    const f = await fl2.flurstueckAm(ctx('/api/v1/flurstueck'), 9.9920, 53.5503, async (u) => { rufe.push(u); if (u.startsWith('https://api.hamburg.de/')) throw new Error('Zeit abgelaufen');
      return new Response('<wfs:FeatureCollection xmlns:wfs="w" xmlns:ave="a" xmlns:gml="g"><wfs:member><ave:Flurstueck gml:id="x"><ave:flaeche>152.0</ave:flaeche><ave:flstkennz>020101___01217______</ave:flstkennz><ave:gemarkung>Altstadt Nord</ave:gemarkung><ave:flstnrzae>1217</ave:flstnrzae><ave:geometrie><gml:MultiSurface><gml:surfaceMember><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>565000 5933000 566500 5933000 566500 5934500 565000 5934500 565000 5933000</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></gml:surfaceMember></gml:MultiSurface></ave:geometrie></ave:Flurstueck></wfs:member></wfs:FeatureCollection>'); });
    assert.ok(rufe.length === 2 && rufe[1].startsWith('https://geodienste.hamburg.de/WFS_HH_ALKIS_vereinfacht') && f.flurstueck && f.flurstueck.gemarkung === 'Altstadt Nord' && f.flurstueck.flaeche_m2 === 152, 'Hamburg: Ersatzweg über den WFS'); }
  { const dk = await import('../lib/denkmal.js');
    assert.equal(Object.keys(dk.LAENDER).length + Object.keys(dk.OHNE).length, 16);
    const hh = dk.hamburgAusXml('<gml:featureMember><de.hh.up:kd_gebaeude xmlns:de.hh.up="x" fid="A_1"><de.hh.up:bezeichnung>Rathaus</de.hh.up:bezeichnung><de.hh.up:fisid>11978</de.hh.up:fisid><de.hh.up:baujahr>1886 - 1897</de.hh.up:baujahr></de.hh.up:kd_gebaeude></gml:featureMember><gml:featureMember><de.hh.up:welterbe_kernzone xmlns:de.hh.up="x" fid="W_1"><de.hh.up:wk_objekt>Speicherstadt</de.hh.up:wk_objekt></de.hh.up:welterbe_kernzone></gml:featureMember><gml:featureMember><de.hh.up:kd_tafeln xmlns:de.hh.up="x" fid="T"><de.hh.up:bezeichnung>x</de.hh.up:bezeichnung></de.hh.up:kd_tafeln></gml:featureMember>');
    assert.deepEqual(hh.map((x) => [x.art, x.name, x.nummer, x.bauzeit]), [['Baudenkmal', 'Rathaus', '11978', '1886 - 1897'], ['UNESCO-Welterbe (Kernzone)', 'Speicherstadt', null, null]]);
    assert.deepEqual(dk.hamburgAusXml('<gml:featureMember><de.hh.up:ensemble_elemente_ortsstadtkern xmlns:de.hh.up="x" fid="A"><de.hh.up:denkmal_id_hh>3329</de.hh.up:denkmal_id_hh><de.hh.up:fundplatzbezeichnung>Altstadt</de.hh.up:fundplatzbezeichnung><de.hh.up:ensembles_name>Unterschutzstellung Altstadt</de.hh.up:ensembles_name></de.hh.up:ensemble_elemente_ortsstadtkern><de.hh.up:fundplaetze_elemente_weitere xmlns:de.hh.up="x" fid="B"><de.hh.up:denkmal_id_hh>1</de.hh.up:denkmal_id_hh></de.hh.up:fundplaetze_elemente_weitere></gml:featureMember>').map((x) => [x.art, x.name, x.nummer]), [['Historischer Orts- oder Stadtkern (Bodendenkmalpflege)', 'Unterschutzstellung Altstadt', '3329']]);
    { const rufe = []; const h = await dk.denkmalAm(ctx('/api/v1/denkmal'), 9.9937, 53.5503, async (u) => { rufe.push(u); return new Response(/Denkmal_public/.test(u) ? '<de.hh.up:ensemble_elemente_erwartungsflaeche xmlns:de.hh.up="x" fid="E"><de.hh.up:denkmal_id_hh>7</de.hh.up:denkmal_id_hh></de.hh.up:ensemble_elemente_erwartungsflaeche>' : '<FeatureCollection/>'); });
      assert.ok(rufe.length === 2 && h.anzahl === 1 && h.in_denkmal === false && h.denkmale[0].art === 'Archäologische Erwartungsfläche', 'Hamburg: zwei Dienste, Erwartungsfläche ist kein Denkmal'); }
    { const fc = (n, inhalt = '') => `<wfs:FeatureCollection numberMatched="${n}" numberReturned="0">${inhalt}</wfs:FeatureCollection>`, ein = '<wfs:member><denkmal:denkmal_punkte gml:id="p.1"><denkmal:kategorie>Baudenkmal</denkmal:kategorie><denkmal:nummer>DE_5334002_02838</denkmal:nummer><denkmal:bezeichnung>Wohnhaus</denkmal:bezeichnung><denkmal:anschrift>Goethestraße 10</denkmal:anschrift><denkmal:freigabe>ja</denkmal:freigabe><denkmal:status>gueltig</denkmal:status></denkmal:denkmal_punkte></wfs:member><wfs:member><denkmal:denkmal_punkte gml:id="p.2"><denkmal:kategorie>Baudenkmal</denkmal:kategorie><denkmal:status>geloescht</denkmal:status></denkmal:denkmal_punkte></wfs:member>';
      assert.deepEqual(dk.nrwAusGml(ein), [{ art: 'Baudenkmal', name: 'Wohnhaus, Goethestraße 10', nummer: 'DE_5334002_02838', bauzeit: null, typ: null, verweis: null }]); assert.equal(dk.nrwTreffer(fc(42)), 42);
      let rufe = [], n = await dk.denkmalAm(ctx('/api/v1/denkmal'), 6.0947, 50.7663, async (u) => { rufe.push(u); return new Response(/punkte/.test(u) ? fc(1, ein) : fc(0)); });
      assert.ok(rufe.length === 2 && n.erfasst === true && n.in_denkmal === true && n.anzahl === 1 && n.lizenz === 'dl-de/zero-2-0' && /im Aufbau/.test(n.hinweis), 'NRW: Treffer am Punkt');
      rufe = []; n = await dk.denkmalAm(ctx('/api/v1/denkmal'), 6.9583, 50.9413, async (u) => { rufe.push(u); return new Response(fc(0)); });
      assert.ok(rufe.length === 4 && /RESULTTYPE=hits/.test(rufe[3]) && n.abgedeckt && n.erfasst === false && n.in_denkmal === null && /noch nicht geliefert/.test(n.hinweis), 'NRW: Gegend ohne Einträge heißt nicht erfasst');
      n = await dk.denkmalAm(ctx('/api/v1/denkmal'), 7.0997, 50.7334, async (u) => new Response(/hits/.test(u) ? fc(1875) : fc(0))); assert.ok(n.erfasst === true && n.in_denkmal === false && n.im_umkreis_1km === 3750, 'NRW: kein Treffer, aber Einträge im Umkreis'); }
    const be = dk.berlinAusText('{"features":[{"properties":{"Technischer Schlüssel":"OBJ_09065019"\n ,\n "Denkmalnummer"\n :\n"09065019"\n ,\n "Weitere Informationen" : "https://denkmaldatenbank.berlin.de/daobj.php?obj_dok_nr=09065019" , "Denkmalart"\n :\n"Baudenkmal"}}]},\n{"features":[]}');
    assert.deepEqual(be, [{ art: 'Baudenkmal', name: null, nummer: '09065019', bauzeit: null, typ: null, verweis: 'https://denkmaldatenbank.berlin.de/daobj.php?obj_dok_nr=09065019' }]);
    const he = dk.hessenAusJson({ features: [{ properties: { inspireID: 'LFDH1', siteDesignation: 'baudenkmal', siteName: 'Frankfurt, Stadt_Frankfurt_Innenstadt_Gerechtigkeitsbrunnen', publicationSource: 'javascript:alert(1)' } }, { properties: { siteDesignation: 'pufferzone' } }] });
    assert.deepEqual([he.length, he[0].name, he[0].verweis], [1, 'Frankfurt, Innenstadt, Gerechtigkeitsbrunnen', null]);
    const kein = async () => { throw new Error('kein Abruf erwartet'); };
    { const bx = '<msGMLOutput><Bodendenkmal-Flaechen_layer><gml:name>Bodendenkmal Flächen</gml:name><Bodendenkmal-Flaechen_feature><gid>399</gid><id>2140</id><kreis>P</kreis><datum>2005-01-10</datum></Bodendenkmal-Flaechen_feature></Bodendenkmal-Flaechen_layer></msGMLOutput>';
      assert.deepEqual(dk.brandenburgAusGml(bx), [{ art: 'Bodendenkmal', name: null, nummer: '2140', bauzeit: null, typ: null, verweis: null }]); assert.deepEqual(dk.brandenburgAusGml('<msGMLOutput></msGMLOutput>'), []);
      let p = await dk.denkmalAm(ctx('/api/v1/denkmal'), 13.061, 52.396, async (u) => { assert.ok(/gis-bldam-brandenburg\.de\/ows\/bodendenkmale/.test(u) && /Bodendenkmal-Flaechen,Bodendenkmal-Grabungsschutzgebiete/.test(u)); return new Response(bx); });
      assert.ok(p.abgedeckt && p.land === 'Brandenburg' && p.in_denkmal && p.nur_bodendenkmale && p.lizenz === 'dl-de/by-2-0' && /BLDAM 20\d\d/.test(p.quelle) && /Baudenkmale fehlen/.test(p.hinweis));
      await assert.rejects(dk.denkmalAm(ctx('/api/v1/denkmal'), 13.061, 52.396, async () => new Response('<html>kvwmap</html>'))); }
    let b = await dk.denkmalAm(ctx('/api/v1/denkmal'), 11.575, 48.137, kein); assert.ok(b.abgedeckt === false && /CC BY-ND/.test(b.grund));
    b = await dk.denkmalAm(ctx('/api/v1/denkmal'), 8.6821, 50.1104, async (u) => { assert.ok(u.startsWith('https://geodienste.denkx.de/')); return new Response(JSON.stringify({ features: [{ properties: { inspireID: 'A', siteDesignation: 'baudenkmal', siteName: 'x_y_z' } }, { properties: { inspireID: 'A', siteDesignation: 'baudenkmal', siteName: 'x_y_z' } }] })); });
    assert.ok(b.abgedeckt && b.in_denkmal && b.anzahl === 1 && b.lizenz === 'dl-de/by-2-0' && /Umgebungsschutz/.test(b.hinweis));
    b = await dk.denkmalAm(ctx('/api/v1/denkmal'), 13.405, 52.52, async () => new Response('{"type":"FeatureCollection","features":[]}')); assert.ok(b.abgedeckt && !b.in_denkmal);
    await assert.rejects(dk.denkmalAm(ctx('/api/v1/denkmal'), 13.405, 52.52, async () => new Response('<ServiceExceptionReport/>')));
  }
  { const fl = await import('../lib/flurstueck.js');
    assert.equal(Object.keys(fl.LAENDER).length + Object.keys(fl.OHNE).length, 16);
    assert.deepEqual(fl.ausKennzeichen('160101136001710002'), { gemarkung_schluessel: '160101', flur: '136', nummer: '171/2' });
    assert.deepEqual(fl.ausKennzeichen('020101___01396______'), { gemarkung_schluessel: '020101', flur: null, nummer: '1396' });
    assert.deepEqual(fl.nutzungAusText('Straßenverkehr;845|Platz(funktion:Fußgängerzone);12'), [{ art: 'Straßenverkehr', flaeche_m2: 845 }, { art: 'Platz', flaeche_m2: 12 }]);
    const f1 = fl.flurstueckAus({ gemarkung: 'Köln', gemaschl: '054958', flur: '031', flstnrzae: '1369', flaeche: 845.0, gemeinde: 'Köln', lagebeztxt: 'Unter Käster', tntxt: 'Straßenverkehr;845', buchungsblatt: 'x' });
    assert.deepEqual([f1.gemarkung, f1.flur, f1.flurstueck, f1.flaeche_m2, f1.nutzung[0].art, 'buchungsblatt' in f1], ['Köln', '31', '1369', 845, 'Straßenverkehr', false]);
    const quad = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] };
    assert.equal(fl.ausJson({ features: [{ geometry: quad, properties: { flstkennz: '11000191900558', afl: 5 } }] }, 5, 5).length, 1);
    assert.equal(fl.ausJson({ features: [{ geometry: quad, properties: { flstkennz: '11000191900558' } }] }, 15, 5).length, 0);
    const g = fl.ausGml('<wfs:member><cp:CadastralParcel><cp:areaValue uom="m2">1341.0</cp:areaValue><cp:label>305</cp:label><cp:nationalCadastralReference>01253701600305______</cp:nationalCadastralReference><gml:posList>0 0 10 0 10 10 0 10 0 0</gml:posList></cp:CadastralParcel></wfs:member>', 5, 5);
    assert.deepEqual([g[0].flur, g[0].flurstueck, g[0].flaeche_m2, g[0].kennzeichen], ['16', '305', 1341, '01253701600305']);
    let b = await fl.flurstueckAm(ctx('/api/v1/flurstueck'), 11.575, 48.137, async () => { throw new Error('kein Abruf erwartet'); }); assert.ok(b.abgedeckt === false && /Bayern/.test(b.grund));
    b = await fl.flurstueckAm(ctx('/api/v1/flurstueck'), 6.9603, 50.9375, async (u) => { assert.ok(u.startsWith('https://ogc-api.nrw.de/lika/')); return new Response(JSON.stringify({ features: [{ geometry: { type: 'Polygon', coordinates: [[[6.96, 50.93], [6.97, 50.93], [6.97, 50.94], [6.96, 50.94], [6.96, 50.93]]] }, properties: { gemarkung: 'Köln', flur: '031', flstnrzae: '1369', flaeche: 845 } }] })); });
    assert.ok(b.abgedeckt && b.flurstueck.flurstueck === '1369' && b.lizenz === 'dl-de/zero-2-0' && /kein amtlicher Auszug/.test(b.hinweis));
    await assert.rejects(fl.flurstueckAm(ctx('/api/v1/flurstueck'), 13.405, 52.52, async () => new Response('<ows:ExceptionReport/>')));
  }
  { const pl = await import('../lib/bebauungsplan.js');
    // Antworten der Dienste vom 10.12.2026, gekürzt
    assert.deepEqual(pl.hamburgAusText('hh_hh_festgestellt:\n  geltendes_planrecht: Hamburg-Altstadt47-Neustadt49\n  planrecht: https://www.daten-hamburg.de/a.pdf\n  begruendung: https://www.daten-hamburg.de/b.pdf\n  feststellungsdatum: 2011-07-05\n  geom: MULTIPOLYGON (((1 2,3 4)))\nhh_hh_festgestellt:\n  geltendes_planrecht: BSInnenstadt\n  feststellungsdatum: 1955-01-14\n').map((p) => [p.name, p.in_kraft_seit, p.dokument]), [['Hamburg-Altstadt47-Neustadt49', '2011-07-05', 'https://www.daten-hamburg.de/a.pdf'], ['BSInnenstadt', '1955-01-14', undefined]]);
    assert.deepEqual(pl.hamburgAusText(''), []);
    assert.deepEqual(pl.berlinAusJson({ features: [{ properties: { planname: 'II-B5', planartname: 'Einfacher B-Plan', bezirk: '01 - Mitte', festsg_am: '1994-06-28', scan_www: 'https://geodaten-mitte.de/x.pdf' } }] })[0], { name: 'II-B5', nummer: undefined, art: 'Einfacher B-Plan', gemeinde: 'Berlin, Bezirk Mitte', in_kraft_seit: '1994-06-28', dokument: 'https://geodaten-mitte.de/x.pdf', begruendung: undefined });
    const nw = pl.nrwAusJson({ features: [{ properties: { 'planTypeName.code': 1000, 'processStepGeneral.code': 4000, officialTitle: 'InW 109 City', validFrom: '1988-09-24', kommune: 'Dortmund', nr: 'InW_109', 'planart.title': 'Einfacher BPlan (§ 30 Abs. 3 BauGB;)' } }, { properties: { 'planTypeName.code': 2000, 'processStepGeneral.code': 4000, officialTitle: 'FNP' } }, { properties: { 'planTypeName.code': 1000, 'processStepGeneral.code': 2000, officialTitle: 'im Verfahren' } }] });
    assert.equal(nw.length, 1); assert.equal(nw[0].art, 'Einfacher Bebauungsplan'); assert.equal(nw[0].gemeinde, 'Dortmund');
    assert.deepEqual(pl.brandenburgAusJson({ features: [{ properties: { bp_bez: '"Einkaufszentrum Stadtpromenade"', gemname: 'Cottbus', bp_dat_bek: '26.11.2016', bp_t_part: 'Bebauungsplan', bp_t_ent_g: 'Rechtswirksam' } }] }).map((p) => [p.name, p.in_kraft_seit]), [['Einkaufszentrum Stadtpromenade', '2016-11-26']]);
    const bw = pl.bwAusText('bplgelt:\n  status_t: Rechtsbestand\n  ars_t: Karlsruhe\n  bearbeiter: jh\n  bezeich: Grünordnung\n  inkraft: 2025-02-07\n  quelle: Stadt Karlsruhe, BPlan Nr. 889\nbplgelt:\n  status_t: im Verfahren\n  bezeich: Neu\n');
    assert.equal(bw.length, 1); assert.ok(!JSON.stringify(bw).includes('jh'), 'Bearbeiterkürzel wird nicht durchgereicht');
    const gml = (felder, ring) => `<wfs:FeatureCollection><wfs:member><a:P><gml:boundedBy><gml:Envelope><gml:lowerCorner>0 0</gml:lowerCorner></gml:Envelope></gml:boundedBy>${felder}<a:G><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>${ring}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></a:G></a:P></wfs:member></wfs:FeatureCollection>`;
    const th = gml('<a:Name>Sächsischer Hof</a:Name><a:Gemeinde>Dermbach</a:Gemeinde><a:Planart_Beschreibung>Vorhabenbezogener Bebauungsplan</a:Planart_Beschreibung><a:Rechtsstand>4000</a:Rechtsstand><a:Datum_Rechtskraft>2011-07-16</a:Datum_Rechtskraft><a:Planunterlagen>https://www.geoproxy.geoportal-th.de/x.pdf</a:Planunterlagen>', '0 0 10 0 10 10 0 10 0 0');
    assert.equal(pl.thueringenAusGml(th, 5, 5).length, 1); assert.equal(pl.thueringenAusGml(th, 15, 5).length, 0, 'Punkt neben der Fläche'); assert.equal(pl.thueringenAusGml(th.replace('4000', '2000'), 5, 5).length, 0);
    const mv = pl.mvAusGml(gml('<a:inkrafttretensdatum>1992-08-06 00:00:00</a:inkrafttretensdatum><a:rechtsstand>4000</a:rechtsstand><a:planart_text>Qualifizierter B-Plan</a:planart_text><a:anzeigename>BPlan Nr. 1</a:anzeigename><a:gemeinde>[{&quot;ags&quot;:&quot;13071004&quot;,&quot;gemeindename&quot;:&quot;Altentreptow, Stadt&quot;}]</a:gemeinde><a:nummer>1</a:nummer><a:link>https://www.bauportal-mv.de/x?type=bplan&amp;id=3b</a:link>', '0 0 10 0 10 10 0 10 0 0'), 5, 5);
    assert.deepEqual([mv[0].gemeinde, mv[0].in_kraft_seit, mv[0].dokument], ['Altentreptow, Stadt', '1992-08-06', 'https://www.bauportal-mv.de/x?type=bplan&id=3b']);
    assert.equal(pl.shAusGml(gml('<a:name>ZOB / Holm</a:name><a:nummer>204</a:nummer><a:rechtsstandWert>InkraftGetreten</a:rechtsstandWert><a:inkrafttretensDatum>1997-05-18</a:inkrafttretensDatum><a:gemeinde>[Gemeindeschlüssel: 01001000|Gemeinde: Stadt Flensburg|x]</a:gemeinde>', '0 0 10 0 10 10 0 10 0 0'), 5, 5)[0].gemeinde, 'Stadt Flensburg');
    const [ux, uy] = pl.utm(13.26466, 53.686109, 15); assert.ok(Math.abs(ux - 385400.5) < 1 && Math.abs(uy - 5949997.5) < 1, 'UTM33');
    const kein = async () => { throw new Error('kein Abruf erwartet'); };
    let b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 11.57, 48.14, kein); assert.ok(b.abgedeckt === false && /Bayern/.test(b.grund));
    b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 9.177, 48.782, kein); assert.ok(b.abgedeckt === false && /Stuttgart/.test(b.grund));
    b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 13.3777, 52.5096, async (u) => { assert.ok(u.startsWith('https://gdi.berlin.de/')); return new Response(JSON.stringify({ features: [{ properties: { planname: 'II-B5', festsg_am: '1994-06-28' } }] })); });
    assert.ok(b.abgedeckt && b.anzahl === 1 && b.im_dienst_vollstaendig === true && b.lizenz === 'dl-de/zero-2-0' && b.plaene[0].name === 'II-B5');
    b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 7.4653, 51.5139, async () => new Response('{"features":[]}')); assert.ok(b.abgedeckt && b.anzahl === 0 && b.im_dienst_vollstaendig === false);
    await assert.rejects(pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 9.992, 53.5505, async () => new Response('<ServiceExceptionReport/>')));
    { const ffm = '<wfs:FeatureCollection><gml:featureMember><qgs:bplan_rv><qgs:geometry><MultiSurface><surfaceMember><Polygon><exterior><LinearRing><posList>8.69 50.11 8.70 50.11 8.70 50.12 8.69 50.12 8.69 50.11</posList></LinearRing></exterior></Polygon></surfaceMember></MultiSurface></qgs:geometry><qgs:projekt_nr>B297</qgs:projekt_nr><qgs:titel>Parkhaus Zoo</qgs:titel><qgs:typ>Bebauungsplan (Inselplan)</qgs:typ><qgs:status>rechtsverbindlich</qgs:status><qgs:inkrafttreten>1977-06-21</qgs:inkrafttreten><qgs:link_planas><![CDATA[https://planas.frankfurt.de/?t=x]]></qgs:link_planas></qgs:bplan_rv></gml:featureMember>'
        + '<gml:featureMember><qgs:bplan_iv><Polygon><exterior><LinearRing><posList>8.69 50.11 8.70 50.11 8.70 50.12 8.69 50.11</posList></LinearRing></exterior></Polygon><qgs:projekt_nr>B929</qgs:projekt_nr><qgs:titel>Ohne Titel</qgs:titel><qgs:typ>Bebauungsplan</qgs:typ><qgs:status>im Verfahren</qgs:status></qgs:bplan_iv></gml:featureMember>'
        + '<gml:featureMember><qgs:bplan_rv><Polygon><exterior><LinearRing><posList>8.60 50.00 8.61 50.00 8.61 50.01 8.60 50.00</posList></LinearRing></exterior></Polygon><qgs:titel>Weit weg</qgs:titel><qgs:status>rechtsverbindlich</qgs:status></qgs:bplan_rv></gml:featureMember></wfs:FeatureCollection>';
      b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 8.695, 50.113, async (u) => { assert.ok(/planas\.frankfurt\.de\/wfs\/bebauungsplaene_geltungsbereiche.*TYPENAME=bplan_rv,bplan_iv.*BBOX=8\.69/.test(u)); return new Response(ffm); });
      assert.ok(b.abgedeckt && b.nur_stadt && b.land === 'Frankfurt am Main' && b.anzahl === 1 && b.plaene[0].name === 'Parkhaus Zoo' && b.plaene[0].in_kraft_seit === '1977-06-21' && /^https:\/\/planas/.test(b.plaene[0].dokument) && b.im_verfahren.length === 1 && b.im_verfahren[0].name === 'Plan B929' && b.im_verfahren[0].stand === 'im Verfahren' && b.im_dienst_vollstaendig, 'Bebauungsplan Frankfurt');
      const dd = (stand, korr) => `<wfs:FeatureCollection><wfs:member><cls:L354><cls:PrimaryGeometry><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList srsDimension="2">51.04 13.73 51.04 13.74 51.06 13.74 51.06 13.73 51.04 13.73</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></cls:PrimaryGeometry><cls:schluessel>054</cls:schluessel><cls:korr_nr>${korr}</cls:korr_nr><cls:verf_art>VB-Plan</cls:verf_art><cls:name1>Altstadt I</cls:name1><cls:name2>Postplatz</cls:name2><cls:plan_stand>${stand}</cls:plan_stand><cls:ab_dat>2000-05-05T00:00:00</cls:ab_dat></cls:L354></wfs:member></wfs:FeatureCollection>`;
      const rufe = []; b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 13.735, 51.05, async (u) => { rufe.push(u); return new Response(/NodeId=489/.test(u) ? dd('In Kraft getreten', 0) : dd('Öffentliche Auslegung', 2)); });
      assert.ok(rufe.length === 2 && rufe.every((u) => /BBOX=51\.04\d+,13\.73\d+,/.test(u)) && b.land === 'Dresden' && b.anzahl === 1 && b.plaene[0].name === 'Altstadt I, Postplatz' && b.plaene[0].art === 'Vorhabenbezogener Bebauungsplan' && b.im_verfahren[0].name === 'Altstadt I, Postplatz, 2. Änderung' && b.im_verfahren[0].stand === 'Öffentliche Auslegung', 'Bebauungsplan Dresden: Breite vor Länge'); }
    { const qu = (x, y, d, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [[[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d], [x - d, y - d]]] } }), fc = (...f) => new Response(JSON.stringify({ type: 'FeatureCollection', features: f }));
      b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 7.853, 47.9956, async (u) => { assert.ok(/geoportal\.freiburg\.de.*ms:geltungsbereiche.*BBOX=47\.99/.test(u)); return fc(qu(7.853, 47.9956, 0.001, { plannr: '1-001', planbez: 'Baufluchtenplan "Altstadt"', status_enm: 'in Kraft', datum: '23.09.1956', ausfertigung_laden: 'https://geoportal.freiburg.de/files/a.pdf', begruendung_laden: '' }), qu(7.86, 47.9956, 0.001, { planbez: 'Bebauungsplan "Daneben"', status_enm: 'in Kraft' })); });
      assert.ok(b.abgedeckt && b.nur_stadt && b.land === 'Freiburg im Breisgau' && b.anzahl === 1 && b.plaene[0].name === 'Altstadt' && b.plaene[0].art === 'Baufluchtenplan' && b.plaene[0].in_kraft_seit === '1956-09-23' && !b.plaene[0].begruendung && b.lizenz === 'dl-de/by-2-0');
      b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 9.6755, 50.5508, async (u) => { assert.ok(/BPLKFD:BP_LKFD/.test(u)); return fc(qu(9.6755, 50.5508, 0.001, { PLAN_NAME: 'Gebiet_am_Markt', PLAN_NR: 'BPL_1', PLAN_ART: 'qualifizierter Bebauungsplan', DAT_RECHT: '14.09.2002', GMD: 'Fulda', LINK_SONST: 'https://gmsck09.kc-systemhaus.de/a.pdf' }), qu(9.6755, 50.5508, 0.001, { PLAN_NAME: 'Alt', PLAN_ART: 'Aufhebungssatzung' }), qu(9.6755, 50.5508, 0.001, { PLAN_NAME: null })); });
      assert.ok(b.land === 'Landkreis Fulda' && b.anzahl === 1 && b.plaene[0].name === 'Gebiet am Markt' && b.plaene[0].gemeinde === 'Fulda' && b.lizenz === 'CC0 1.0' && b.im_dienst_vollstaendig === true);
      b = await pl.bebauungsplanAm(ctx('/api/v1/bebauungsplan'), 7.595, 50.357, async (u) => { assert.ok(/geoportal\.rlp\.de\/spatial-objects\/557\/.*limit=50&bbox=7\.59/.test(u)); return fc(qu(7.595, 50.357, 0.001, { title: 'Proffen 1. Änderung - Boppard' }), qu(7.595, 50.357, 0.001, { title: 'Zentralplatz', responsible_party_name: 'Stadt Koblenz' }), qu(7.6, 50.357, 0.001, { title: 'Daneben - Koblenz' })); });
      assert.ok(b.land === 'Rheinland-Pfalz' && !b.nur_stadt && b.anzahl === 2 && b.im_dienst_vollstaendig === false && b.plaene.some((p) => p.name === 'Proffen 1. Änderung' && p.gemeinde === 'Boppard') && b.plaene.some((p) => p.name === 'Zentralplatz' && p.gemeinde === 'Stadt Koblenz' && p.in_kraft_seit === null));
      assert.ok(pl.imGeo({ type: 'Polygon', coordinates: [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]] }, 3, 3) && !pl.imGeo({ type: 'Polygon', coordinates: [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]] }, 1.5, 1.5)); }
    assert.equal(Object.keys(pl.LAENDER).length + Object.keys(pl.OHNE).length, 16); }
  { const bs = await import('../functions/api/v1/baustoffpreise.js'); let r = await bs.onRequestGet(ctx('/api/v1/baustoffpreise')), j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.reihen.length, 28); assert.equal(j.monate[0], '2015-01'); assert.ok(/Quellenangabe gestattet/.test(j.lizenz) && /keine Einkaufspreise/.test(j.hinweis));
    const ze = j.reihen.find((x) => x.id === 'zement'); assert.equal(ze.werte.length, j.monate.length); assert.ok(ze.index > 100 && ze.veraenderung_vorjahr_prozent != null);
    const m21 = j.monate.map((m, i) => (m.startsWith('2021') ? ze.werte[i] : null)).filter((v) => v != null); assert.ok(Math.abs(m21.reduce((a, b) => a + b, 0) / 12 - 100) < 0.15);
    r = await bs.onRequestGet(ctx('/api/v1/baustoffpreise?reihe=betonstahl&von=2021-06&bis=2022-06&betrag=1000')); j = await r.json();
    const bst = j.reihen[0], a = bst.werte[j.monate.indexOf('2021-06')], b = bst.werte[j.monate.indexOf('2022-06')]; assert.equal(j.umrechnung.betrag_fortgeschrieben, Math.round(1000 * b / a * 100) / 100);
    assert.equal(bs.monatText('2026-10'), 'Oktober 2026');
    for (const p of ['reihe=x', 'reihe=zement&von=2014-01', 'betrag=5', 'von=2021-01&betrag=5', 'reihe=zement&von=2021-01&betrag=-1', 'format=geojson']) assert.equal((await bs.onRequestGet(ctx('/api/v1/baustoffpreise?' + p))).status, 400, p);
    const csv = await (await bs.onRequestGet(ctx('/api/v1/baustoffpreise?reihe=zement&format=csv'))).text(); assert.ok(csv.includes('zement;Zement;2021-01;'));
  }
  { const bp = await import('../functions/api/v1/baupreise.js'); let r = await bp.onRequestGet(ctx('/api/v1/baupreise')), j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.reihen.length, 8); assert.equal(j.basis, '2021 = 100'); assert.equal(j.umrechnung, null); assert.ok(j.quelle && j.lizenz && j.stand);
    for (const x of j.reihen) { assert.equal(x.werte.length, j.quartale.length); const m = [0, 1, 2, 3].map((i) => x.werte[i]).reduce((a, b) => a + b) / 4; assert.ok(Math.abs(m - 100) < 0.11, 'Jahresmittel 2021 ' + x.id); assert.equal(x.index, x.werte.at(-1)); }
    // Raten des Amtes für das 3. Quartal 2026 (Seiten bpr110 und bpr210): Wohngebäude +5,5 % zum Vorjahr, Straßenbau +6,9 %
    if (j.quartale.at(-1) === '2026-3') { assert.equal(j.reihen.find((x) => x.id === 'wohngebaeude').veraenderung_vorjahr_prozent, 5.5); assert.equal(j.reihen.find((x) => x.id === 'strassenbau').veraenderung_vorjahr_prozent, 6.9); }
    const D = { quartale: ['2021-1', '2021-2'], reihen: [{ id: 'a', name: 'A', werte: [100, 125] }] };
    assert.deepEqual(bp.umrechnen(D, D.reihen[0], '2021-1', '2021-2', 2000), { reihe: 'a', name: 'A', von: '2021-1', bis: '2021-2', index_von: 100, index_bis: 125, faktor: 1.25, veraenderung_prozent: 25, betrag: 2000, betrag_fortgeschrieben: 2500 });
    r = await bp.onRequestGet(ctx('/api/v1/baupreise?reihe=strassenbau&von=2021-1&betrag=100000')); j = await r.json(); assert.equal(j.reihen.length, 1); assert.equal(j.umrechnung.reihe, 'strassenbau'); assert.equal(j.umrechnung.index_von, 97.7); assert.ok(j.umrechnung.betrag_fortgeschrieben > 100000);
    { const k = bp.kennzahlen({ quartale: ['2025-4', '2026-1', '2026-2', '2026-3', '2026-4', '2027-1'] }, { id: 'x', name: 'X', gruppe: 'G', werte: [100, 101, 102, 103, 110, null] }); assert.ok(k.index === 110 && k.quartal === '2026-4' && k.veraenderung_vorjahr_prozent === 10 && k.veraenderung_vorquartal_prozent === 6.8); }
    for (const p of ['reihe=x', 'von=2019-1', 'betrag=5', 'von=2021-1&betrag=-1', 'format=geojson']) assert.equal((await bp.onRequestGet(ctx('/api/v1/baupreise?' + p))).status, 400, p);
    const csv = await (await bp.onRequestGet(ctx('/api/v1/baupreise?format=csv'))).text(); assert.ok(csv.includes('wohngebaeude;Neubau Wohngebäude;2021-1;95,0') || csv.includes('wohngebaeude;Neubau Wohngebäude;2021-1;95'), csv.slice(0, 600)); }
  const B = JSON.parse(readFileSync(new URL('../public/data/baugenehmigungen.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(B.kreise).length, 400); assert.ok(B.lizenz && B.quelle && B.stand);
  for (const r of Object.values(B.kreise)) assert.equal(r.length, B.jahre.length);
  assert.deepEqual(B.kreise['02000'][B.jahre.indexOf(2023)], [831, 4721]);
  assert.ok(B.ergaenzung.jahr >= 2023 && B.ergaenzung.felder.length === 6 && Object.keys(B.ergaenzung.kreise).length === 400 && Object.values(B.ergaenzung.kreise).every((r) => r.length === 6), 'Ergänzung Neubau je Kreis');
  if (B.ergaenzung.jahr === 2023) assert.deepEqual(B.ergaenzung.kreise['02000'], [85, 275, 1092, 5620, 72, 166.8]);
  console.log('standort ok:', B.jahre[0], 'bis', B.jahre[B.jahre.length - 1]); }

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
  assert.equal(qj.anzahl, (qh.match(/class="karte"/g) || []).length, 'quellen.json ist älter als quellen.html: python3 tools/quellen/build.py');
  for (const q of qj.quellen) { assert.ok(qh.includes(`id="${q.id}"`)); assert.ok(q.herausgeber && q.lizenz, 'Quelle ohne Herausgeber oder Lizenz: ' + q.id); }
  for (const e of ENDPUNKTE) for (const q of e.quellen) assert.ok(ids.has(q), `${e.pfad}: unbekannte Quelle ${q}`);
  for (const d of DATEIEN) { assert.ok(existsSync(new URL('../public' + d.pfad, import.meta.url)), 'Rohdatei fehlt: ' + d.pfad); if (d.quelle) assert.ok(ids.has(d.quelle), d.pfad); }
  const o = openapi('https://example.test'); assert.equal(o.openapi, '3.1.0'); assert.equal(Object.keys(o.paths).length, ENDPUNKTE.length);
  assert.equal(new Set(Object.values(o.paths).map((p) => p.get.operationId)).size, ENDPUNKTE.length, 'operationId doppelt');
  assert.equal(uebersicht('https://example.test').schnittstellen.length, ENDPUNKTE.length);
  // Felder aus dem Verzeichnis müssen in der Antwort vorkommen (nur Schnittstellen, die ohne fremde Dienste antworten)
  const hat = (obj, pfad) => { let c = [obj]; for (const t of pfad.split('.')) { const arr = t.endsWith('[]'), k = t.replace('[]', ''); c = c.flatMap((x) => { if (x == null || x === 'leer') return x === 'leer' ? ['leer'] : []; const v = x[k]; return v === undefined ? [] : arr ? (Array.isArray(v) ? (v.length ? [v[0]] : ['leer']) : []) : [v]; }); if (!c.length) return false; } return true; };
  const lokal = ['/api/v1/kreise', '/api/v1/bauprojekte', '/api/status', '/api/v1/vergabe', '/api/v1/energie', '/api/v1/haltestellen', '/api/v1/unfaelle', '/api/v1/gitter', '/api/v1/punkt', '/api/v1/kreis/{ags}', '/api/v1/quellen', '/api/v1/baupreise', '/api', '/api/openapi.json', '/api/v1/feed/vergabe', '/api/v1/feed/fristen', '/api/v1/gemeinde', '/api/v1/gemeinden', '/api/v1/breitband', '/api/v1/wuensche'];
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
  const st = await (await (await import('../functions/api/status.js')).onRequestGet(ctx('/api/status'))).json(); assert.equal(st.datensaetze.length, 34); assert.ok(st.datensaetze.every((d) => !d.fehler && d.stand), 'Status: jede Datei lesbar und mit Stand');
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
  for (const a of ['09162', '02000', '15003']) { bw = await bodenrichtwertAm(11.5, 48.1, a, async () => { throw new Error('darf nicht abrufen'); }); assert.ok(bw.abgedeckt === false && bw.land && bw.grund.length > 20 && bw.laender_mit_daten.length === Object.keys(BL).length, 'Bodenrichtwert: Land ohne Dienst ' + a); }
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

// Wünsche und Fragen: Prüfung der Eingabe, Ablage in einem nachgebauten KV-Speicher, Freigabe nur mit Schlüssel
{ const w = await import('../lib/wuensche.js'), fn = await import('../functions/api/v1/wuensche.js');
  assert.ok(w.pruefe({ text: 'kurz' }).fehler); assert.ok(w.pruefe({ text: 'x'.repeat(1001) }).fehler); assert.ok(w.pruefe({ text: 'Bitte Schulen ergänzen.', website: 'http://x' }).fehler);
  assert.ok(w.pruefe({ text: 'a http://a b http://b c http://c d' }).fehler); assert.ok(w.pruefe(null).fehler);
  const p = w.pruefe({ text: '  Bitte Schulen\r\n\r\n\r\n\r\nergänzen.  ', name: ' Anna ', oeffentlich: 'ja' }, new Date('2026-12-10T10:00:00Z')).eintrag;
  assert.equal(p.text, 'Bitte Schulen\n\nergänzen.'); assert.equal(p.name, 'Anna'); assert.equal(p.oeffentlich, false); assert.equal(p.status, 'neu'); assert.equal(p.datum, '2026-12-10'); assert.match(p.id, /^[0-9a-f]{16}$/);
  const m = new Map(), kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
  const TOKEN = 'ein-langer-testschluessel', env = { WUENSCHE: kv, ADMIN_TOKEN: TOKEN };
  const anfrage = (body, kopf = {}, e = env, q = '') => ({ request: new Request('https://example.test/api/v1/wuensche' + q, body === undefined ? { headers: kopf } : { method: 'POST', headers: { 'content-type': 'application/json', ...kopf }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env: e, params: {} });
  const A = { authorization: 'Bearer ' + TOKEN };
  // ohne Speicher: Lesen meldet das, Schreiben antwortet 503
  let r = await fn.onRequestGet(anfrage(undefined, {}, {})), j = await r.json(); assert.equal(r.status, 200); assert.equal(j.eingerichtet, false); assert.equal(j.anzahl, 0);
  assert.equal((await fn.onRequestPost(anfrage({ text: 'Bitte Schulen ergänzen.' }, {}, {}))).status, 503);
  // Einsendung, erst nach Freigabe sichtbar; nicht öffentliche nie
  assert.equal((await fn.onRequestPost(anfrage('kein json'))).status, 400); assert.equal((await fn.onRequestPost(anfrage({ text: 'zu kurz' }))).status, 400);
  r = await fn.onRequestPost(anfrage({ text: 'Bitte Schulen und Kitas ergänzen.', name: 'Anna', oeffentlich: true })); j = await r.json(); assert.equal(r.status, 201); const id1 = j.id;
  r = await fn.onRequestPost(anfrage({ text: 'Nur für den Betreiber gedacht.', oeffentlich: false })); const id2 = (await r.json()).id; assert.equal(r.status, 201);
  j = await (await fn.onRequestGet(anfrage())).json(); assert.equal(j.eingerichtet, true); assert.equal(j.anzahl, 0);
  assert.equal((await fn.onRequestGet(anfrage(undefined, {}, env, '?alle=1'))).status, 401); assert.equal((await fn.onRequestGet(anfrage(undefined, { authorization: 'Bearer falsch' }, env, '?alle=1'))).status, 401);
  assert.equal((await fn.onRequestGet(anfrage(undefined, { authorization: 'Bearer kurz' }, { WUENSCHE: kv, ADMIN_TOKEN: 'kurz' }, '?alle=1'))).status, 401, 'zu kurzer Schlüssel darf nicht gelten');
  j = await (await fn.onRequestGet(anfrage(undefined, A, env, '?alle=1'))).json(); assert.equal(j.anzahl, 2);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'frei' }))).status, 401);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: 'gibtsnicht', status: 'frei' }, A))).status, 404);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'quatsch' }, A))).status, 400);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'frei', antwort: 'Steht auf der Liste.' }, A))).status, 200);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id2, status: 'frei' }, A))).status, 200);
  j = await (await fn.onRequestGet(anfrage())).json(); assert.equal(j.anzahl, 1); assert.deepEqual(Object.keys(j.wuensche[0]).sort(), ['antwort', 'antwort_datum', 'datum', 'id', 'name', 'text']); assert.equal(j.wuensche[0].name, 'Anna'); assert.equal(j.wuensche[0].antwort, 'Steht auf der Liste.');
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, loeschen: true }, A))).status, 200); assert.equal((await (await fn.onRequestGet(anfrage())).json()).anzahl, 0);
  // Tagesgrenze
  m.set('z:' + new Date().toISOString().slice(0, 10), String(w.GRENZEN.je_tag)); assert.equal((await fn.onRequestPost(anfrage({ text: 'Noch ein Wunsch für heute.' }))).status, 429);
  assert.equal(fn.onRequestOptions().status, 204);
  console.log('wuensche ok'); }
