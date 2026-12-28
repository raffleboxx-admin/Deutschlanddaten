// Wächter (24. Dezember 2026, Plan docs/analyse/agenten-2026-12.md): prüft nachts, ob die wichtigsten Länderdienste über die Produktion noch antworten.
//   node tools/pruefung/waechter.mjs [Basisadresse]
// Stichprobe: je Land die Landeshauptstadt, nur Themen der Liste PFADE, und nur dort, wo die letzte Abdeckungsprüfung (public/data/abdeckung.json)
// „ja“ oder „leer“ ergab. Meldet, was seither ausfällt, und seit wann (Gedächtnis docs/analyse/waechter.json). Schreibt docs/analyse/waechter.md.
// Höchstens drei Anfragen gleichzeitig. Ein Ausfall gilt erst nach einem zweiten Versuch.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ORTE, THEMEN, messort } from './abdeckung.mjs';

const BASIS = (process.argv[2] || 'https://lagebild-dah.pages.dev').replace(/\/$/, '');
export const PFADE = ['/api/v1/bodenrichtwert', '/api/v1/bebauungsplan', '/api/v1/flurstueck', '/api/v1/denkmal', '/api/v1/wasserrecht', '/api/v1/boden', '/api/v1/laerm', '/api/v1/regionalplan', '/api/v1/grundwasser', '/api/v1/altlasten', '/api/v1/georisiko', '/api/v1/waerme'];

/** Vergleich zweier Ergebnislisten: was war gut (ja, leer, nk) und ist es nicht mehr, und umgekehrt. */
export function veraenderungen(alt, neu) {
  const gut = (s) => s === 'ja' || s === 'leer' || s === 'nk', k = (x) => x.land + '|' + x.ort + '|' + x.thema, vorher = new Map(alt.map((x) => [k(x), x]));
  const schlechter = [], besser = [];
  for (const x of neu) { const a = vorher.get(k(x)); if (!a) continue; if (gut(a.status) && !gut(x.status)) schlechter.push({ ...x, vorher: a.status }); if (!gut(a.status) && gut(x.status)) besser.push({ ...x, vorher: a.status }); }
  return { schlechter, besser };
}
/** Gedächtnis fortschreiben: Ausfälle behalten ihr erstes Datum, Erholtes fällt heraus. */
export function merken(gedaechtnis, ausfaelle, heute) {
  const neu = {}; for (const a of ausfaelle) { const key = a.land + '|' + a.thema; neu[key] = { seit: (gedaechtnis[key] && gedaechtnis[key].seit) || heute, zuletzt: heute, text: a.text }; }
  return neu;
}

async function holen(pfad, lat, lon) {
  for (const v of [0, 1]) {
    try { const r = await fetch(`${BASIS}${pfad}?lat=${lat}&lon=${lon}${v ? '&_v=' + Date.now() : ''}`, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(45000) });
      const j = await r.json().catch(() => ({})); if (r.ok) return { j }; if (v) return { fehler: j.error || 'HTTP ' + r.status };
    } catch (e) { if (v) return { fehler: e.name === 'TimeoutError' ? 'Zeitüberschreitung' : e.message }; }
  }
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const ab = JSON.parse(readFileSync(new URL('../../public/data/abdeckung.json', import.meta.url))), heute = new Date().toISOString().slice(0, 10);
  const orte = ORTE.filter((o, i) => i % 2 === 0), themen = THEMEN.filter((t) => PFADE.includes(t[3]));
  const alt = ab.ergebnis.filter((x) => orte.some((o) => o[2] === x.ort) && themen.some((t) => t[0] === x.thema) && ['ja', 'leer', 'nk'].includes(x.status));
  const auftraege = [...new Set(alt.map((x) => x.ort + '|' + themen.find((t) => t[0] === x.thema)[3]))].map((s) => s.split('|')), antworten = new Map(); let i = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < auftraege.length) { const [ort, pfad] = auftraege[i++], o = orte.find((x) => x[2] === ort); antworten.set(ort + pfad, await holen(pfad, o[3], o[4])); } }));
  const neu = alt.map((x) => { const t = themen.find((y) => y[0] === x.thema), a = antworten.get(x.ort + t[3]); let s; try { s = a.fehler ? ['fehler', a.fehler] : t[4](a.j); } catch (e) { s = ['fehler', 'Antwort unerwartet: ' + e.message]; } return { land: x.land, ort: x.ort, thema: x.thema, status: s[0], text: String(s[1] || '').slice(0, 200) }; });
  const { schlechter } = veraenderungen(alt, neu), datei = new URL('../../docs/analyse/waechter.json', import.meta.url);
  const ort = await messort(), ausland = !!(ort && ort.land && ort.land !== 'DE');
  const ged = merken(existsSync(datei) ? JSON.parse(readFileSync(datei)).ausfaelle || {} : {}, schlechter, heute);
  writeFileSync(datei, JSON.stringify({ stand: heute, basis: BASIS, messort: ort, geprueft: neu.length, ausfaelle: ged }, null, 1) + '\n');
  const name = (id) => (THEMEN.find((t) => t[0] === id) || [])[1] || id, zeilen = Object.entries(ged).sort((a, b) => a[1].seit.localeCompare(b[1].seit) || a[0].localeCompare(b[0]));
  writeFileSync(new URL('../../docs/analyse/waechter.md', import.meta.url), `<!-- erzeugt von tools/pruefung/waechter.mjs am ${heute}; nicht von Hand ändern -->\n# Wächter: Ausfälle der Länderdienste\n\nStand ${heute}. Geprüft: ${neu.length} Kombinationen aus Land und Thema (Landeshauptstadt, ${PFADE.length} Schnittstellen), die bei der Abdeckungsprüfung vom ${ab.stand} antworteten. Ausgefallen: ${zeilen.length}.\n\n${ausland ? `**Achtung, Messung aus dem Ausland:** Cloudflare antwortete vom Standort ${ort.colo} (${ort.land}) und fragt die Länder von dort ab. Mehrere Länder sperren seit 24. Dezember 2026 Zugriffe aus dem Ausland. Die Liste zeigt deshalb, was von dort nicht erreichbar ist; für Besucher aus Deutschland kann dasselbe funktionieren.\n\n` : ort ? `Messort: Cloudflare-Standort ${ort.colo} (${ort.land}).\n\n` : ''}` +
    (zeilen.length ? '| Land | Thema | fällt aus seit | Meldung |\n|---|---|---|---|\n' + zeilen.map(([k, v]) => `| ${k.split('|')[0]} | ${name(k.split('|')[1])} | ${v.seit.split('-').reverse().join('.')} | ${String(v.text || '').replace(/\|/g, '/')} |`).join('\n') + '\n' : 'Kein Ausfall.\n') +
    '\nEin Ausfall heißt: Die Schnittstelle der Seite liefert für diesen Ort nicht mehr, was sie bei der letzten Abdeckungsprüfung lieferte, auch nicht im zweiten Versuch. Ursache ist meist der Dienst des Landes. Fällt etwas länger als sieben Tage aus, gehört es in den Wochenbericht.\n');
  console.log(neu.length, 'geprüft,', zeilen.length, 'ausgefallen'); for (const [k, v] of zeilen) console.log('  ✗', k, 'seit', v.seit, v.text);
}
