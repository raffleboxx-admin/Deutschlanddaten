// node tools/betrieb/nutzung.mjs [tage]  : liest die Zählung aus Workers Analytics Engine (Datensatz lagebild_nutzung, lib/nutzung.js)
// und schreibt docs/analyse/nutzung.md. Braucht Lesezugriff auf die Cloudflare-API: Token in CF_API_TOKEN, oder in der Cloud-Sitzung über den Proxy mit NODE_USE_ENV_PROXY=1.
// Keine Personendaten: die Zählung enthält nur Schnittstelle, Herkunftsklasse und Status.
import fs from 'node:fs';

const TAGE = Math.max(1, Math.min(90, Number(process.argv[2]) || 7));
const API = 'https://api.cloudflare.com/client/v4';
const kopf = { ...(process.env.CF_API_TOKEN ? { authorization: 'Bearer ' + process.env.CF_API_TOKEN } : {}) };

const konten = await (await fetch(API + '/accounts', { headers: kopf })).json();
const konto = process.env.CF_ACCOUNT_ID || (konten.result && konten.result[0] && konten.result[0].id);
if (!konto) { console.error('Kein Cloudflare-Konto lesbar:', JSON.stringify(konten.errors || konten).slice(0, 300)); process.exit(1); }

const sql = `SELECT blob1 AS schnittstelle, blob2 AS herkunft, SUM(_sample_interval) AS anfragen FROM lagebild_nutzung
  WHERE timestamp > NOW() - INTERVAL '${TAGE}' DAY GROUP BY schnittstelle, herkunft ORDER BY anfragen DESC FORMAT JSON`;
const r = await fetch(`${API}/accounts/${konto}/analytics_engine/sql`, { method: 'POST', headers: { ...kopf, 'content-type': 'text/plain' }, body: sql });
const t = await r.text();
if (!r.ok) { console.error('Abfrage abgelehnt (' + r.status + '). Ist die Bindung NUTZUNG eingerichtet?', t.slice(0, 300)); process.exit(1); }
const zeilen = (JSON.parse(t).data || []).map((z) => ({ ...z, anfragen: Number(z.anfragen) }));

const je = {};
for (const z of zeilen) { (je[z.schnittstelle] ||= { browser: 0, crawler: 0, skript: 0, pruefung: 0 })[z.herkunft] = z.anfragen; }
const liste = Object.entries(je).sort((a, b) => b[1].browser - a[1].browser || b[1].crawler - a[1].crawler);
const summe = (h) => liste.reduce((s, [, v]) => s + (v[h] || 0), 0);
const heute = new Date().toISOString().slice(0, 10);
const md = [`# Nutzung je Schnittstelle (erzeugt)`, '',
  `Stand ${heute}, letzte ${TAGE} Tage, aus Workers Analytics Engine (\`lib/nutzung.js\`, gelesen mit \`node tools/betrieb/nutzung.mjs ${TAGE}\`).`,
  'Gezählt werden nur Anfragen an Functions (Schnittstellen und Ortsseiten), nicht die statischen Seiten. Ohne IP-Adresse, Koordinaten oder Suchwörter.',
  'Herkunft nach User-Agent: „browser“ sind Menschen (und nicht erkannte Programme), „pruefung“ die eigenen Prüfläufe, „crawler“ Suchmaschinen, „skript“ Programme ohne Browserkennung.', '',
  `Summe: Browser ${summe('browser')}, Crawler ${summe('crawler')}, Skripte ${summe('skript')}, eigene Prüfung ${summe('pruefung')}.`, '',
  '| Schnittstelle | Browser | Crawler | Skript | Prüfung |', '|---|---|---|---|---|',
  ...liste.map(([s, v]) => `| ${s} | ${v.browser} | ${v.crawler} | ${v.skript} | ${v.pruefung} |`), ''].join('\n');
fs.writeFileSync(new URL('../../docs/analyse/nutzung.md', import.meta.url), md);
console.log(`${liste.length} Schnittstellen, Browser ${summe('browser')}, Crawler ${summe('crawler')} → docs/analyse/nutzung.md`);
