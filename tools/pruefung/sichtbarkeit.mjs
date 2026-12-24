// Prüfung der Sichtbarkeit nach vier Grundsätzen (Wunsch des Nutzers, 16. Dezember 2026; Methode in docs/analyse/sichtbarkeit.md):
// 1. Verzehnfachung statt Kosmetik: gemessen werden Zeit und Scrollweg bis zur Antwort, das Ziel ist ein Zehntel davon.
// 2. Feindseliger Richter: Bildschirmfotos und Messwerte gehen an ein frisches Modell ohne Vorwissen (tools/pruefung/richter.md).
// 3. Eindeutige Prüfpunkte: nur Ja oder Nein, Schwellen fest im Register PRUEFPUNKTE.
// 4. Das Urteil schreibt der Mensch: Die Datei endet mit einem leeren Abschnitt „Entscheidung“.
//
// Fälle sind die Beispielsuchen der Seite (THEMEN in public/app/suche.js), dazu zwei reine Adressen; je Fall Rechner und iPhone 13.
// Aufruf: node tools/pruefung/sichtbarkeit.mjs [--url https://lagebild-dah.pages.dev] [--bilder <Ordner>] [--nur <Teil der Frage>] [--parallel 2]
// Schreibt docs/analyse/sichtbarkeit-pruefung.md (erzeugt) und docs/analyse/sichtbarkeit-pruefung.json (für den Vergleich mit dem letzten Lauf).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { THEMEN, verstehen } from '../../public/app/suche.js';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('url', 'https://lagebild-dah.pages.dev').replace(/\/$/, '');
const BILDER = arg('bilder', join(tmpdir(), 'sichtbarkeit')), NUR = arg('nur', ''), PARALLEL = Math.max(1, +arg('parallel', 2));
const WURZEL = new URL('../../', import.meta.url).pathname;
mkdirSync(BILDER, { recursive: true });

// Grundsatz 3: jede Prüfung mit fester Schwelle, Antwort nur Ja oder Nein. Grundsatz 1: Ziel ist ein Zehntel des Ausgangswerts.
export const SCHWELLE = { antwort_ms: 3000, karte_anteil: 0.25, tippziel_px: 44 };
export const PRUEFPUNKTE = [
  ['P1', 'Die Antwort (Antwortzeile zum Thema, sonst erste Zahl oder ausdrückliche Fehlanzeige) steht ohne Scrollen auf dem ersten Bildschirm.'],
  ['P2', `Die Antwort steht spätestens ${SCHWELLE.antwort_ms / 1000} s nach dem Absenden da.`],
  ['P3', 'Der gefundene Ort passt zur Frage (jedes Ortswort der Frage steht im Suchfeld oder in der Überschrift).'],
  ['P4', 'An der Antwort steht eine Quelle (Verweis „Quelle“ oder Kürzel).'],
  ['P5', 'Auf der Karte steht sichtbar, welches Thema gezeigt wird (Fokus-Hinweis im Bild).'],
  ['P6', `Mindestens ${SCHWELLE.karte_anteil * 100} % des Bildschirms zeigen Karte.`],
  ['P7', 'Keine Überbreite (nichts ragt seitlich aus dem Bildschirm).'],
  ['P8', 'Keine Skriptfehler und keine Rohwerte (undefined, NaN, null, [object) im Text.'],
  ['P9', `Knöpfe im Antwortbereich sind mindestens ${SCHWELLE.tippziel_px} px hoch (nur Handy).`],
  ['P10', 'Keine Straße als „markiert“ gemeldet, wenn nach keiner Straße gefragt wurde.'],
];
const STRASSE = /(stra(ss|ß)e|str\.|platz|allee|weg|damm|ring|gasse|ufer|chaussee)\b/i;

const FAELLE = [...THEMEN.map((t) => ({ frage: t.beispiel, thema: t.id })), { frage: 'Marienplatz 1, München', thema: null }, { frage: 'Bahnhofstraße 10, Kleve', thema: null }]
  .filter((f) => !NUR || f.frage.toLowerCase().includes(NUR.toLowerCase()));
