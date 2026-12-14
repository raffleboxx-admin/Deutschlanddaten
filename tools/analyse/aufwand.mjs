// Aufwand je Thema, im Repo gemessen: wie viele verschiedene Dienste, Abfragearten, Koordinatensysteme
// und Lizenzen hinter einem Thema der Ortsauskunft stehen, und wie viel Code und wie viele Commits es gekostet hat.
// Grundlage sind die Themen der Abdeckungsprüfung (tools/pruefung/abdeckung.mjs); je Thema zählen die Dateien in lib/,
// die die Function des Themas einbindet (ohne gemeinsame Helfer). Ergebnis: public/data/aufwand.json.
// Aufruf: node tools/analyse/aufwand.mjs   (braucht die volle Git-Geschichte für die Commits)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { THEMEN } from '../pruefung/abdeckung.mjs';
import { DIENSTE, THEMEN as WMS_THEMEN } from '../../lib/wmskarte.js';

const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
// gemeinsame Helfer zählen nicht zum Thema
const HELFER = new Set(['lib/core.js', 'lib/dateien.js', 'lib/openapi.js', 'lib/zip.js', 'lib/gitter.js']);

// Dateien eines Themas: was die Function einbindet, dazu deren Hilfsdateien; eine Datei, die selbst ein
// eigenes Thema mit eigener Function ist (etwa bodenrichtwert.js wegen eines geteilten Helfers), zählt dort und nicht doppelt
const eigenesThema = (z) => fs.existsSync(path.join(WURZEL, 'functions/api/v1', path.basename(z)));
function libsVon(datei, gesehen = new Set(), tiefe = 0) {
  if (gesehen.has(datei) || !fs.existsSync(path.join(WURZEL, datei))) return gesehen;
  gesehen.add(datei);
  for (const m of lies(datei).matchAll(/from\s+'([^']+\.js)'/g)) {
    const z = path.relative(WURZEL, path.resolve(path.dirname(path.join(WURZEL, datei)), m[1]));
    if (z.startsWith('lib/') && !HELFER.has(z) && (tiefe === 0 || !eigenesThema(z))) libsVon(z, gesehen, tiefe + 1);
  }
  return gesehen;
}

