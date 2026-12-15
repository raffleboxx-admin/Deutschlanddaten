// Adressen vergleichen (vergleich.html): bis zu drei Adressen nebeneinander, ohne Note und ohne Rangfolge.
// Liste im lokalen Speicher (vgListe) oder im Link (#a=lat,lon,Name;…); auf dem Server wird nichts gespeichert.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = (x, n = 1) => (x == null ? '–' : (+x).toLocaleString('de-DE', { maximumFractionDigits: n }));
const MAX = 3;
const WHO = { strasse: [53, 45], schiene: [54, 44] };

let liste = [];
function laden() {
  const m = /^#a=(.+)$/.exec(location.hash);
  if (m) { liste = decodeURIComponent(m[1]).split(';').map((t) => { const [la, lo, ...n] = t.split(','); return { lat: +la, lon: +lo, label: n.join(',') || 'Ort' }; }).filter((a) => isFinite(a.lat) && isFinite(a.lon)).slice(0, MAX); speichern(false); return; }
  try { liste = JSON.parse(localStorage.getItem('vgListe') || '[]').slice(0, MAX); } catch (e) { liste = []; }
}
function speichern(hash = true) {
  try { localStorage.setItem('vgListe', JSON.stringify(liste)); } catch (e) { /* privat */ }
  if (hash) history.replaceState(null, '', location.pathname + (liste.length ? '#a=' + encodeURIComponent(liste.map((a) => a.lat.toFixed(5) + ',' + a.lon.toFixed(5) + ',' + a.label.replace(/;/g, ' ')).join(';')) : ''));
}

// Daten je Adresse, einmal geladen; jede Abfrage einzeln, damit ein langsamer Dienst die übrigen Zeilen nicht aufhält
const DATEN = new Map();
const hol = async (u) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); return r.ok ? await r.json() : { fehler: 'nicht abrufbar' }; } catch (e) { return { fehler: 'nicht abrufbar' }; } };
function daten(a, neu) {
  const k = a.lat.toFixed(5) + ',' + a.lon.toFixed(5);
  if (!DATEN.has(k)) {
    const q = 'lat=' + a.lat.toFixed(5) + '&lon=' + a.lon.toFixed(5), q4 = 'lat=' + a.lat.toFixed(4) + '&lon=' + a.lon.toFixed(4);
    const D = { offen: 5, warte: [] }, T = { O: 'ort?' + q4, L: 'laerm?' + q, ST: 'standort?' + q4, WR: 'wasserrecht?' + q, B: 'bodenrichtwert?' + q };
    for (const [x, u] of Object.entries(T)) hol('api/v1/' + u).then((j) => { D[x] = j; D.offen--; D.warte.forEach((f) => f()); });
    DATEN.set(k, D);
  }
  const D = DATEN.get(k); D.warte.push(neu); return D;
}

// Zeilen: Name, Gruppe, Funktion (Daten) -> { t: Text, s: Zusatz, w: Hinweis auf Gefahr oder Überschreitung }
const nicht = { t: 'gerade nicht abrufbar' };
const um = (D, id) => { const U = D.O.umfeld; if (!U || U.fehler) return nicht; const a = (U.arten || []).find((x) => x.id === id), n = a && a.naechste && a.naechste[0];
  return n && n.entfernung_m != null ? { t: zahl(n.entfernung_m, 0) + ' m', s: n.name || '' } : { t: 'keine im Umkreis von ' + zahl((a && a.gesucht_bis_m || U.radius_m) / 1000) + ' km' }; };
const laerm = (x, art) => { if (!x || x.fehler) return nicht; if (art === 'strasse' && !x.abgedeckt) return { t: 'keine offene Lärmkarte des Landes' };
  const ld = x.lden, ln = x.lnight, an = art === 'strasse' ? x.ueber_kartierschwelle : x.im_laermband;
  if (!an) return { t: art === 'strasse' && !x.nur_kartiertes_netz ? 'unter 55 dB(A)' : 'kein kartierter Lärm', s: 'Karten beginnen bei 55 dB(A)' };
  const [gd, gn] = WHO[art], ue = (ld && ld.von_db >= gd) || (ln && ln.von_db >= gn);
  return { t: ld ? ld.text + ' über 24 Std.' : ln.text + ' nachts', s: (ld && ln ? 'nachts ' + ln.text + '. ' : '') + 'WHO: unter ' + gd + ' dB, nachts unter ' + gn + ' dB' + (ue ? '; liegt darüber' : ''), w: ue }; };
