// Gemeinsame Zeilen für Adressvergleich (vergleich.html) und Besichtigungsbogen (mitnehmen.html):
// Daten je Adresse, einmal geladen, und das Register ZEILEN (Name, Funktion -> { t: Text, s: Zusatz, w: Hinweis }).
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const zahl = (x, n = 1) => (x == null ? '–' : (+x).toLocaleString('de-DE', { maximumFractionDigits: n }));
export const WHO = { strasse: [53, 45], schiene: [54, 44] };


import { rechne } from './wege.js';
import { fussVon, minuten } from './fuss.js';
import { zieleLesen } from './ziele.js';
const zielKey = (z) => z.lat + ',' + z.lon;

// Daten je Adresse, einmal geladen; jede Abfrage einzeln, damit ein langsamer Dienst die übrigen Zeilen nicht aufhält
export const DATEN = new Map();
export const hol = async (u) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); return r.ok ? await r.json() : { fehler: 'nicht abrufbar' }; } catch (e) { return { fehler: 'nicht abrufbar' }; } };
export function daten(a, neu) {
  const k = a.lat.toFixed(5) + ',' + a.lon.toFixed(5);
  if (!DATEN.has(k)) {
    const q = 'lat=' + a.lat.toFixed(5) + '&lon=' + a.lon.toFixed(5), q4 = 'lat=' + a.lat.toFixed(4) + '&lon=' + a.lon.toFixed(4);
    const D = { offen: 7, warte: [] }, T = { O: 'ort?' + q4, L: 'laerm?' + q, ST: 'standort?' + q4, WR: 'wasserrecht?' + q, B: 'bodenrichtwert?' + q, G: 'gruen?' + q, MS: 'mietenstufe?' + q, FZ: 'fahrzeiten?' + q, AB: 'abgeordnete?' + q };
    for (const [x, u] of Object.entries(T)) hol('api/v1/' + u).then((j) => { D[x] = j; D.offen--; D.warte.forEach((f) => f()); });
    DATEN.set(k, D);
  }
  const D = DATEN.get(k); D.warte.push(neu);
  // Fußwege zu den nächsten Einrichtungen über das Wegenetz (fuss.js), einmal je Adresse
  if (!('F' in D)) { D.F = undefined; D.offen++; fussVon(a, 2500).catch(() => null).then((F) => { D.F = F; D.offen--; D.warte.forEach((f) => f()); }); }
  // Wegezeiten zu den Zielen aus ziele.js, im Browser gerechnet (wege.js); neue Ziele werden nachgerechnet
  D.W = D.W || {};
  for (const z of zieleLesen()) { const zk = zielKey(z); if (zk in D.W) continue; D.W[zk] = undefined; D.offen++;
    rechne(a, z).catch(() => ({ fehler: 'nicht abrufbar' })).then((w) => { D.W[zk] = w; D.offen--; D.warte.forEach((f) => f()); }); }
  return D;
}

// Alle Zeilen: feste Zeilen und je Ziel eine Zeile mit der Wegezeit; dritter Eintrag = Quelle, wenn nicht in QUELLE
export function zeilen() {
  const Z = zieleLesen(); if (!Z.length) return ZEILEN;
  return [...ZEILEN, ['Wege mit Bus und Bahn, werktags 7–9 Uhr'], ...Z.map((z) => ['Nach ' + String(z.name).split(',')[0], (D) => { const w = D.W && D.W[zielKey(z)];
    if (w === undefined) return { t: '…' }; if (!w || w.fehler) return nicht; const o = w.oepnv;
    return o ? { t: 'typisch ' + o.typisch_min + ' Min.', s: 'schnellste ' + o.schnellste_min + ' Min., ' + (o.umstiege_schnellste ? o.umstiege_schnellste + (o.umstiege_schnellste === 1 ? ' Umstieg' : ' Umstiege') : 'ohne Umstieg') + '; zu Fuß ' + w.fuss_min + ' Min., Rad etwa ' + w.rad_min + ' Min.' }
      : { t: 'keine Verbindung', s: (w.grund || '') + ' Zu Fuß ' + w.fuss_min + ' Min., Rad etwa ' + w.rad_min + ' Min.' }; }, 'DELFI-Fahrplan, gtfs.de; Fußweg OSM, Rad geschätzt'])];
}

// Zeilen: Name, Gruppe, Funktion (Daten) -> { t: Text, s: Zusatz, w: Hinweis auf Gefahr oder Überschreitung }
export const nicht = { t: 'gerade nicht abrufbar' };
const um = (D, id) => { const U = D.O.umfeld; if (!U || U.fehler) return nicht; const a = (U.arten || []).find((x) => x.id === id), n = a && a.naechste && a.naechste[0];
  if (!n || n.entfernung_m == null) return { t: 'keine im Umkreis von ' + zahl((a && a.gesucht_bis_m || U.radius_m) / 1000) + ' km' };
  // Fußweg über Straßen und Wege zur nächsten der drei nach Luftlinie nächsten, sonst Luftlinie
  const f = D.F ? a.naechste.map((x) => [x, x.lat != null ? D.F.zu(x) : null]).filter((x) => x[1] != null).sort((p, q) => p[1] - q[1])[0] : null;
  return f ? { t: minuten(f[1]) + ' Min. zu Fuß', s: (f[0].name ? f[0].name + ', ' : '') + zahl(f[1], 0) + ' m Weg, ' + zahl(f[0].entfernung_m, 0) + ' m Luftlinie' } : { t: zahl(n.entfernung_m, 0) + ' m Luftlinie', s: n.name || '' }; };
