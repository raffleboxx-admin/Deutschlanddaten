// node tools/betrieb/wochenbericht.mjs  : stellt die Zahlen des Wochenberichts zusammen und schreibt docs/analyse/wochenbericht.md (Abschnitt „Zahlen“).
// Liest nur Dateien und die Git-Geschichte: Aufrufe (docs/analyse/aufrufe.md, vorher tools/betrieb/aufrufe.mjs laufen lassen), Wächter (waechter.json),
// Abdeckung gegen den vorletzten Stand der Datei im Git, Warteschlange, Versionen und Blogbeiträge der letzten sieben Tage.
// Den Abschnitt „Einschätzung und Entscheidungen“ schreibt der Wochenlauf nach docs/wochenbericht.md darunter.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { veraenderungen } from '../pruefung/waechter.mjs';

const W = new URL('../../', import.meta.url), lies = (p) => fs.readFileSync(new URL(p, W), 'utf8'), heute = new Date().toISOString().slice(0, 10), vor7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
const git = (...a) => { try { return execFileSync('git', a, { cwd: new URL('.', W).pathname, encoding: 'utf8', maxBuffer: 64e6 }); } catch (e) { return ''; } };
const de = (d) => d.split('-').reverse().join('.');

export function abdeckungsVergleich(alt, neu, themen) {
  const { schlechter, besser } = veraenderungen(alt.ergebnis, neu.ergebnis), name = (id) => (themen.find((t) => t.id === id) || {}).name || id;
  const z = (l) => l.map((x) => `${x.land} ${x.ort}: ${name(x.thema)} (${x.vorher} → ${x.status})`);
  return { schlechter: z(schlechter), besser: z(besser), ja_alt: alt.ergebnis.filter((x) => x.status === 'ja').length, ja_neu: neu.ergebnis.filter((x) => x.status === 'ja').length, n: neu.ergebnis.length };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const teile = [`<!-- Abschnitt „Zahlen“ erzeugt von tools/betrieb/wochenbericht.mjs am ${heute} -->\n# Wochenbericht ${de(heute)}\n\n## Zahlen\n`];
  // Aufrufe
  try { const a = lies('docs/analyse/aufrufe.md'), m = a.match(/Die drei ruhigsten Tage: ([^\n]*)/); teile.push('- **Aufrufe:** ' + (m ? m[1] : 'siehe aufrufe.md') + ' (`aufrufe.md`).'); } catch (e) { teile.push('- **Aufrufe:** nicht gemessen (`tools/betrieb/aufrufe.mjs` lief nicht).'); }
  // Wächter
  try { const w = JSON.parse(lies('docs/analyse/waechter.json')), a = Object.entries(w.ausfaelle), lang = a.filter(([, v]) => (Date.parse(heute) - Date.parse(v.seit)) / 864e5 >= 7);
    teile.push(`- **Wächter** (Stand ${de(w.stand)}): ${a.length} Ausfälle in ${w.geprueft} Stichproben` + (lang.length ? '; länger als sieben Tage: ' + lang.map(([k, v]) => k.replace('|', ' ') + ' seit ' + de(v.seit)).join(', ') : '; keiner länger als sieben Tage') + '.'); } catch (e) { teile.push('- **Wächter:** kein Stand.'); }
  // Abdeckung gegen den vorletzten Stand im Git
  try { const neu = JSON.parse(lies('public/data/abdeckung.json')), shas = git('log', '--format=%H', '-n', '40', '--', 'public/data/abdeckung.json').trim().split('\n').filter(Boolean); let alt = null;
    for (const s of shas) { const t = git('show', s + ':public/data/abdeckung.json'); if (!t) continue; const j = JSON.parse(t); if (j.stand !== neu.stand) { alt = j; break; } }
    if (alt) { const v = abdeckungsVergleich(alt, neu, neu.themen); teile.push(`- **Abdeckung** (${de(neu.stand)} gegen ${de(alt.stand)}): ${v.ja_neu} von ${v.n} „ja“ (vorher ${v.ja_alt}); schlechter ${v.schlechter.length}, besser ${v.besser.length}.` + (v.schlechter.length ? '\n  - Schlechter: ' + v.schlechter.slice(0, 15).join('; ') + (v.schlechter.length > 15 ? ' …' : '') : '') + (v.besser.length ? '\n  - Besser: ' + v.besser.slice(0, 15).join('; ') + (v.besser.length > 15 ? ' …' : '') : '')); }
    else teile.push(`- **Abdeckung** (${de(neu.stand)}): kein älterer Stand im Git zum Vergleich.`); } catch (e) { teile.push('- **Abdeckung:** nicht lesbar.'); }
  // Warteschlange
  try { const q = JSON.parse(lies('docs/entdeckung/warteschlange.json')), n = (s) => q.eintraege.filter((e) => e.status === s).length, woche = q.eintraege.filter((e) => (e.bearbeitet || '') >= vor7);
    teile.push(`- **Warteschlange** (Sucher vom ${de(q.stand)}): ${n('offen')} offen, ${n('eingebaut')} eingebaut, ${n('zurückgestellt')} zurückgestellt; in den letzten sieben Tagen bearbeitet: ${woche.length} (${woche.filter((e) => e.status === 'eingebaut').length} eingebaut).`); } catch (e) { teile.push('- **Warteschlange:** nicht lesbar.'); }
  // Versionen und Blog
  try { const o = lies('lib/openapi.js'), v = [...o.matchAll(/\{ version: '([\d.]+)', datum: '(\d{4}-\d\d-\d\d)', text: '((?:[^'\\]|\\.)*)'/g)].filter((m) => m[2] >= vor7);
    teile.push(`- **Versionen** seit ${de(vor7)}: ${v.length}` + (v.length ? ' (' + v[v.length - 1][1] + ' bis ' + v[0][1] + '), davon Blog: ' + v.filter((m) => /^Blog/.test(m[3])).length : '') + '.'); } catch (e) { teile.push('- **Versionen:** nicht lesbar.'); }
  // den von Hand geschriebenen Teil des letzten Berichts nicht überschreiben: er wandert ins Archiv der Git-Geschichte, die Datei beginnt neu
  fs.writeFileSync(new URL('docs/analyse/wochenbericht.md', W), teile.join('\n') + '\n\n## Einschätzung und Entscheidungen\n\n(Schreibt der Wochenlauf nach `docs/wochenbericht.md`.)\n');
  console.log(teile.join('\n'));
}