const QUELLE = {"Straßenlärm": "Lärmkartierung der Länder", "Schienenlärm": "Eisenbahn-Bundesamt", "Hochwassergefahrenfläche": "Hochwassergefahrenkarten der Länder", "Festgesetztes Überschwemmungsgebiet": "Wasserbehörden der Länder", "Starkregen (100 mm in einer Stunde)": "BKG, Starkregenhinweiskarte", "Radon-Vorsorgegebiet": "Länder, Radonvorsorgegebiete", "Bodenrichtwert": "Gutachterausschüsse", "Unfälle mit Verletzten, 300 m, 3 Jahre": "Unfallatlas", "Nettokaltmiete (Zensus 2022)": "Zensus 2022", "Leerstand (Zensus 2022)": "Zensus 2022", "Gigabit im Festnetz": "Breitbandatlas", "5G im Freien": "Mobilfunk-Monitoring BNetzA", "Nächste Haltestelle": "DELFI-Fahrplan, gtfs.de", "Abfahrten am Werktag, 1 km": "DELFI-Fahrplan, gtfs.de", "Gemeinde": "Statistische Ämter", "Grundsteuer B, Hebesatz": "Statistische Ämter"};
const OSM = 'OpenStreetMap';
const ZEILEN = [
  ['Zu dieser Adresse, aus amtlichen Daten'],
  ['Straßenlärm', (D) => laerm(D.L.strasse, 'strasse')],
  ['Schienenlärm', (D) => laerm(D.L.schiene, 'schiene')],
  ['Hochwassergefahrenfläche', (D) => { const h = D.ST.hochwassergefahr; if (!h || h.fehler) return nicht; return h.in_gefahrenflaeche ? { t: 'ja', s: h.szenarien && h.szenarien[0] ? h.szenarien[0].szenario : '', w: true } : { t: 'nein' }; }],
  ['Festgesetztes Überschwemmungsgebiet', (D) => { const w = D.WR; if (!w || w.fehler) return nicht; if (!w.abgedeckt) return { t: 'keine offenen Daten des Landes' }; return w.in_ueberschwemmungsgebiet == null ? { t: '–' } : w.in_ueberschwemmungsgebiet ? { t: 'ja', w: true } : { t: 'nein' }; }],
  ['Starkregen (100 mm in einer Stunde)', (D) => { const r = D.ST.starkregen; if (!r || r.fehler) return nicht; if (!r.verfuegbar) return { t: 'keine Hinweiskarte' }; const c = r.extrem && r.extrem.tiefe_cm; return c ? { t: 'bis ' + zahl(c, 0) + ' cm Wassertiefe', s: 'berechnet, ohne Kanalnetz', w: c >= 30 } : { t: 'keine Überflutung berechnet', s: 'ohne Kanalnetz' }; }],
  ['Radon-Vorsorgegebiet', (D) => { const r = D.ST.radon; if (!r || r.fehler) return nicht; return r.in_vorsorgegebiet ? { t: 'ja', w: true } : { t: 'nein' }; }],
  ['Bodenrichtwert', (D) => { const b = D.B; if (!b || b.fehler) return nicht; if (!b.abgedeckt) return { t: 'keine offenen Daten des Landes' }; const w = b.werte && b.werte[0]; return w ? { t: zahl(w.wert_eur_je_m2, 0) + ' €/m²', s: [w.nutzung, w.stichtag && 'Stichtag ' + w.stichtag].filter(Boolean).join(', ') } : { t: 'kein Wert in der Zone' }; }],
  ['Unfälle mit Verletzten, 300 m, 3 Jahre', (D) => { const u = D.O.unfaelle; if (!u || u.fehler) return nicht; const s = (u.je_kategorie || {}), sw = (s['1'] || 0) + (s['2'] || 0), v = D.O.vergleich && D.O.vergleich.themen && D.O.vergleich.themen.unfaelle;
    return { t: zahl(u.anzahl, 0), s: 'davon ' + sw + ' schwer' + (v ? '; je km² und Jahr ' + zahl(v[0].hier.wert) + ', Kreis ' + zahl(v[0].kreis.wert) : '') }; }],
  ['Nettokaltmiete (Zensus 2022)', (D) => { const z = D.O.nachbarschaft_100m, g = D.O.nachbarschaft_1km, a = z && z.werte && z.werte.miete && z.werte.miete.wert, b = g && g.werte && g.werte.miete && g.werte.miete.wert; return a != null ? { t: zahl(a, 2) + ' €/m²', s: '100-m-Zelle' + (b != null ? '; 1 km: ' + zahl(b, 2) + ' €/m²' : '') } : b != null ? { t: zahl(b, 2) + ' €/m²', s: '1-km-Zelle' } : { t: '–' }; }],
  ['Leerstand (Zensus 2022)', (D) => { const g = D.O.nachbarschaft_1km, b = g && g.werte && g.werte.leerstand && g.werte.leerstand.wert; return b != null ? { t: zahl(b) + ' %', s: '1-km-Zelle' } : { t: '–' }; }],
  ['Gigabit im Festnetz', (D) => { const b = D.O.breitband; if (!b || b.fehler) return nicht; if (!b.in_den_daten) return { t: '–', s: 'Zelle nicht in den Daten' }; const w = b.werte || {}; return { t: zahl(w.hh_1000 && w.hh_1000.wert, 0) + ' % der Haushalte', s: w.hh_glasfaser_1000 ? 'Glasfaser bis ins Haus: ' + zahl(w.hh_glasfaser_1000.wert, 0) + ' %' : '' }; }],
  ['5G im Freien', (D) => { const m = D.O.mobilfunk; if (!m || m.fehler) return nicht; if (!m.in_den_daten) return { t: '–' }; return { t: (m.netze && m.netze['5g'] ? m.netze['5g'].anzahl : 0) + ' von ' + m.netzbetreiber_gesamt + ' Netzen' }; }],
  ['Unterwegs und in der Nähe'],
  ['Nächste Haltestelle', (D) => { const h = D.O.haltestellen; if (!h || h.fehler) return nicht; const n = h.haltestellen && h.haltestellen[0]; return n ? { t: zahl(n.entfernung_m, 0) + ' m', s: n.name + (n.verkehrsmittel ? ' · ' + n.verkehrsmittel.join(', ') : '') } : { t: 'keine im Umkreis von 1 km' }; }],
  ['Abfahrten am Werktag, 1 km', (D) => { const h = D.O.haltestellen; if (!h || h.fehler) return nicht; return { t: zahl(h.abfahrten && h.abfahrten.werktag, 0), s: (h.verkehrsmittel || []).join(', ') }; }],
  ['Supermarkt', (D) => um(D, 'supermarkt')],
  ['Apotheke', (D) => um(D, 'apotheke')],
  ['Arztpraxis', (D) => um(D, 'arzt')],
  ['Kita', (D) => um(D, 'kita')],
  ['Schule', (D) => um(D, 'schule')],
  ['Krankenhaus', (D) => um(D, 'krankenhaus')],
  ['Gemeinde und Kreis'],
  ['Gemeinde', (D) => { const g = D.O.gemeinde; return g && g.gefunden ? { t: g.name, s: D.O.kreis && D.O.kreis.name !== g.name ? D.O.kreis.name : '' } : { t: D.O.kreis ? D.O.kreis.name : '–' }; }],
  ['Grundsteuer B, Hebesatz', (D) => { const g = D.O.gemeinde, w = g && g.werte && g.werte.hebesatz_grundsteuer_b; return w ? { t: zahl(w.wert, 0) + ' %', s: String(w.zeit || '') } : { t: '–' }; }],
];