const laerm = (x, art) => { if (!x || x.fehler) return nicht; if (art === 'strasse' && !x.abgedeckt) return { t: 'keine offene Lärmkarte des Landes' };
  const ld = x.lden, ln = x.lnight, an = art === 'strasse' ? x.ueber_kartierschwelle : x.im_laermband;
  if (!an) return { t: art === 'strasse' && !x.nur_kartiertes_netz ? 'unter 55 dB(A)' : 'kein kartierter Lärm', s: 'Karten beginnen bei 55 dB(A)' };
  const [gd, gn] = WHO[art], ue = (ld && ld.von_db >= gd) || (ln && ln.von_db >= gn);
  return { t: ld ? ld.text + ' über 24 Std.' : ln.text + ' nachts', s: (ld && ln ? 'nachts ' + ln.text + '. ' : '') + 'WHO: unter ' + gd + ' dB, nachts unter ' + gn + ' dB' + (ue ? '; liegt darüber' : ''), w: ue }; };
// Pkw-Fahrzeit der Gemeinde aus v1/fahrzeiten (Deutschlandatlas), mit Deutschlandmittel
const fz = (D, id) => { const f = D.FZ; if (!f) return { t: '…' }; if (f.fehler) return nicht; const w = f.gefunden && f.werte.find((x) => x.id === id);
  return w && w.minuten != null ? { t: zahl(w.minuten, 1) + ' Min.', s: 'Gemeindemittel; Deutschland ' + zahl(w.deutschland_minuten, 1) + ' Min.' } : { t: '–' }; };
