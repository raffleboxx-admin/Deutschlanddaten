// node test/zusagen.test.mjs  (npm test führt alle Dateien aus): Zusagen, die für alle Schnittstellen und Antwortzeilen gelten.
// Idee nach dem Forschungsprojekt Rattle (Verträge je Funktion, 19. Dezember 2026, Wunsch des Nutzers): nicht jede Schnittstelle einzeln
// testen, sondern feste Versprechen aufschreiben und für alle zugleich prüfen. Läuft ohne Netz; fremde Dienste sind abgeschaltet.
import assert from 'node:assert/strict';
import { ctx } from './hilfe.mjs';
import { readFileSync, readdirSync } from 'node:fs';

const lies = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const { ENDPUNKTE, beispiel } = await import('../lib/openapi.js');
const quellenHtml = lies('../public/quellen.html');
const ids = new Set([...quellenHtml.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
const wurzel = new URL('../functions/api/', import.meta.url), dateien = [];
const lauf = (d, pre) => { for (const f of readdirSync(new URL(d, wurzel), { withFileTypes: true })) f.isDirectory() ? lauf(d + f.name + '/', pre + f.name + '/') : dateien.push(pre + f.name); };
lauf('', '');
const pfadVon = (f) => { const p = f.replace(/\.js$/, '').replace(/\[(\w+)\]/g, '{$1}'); return p === 'index' ? '/api' : '/api/' + p; };
const modul = async (pfad) => import('../functions/api/' + dateien.find((d) => pfadVon(d) === pfad));
// Ohne Netz: fremde Dienste antworten nicht, die Schnittstellen müssen trotzdem ihre Zusagen halten
const echt = globalThis.fetch;
globalThis.fetch = async (u, o) => { const s = String(u && u.url || u); if (/^https?:\/\/(example\.test|localhost)/.test(s)) return echt(u, o); throw new Error('offline (Test)'); };

// Z1: Jede Datenantwort nennt Quelle und Lizenz (Regel „Jede Zahl braucht Quelle, Stand und Lizenz“). Geprüft an den Schnittstellen,
// die ohne fremde Dienste aus Dateien antworten; Verzeichnisse, Feeds und Betriebsdaten sind ausgenommen.
const OHNE_QUELLE = new Set(['/api', '/api/openapi.json', '/api/v1/quellen', '/api/status', '/api/version', '/api/v1/feed/vergabe', '/api/v1/feed/fristen', '/api/v1/wuensche', '/api/v1/suche', '/api/v1/adresse']);
const schluessel = (o, re, tiefe = 0) => o && typeof o === 'object' && tiefe < 8 && Object.entries(o).some(([k, v]) => (re.test(k) && v != null && v !== '') || schluessel(v, re, tiefe + 1));
const DATEI = ['/api/v1/kreise', '/api/v1/gemeinde', '/api/v1/breitband', '/api/v1/mietenstufe', '/api/v1/fahrzeiten', '/api/v1/abgeordnete', '/api/v1/fahrraddiebstahl', '/api/v1/angebote', '/api/v1/unfaelle', '/api/v1/haltestellen', '/api/v1/gitter', '/api/v1/vergabe', '/api/v1/energie', '/api/v1/baupreise', '/api/v1/kreis/{ags}', '/api/v1/punkt', '/api/v1/bauprojekte'];
for (const p of DATEI) {
  const e = ENDPUNKTE.find((x) => x.pfad === p); assert.ok(e, p + ' fehlt im Verzeichnis');
  const r = await (await modul(p)).onRequestGet(ctx(beispiel(e), p.includes('{ags}') ? { ags: '02000' } : {}));
  assert.equal(r.status, 200, p); const j = await r.json();
  assert.ok(schluessel(j, /^(quelle|quellen|quelle_url)$/), `Z1 ${p}: keine Quelle in der Antwort`);
  assert.ok(schluessel(j, /^(lizenz|lizenzen)$/), `Z1 ${p}: keine Lizenz in der Antwort`);
}

// Z2: Falsche Koordinaten ergeben 400 mit Feld error, ohne fremden Dienst zu fragen und ohne lange zwischengespeichert zu werden
const punkt = ENDPUNKTE.filter((e) => (e.parameter || []).some((x) => /^lat\??$/.test(x)) && !OHNE_QUELLE.has(e.pfad) && !e.pfad.startsWith('/api/live/'));
let z2 = 0;
for (const e of punkt) {
  const r = await (await modul(e.pfad)).onRequestGet(ctx(e.pfad.replace('{ags}', '02000') + '?lat=99&lon=999', e.pfad.includes('{ags}') ? { ags: '02000' } : {}));
  assert.equal(r.status, 400, `Z2 ${e.pfad}: lat=99 nicht abgewiesen`);
  const j = await r.json(); assert.ok(typeof j.error === 'string' && j.error.length > 5, `Z2 ${e.pfad}: Fehler ohne Text`);
  assert.ok(!/max-age=([1-9]\d{2,})/.test(r.headers.get('cache-control') || ''), `Z2 ${e.pfad}: Fehler wird zwischengespeichert`);
  z2++;
}
assert.ok(z2 > 30, 'Z2: zu wenige Punktschnittstellen gefunden: ' + z2);

// Z3: Antwortzeile und Abschnitte fragen am selben Punkt (gleiche Rundung wie v1/ort), sonst nennen sie verschiedene Zahlen
const antwortJs = lies('../public/app/antwort.js'), appJs = lies('../public/app/app.js');
assert.match(antwortJs, /const k5 = \(pt\) => '\?lat=' \+ pt\.lat\.toFixed\(4\) \+ '&lon=' \+ pt\.lon\.toFixed\(4\)/, 'Z3: Rundung der Antwortzeile');
assert.match(appJs, /api\/v1\/ort\?lat='\+pt\.lat\.toFixed\(4\)/, 'Z3: Rundung von v1/ort');

// Z4: Jedes Suchthema hat eine Antwortzeile, einen Eintrag im Kartenfokus (FK) und Quellenverweise, die es in quellen.html gibt
const { THEMEN } = await import('../public/app/suche.js'), { ANTWORT } = await import('../public/app/antwort.js');
const fk = appJs.match(/const FK=\{([\s\S]*?)\};/); assert.ok(fk, 'Z4: Register FK nicht gefunden');
const fkIds = new Set([...fk[1].matchAll(/(?:^|[,{])\s*([a-z_]+):\{an:/g)].map((m) => m[1]));
for (const t of THEMEN) {
  assert.ok(ANTWORT[t.id], `Z4 ${t.id}: keine Antwortzeile`);
  assert.ok(fkIds.has(t.id), `Z4 ${t.id}: kein Eintrag in FK (Karte und Legende im Fokus)`);
}
const verweise = new Set([...antwortJs.matchAll(/\ba: ([^,}]+)/g)].flatMap((m) => [...m[1].matchAll(/'([a-z0-9_-]+)'/g)].map((x) => x[1])));
for (const a of verweise) assert.ok(ids.has(a), `Z4: Antwortzeile verweist auf quellen.html#${a}, den Eintrag gibt es nicht`);

// Z5: Keine Lizenz außerhalb der Regeln (keine Bearbeitungsverbote, kein CC BY-SA ohne Version), weder in quellen.html noch bei den Kartenbildern
const VERBOTEN = /\bBY-ND\b|NoDerivatives|keine Bearbeitung erlaubt|CC BY-SA(?!\s*\d)/i;
const qj = JSON.parse(lies('../public/data/quellen.json'));
for (const q of qj.quellen) if (q.nutzung === 'offen') assert.ok(!VERBOTEN.test(q.lizenz) || /nicht eingebunden|bleibt draußen|deshalb nicht/.test(q.lizenz), `Z5 ${q.id}: Lizenz „${q.lizenz.slice(0, 80)}“`);
const { DIENSTE } = await import('../lib/wmskarte.js');
for (const d of DIENSTE) assert.ok(!VERBOTEN.test(d.lizenz) && !/kommerziell/i.test(d.lizenz), `Z5 Kartenbild ${d.id}: Lizenz „${d.lizenz}“`);

// Z6: Keine Personendaten: keine E-Mail-Adressen in Verzeichnis, Quellen und den Datenantworten, Betreiberangaben bleiben leer
const MAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
assert.ok(!MAIL.test(JSON.stringify(ENDPUNKTE)), 'Z6: E-Mail-Adresse im Schnittstellenverzeichnis');
assert.ok(!MAIL.test(quellenHtml.replace(/<a [^>]*href="mailto:[^"]*"[^>]*>/g, '')), 'Z6: E-Mail-Adresse in quellen.html');
const betreiber = JSON.parse(lies('../public/data/betreiber.json'));
assert.ok(!Object.entries(betreiber).some(([k, v]) => !k.startsWith('_') && v && String(v).trim()), 'Z6: betreiber.json ist nicht leer');

globalThis.fetch = echt;
console.log(`Zusagen ok: Z1 ${DATEI.length} Schnittstellen, Z2 ${z2} Punktschnittstellen, Z4 ${THEMEN.length} Themen, ${verweise.size} Quellenverweise, Z5 ${DIENSTE.length} Kartenbilder`);