async function zeichnen() {
  $('#vchips').innerHTML = liste.map((a, i) => '<span>' + esc(a.label) + '<button data-weg="' + i + '" aria-label="' + esc(a.label) + ' entfernen" title="entfernen">✕</button></span>').join('');
  $('#vknoepfe').innerHTML = liste.length ? '<button class="knopf" id="vlink">Link zu diesem Vergleich kopieren</button><button class="knopf" id="vleer">Alle entfernen</button>' : '';
  if (!liste.length) { $('#vtab').innerHTML = '<p>Noch keine Adresse. Oben eine Adresse eingeben oder in der <a href="./">Ortsauskunft</a> „Zum Vergleich merken“ antippen.</p>'; return; }
  let D = [], plan = 0;
  const mal = () => {
    const kopf = '<thead><tr><th></th>' + liste.map((a) => '<th><a href="./#o-' + a.lat.toFixed(4) + ',' + a.lon.toFixed(4) + '">' + esc(a.label) + '</a></th>').join('') + '</tr></thead>';
    const rumpf = ZEILEN.map(([n, f]) => !f ? '<tr class="g"><th colspan="' + (liste.length + 1) + '">' + esc(n) + '</th></tr>'
      : '<tr><th scope="row">' + esc(n) + '<small>' + esc(QUELLE[n] || OSM) + '</small></th>' + D.map((d) => { let z; try { z = f(d); } catch (e) { z = { t: d.offen ? '…' : '–' }; } return '<td' + (z.w ? ' class="warn"' : '') + '>' + esc(z.t) + (z.s ? '<small>' + esc(z.s) + '</small>' : '') + '</td>'; }).join('') + '</tr>').join('');
    $('#vtab').innerHTML = '<div class="wrap"><table class="v">' + kopf + '<tbody>' + rumpf + '</tbody></table></div>';
  };
  const neu = () => { if (!plan) plan = requestAnimationFrame(() => { plan = 0; mal(); }); };
  D = liste.map((a) => daten(a, neu));
  mal();
}