export const QUELLE = {"Straßenlärm": "Lärmkartierung der Länder", "Schienenlärm": "Eisenbahn-Bundesamt", "Hochwassergefahrenfläche": "Hochwassergefahrenkarten der Länder", "Festgesetztes Überschwemmungsgebiet": "Wasserbehörden der Länder", "Starkregen (100 mm in einer Stunde)": "BKG, Starkregenhinweiskarte", "Radon-Vorsorgegebiet": "Länder, Radonvorsorgegebiete", "Bodenrichtwert": "Gutachterausschüsse", "Unfälle mit Verletzten, 300 m, 3 Jahre": "Unfallatlas", "Nettokaltmiete (Zensus 2022)": "Zensus 2022", "Leerstand (Zensus 2022)": "Zensus 2022", "Gigabit im Festnetz": "Breitbandatlas", "5G im Freien": "Mobilfunk-Monitoring BNetzA", "Nächste Haltestelle": "DELFI-Fahrplan, gtfs.de", "Abfahrten am Werktag, 1 km": "DELFI-Fahrplan, gtfs.de", "Gemeinde": "Statistische Ämter", "Grundsteuer B, Hebesatz": "Statistische Ämter", "Wohngeld-Mietenstufe": "Wohngeldverordnung", "Bundestagswahlkreis": "Bundeswahlleiterin, abgeordnetenwatch.de", "Mit dem Auto zum Hausarzt": "Deutschlandatlas", "Mit dem Auto zur Notaufnahme": "Deutschlandatlas", "Mit dem Auto zur Apotheke": "Deutschlandatlas", "Heiße Tage im Jahr (1991–2020)": "DWD", "Park oder Grünfläche ab 1 ha": "OpenStreetMap, 100-m-Raster", "Wald ab 1 ha": "OpenStreetMap, 100-m-Raster"};
export const OSM = 'OpenStreetMap';
export const ZEILEN = [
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
  ['Gigabit im Festnetz', (D) => { const b = D.O.breitband; if (!b || b.fehler) return nicht; if (!b.in_den_daten) return { t: '–', s: 'Zelle nicht in den Daten' }; const w = b.werte || {}; const g = w.hh_1000 && w.hh_1000.wert; return { t: g == null ? 'keine Angabe für die Zelle' : zahl(g, 0) + ' % der Haushalte', s: w.hh_glasfaser_1000 ? 'Glasfaser bis ins Haus: ' + zahl(w.hh_glasfaser_1000.wert, 0) + ' %' : '' }; }],
  ['5G im Freien', (D) => { const m = D.O.mobilfunk; if (!m || m.fehler) return nicht; if (!m.in_den_daten) return { t: '–' }; return { t: (m.netze && m.netze['5g'] ? m.netze['5g'].anzahl : 0) + ' von ' + m.netzbetreiber_gesamt + ' Netzen' }; }],
  ['Heiße Tage im Jahr (1991–2020)', (D) => { const h = D.G && D.G.hitze; if (!h || h.fehler || h.heisse_tage == null) return D.G ? nicht : { t: '…' }; const de = D.G.deutschland;
    return { t: zahl(h.heisse_tage) + ' Tage ab 30 °C', s: zahl(h.sommertage) + ' Sommertage ab 25 °C' + (de ? '; Deutschland ' + zahl(de.heisse_tage) + ' und ' + zahl(de.sommertage) : '') }; }],
  ['Unterwegs und in der Nähe'],
  ['Park oder Grünfläche ab 1 ha', (D) => { const g = D.G && D.G.gruen; if (!g || g.fehler) return D.G ? nicht : { t: '…' }; const m = g.gruenflaeche_m;
    return { t: m == null ? 'keine im Umkreis von 1 km' : m === 0 ? 'am Punkt' : 'etwa ' + zahl(m, 0) + ' m', s: (g.anteil_gruen_prozent != null ? (g.anteil_gruen_prozent + g.anteil_wald_prozent) + ' % Grün und Wald im Umkreis von 500 m; ' : '') + 'WHO-Empfehlung (300 m) ' + (g.who_empfehlung_erfuellt ? 'erfüllt' : 'nicht erfüllt'), w: !g.who_empfehlung_erfuellt }; }],
  ['Wald ab 1 ha', (D) => { const g = D.G && D.G.gruen; if (!g || g.fehler) return D.G ? nicht : { t: '…' }; const m = g.wald_m; return { t: m == null ? 'keiner im Umkreis von 1 km' : m === 0 ? 'am Punkt' : 'etwa ' + zahl(m, 0) + ' m' }; }],
  ['Nächste Haltestelle', (D) => { const h = D.O.haltestellen; if (!h || h.fehler) return nicht; const n = h.haltestellen && h.haltestellen[0]; return n ? { t: zahl(n.entfernung_m, 0) + ' m', s: n.name + (n.verkehrsmittel ? ' · ' + n.verkehrsmittel.join(', ') : '') } : { t: 'keine im Umkreis von 1 km' }; }],
  ['Abfahrten am Werktag, 1 km', (D) => { const h = D.O.haltestellen; if (!h || h.fehler) return nicht; return { t: zahl(h.abfahrten && h.abfahrten.werktag, 0), s: (h.verkehrsmittel || []).join(', ') }; }],
  ['Supermarkt', (D) => um(D, 'supermarkt')],
  ['Apotheke', (D) => um(D, 'apotheke')],
  ['Arztpraxis', (D) => um(D, 'arzt')],
  ['Kita', (D) => um(D, 'kita')],
  ['Schule', (D) => um(D, 'schule')],
  ['Krankenhaus', (D) => um(D, 'krankenhaus')],
  ['Spielplatz', (D) => um(D, 'spielplatz')],
  ['Schwimmbad', (D) => um(D, 'schwimmbad')],
  ['Gemeinde und Kreis'],
  ['Gemeinde', (D) => { const g = D.O.gemeinde; return g && g.gefunden ? { t: g.name, s: D.O.kreis && D.O.kreis.name !== g.name ? D.O.kreis.name : '' } : { t: D.O.kreis ? D.O.kreis.name : '–' }; }],
  ['Wohngeld-Mietenstufe', (D) => { const m = D.MS; if (!m) return { t: '…' }; if (m.fehler || !m.gefunden || !m.mietenstufe) return m.fehler ? nicht : { t: '–' }; const n = m.mietenstufe_2027;
    return { t: m.mietenstufe.stufe + ' von VII', s: (n ? 'ab 2027 laut Entwurf ' + n.stufe + '; ' : '') + (m.mietenstufe.gilt_fuer.startsWith('Kreis') ? 'Stufe des Kreises' : 'Gemeinde einzeln eingestuft') }; }],
  ['Bundestagswahlkreis', (D) => { const a = D.AB; if (!a) return { t: '…' }; if (a.fehler) return nicht; if (!a.gefunden) return { t: '–' };
    return { t: a.wahlkreis.nummer + ' ' + a.wahlkreis.name, s: a.direktmandat ? a.direktmandat.name + ' (' + a.direktmandat.fraktion + ')' : 'kein Direktmandat' }; }],
  ['Mit dem Auto zum Hausarzt', (D) => fz(D, 'hausarzt')],
  ['Mit dem Auto zur Notaufnahme', (D) => fz(D, 'notaufnahme')],
  ['Mit dem Auto zur Apotheke', (D) => fz(D, 'apotheke')],
  ['Grundsteuer B, Hebesatz', (D) => { const g = D.O.gemeinde, w = g && g.werte && g.werte.hebesatz_grundsteuer_b; return w ? { t: zahl(w.wert, 0) + ' %', s: String(w.zeit || '') } : { t: '–' }; }],
];

