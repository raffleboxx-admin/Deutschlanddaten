// Adressen vergleichen (vergleich.html): bis zu drei Adressen nebeneinander, ohne Note und ohne Rangfolge.
// Liste im lokalen Speicher (vgListe) oder im Link (#a=lat,lon,Name;…); auf dem Server wird nichts gespeichert.
import { esc, zahl, daten, zeilen, QUELLE, OSM } from './zeilen.js';
import { zielFormular } from './ziele.js';
const $ = (s) => document.querySelector(s);
const MAX = 3;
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

async function zeichnen() {
  $('#vchips').innerHTML = liste.map((a, i) => '<span>' + esc(a.label) + '<button data-weg="' + i + '" aria-label="' + esc(a.label) + ' entfernen" title="entfernen">✕</button></span>').join('');
  $('#vknoepfe').innerHTML = liste.length ? '<button class="knopf" id="vlink">Link zu diesem Vergleich kopieren</button><button class="knopf" id="vleer">Alle entfernen</button>' : '';
  if (!liste.length) { $('#vtab').innerHTML = '<p>Noch keine Adresse. Oben eine Adresse eingeben oder in der <a href="./">Ortsauskunft</a> „Zum Vergleich merken“ antippen.</p>'; return; }
  let D = [], plan = 0;
  const mal = () => {
    const kopf = '<thead><tr><th></th>' + liste.map((a) => '<th><a href="./#o-' + a.lat.toFixed(4) + ',' + a.lon.toFixed(4) + '">' + esc(a.label) + '</a><small><a href="mitnehmen.html?lat=' + a.lat.toFixed(5) + '&lon=' + a.lon.toFixed(5) + '&ort=' + encodeURIComponent(a.label) + '">Zum Mitnehmen</a></small></th>').join('') + '</tr></thead>';
    const rumpf = zeilen().map(([n, f, qu]) => !f ? '<tr class="g"><th colspan="' + (liste.length + 1) + '">' + esc(n) + '</th></tr>'
      : '<tr><th scope="row">' + esc(n) + '<small>' + esc(qu || QUELLE[n] || OSM) + '</small></th>' + D.map((d) => { let z; try { z = f(d); } catch (e) { z = { t: d.offen ? '…' : '–' }; } return '<td' + (z.w ? ' class="warn"' : '') + '>' + esc(z.t) + (z.s ? '<small>' + esc(z.s) + '</small>' : '') + '</td>'; }).join('') + '</tr>').join('');
    $('#vtab').innerHTML = '<div class="wrap"><table class="v">' + kopf + '<tbody>' + rumpf + '</tbody></table></div>';
  };
  const neu = () => { if (!plan) plan = requestAnimationFrame(() => { plan = 0; mal(); }); };
  D = liste.map((a) => daten(a, neu));
  mal();
}

// Suche: Photon, ersatzweise die eigene Schnittstelle /api/v1/adresse
let phAus = false, res = [], act = 0, tmr = null, sseq = 0;
// Zuerst die eigene Adresssuche, Photon unmittelbar nur, wenn sie ausfällt (wie in app.js)
const ortsuche = async (q) => { try { const r = await fetch('api/v1/adresse?q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(6000) }); if (r.ok) return r; } catch (e) { /* weiter */ } if (!phAus) { try { const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&lang=de&limit=6&bbox=5.8,47.2,15.1,55.1', { signal: AbortSignal.timeout(5000) }); if (r.ok) return r; } catch (e) { /* weiter */ } phAus = true; } return fetch('api/v1/adresse?q=' + encodeURIComponent(q)); };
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
if ($('#vziele')) zielFormular($('#vziele'), () => zeichnen());
