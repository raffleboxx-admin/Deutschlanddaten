// Zum Mitnehmen (mitnehmen.html): Besichtigungsbogen zu einer Adresse, fürs Handy und zum Drucken.
// Dieselben Zeilen wie der Adressvergleich (zeilen.js), dazu Fragen aus den Daten, eigene Notizen und der Vergleich
// mit den gemerkten Adressen (lokaler Speicher vgListe). Notizen und Häkchen bleiben im Browser (mtNotiz:lat,lon).
import { esc, zahl, daten, zeilen, QUELLE, OSM, WHO } from './zeilen.js';
const $ = (s) => document.querySelector(s);
const P = new URLSearchParams(location.search), lat = +P.get('lat'), lon = +P.get('lon');
const gleich = (a, b) => Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lon - b.lon) < 1e-5;

// Fragen für die Besichtigung: nur aus Daten am Ort; je Eintrag Kennung und Funktion (Daten) -> [Frage, Grund] oder nichts
const ueberWho = (x, art) => { if (!x || x.fehler) return null; const an = art === 'strasse' ? x.ueber_kartierschwelle : x.im_laermband; if (!an) return null;
  const [gd, gn] = WHO[art], ld = x.lden, ln = x.lnight; return (ld && ld.von_db >= gd) || (ln && ln.von_db >= gn) ? [ld && ld.text, ln && 'nachts ' + ln.text].filter(Boolean).join(', ') : null; };
export const FRAGEN = [
  ['strasse', (D) => { const t = D.L && ueberWho(D.L.strasse, 'strasse'); return t && ['Zu welcher Seite liegen die Schlafräume, und haben die Fenster dort Schallschutz?', 'Straßenlärm laut Lärmkarte: ' + t + ', über der Empfehlung der WHO (berechnet)']; }],
  ['schiene', (D) => { const t = D.L && ueberWho(D.L.schiene, 'schiene'); return t && ['Wie laut sind vorbeifahrende Züge in den Schlafräumen, auch nachts?', 'Schienenlärm laut Eisenbahn-Bundesamt: ' + t + ', über der Empfehlung der WHO (berechnet)']; }],
  ['hochwasser', (D) => { const h = D.ST && D.ST.hochwassergefahr, w = D.WR; const a = h && !h.fehler && h.in_gefahrenflaeche, b = w && !w.fehler && w.in_ueberschwemmungsgebiet;
    return (a || b) && ['Stand hier schon einmal Wasser im Keller oder Erdgeschoss, und ist das Haus gegen Hochwasser versichert?', [a && 'liegt in einer Hochwassergefahrenfläche', b && 'liegt in einem festgesetzten Überschwemmungsgebiet'].filter(Boolean).join(' und ')]; }],
  ['starkregen', (D) => { const r = D.ST && D.ST.starkregen, c = r && !r.fehler && r.verfuegbar && r.extrem && r.extrem.tiefe_cm;
    return c >= 10 && ['Gibt es eine Rückstausicherung, und liegen Kellerfenster, Lichtschächte oder Eingänge auf Geländehöhe?', 'Starkregenkarte des BKG: bei extremem Regen bis ' + zahl(c, 0) + ' cm Wasser am Punkt (berechnet, ohne Kanalnetz)']; }],
  ['radon', (D) => { const r = D.ST && D.ST.radon; return r && !r.fehler && r.in_vorsorgegebiet && ['Wurde im Haus schon einmal Radon gemessen, besonders im Keller oder Erdgeschoss?', 'Die Gemeinde liegt in einem Radon-Vorsorgegebiet']; }],
  ['internet', (D) => { const b = D.O && D.O.breitband; if (!b || b.fehler || !b.in_den_daten) return null; const g = b.werte && b.werte.hh_1000 && b.werte.hh_1000.wert;
    return g != null && g < 50 && ['Welcher Internetanschluss liegt im Haus tatsächlich an (Glasfaser, Kabel, DSL), und mit welcher Geschwindigkeit?', 'Nur ' + zahl(g, 0) + ' % der Haushalte in der 100-m-Zelle können laut Breitbandatlas 1.000 Mbit/s buchen']; }],
  ['takt', (D) => { const h = D.O && D.O.haltestellen; if (!h || h.fehler) return null; const n = h.abfahrten && h.abfahrten.werktag;
    return n != null && n < 150 && ['Fährt die nächste Linie zu den Zeiten, die du brauchst, auch abends und am Wochenende?', (n ? zahl(n, 0) + ' Abfahrten' : 'Keine Abfahrt') + ' am Werktag an allen Haltestellen im Umkreis von 1 km (Soll-Fahrplan)']; }],
  ['hitze', (D) => { const h = D.G && D.G.hitze, de = D.G && D.G.deutschland;
    return h && !h.fehler && de && h.heisse_tage != null && h.heisse_tage >= de.heisse_tage * 1.25 && ['Wie warm wird die Wohnung im Sommer: Lage unter dem Dach, Fenster nach Süden oder Westen, Verschattung, Lüften in der Nacht?', 'Im Mittel 1991–2020 ' + zahl(h.heisse_tage) + ' heiße Tage im Jahr, in Deutschland ' + zahl(de.heisse_tage) + ' (DWD)']; }],
  ['gruen', (D) => { const g = D.G && D.G.gruen; return g && !g.fehler && !g.who_empfehlung_erfuellt && ['Wo ist die nächste Grünfläche zum Spazierengehen oder Spielen, und ist sie zu Fuß gut erreichbar?', 'Keine Grünfläche und kein Wald ab 1 ha in 300 m (Empfehlung der WHO), laut OpenStreetMap']; }],
  ['unfaelle', (D) => { const v = D.O && D.O.vergleich && D.O.vergleich.themen && D.O.vergleich.themen.unfaelle, z = v && v[0];
    return z && z.hier && z.kreis && z.hier.wert != null && z.kreis.wert != null && z.hier.wert > z.kreis.wert && ['Wie sicher sind die Wege zu Fuß und mit dem Rad, etwa zur Schule oder zur Haltestelle?', 'Im Umkreis von 300 m ' + zahl(z.hier.wert) + ' Unfälle mit Verletzten je km² und Jahr, im Kreis ' + zahl(z.kreis.wert) + ' (Unfallatlas)']; }],
];