const GERAETE = [['Rechner', { viewport: { width: 1440, height: 900 } }], ['iPhone 13', devices['iPhone 13']]];

// Läuft in der Seite: misst Antwort, Lage, Karte, Tippziele; gibt nur Zahlen und kurze Texte zurück
function messen({ schwelle, ortsworte, strasseGefragt }) {
  const H = innerHeight, W = innerWidth, fok = document.getElementById('fokb'), aw = document.getElementById('antw');
  // Antwort: zuerst die Antwortzeile zum Thema (#antw, seit 1.165.0), sonst der Fokuskasten, sonst die Ortsauskunft
  const box = aw && !aw.hidden && aw.querySelector('p:not(.src)') ? aw : fok && !fok.hidden && fok.getBoundingClientRect().height > 0 ? fok : document.getElementById('ortb');
  let antwort = null;
  if (box) {
    const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const t = n.textContent.trim(), el = n.parentElement;
      if (!t || !el || el.closest('[hidden],button,.src,h3,summary') || getComputedStyle(el).visibility === 'hidden') continue;
      if (/\d/.test(t) || /kein|nicht verfügbar|nicht offen|nicht veröffentlicht|nichts|fehlt/i.test(t)) { const r = el.getBoundingClientRect(); if (r.height > 0) { antwort = { text: (el.closest('tr,li,div,p') || el).textContent.trim().replace(/\s+/g, ' ').slice(0, 160), oben: Math.round(r.top), unten: Math.round(r.bottom) }; break; } }
    }
  }
  const text = document.body.innerText, q = (document.getElementById('q') || {}).value || '';
  const kopf = box ? box.textContent.slice(0, 300) : '';
  const ortOk = ortsworte.every((w) => (q + ' ' + kopf + ' ' + (document.title || '')).toLowerCase().includes(w));
  let karte = 0; const map = document.getElementById('map');
  for (let y = 0; y < 20; y++) for (let x = 0; x < 10; x++) { const e = document.elementFromPoint((x + 0.5) * W / 10, (y + 0.5) * H / 20); if (e && map && map.contains(e) && e.tagName === 'CANVAS') karte++; }
  const chip = [...document.querySelectorAll('body *')].find((e) => e.children.length < 3 && /^Fokus:/.test((e.textContent || '').trim()) && e.getBoundingClientRect().height > 0);
  const cr = chip && chip.getBoundingClientRect();
  const kn = box ? [...box.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => Math.round(b.getBoundingClientRect().height)) : [];
  return {
    antwort, scroll_px: antwort ? Math.max(0, antwort.unten - H) : null, ort: q, ortOk,
    quelle: !!box && (/Quelle/.test(box.textContent) || !!box.querySelector('a[href*="quellen.html"], .src')),
    fokus_sichtbar: !!cr && cr.top >= 0 && cr.bottom <= H && cr.left >= 0 && cr.right <= W,
    karte_anteil: karte / 200, ueberbreite: document.documentElement.scrollWidth - W,
    rohwerte: (text.match(/\b(undefined|NaN|null)\b|\[object/g) || []).slice(0, 3),
    kleinster_knopf: kn.length ? Math.min(...kn) : null,
    strasse_gemeldet: /ist in der Karte hell markiert/.test((fok ? fok.textContent : '') + (box ? box.textContent : '')) && !strasseGefragt,
  };
}

