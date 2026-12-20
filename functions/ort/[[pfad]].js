// Seiten je Gemeinde, Kreis und Land für Menschen und Suchmaschinen (Wunsch des Nutzers, 20. Dezember 2026):
//   /ort/                         Übersicht der Länder
//   /ort/l/05-nordrhein-westfalen Land: Kreise und Themen
//   /ort/k/05162-rhein-kreis-neuss Kreis: Gemeinden
//   /ort/05162016-kaarst          Gemeinde: amtliche Zahlen, Themen der Ortsauskunft, Link in die Karte
// Grundlage: public/data/orte/<land>.json (tools/seiten/orte.py), Gemeindedaten, Mietenstufen, Fahrzeiten. Die fertige Seite
// wird im Cache von Cloudflare gehalten, damit die 10 ms Rechenzeit je Anfrage nur beim ersten Aufruf gebraucht werden.
import { datei } from '../../lib/dateien.js';
import { gemeindeNachAgs } from '../../lib/gemeinde.js';
import { stufeFuer } from '../../lib/wohngeld.js';
import { NAV, FUSS } from '../../lib/seitenkopf.js';

const BASIS = 'https://lagebild-dah.pages.dev';
const LAND = { '01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen', '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', 10: 'Saarland', 11: 'Berlin', 12: 'Brandenburg', 13: 'Mecklenburg-Vorpommern', 14: 'Sachsen', 15: 'Sachsen-Anhalt', 16: 'Thüringen' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const zahl = (v, d = 0) => (v == null ? '–' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
const json_ = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };
const landDaten = (ctx, land) => json_(ctx, `/data/orte/${land}.json`);

function seite({ titel, beschreibung, pfad, h1, unter, inhalt, ld }) {
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)}</title><meta name="description" content="${esc(beschreibung)}"><link rel="canonical" href="${BASIS}${pfad}">
<meta property="og:title" content="${esc(titel)}"><meta property="og:description" content="${esc(beschreibung)}"><meta property="og:type" content="website"><meta property="og:url" content="${BASIS}${pfad}">
<link rel="stylesheet" href="/seite.css"><style>main h1{text-transform:none;letter-spacing:.01em}.zeile{color:var(--mute);margin:0 0 18px}.knopf{display:inline-block;min-height:44px;line-height:44px;padding:0 18px;border-radius:10px;background:var(--glow);color:#0b1020;font-weight:600;text-decoration:none;margin:6px 8px 6px 0}.liste{columns:2 220px;padding-left:18px}.liste li{margin:0 0 6px}table.z{border-collapse:collapse;width:100%;max-width:720px}table.z th,table.z td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}table.z .w{white-space:nowrap;font-weight:600}table.z small{color:var(--mute)}</style>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<header><a class="brand" href="/">Deutschland <span>Digital Twin</span></a>${NAV}</header>
<main>
<h1>${esc(h1)}</h1>${unter ? `<p class="zeile">${unter}</p>` : ''}
${inhalt}
<p class="klein" style="margin-top:40px">Alle Quellen mit Stand und Grenzen: <a href="/quellen.html">Quellen</a> · Was in welchem Land offen vorliegt: <a href="/datenlage.html">Datenlage</a> · Für Programme: <a href="/doku.html">API</a></p>
</main>
${FUSS}
</body></html>`;
}

const antwort = (html, status = 200) => new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=3600' : 'public, max-age=300' } });
const nichtGefunden = () => antwort(seite({ titel: 'Ort nicht gefunden · Deutschland Digital Twin', beschreibung: 'Diesen Ort gibt es im Verzeichnis nicht.', pfad: '/ort/', h1: 'Ort nicht gefunden', inhalt: '<p>Diesen Ort gibt es im Verzeichnis nicht, vielleicht hat sich der Gemeindeschlüssel geändert. <a href="/ort/">Alle Länder</a> · <a href="/">Zur Karte</a></p>' }), 404);

function themenListe(L) {
  return `<ul class="liste">${L.themen.map((t) => `<li>${esc(t.name)}</li>`).join('')}</ul>`;
}

async function index(ctx) {
  const listen = await Promise.all(Object.keys(LAND).map((l) => landDaten(ctx, String(l).padStart(2, '0'))));
  const zeilen = listen.filter(Boolean).map((L) => `<li><a href="${L.pfad}">${esc(L.name)}</a> <small>${zahl(Object.keys(L.kreise).length)} Kreise, ${zahl(L.gemeinden.length)} Gemeinden</small></li>`).join('');
  return seite({ titel: 'Orte: Ortsauskunft für jede Gemeinde in Deutschland · Deutschland Digital Twin', pfad: '/ort/',
    beschreibung: 'Für jede Gemeinde in Deutschland: was die Ortsauskunft an einer Adresse zeigt, von Bebauungsplan und Hochwasser bis Lärm, Bodenrichtwert und Mietenstufe. Amtliche Daten, kostenlos, ohne Anmeldung.',
    h1: 'Orte', unter: 'Für jede Gemeinde eine eigene Seite: amtliche Zahlen und was die Ortsauskunft an Adressen dort beantwortet.',
    inhalt: `<p>Die Ortsauskunft auf der <a href="/">Karte</a> zeigt für jede Adresse in Deutschland, was dort gilt: Bebauungsplan, Hochwasser und Starkregen, Lärm, Bodenrichtwert, Internet, Schulen, Fahrzeiten zu Arzt und Notaufnahme und vieles mehr, jeweils mit Quelle und Stand. Welche Angaben es gibt, hängt davon ab, was das Land offen anbietet.</p><h2>Länder</h2><ul class="liste">${zeilen}</ul>` });
}

async function land(ctx, l) {
  const L = await landDaten(ctx, l); if (!L) return null;
  const kreise = Object.entries(L.kreise).sort((a, b) => a[1].name.localeCompare(b[1].name, 'de'));
  return seite({ titel: `${L.name}: Ortsauskunft für alle Kreise und Gemeinden · Deutschland Digital Twin`, pfad: L.pfad,
    beschreibung: `Was die Ortsauskunft an Adressen in ${L.name} zeigt: ${L.themen.slice(0, 6).map((t) => t.name).join(', ')} und ${Math.max(0, L.themen.length - 6)} weitere Themen. ${zahl(L.gemeinden.length)} Gemeinden, amtliche Daten, kostenlos.`,
    h1: L.name, unter: `${zahl(kreise.length)} Kreise und kreisfreie Städte, ${zahl(L.gemeinden.length)} Gemeinden · <a href="/ort/">alle Länder</a>`,
    inhalt: `<p><a class="knopf" href="/">Adresse auf der Karte suchen</a></p><h2>Kreise und kreisfreie Städte</h2><ul class="liste">${kreise.map(([, k]) => `<li><a href="${k.pfad}">${esc(k.name)}</a> <small>${esc(k.art)}</small></li>`).join('')}</ul>
<h2>Was die Ortsauskunft in ${esc(L.name)} beantwortet</h2><p>An Prüforten in ${esc(L.name)} lieferten zuletzt (${esc(L.abdeckung_stand || '')}) diese ${L.themen.length} Themen Daten:</p>${themenListe(L)}<p class="klein">Welche Angaben in anderen Ländern fehlen und warum: <a href="/datenlage.html">Datenlage</a>.</p>` });
}

async function kreis(ctx, k) {
  const L = await landDaten(ctx, k.slice(0, 2)); const K = L && L.kreise[k]; if (!K) return null;
  const G = L.gemeinden.filter((g) => g.kreis === k);
  return seite({ titel: `${K.name}: Ortsauskunft für ${G.length === 1 ? 'die Stadt' : 'alle ' + G.length + ' Gemeinden'} · Deutschland Digital Twin`, pfad: K.pfad,
    beschreibung: `Amtliche Daten für Adressen in ${K.name} (${L.name}): Bebauungsplan, Hochwasser, Lärm, Bodenrichtwert, Mietenstufe, Fahrzeiten und mehr. ${G.length} Gemeinde${G.length === 1 ? '' : 'n'}, kostenlos, ohne Anmeldung.`,
    h1: K.name, unter: `${esc(K.art)} in <a href="${L.pfad}">${esc(L.name)}</a>${K.ew ? ' · ' + zahl(K.ew) + ' Einwohner' : ''}`,
    inhalt: `<p><a class="knopf" href="/#k-${k}">Kreis auf der Karte</a></p><h2>Gemeinden</h2><ul class="liste">${G.map((g) => `<li><a href="${g.pfad}">${esc(g.name)}</a> <small>${g.ew ? zahl(g.ew) + ' Einwohner' : ''}</small></li>`).join('')}</ul>
<h2>Was die Ortsauskunft hier beantwortet</h2>${themenListe(L)}` });
}

async function gemeinde(ctx, ags) {
  const L = await landDaten(ctx, ags.slice(0, 2)); const g = L && L.gemeinden.find((x) => x.ags === ags); if (!g) return null;
  const K = L.kreise[g.kreis] || { name: '', pfad: L.pfad };
  const [d, ms, fzm, fzk] = await Promise.all([gemeindeNachAgs(ctx, ags).catch(() => null), json_(ctx, '/data/mietenstufen.json').catch(() => null), json_(ctx, '/data/fahrzeiten/meta.json').catch(() => null), json_(ctx, `/data/fahrzeiten/${ags.slice(0, 5)}.json`).catch(() => null)]);
  const w = (d && d.werte) || {};
  const z = [];
  const zeile = (name, wert, stand, quelle) => z.push(`<tr><th scope="row">${esc(name)}</th><td><span class="w">${wert}</span><br><small>${esc(stand || '')}${quelle ? ' · ' + esc(quelle) : ''}</small></td></tr>`);
  const wz = (k, e = '', dez = 0) => w[k] && w[k].wert != null && zeile(w[k].name, zahl(w[k].wert, dez) + e, w[k].zeit, 'Regionalstatistik');
  wz('einwohner'); wz('flaeche', ' km²', 2); wz('einwohner_je_km2'); wz('wohnungen'); wz('beschaeftigte');
  wz('hebesatz_grundsteuer_b', ' %'); wz('hebesatz_gewerbesteuer', ' %'); wz('miete_zensus', ' € je m²', 2); wz('leerstand_zensus', ' %', 1);
  const s23 = ms && stufeFuer(ms.stufen['2023'], ags), s27 = ms && stufeFuer(ms.stufen['2027'], ags);
  if (s23) zeile('Wohngeld-Mietenstufe', s23.stufe + (s27 && s27.stufe !== s23.stufe ? ` (Entwurf ab 2027: ${s27.stufe})` : ''), s23.gilt_fuer, 'Wohngeldverordnung');
  const fz = fzm && fzk && fzk.gemeinden && fzk.gemeinden[ags];
  if (fz) for (const id of ['hausarzt', 'notaufnahme', 'supermarkt', 'grundschule']) { const i = fzm.werte.findIndex((x) => x.id === id); if (i >= 0 && fz[i] != null) zeile('Fahrzeit mit dem Auto: ' + fzm.werte[i].ziel.replace(/ \(.*\)$/, ''), zahl(fz[i], 1) + ' Min.', 'Mittel der Gemeinde, ' + fzm.werte[i].jahr, 'Deutschlandatlas'); }
  const karte = `/#o-${g.lat},${g.lon}`;
  const nachbarn = L.gemeinden.filter((x) => x.kreis === g.kreis && x.ags !== ags);
  const einw = w.einwohner && w.einwohner.wert;
  const themen = L.themen.map((t) => t.name);
  return seite({ titel: `${g.name}: Bebauungsplan, Hochwasser, Lärm, Bodenrichtwert an deiner Adresse · Deutschland Digital Twin`, pfad: g.pfad,
    beschreibung: `Was an einer Adresse in ${g.name} (${K.name}, ${L.name}) gilt: ${themen.slice(0, 5).join(', ')} und weitere ${Math.max(0, themen.length - 5)} Themen aus amtlichen Daten.${einw ? ' ' + zahl(einw) + ' Einwohner.' : ''}${s23 ? ' Mietenstufe ' + s23.stufe + '.' : ''} Kostenlos, ohne Anmeldung, mit Quelle.`,
    h1: g.name, unter: `${esc(g.art)}${nachbarn.length || K.name !== g.name ? ` · Kreis: <a href="${K.pfad}">${esc(K.name)}</a>` : ''} · Land: <a href="${L.pfad}">${esc(L.name)}</a>`,
    ld: { '@context': 'https://schema.org', '@type': 'Place', name: g.name, containedInPlace: { '@type': 'AdministrativeArea', name: K.name }, geo: { '@type': 'GeoCoordinates', latitude: g.lat, longitude: g.lon }, url: BASIS + g.pfad },
    inhalt: `<p>Für jede Adresse in ${esc(g.name)} zeigt die Ortsauskunft, was dort gilt, mit Quelle und Stand an jeder Zahl. Adresse eingeben oder auf die Karte tippen:</p>
<p><a class="knopf" href="/?q=${encodeURIComponent(g.name)}">Adresse in ${esc(g.name)} suchen</a><a class="knopf" href="${karte}" style="background:transparent;color:var(--glow);border:1px solid var(--glow)">${esc(g.name)} auf der Karte</a></p>
<h2>Zahlen für ${esc(g.name)}</h2>${z.length ? `<table class="z"><tbody>${z.join('')}</tbody></table><p class="klein">Amtliche Werte für die ganze Gemeinde, nicht für eine einzelne Adresse. ${esc((d && d.quelle) || L.quelle)}; Mietenstufen: Wohngeldverordnung; Fahrzeiten: Deutschlandatlas. Lizenzen und Grenzen: <a href="/quellen.html">Quellen</a>.</p>` : '<p>Für diese Gemeinde liegen keine Kennzahlen vor.</p>'}
<p>Grundstück oder Haus in ${esc(g.name)} im Blick? <a href="/vor-dem-kauf">Prüfliste vor dem Kauf</a>: Bebauungsplan, Denkmal, Bodenrichtwert, Hochwasser, Altlasten, Lärm.</p>
<h2>Was die Ortsauskunft an Adressen in ${esc(g.name)} beantwortet</h2><p>In ${esc(L.name)} lieferten an den Prüforten zuletzt diese ${themen.length} Themen Daten; an einer bestimmten Adresse kann einzelnes fehlen.</p>${themenListe(L)}
${nachbarn.length ? `<h2>Weitere Gemeinden: ${esc(K.name)}</h2><ul class="liste">${nachbarn.map((x) => `<li><a href="${x.pfad}">${esc(x.name)}</a></li>`).join('')}</ul>` : ''}` });
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), teile = [].concat(ctx.params.pfad || []).filter(Boolean);
  const cache = typeof caches !== 'undefined' ? caches.default : null, schluessel = new Request(url.origin + url.pathname);
  if (cache) { const c = await cache.match(schluessel); if (c) return c; }
  let html = null;
  try {
    if (!teile.length) html = await index(ctx);
    else if (teile[0] === 'l' && /^\d{2}(-|$)/.test(teile[1] || '')) html = await land(ctx, teile[1].slice(0, 2));
    else if (teile[0] === 'k' && /^\d{5}(-|$)/.test(teile[1] || '')) html = await kreis(ctx, teile[1].slice(0, 5));
    else if (/^\d{8}(-|$)/.test(teile[0])) html = await gemeinde(ctx, teile[0].slice(0, 8));
  } catch (e) { return antwort(seite({ titel: 'Gerade nicht verfügbar · Deutschland Digital Twin', beschreibung: '', pfad: url.pathname, h1: 'Gerade nicht verfügbar', inhalt: '<p>Die Seite konnte gerade nicht erzeugt werden. <a href="/">Zur Karte</a></p>' }), 503); }
  if (!html) return nichtGefunden();
  const r = antwort(html);
  if (cache && ctx.waitUntil) ctx.waitUntil(cache.put(schluessel, r.clone()));
  return r;
}