// Suche: Photon, ersatzweise die eigene Schnittstelle /api/v1/adresse
let phAus = false, res = [], act = 0, tmr = null, sseq = 0;
const ortsuche = async (q) => { if (!phAus) { try { const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&lang=de&limit=6&bbox=5.8,47.2,15.1,55.1', { signal: AbortSignal.timeout(5000) }); if (r.ok) return r; } catch (e) { /* weiter */ } phAus = true; } return fetch('api/v1/adresse?q=' + encodeURIComponent(q)); };
async function suchen() {
  const q = $('#vq').value.trim(), my = ++sseq; if (q.length < 3) { res = []; malHits(); return; }
  try { const r = await ortsuche(q); const j = await r.json(); if (my !== sseq) return;
    res = (j.features || []).filter((f) => f.properties.countrycode === 'DE').slice(0, 6).map((f) => { const p = f.properties, [lon, lat] = f.geometry.coordinates, str = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
      return { lat, lon, a: [p.name, str].filter(Boolean).join(', ') || p.city || q, b: [p.postcode, p.city, p.state].filter(Boolean).join(' · ') }; });
  } catch (e) { res = []; }
  act = 0; malHits();
}
const malHits = () => { $('#vhits').innerHTML = res.map((r, j) => '<li role="option" data-j="' + j + '" aria-selected="' + (j === act) + '">' + esc(r.a) + '<i>' + esc(r.b) + '</i></li>').join(''); };
function nehmen(j) { const r = res[j]; if (!r) return; const ort = r.b.split(' · ')[1] || ''; hinzu({ lat: r.lat, lon: r.lon, label: r.a + (ort && !r.a.includes(ort) ? ', ' + ort : '') }); $('#vq').value = ''; res = []; malHits(); }
function hinzu(a) {
  if (liste.some((x) => Math.abs(x.lat - a.lat) < 1e-5 && Math.abs(x.lon - a.lon) < 1e-5)) return;
  if (liste.length >= MAX) liste.shift();
  liste.push(a); speichern(); zeichnen();
}
$('#vq').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(suchen, 280); });
$('#vq').addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % Math.max(1, res.length); malHits(); } else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tmr); (res.length ? Promise.resolve() : suchen()).then(() => nehmen(act)); } else if (e.key === 'Escape') { res = []; malHits(); } });
$('#vhits').addEventListener('click', (e) => { const li = e.target.closest('[data-j]'); if (li) nehmen(+li.dataset.j); });
document.addEventListener('click', (e) => {
  const w = e.target.closest('[data-weg]'); if (w) { liste.splice(+w.dataset.weg, 1); speichern(); zeichnen(); return; }
  if (e.target.id === 'vleer') { liste = []; speichern(); zeichnen(); return; }
  if (e.target.id === 'vlink') { speichern(); const u = location.href; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { e.target.textContent = 'Link kopiert'; }, () => { e.target.textContent = u; }); }
});
addEventListener('hashchange', () => { laden(); zeichnen(); });
laden(); if (liste.length) speichern(); zeichnen();
