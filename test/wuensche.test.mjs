// node test/wuensche.test.mjs  (npm test führt alle Dateien aus): Wünsche und Fragen
import assert from 'node:assert/strict';

// Wünsche und Fragen: Prüfung der Eingabe, Ablage in einem nachgebauten KV-Speicher, Freigabe nur mit Schlüssel
{ const w = await import('../lib/wuensche.js'), fn = await import('../functions/api/v1/wuensche.js');
  assert.ok(w.pruefe({ text: 'kurz' }).fehler); assert.ok(w.pruefe({ text: 'x'.repeat(1001) }).fehler); assert.ok(w.pruefe({ text: 'Bitte Schulen ergänzen.', website: 'http://x' }).fehler);
  assert.ok(w.pruefe({ text: 'a http://a b http://b c http://c d' }).fehler); assert.ok(w.pruefe(null).fehler);
  const p = w.pruefe({ text: '  Bitte Schulen\r\n\r\n\r\n\r\nergänzen.  ', name: ' Anna ', oeffentlich: 'ja' }, new Date('2026-12-10T10:00:00Z')).eintrag;
  assert.equal(p.text, 'Bitte Schulen\n\nergänzen.'); assert.equal(p.name, 'Anna'); assert.equal(p.oeffentlich, false); assert.equal(p.status, 'neu'); assert.equal(p.datum, '2026-12-10'); assert.match(p.id, /^[0-9a-f]{16}$/);
  assert.ok(w.pruefe({ text: 'Bitte Schulen ergänzen.', email: 'keine adresse' }).fehler); assert.equal(w.pruefe({ text: 'Bitte Schulen ergänzen.', email: ' ' }).eintrag.email, null);
  assert.equal(w.pruefe({ text: 'Bitte Schulen ergänzen.', email: ' a@b.de ' }).eintrag.email, 'a@b.de');
  const m = new Map(), kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
  const TOKEN = 'ein-langer-testschluessel', env = { WUENSCHE: kv, ADMIN_TOKEN: TOKEN };
  const anfrage = (body, kopf = {}, e = env, q = '') => ({ request: new Request('https://example.test/api/v1/wuensche' + q, body === undefined ? { headers: kopf } : { method: 'POST', headers: { 'content-type': 'application/json', ...kopf }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env: e, params: {} });
  const A = { authorization: 'Bearer ' + TOKEN };
  // ohne Speicher: Lesen meldet das, Schreiben antwortet 503
  let r = await fn.onRequestGet(anfrage(undefined, {}, {})), j = await r.json(); assert.equal(r.status, 200); assert.equal(j.eingerichtet, false); assert.equal(j.anzahl, 0);
  assert.equal((await fn.onRequestPost(anfrage({ text: 'Bitte Schulen ergänzen.' }, {}, {}))).status, 503);
  // Einsendung, erst nach Freigabe sichtbar; nicht öffentliche nie
  assert.equal((await fn.onRequestPost(anfrage('kein json'))).status, 400); assert.equal((await fn.onRequestPost(anfrage({ text: 'zu kurz' }))).status, 400);
  r = await fn.onRequestPost(anfrage({ text: 'Bitte Schulen und Kitas ergänzen.', name: 'Anna', email: 'anna@beispiel.de', oeffentlich: true })); j = await r.json(); assert.equal(r.status, 201); const id1 = j.id;
  r = await fn.onRequestPost(anfrage({ text: 'Nur für den Betreiber gedacht.', oeffentlich: false })); const id2 = (await r.json()).id; assert.equal(r.status, 201);
  j = await (await fn.onRequestGet(anfrage())).json(); assert.equal(j.eingerichtet, true); assert.equal(j.anzahl, 0);
  assert.equal((await fn.onRequestGet(anfrage(undefined, {}, env, '?alle=1'))).status, 401); assert.equal((await fn.onRequestGet(anfrage(undefined, { authorization: 'Bearer falsch' }, env, '?alle=1'))).status, 401);
  assert.equal((await fn.onRequestGet(anfrage(undefined, { authorization: 'Bearer kurz' }, { WUENSCHE: kv, ADMIN_TOKEN: 'kurz' }, '?alle=1'))).status, 401, 'zu kurzer Schlüssel darf nicht gelten');
  j = await (await fn.onRequestGet(anfrage(undefined, A, env, '?alle=1'))).json(); assert.equal(j.anzahl, 2); assert.ok(j.wuensche.some((x) => x.email === 'anna@beispiel.de'), 'Verwaltung sieht die Adresse');
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'frei' }))).status, 401);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: 'gibtsnicht', status: 'frei' }, A))).status, 404);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'quatsch' }, A))).status, 400);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, status: 'frei', antwort: 'Steht auf der Liste.' }, A))).status, 200);
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id2, status: 'frei' }, A))).status, 200);
  j = await (await fn.onRequestGet(anfrage())).json(); assert.equal(j.anzahl, 1); assert.deepEqual(Object.keys(j.wuensche[0]).sort(), ['antwort', 'antwort_datum', 'datum', 'id', 'name', 'text']); assert.equal(j.wuensche[0].name, 'Anna'); assert.equal(j.wuensche[0].antwort, 'Steht auf der Liste.'); assert.ok(!JSON.stringify(j).includes('anna@'), 'Adresse nie öffentlich');
  assert.equal((await fn.onRequestPost(anfrage({ aktion: 'bearbeiten', id: id1, loeschen: true }, A))).status, 200); assert.equal((await (await fn.onRequestGet(anfrage())).json()).anzahl, 0);
  // Tagesgrenze
  m.set('z:' + new Date().toISOString().slice(0, 10), String(w.GRENZEN.je_tag)); assert.equal((await fn.onRequestPost(anfrage({ text: 'Noch ein Wunsch für heute.' }))).status, 429);
  assert.equal(fn.onRequestOptions().status, 204);
  console.log('wuensche ok'); }