async function fall(b, f, [gname, gopt]) {
  const p = await b.newPage(gopt), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message.slice(0, 120)));
  try {
    await p.goto(URL_ + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(2500);
    await p.fill('#q', f.frage); const t0 = Date.now(); await p.press('#q', 'Enter');
    let ms = null;
    for (let i = 0; i < 200 && ms === null; i++) {
      await p.waitForTimeout(100);
      if (await p.evaluate(() => { const aw = document.getElementById('antw'); if (aw && !aw.hidden && aw.querySelector('p:not(.src)')) return true; const b = document.getElementById('fokb'), o = document.getElementById('ortb'); const x = b && !b.hidden && b.getBoundingClientRect().height > 0 ? b : o; return !!x && x.getBoundingClientRect().height > 0 && /\d|keine|nicht verfügbar/i.test(x.innerText.replace(/^.*?Fokus aufheben/s, '')); })) ms = Date.now() - t0;
    }
    await p.waitForTimeout(4000); // nachladende Abschnitte, Karte
    const v = verstehen(f.frage), ortsworte = (v.ort || f.frage).toLowerCase().split(/[\s,-]+/).filter((w) => w.length > 3 && !/^\d+$/.test(w));
    const m = await p.evaluate(messen, { schwelle: SCHWELLE, ortsworte, strasseGefragt: STRASSE.test(v.ort || f.frage) });
    const bild = join(BILDER, (f.frage + '_' + gname).replace(/[^\wäöüÄÖÜß]+/g, '_') + '.png');
    await p.screenshot({ path: bild });
    const handy = gname !== 'Rechner';
    const ja = {
      P1: !!m.antwort && m.scroll_px === 0 && m.antwort.oben >= 0, P2: ms !== null && ms <= SCHWELLE.antwort_ms, P3: m.ortOk, P4: m.quelle,
      P5: f.thema ? m.fokus_sichtbar : null, P6: m.karte_anteil >= SCHWELLE.karte_anteil, P7: m.ueberbreite <= 0, P8: !fehler.length && !m.rohwerte.length,
      P9: handy ? (m.kleinster_knopf === null || m.kleinster_knopf >= SCHWELLE.tippziel_px) : null, P10: !m.strasse_gemeldet,
    };
    return { frage: f.frage, thema: f.thema, geraet: gname, antwort_ms: ms, ...m, fehler, bild, ja };
  } catch (e) { return { frage: f.frage, geraet: gname, abbruch: String(e).slice(0, 160), ja: {} }; } finally { await p.close(); }
}

