// node tools/betrieb/aufrufe.mjs [tage]  : liest die Aufrufe der Functions je Tag aus Cloudflare (nur lesend, GraphQL-Analytics) und schreibt docs/analyse/aufrufe.md.
// Ersatz, solange die Bindung NUTZUNG (tools/betrieb/nutzung.mjs) nicht eingeschaltet ist: Die Zahl trennt nicht zwischen Menschen, Suchmaschinen und eigenen
// Prüfläufen. Jede Seite ruft /api/version auf, eine Ortsauskunft rund 20 Schnittstellen. Token in CF_API_TOKEN, oder in der Cloud-Sitzung NODE_USE_ENV_PROXY=1.
// Keine Personendaten: Cloudflare liefert nur Summen je Tag.
import fs from 'node:fs';

const TAGE = Math.max(1, Math.min(30, Number(process.argv[2]) || 14)), API = 'https://api.cloudflare.com/client/v4', PROJEKT = 'lagebild';
const kopf = { ...(process.env.CF_API_TOKEN ? { authorization: 'Bearer ' + process.env.CF_API_TOKEN } : {}) };
const tag = (d) => d.toISOString().slice(0, 10), heute = new Date(), von = new Date(heute - (TAGE - 1) * 864e5);
/** Eigene Prüfläufe, die viele Aufrufe erzeugen: aus den Ständen der Prüfdateien (Abdeckung, Sichtbarkeit). */
export function pruefTage(wurzel = new URL('../../', import.meta.url)) {
  const aus = {}; const lies = (p, f) => { try { const s = f(fs.readFileSync(new URL(p, wurzel), 'utf8')); if (s) (aus[s] ||= []).push(p.split('/').pop().split('.')[0].replace('-pruefung', '')); } catch (e) { /* fehlt */ } };
  lies('public/data/abdeckung.json', (t) => JSON.parse(t).stand); lies('docs/analyse/sichtbarkeit-pruefung.json', (t) => (JSON.parse(t).stand || '').slice(0, 10));
  return aus;
}
export function tabelle(zeilen, pruef) {
  return '| Tag | Aufrufe | Fehler | eigener Prüflauf |\n|---|---:|---:|---|\n' + zeilen.map((z) => `| ${z.tag.split('-').reverse().join('.')} | ${z.aufrufe.toLocaleString('de-DE')} | ${z.fehler} | ${(pruef[z.tag] || []).join(', ')} |`).join('\n') + '\n';
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const konten = await (await fetch(API + '/accounts', { headers: kopf })).json(), konto = process.env.CF_ACCOUNT_ID || (konten.result && konten.result[0] && konten.result[0].id);
  if (!konto) { console.error('Kein Cloudflare-Konto lesbar'); process.exit(1); }
  const pr = await (await fetch(`${API}/accounts/${konto}/pages/projects/${PROJEKT}`, { headers: kopf })).json();
  const q = 'query($a:String!,$s:Date!,$e:Date!){viewer{accounts(filter:{accountTag:$a}){pagesFunctionsInvocationsAdaptiveGroups(limit:2000,filter:{date_geq:$s,date_leq:$e},orderBy:[date_ASC]){sum{requests errors} dimensions{date scriptName}}}}}';
  const g = await (await fetch(API + '/graphql', { method: 'POST', headers: { ...kopf, 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { a: konto, s: tag(von), e: tag(heute) } }) })).json();
  if (g.errors) { console.error('Abfrage abgelehnt:', JSON.stringify(g.errors).slice(0, 300)); process.exit(1); }
  const gruppen = g.data.viewer.accounts[0].pagesFunctionsInvocationsAdaptiveGroups, skripte = [...new Set(gruppen.map((x) => x.dimensions.scriptName.replace(/-(production|preview)$/, '')))];
  // Welches Skript gehört zu diesem Projekt? Das mit dem Namen des Projekts, sonst das mit den meisten Aufrufen am Tag der letzten Abdeckungsprüfung.
  const pruef = pruefTage(), abTag = Object.keys(pruef).find((t) => pruef[t].includes('abdeckung'));
  const summe = (s, t) => gruppen.filter((x) => x.dimensions.scriptName.startsWith(s) && (!t || x.dimensions.date === t)).reduce((a, x) => a + x.sum.requests, 0);
  const meins = (pr.result && skripte.find((s) => s.includes(pr.result.name))) || skripte.sort((a, b) => summe(b, abTag) - summe(a, abTag))[0];
  const zeilen = []; for (let d = new Date(von); d <= heute; d = new Date(+d + 864e5)) { const t = tag(d), x = gruppen.filter((y) => y.dimensions.date === t && y.dimensions.scriptName === meins + '-production'); zeilen.push({ tag: t, aufrufe: x.reduce((a, y) => a + y.sum.requests, 0), fehler: x.reduce((a, y) => a + y.sum.errors, 0) }); }
  // Obergrenze der echten Nutzung: die drei ruhigsten Tage (an den übrigen liefen eigene Prüfungen oder Tests beim Bauen, die sich nicht herausrechnen lassen)
  const ruhig = zeilen.filter((z) => z.tag !== tag(heute)).sort((a, b) => a.aufrufe - b.aufrufe).slice(0, 3);
  fs.writeFileSync(new URL('../../docs/analyse/aufrufe.md', import.meta.url), `<!-- erzeugt von tools/betrieb/aufrufe.mjs am ${tag(heute)}; nicht von Hand ändern -->\n# Aufrufe der Schnittstellen je Tag\n\nStand ${tag(heute)}, letzte ${TAGE} Tage, Produktion. Quelle: Cloudflare Analytics (Summen je Tag, ohne Personenbezug).\n\n` + tabelle(zeilen, pruef) +
    `\nDie drei ruhigsten Tage: ${ruhig.map((z) => z.tag.split('-').reverse().join('.') + ' mit ' + z.aufrufe.toLocaleString('de-DE')).join(', ')} Aufrufen. Das ist die Obergrenze dessen, was ohne eigene Prüfläufe und Tests ankommt; an den anderen Tagen wurde gebaut oder geprüft.\n\nLesehilfe: Jede Seite der Website ruft einmal \`/api/version\` auf, eine Ortsauskunft rund 20 Schnittstellen. In den Zahlen stecken auch Suchmaschinen, der Daten-Workflow, der Wächter (rund 150 Aufrufe je Nacht) und die Tests beim Bauen. Wer wirklich kommt, zeigt erst die Bindung \`NUTZUNG\` (\`tools/betrieb/nutzung.mjs\`), die der Nutzer einschaltet.\n`);
  console.log('Skript', meins, '| ruhigste Tage', ruhig.map((z) => z.tag + ' ' + z.aufrufe).join(', ')); for (const z of zeilen) console.log(z.tag, z.aufrufe, (pruef[z.tag] || []).join(','));
}
