// Wegezeiten in der Ortsauskunft: Zeile in der Kurzliste und Abschnitt „Wegezeiten“ mit den Zielen aus ziele.js.
// Gerechnet wird im Browser (wege.js); die Fahrplankacheln lädt erst, wer ein Ziel festgelegt hat.
import { rechne, kurz } from './wege.js';
import { zieleLesen, zielFormular } from './ziele.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kurzName = (n) => String(n || 'Ziel').split(',')[0];
const ERG = new Map();
const wegVon = (pt, z) => { const k = pt.lat.toFixed(5) + ',' + pt.lon.toFixed(5) + '>' + z.lat + ',' + z.lon; if (!ERG.has(k)) ERG.set(k, rechne(pt, z).catch(() => ({ fehler: 'Rechnung fehlgeschlagen' }))); return ERG.get(k); };

// Kurzliste: setze(html, quelle) füllt die Zeile
export async function wegeZeile(pt, setze, gilt) {
  const Z = zieleLesen();
  if (!Z.length) { setze('Wegezeit mit Bus und Bahn: <b>Ziel festlegen</b>, zum Beispiel die Arbeit oder die Schule', 'Fahrplan'); return; }
  setze('Wege mit Bus und Bahn (werktags 7–9 Uhr): wird gerechnet …', 'DELFI');
  const W = await Promise.all(Z.map((z) => wegVon(pt, z))); if (!gilt()) return;
  setze('Wege mit Bus und Bahn (werktags 7–9 Uhr): ' + Z.map((z, i) => { const w = W[i], o = w && w.oepnv;
    return '<b>' + esc(kurzName(z.name)) + '</b> ' + (o ? 'typisch <b>' + o.typisch_min + ' Min.</b>' : esc(w && w.fehler ? 'nicht abrufbar' : 'keine Verbindung')) + (w && w.rad_min != null && (!o || w.rad_min < o.typisch_min) ? ' (Rad etwa ' + w.rad_min + ' Min.)' : ''); }).join(' · '), 'DELFI');
}

const abschnitt = (a) => a.art === 'zu Fuß' ? a.min + ' Min. zu Fuß' : esc((/^(Bus|Straßenbahn|Fähre|Obus)$/.test(a.art) ? a.art + ' ' : '') + (a.linie || a.art)) + ' ab ' + esc(a.von) + ' ' + a.ab + ', an ' + esc(a.nach) + ' ' + a.an;

function karte(z, w) {
  let h = '<h3>Nach ' + esc(z.name) + '</h3>';
  if (!w || w.fehler) return h + '<p class="note">' + esc((w && w.fehler) || 'Gerade nicht abrufbar.') + '</p>';
  const o = w.oepnv, km = (m) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km',
    rest = 'Rad etwa ' + w.rad_min + ' Min., zu Fuß ' + (w.fussweg_m != null ? w.fuss_min + ' Min. (' + km(w.fussweg_m) + ' über Straßen und Wege)' : 'etwa ' + w.fuss_min + ' Min. (' + km(w.luftlinie_m) + ' Luftlinie, geschätzt)');
  if (!o) return h + '<p class="plain">' + esc(w.grund) + ' ' + rest + '.</p>';
  const s = o.verbindungen.find((v) => v.dauer_min === o.schnellste_min) || o.verbindungen[0];
  h += '<p class="plain">Bus und Bahn: <b>typisch ' + o.typisch_min + ' Min.</b>, schnellste ' + o.schnellste_min + ' Min. ' + (s.umstiege ? 'mit ' + s.umstiege + (s.umstiege === 1 ? ' Umstieg' : ' Umstiegen') : 'ohne Umstieg') + '. ' + rest + '.'
    + (w.fuss_min <= o.typisch_min ? ' Zu Fuß ist man hier etwa so schnell.' : '') + '</p>';
  h += '<p class="plain wzw">Schnellste: ' + s.ab + ' los, ' + s.an + ' da. ' + s.abschnitte.map(abschnitt).join(' → ') + '</p>';
  h += '<details class="wzd"><summary>' + o.verbindungen_7_bis_9 + ' verschiedene Verbindungen bei Abfahrt 7 bis 9 Uhr</summary><table class="vgl"><thead><tr><th>los</th><th>da</th><th>Min.</th><th>Weg</th></tr></thead><tbody>'
    + o.verbindungen.map((v) => '<tr><td>' + v.ab + '</td><td>' + v.an + '</td><td>' + v.dauer_min + '</td><td>' + v.abschnitte.filter((a) => a.art !== 'zu Fuß').map((a) => esc(a.linie || a.art)).join(', ') + '</td></tr>').join('') + '</tbody></table></details>';
  return h;
}

// Abschnitt „Wegezeiten“: Formular, je Ziel eine Karte, Quelle; neu() nach Änderung der Ziele (für die Kurzliste)
export function wegeFold(el, pt, neu) {
  const mal = async () => {
    const Z = zieleLesen();
    el.innerHTML = '<div id="wzziel"></div><div id="wzerg">' + (Z.length ? '<p class="src">Wird gerechnet; beim ersten Mal lädt die Seite den Fahrplan der Gegend (bis einige MB) …</p>' : '<p class="plain">Wohin musst du regelmäßig? Lege bis zu drei Ziele fest; die Seite rechnet dann die Wege mit Bus und Bahn nach dem Fahrplan, an jeder Adresse, die du ansiehst, und auch im Vergleich.</p>') + '</div>'
      + '<p class="src">Fahrplan: DELFI e. V. über gtfs.de, CC BY 4.0. Gerechnet im Browser, nichts wird gespeichert. Soll-Fahrplan eines Dienstags, keine Echtzeit; Fuß- und Radwege aus der Luftlinie geschätzt (mal 1,3; 4,5 und 15 km/h). „Typisch“ ist der Median über Abfahrten von der Haustür alle 10 Minuten zwischen 7 und 9 Uhr, also mit Wartezeit. <a href="quellen.html#wege">Einzelheiten</a></p>';
    zielFormular(el.querySelector('#wzziel'), () => { mal(); neu(); });
    if (!Z.length) return;
    const W = await Promise.all(Z.map((z) => wegVon(pt, z)));
    const e = el.querySelector('#wzerg'); if (!e) return;
    const st = W.find((w) => w && w.stand);
    e.innerHTML = Z.map((z, i) => karte(z, W[i])).join('') + (st ? '<p class="src">Stand: ' + esc(st.stand) + '.</p>' : '');
  };
  mal();
}
export { kurz };