const median = (a) => { const s = a.filter((x) => x !== null && x !== undefined).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

async function main() {
  const b = await chromium.launch(), aufgaben = FAELLE.flatMap((f) => GERAETE.map((g) => [f, g])), erg = [];
  const t = Date.now();
  // Höchstens PARALLEL Seiten gleichzeitig: Mehr Seiten teilen sich die Rechenzeit der 3D-Karte (ohne Grafikkarte) und verfälschen die Zeit bis zur Antwort
  for (let i = 0; i < aufgaben.length; i += PARALLEL) erg.push(...await Promise.all(aufgaben.slice(i, i + PARALLEL).map(([f, g]) => fall(b, f, g))));
  await b.close();
  const pfad = join(WURZEL, 'docs/analyse/sichtbarkeit-pruefung.json'), vorher = existsSync(pfad) && !NUR ? JSON.parse(readFileSync(pfad, 'utf8')) : null;
  const zahl = (id) => erg.filter((e) => e.ja[id] === false).length, gezaehlt = (id) => erg.filter((e) => e.ja[id] !== null && e.ja[id] !== undefined).length;
  const kenn = { antwort_ms_median: median(erg.map((e) => e.antwort_ms)), scroll_px_median: median(erg.map((e) => e.scroll_px)), nein: PRUEFPUNKTE.reduce((s, [id]) => s + zahl(id), 0), ohne_antwort: erg.filter((e) => e.antwort_ms === null).length };
  const stand = new Date().toISOString().slice(0, 10);
  if (!NUR) writeFileSync(pfad, JSON.stringify({ stand, url: URL_, schwelle: SCHWELLE, kennzahlen: kenn, vorher: vorher && { stand: vorher.stand, kennzahlen: vorher.kennzahlen }, faelle: erg.map(({ bild, ...r }) => r) }, null, 1));
  const z = (v) => v === null || v === undefined ? '–' : v ? '✓' : '✗', s = (ms) => ms === null || ms === undefined ? 'keine' : (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' s';
  const L = [
    '# Prüfung der Sichtbarkeit (erzeugt)', '',
    `Erzeugt mit \`node tools/pruefung/sichtbarkeit.mjs\` am ${stand} gegen ${URL_}; ${erg.length} Prüfungen (${FAELLE.length} Fragen × Rechner und iPhone 13) in ${Math.round((Date.now() - t) / 1000)} s, höchstens ${PARALLEL} Seiten gleichzeitig. Methode und Grundsätze: \`docs/analyse/sichtbarkeit.md\`. Nicht von Hand ändern.`, '',
    '## Verzehnfachung: Ausgangswert und Ziel', '',
    '| Kennzahl | jetzt | Ziel (ein Zehntel) |' + (vorher ? ' letzter Lauf |' : ''), '|---|---|---|' + (vorher ? '---|' : ''),
    `| Zeit bis zur Antwort, Median | ${s(kenn.antwort_ms_median)} | ${s(kenn.antwort_ms_median && kenn.antwort_ms_median / 10)} |` + (vorher ? ` ${s(vorher.kennzahlen.antwort_ms_median)} |` : ''),
    `| Scrollweg bis zur Antwort, Median | ${kenn.scroll_px_median ?? '–'} px | ${kenn.scroll_px_median === null ? '–' : Math.round(kenn.scroll_px_median / 10)} px |` + (vorher ? ` ${vorher.kennzahlen.scroll_px_median ?? '–'} px |` : ''),
    `| Nicht erfüllte Prüfpunkte | ${kenn.nein} | ${Math.floor(kenn.nein / 10)} |` + (vorher ? ` ${vorher.kennzahlen.nein} |` : ''),
    `| Fragen ohne erkennbare Antwort | ${kenn.ohne_antwort} | 0 |` + (vorher ? ` ${vorher.kennzahlen.ohne_antwort} |` : ''), '',
    '## Prüfpunkte (nur Ja oder Nein)', '', '| Punkt | Frage | Nein | geprüft |', '|---|---|---|---|',
    ...PRUEFPUNKTE.map(([id, t]) => `| ${id} | ${t} | ${zahl(id)} | ${gezaehlt(id)} |`), '',
    '## Ergebnis je Frage und Gerät', '', '| Frage | Gerät | Antwort nach | Scrollweg | Karte | ' + PRUEFPUNKTE.map(([id]) => id).join(' | ') + ' |', '|---|---|---|---|---|' + PRUEFPUNKTE.map(() => '---|').join(''),
    ...erg.map((e) => `| ${e.frage} | ${e.geraet} | ${e.abbruch ? 'Abbruch' : s(e.antwort_ms)} | ${e.scroll_px ?? '–'} px | ${e.karte_anteil === undefined ? '–' : Math.round(e.karte_anteil * 100) + ' %'} | ` + PRUEFPUNKTE.map(([id]) => z(e.ja[id])).join(' | ') + ' |'), '',
    '## Erste Antwort, wie die Prüfung sie gefunden hat', '', ...erg.filter((e) => e.geraet === 'Rechner').map((e) => `- ${e.frage}: ${e.antwort ? '„' + e.antwort.text.replace(/\|/g, '/') + '“' : 'keine'}${e.ort ? ' (Ort: ' + e.ort + ')' : ''}`), '',
    '## Befund des feindseligen Richters', '', 'Steht in `docs/analyse/sichtbarkeit-richter.md` (frisches Modell ohne Vorwissen, Anleitung `tools/pruefung/richter.md`).', '',
    '## Entscheidung', '', 'Schreibt der Nutzer, nicht die KI (Grundsatz 4). Was wird geändert, was bleibt, warum:', '', '- …', '',
  ];
  writeFileSync(join(WURZEL, NUR ? 'docs/analyse/.sichtbarkeit-teil.md' : 'docs/analyse/sichtbarkeit-pruefung.md'), L.join('\n'));
  console.log(`${erg.length} Prüfungen; Median ${s(kenn.antwort_ms_median)}, Scrollweg ${kenn.scroll_px_median} px, ${kenn.nein}× Nein; Bilder in ${BILDER}`);
}
main();