const ARTEN = [
  ['WMS', /GetFeatureInfo|REQUEST=GetMap|wmsPunkt\(/i],
  ['WFS', /REQUEST=GetFeature\b|TYPENAMES?=/i],
  ['ArcGIS-REST', /\/(MapServer|FeatureServer|ImageServer)\b|\/arcgis\//i],
  ['OGC-API', /\/collections\/[^'"` ]*\/items/i],
  ['eigene JSON-Schnittstelle', /\/api\/|\.json\?|f=json/i],
  ['aufbereitete Datei', /datei\(ctx|bloeckeImUmkreis\(|kreiseGeo\(/],
];
// Lizenzen in der Schreibweise der Quellenangaben, vereinheitlicht
const LIZ = [
  ['dl-de/by-2-0', /dl-de\/by-2-0|Datenlizenz Deutschland[ –-]+Namensnennung/gi],
  ['dl-de/zero-2-0', /dl-de\/zero-2-0|Datenlizenz Deutschland[ –-]+Zero/gi],
  ['CC BY 4.0', /CC BY 4\.0|CC-BY-4\.0/gi],
  ['CC BY 3.0 DE', /CC BY 3\.0/gi],
  ['CC BY-SA', /CC BY-SA/gi],
  ['CC BY-NC', /CC BY-NC/gi],
  ['CC0', /CC0|CC Zero/gi],
  ['ODbL', /ODbL/gi],
  ['GeoNutzV', /GeoNutzV/gi],
];

function miss(dateien) {
  const text = dateien.map(lies).join('\n');
  const rechner = new Set([...text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1].toLowerCase()).filter((h) => !/^(www\.)?(w3\.org|opengis\.net|schemas\.|inspire\.ec\.europa\.eu)/.test(h)));
  const crs = new Set([...text.matchAll(/EPSG(?::{1,2}|%3A|\/)(\d{4,5})/gi)].map((m) => m[1]));
  for (const m of text.matchAll(/\butm\(|25832|25833/g)) crs.add(m[0].includes('2583') ? m[0] : '25832');
  return {
    dateien,
    code_kb: Math.round(dateien.reduce((a, d) => a + fs.statSync(path.join(WURZEL, d)).size, 0) / 102.4) / 10,
    zeilen: dateien.reduce((a, d) => a + lies(d).split('\n').length, 0),
    dienste: rechner.size,
    rechner: [...rechner].sort(),
    abfragearten: ARTEN.filter(([, r]) => r.test(text)).map(([n]) => n),
    koordinatensysteme: [...crs].sort(),
    lizenzen: LIZ.filter(([, r]) => (r.lastIndex = 0, r.test(text))).map(([n]) => n),
  };
}

function commits(dateien) {
  try { return new Set(execFileSync('git', ['log', '--no-merges', '--format=%H', '--', ...dateien], { cwd: WURZEL, encoding: 'utf8' }).split('\n').filter(Boolean)).size; } catch (e) { return null; }
}

const flach = (() => { try { return execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: WURZEL, encoding: 'utf8' }).trim() === 'true'; } catch (e) { return true; } })();
// Themen, deren Pfad in der Abdeckungsprüfung über die Ortsauskunft läuft, haben eine eigene Function
const FN = { 'ort.baustellen': 'functions/api/live/baustellen.js' };
const TOOLS = fs.readdirSync(path.join(WURZEL, 'tools')).filter((d) => !['analyse', 'gemeinsam', 'pruefung', 'pipeline', 'quellen'].includes(d));
const dateienIn = (d) => fs.readdirSync(path.join(WURZEL, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? dateienIn(d + '/' + f.name) : /\.(py|mjs|js)$/.test(f.name) ? [d + '/' + f.name] : []));
const themen = [];
for (const t of THEMEN) {
  const [id, name, gruppe, pfad] = t;
  const fn = FN[id] || 'functions' + pfad.replace(/\?.*$/, '') + '.js';
  const code = [...libsVon(fn)].sort();
  // Aufbereitung: Skripte in tools/, deren Ordner nach einer der Dateien des Themas heißt (denkmal_sh zu denkmal)
  const namen = code.map((d) => path.basename(d, '.js')), werk = TOOLS.filter((d) => namen.some((n) => d === n || d.startsWith(n))).flatMap((d) => dateienIn('tools/' + d)).sort();
  const m = miss(code), w = werk.length ? miss(werk) : null, beide = miss([...code, ...werk]);
  // Themen aus denselben Dateien (Geologie, Hochwasser, Starkregen und Radon am Standort; Lärm Straße und Schiene) stehen in einer Zeile
  const gleich = themen.find((x) => x.dateien.join() === m.dateien.join());
  if (gleich) { gleich.ids.push(id); gleich.name += ', ' + name; continue; }
  themen.push({ id, ids: [id], name, gruppe, pfad, dateien: m.dateien, aufbereitung: [...new Set(werk.map((d) => d.split('/')[1]))],
    code_kb: m.code_kb, aufbereitung_kb: w ? w.code_kb : 0, zeilen: m.zeilen + (w ? w.zeilen : 0),
    dienste: beide.dienste, dienste_live: m.dienste, dienste_aufbereitung: w ? w.dienste : 0, rechner: beide.rechner,
    abfragearten: beide.abfragearten, koordinatensysteme: beide.koordinatensysteme, lizenzen: beide.lizenzen,
    commits: flach ? null : commits([...code, ...werk]) });
}

// Bildebenen der Länder (v1/wms): Zahl der Kartendienste je Thema
const bildebenen = Object.entries(WMS_THEMEN).map(([thema, t]) => { const d = DIENSTE.filter((x) => x.thema === thema);
  return { thema, name: t.name, dienste: d.length, herausgeber: new Set(d.map((x) => x.kreis || x.land)).size, rechner: new Set(d.map((x) => new URL(x.url).host)).size, laender: new Set(d.map((x) => x.land)).size }; });

const libAlle = fs.readdirSync(path.join(WURZEL, 'lib')).filter((f) => f.endsWith('.js')).map((f) => 'lib/' + f);
const fnAlle = []; (function lauf(d) { for (const f of fs.readdirSync(path.join(WURZEL, d), { withFileTypes: true })) f.isDirectory() ? lauf(d + '/' + f.name) : f.name.endsWith('.js') && fnAlle.push(d + '/' + f.name); })('functions');
const gesamt = miss([...libAlle, ...fnAlle].filter((d) => !HELFER.has(d) && d !== 'lib/wmskarte.js'));
const quellen = JSON.parse(lies('public/data/quellen.json'));
const aus = {
  stand: new Date().toISOString().slice(0, 10),
  hinweis: 'Im Repo gemessen: die Schnittstelle eines Themas mit ihren Dateien in lib/ und die Skripte, die ihre Daten aufbereiten (tools/). Dienste = verschiedene fremde Rechner, die dieser Code anfragt. Änderungen = Commits an diesen Dateien seit Projektbeginn (8. Dezember 2026). Arbeitszeit ist nicht erfasst.',
  gesamt: {
    themen: THEMEN.length,
    fremde_rechner: gesamt.dienste,
    abfragearten: gesamt.abfragearten,
    koordinatensysteme: gesamt.koordinatensysteme,
    lizenzen: gesamt.lizenzen,
    code_kb: Math.round(libAlle.reduce((a, d) => a + fs.statSync(path.join(WURZEL, d)).size, 0) / 1024),
    quellen: (quellen.quellen || quellen).length,
    bildebenen_dienste: DIENSTE.length,
    commits: flach ? null : Number(execFileSync('git', ['rev-list', '--no-merges', '--count', 'HEAD'], { cwd: WURZEL, encoding: 'utf8' }).trim()),
  },
  themen,
  bildebenen,
};
fs.writeFileSync(path.join(WURZEL, 'public/data/aufwand.json'), JSON.stringify(aus, null, 1) + '\n');
console.log(THEMEN.length, 'Themen in', themen.length, 'Zeilen;', gesamt.dienste, 'fremde Rechner;', aus.gesamt.quellen, 'Quellen;', flach ? 'ohne Commits (flache Geschichte)' : aus.gesamt.commits + ' Commits');
