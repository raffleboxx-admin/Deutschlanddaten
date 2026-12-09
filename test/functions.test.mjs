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
console.log('kennzeichnung ok');