let notiz = { n: '', h: [] };
const KEY = 'mtNotiz:' + lat.toFixed(5) + ',' + lon.toFixed(5);
const merkNotiz = () => { try { localStorage.setItem(KEY, JSON.stringify(notiz)); } catch (e) { /* privat */ } };

function start() {
  const B = $('#b');
  if (!P.get('lat') || !P.get('lon') || !isFinite(lat) || !isFinite(lon)) { B.innerHTML = '<h1>Zum Mitnehmen</h1><p>Es fehlt der Ort. Den Bogen öffnest du aus der Ortsauskunft der <a href="./">Karte</a>: Adresse suchen, dann „Zum Mitnehmen“.</p>'; return; }
  const ort = (P.get('ort') || '').slice(0, 120), hier = { lat, lon, label: ort || 'Diese Adresse' }, q = 'lat=' + lat.toFixed(5) + '&lon=' + lon.toFixed(5) + (ort ? '&ort=' + encodeURIComponent(ort) : '');
  $('#titel').textContent = 'Zum Mitnehmen' + (ort ? ': ' + ort : '');
  document.title = 'Zum Mitnehmen' + (ort ? ' ' + ort : '') + ' · Deutschland Digital Twin';
  $('#zk').href = './#o-' + lat.toFixed(5) + ',' + lon.toFixed(5);
  $('#ausf').href = 'bericht.html?' + q;
  try { notiz = { n: '', h: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* leer */ }
  const ta = $('#notiz'); ta.value = notiz.n || ''; $('#ndruck').textContent = notiz.n || '–';
  ta.addEventListener('input', () => { notiz.n = ta.value; $('#ndruck').textContent = ta.value || '–'; merkNotiz(); });

  let L = []; try { L = JSON.parse(localStorage.getItem('vgListe') || '[]'); } catch (e) { L = []; }
  const andere = L.filter((a) => isFinite(a.lat) && isFinite(a.lon) && !gleich(a, hier)).slice(-2);
  const alle = [hier, ...andere], BU = 'ABC';
  const merkKnopf = () => { const m = L.some((a) => gleich(a, hier)); const k = $('#merken'); k.textContent = m ? 'Zum Vergleich gemerkt' : 'Zum Vergleich merken'; k.disabled = m; };
  merkKnopf();
  $('#merken').onclick = () => { if (!L.some((a) => gleich(a, hier))) { L.push({ lat: +lat.toFixed(5), lon: +lon.toFixed(5), label: hier.label }); while (L.length > 3) L.shift(); try { localStorage.setItem('vgListe', JSON.stringify(L)); } catch (e) { /* privat */ } } merkKnopf(); };
  $('#teilen').onclick = async (e) => { const u = location.href, t = document.title;
    if (navigator.share) { try { await navigator.share({ title: t, url: u }); return; } catch (x) { if (x && x.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(u); e.target.textContent = 'Link kopiert'; } catch (x) { e.target.textContent = 'Link: ' + u; } };

  let plan = 0, D = [];
  const zelle = (f, d) => { try { return f(d); } catch (e) { return { t: d.offen ? '…' : '–' }; } };
  const mal = () => {
    const H = D[0], O = H.O || {};
    { const g = O.gemeinde, k = O.kreis; $('#unter').textContent = [...new Set([g && g.gefunden ? g.name : null, k && k.name, k && k.land].filter(Boolean))].join(', ') + (H.offen ? (k ? ' · ' : '') + 'wird noch geladen …' : ' · erstellt am ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })); }
    // Auf einen Blick: die Zeilen des Vergleichs für diese Adresse
    let h = '', gruppe = '';
    for (const [n, f, qu] of zeilen()) {
      if (!f) { gruppe = n; continue; }
      if (gruppe) { h += '<h3>' + esc(gruppe) + '</h3>'; gruppe = ''; }
      const z = zelle(f, H);
      h += '<div class="z' + (z.w ? ' ach' : '') + '"><div class="n">' + esc(n) + '<small>' + esc(qu || QUELLE[n] || OSM) + '</small></div><div class="w">' + esc(z.t) + (z.s ? '<small>' + esc(z.s) + '</small>' : '') + '</div></div>';
    }
    $('#blick').innerHTML = h;
    // Fragen
    const F = FRAGEN.map(([id, f]) => { let r = null; try { r = f(H); } catch (e) { r = null; } return r ? [id, ...r] : null; }).filter(Boolean);
    $('#fragen').innerHTML = (F.length ? '<ul class="fr">' + F.map(([id, fr, gr]) => '<li><input type="checkbox" id="f-' + id + '" data-f="' + id + '"' + (notiz.h.includes(id) ? ' checked' : '') + '><label for="f-' + id + '">' + esc(fr) + '<small>Weil: ' + esc(gr) + '.</small></label></li>').join('') + '</ul>'
      : '<p>' + (H.offen ? 'Wird aus den Daten zusammengestellt …' : 'Aus den abgefragten Daten ergibt sich hier keine besondere Frage. Das heißt nicht, dass es keine gibt.') + '</p>')
      + '<p class="klein">Die Fragen folgen nur aus den Daten oben: Lärm über der Empfehlung der WHO, Hochwasser, Starkregen, Radon, wenig Gigabit, wenige Abfahrten, mindestens ein Viertel mehr heiße Tage als im Mittel Deutschlands, keine Grünfläche in 300 m, mehr Unfälle als im Kreis.</p>';
    // Vergleich mit gemerkten Adressen
    if (andere.length) {
      let v = '<p class="leg">' + alle.map((a, i) => '<span><b>' + BU[i] + '</b> ' + esc(i ? a.label : 'diese Adresse') + '</span>').join('') + '</p>', g2 = '';
      for (const [n, f, qu] of zeilen()) {
        if (!f) { g2 = n; continue; }
        if (g2) { v += '<h3>' + esc(g2) + '</h3>'; g2 = ''; }
        v += '<div class="z"><div class="n">' + esc(n) + '</div><ul class="v">' + D.map((d, i) => { const z = zelle(f, d); return '<li' + (z.w ? ' class="ach"' : '') + '><b>' + BU[i] + '</b>' + esc(z.t) + (z.w ? ' · beachten' : '') + '</li>'; }).join('') + '</ul></div>';
      }
      v += '<p class="klein nurbild"><a href="vergleich.html#a=' + encodeURIComponent(alle.map((a) => a.lat.toFixed(5) + ',' + a.lon.toFixed(5) + ',' + String(a.label).replace(/;/g, ' ')).join(';')) + '">Als Tabelle auf der Seite Vergleichen</a></p>';
      $('#vgl').innerHTML = v;
    } else $('#vgl').innerHTML = '<p>Noch keine andere Adresse gemerkt. Mit „Zum Vergleich merken“ hier und bei weiteren Adressen in der Ortsauskunft stehen bis zu drei Adressen nebeneinander.</p>';
    // Quellen: Kürzel wie an den Zeilen, Stand und Lizenz auf der Seite Quellen
    $('#quellen').innerHTML = esc([...new Set([...Object.values(QUELLE), OSM, ...(zeilen().some((z) => z[2]) ? ['DELFI-Fahrplan über gtfs.de (CC BY 4.0), Wege im Browser gerechnet'] : [])])].join(' · ')) + '. Herausgeber, Lizenz, Stand und Grenzen jeder Quelle: <a href="quellen.html">' + esc(location.origin) + '/quellen.html</a>. Lärm neben der Empfehlung der WHO (Umgebungslärm-Leitlinien 2018).';
  };
  const neu = () => { if (!plan) plan = requestAnimationFrame(() => { plan = 0; mal(); }); };
  D = alle.map((a) => daten(a, neu));
  // Drucken erst, wenn alle Abfragen da sind (höchstens 30 Sekunden warten), sonst stünde „…“ auf dem Papier
  $('#drucken').onclick = async (e) => { const k = e.target, t0 = Date.now(); if (D.some((d) => d.offen)) { k.textContent = 'Wartet auf die Daten …'; k.disabled = true;
    while (D.some((d) => d.offen) && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 400)); mal(); k.textContent = 'Drucken oder PDF'; k.disabled = false; } print(); };
  mal();
  $('#fragen').addEventListener('change', (e) => { const id = e.target.dataset && e.target.dataset.f; if (!id) return; notiz.h = notiz.h.filter((x) => x !== id); if (e.target.checked) notiz.h.push(id); merkNotiz(); });
}
start();
