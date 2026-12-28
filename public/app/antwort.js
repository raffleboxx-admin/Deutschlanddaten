// Antwortzeile je Suchthema (Wunsch des Nutzers, 16. Dezember 2026; Prüfung der Sichtbarkeit, Möglichkeit A in docs/analyse/sichtbarkeit.md):
// Oben steht die gefragte Zahl aus genau der Schnittstelle des Themas, oder ausdrücklich, dass es sie hier nicht gibt. Sie erscheint,
// sobald diese eine Schnittstelle antwortet, ohne auf das Gesamtpaket v1/ort zu warten. Der Abschnitt des Themas folgt darunter.
// Register ANTWORT: je Thema url(pt, frage) und lies(daten, frage) -> { t: HTML-Satz, q: Kürzel der Quelle, a: Anker in quellen.html } oder null.
// Themen, deren Werte nur im Gesamtpaket stehen, tragen ort: true und lesen aus v1/ort.
import { esc, fmt, f1, holJ } from './hilfen.js';
import { klein } from './suche.js';

// Gleiche Rundung wie api/v1/ort (4 Nachkommastellen, rund 10 m), damit Antwortzeile und Abschnitte dieselben Zahlen nennen
const k5 = (pt) => '?lat=' + pt.lat.toFixed(4) + '&lon=' + pt.lon.toFixed(4);
const hat = (frage, ...w) => { const k = klein(frage || ''); return w.some((x) => k.includes(x)); };
const weg = (m) => m < 1000 ? fmt(Math.round(m / 10) * 10) + ' m' : f1.format(m / 1000).replace(',0', '') + ' km';
const pz = (v) => (Math.round(v * 10) / 10).toLocaleString('de-DE') + ' %';
const dat = (s) => s ? String(s).slice(0, 10).split('-').reverse().join('.') : '';
const b = (x) => '<b>' + x + '</b>';

// Art der Einrichtung zum Wort der Frage (v1/umfeld)
const UMART = [[['kita', 'kindergarten', 'krippe'], 'kita'], [['apotheke'], 'apotheke'], [['zahnarzt'], 'zahnarzt'], [['arzt', 'aerzte', 'hausarzt', 'praxis'], 'arzt'],
  [['krankenhaus', 'krankenhaeuser', 'klinik'], 'krankenhaus'], [['spielplatz', 'spielplaetze'], 'spielplatz'], [['schwimm', 'bad', 'freibad', 'hallenbad'], 'schwimmbad'],
  [['tankstelle'], 'tankstelle'], [['baumarkt'], 'baumarkt'], [['supermarkt', 'supermaerkte', 'einkauf'], 'supermarkt']];
const umArt = (frage) => (UMART.find(([w]) => hat(frage, ...w)) || [null, 'supermarkt'])[1];
// Gewerk zum Wort der Frage (v1/vergabe)
const GEWERK = [[['tiefbau', 'strasse', 'kanal'], 'tiefbau'], [['hochbau', 'rohbau'], 'rohbau'], [['abbruch', 'erdbau', 'aussenanlage'], 'erdbau'], [['gleis'], 'gleis'],
  [['dach', 'zimmer', 'holzbau'], 'dach'], [['elektro'], 'elektro'], [['heizung', 'lueftung', 'sanitaer'], 'hls'], [['planung', 'bauueberwachung'], 'planung'], [['ausbau', 'maler', 'trockenbau'], 'ausbau']];
// Kennzahl der Fahrzeiten zum Wort der Frage (v1/fahrzeiten)
const FZWORT = [[['hausarzt', 'arzt', 'praxis'], 'hausarzt'], [['apotheke'], 'apotheke'], [['notaufnahme', 'notfall', 'krankenhaus', 'klinik'], 'notaufnahme'], [['supermarkt', 'einkauf'], 'supermarkt'],
  [['grundschule'], 'grundschule'], [['gymnas', 'oberstufe', 'abitur'], 'sekundarstufe_2'], [['schule'], 'sekundarstufe_1'], [['hallenbad', 'schwimm'], 'hallenbad'], [['freibad', 'badesee'], 'freibad'],
  [['schnelllade'], 'schnellladesaeule'], [['lade', 'e-auto', 'elektroauto'], 'ladesaeule'], [['polizei'], 'polizei'], [['luftrettung', 'hubschrauber'], 'luftrettung']];
const min = (v) => v == null ? '–' : f1.format(v).replace(',0', '') + ' Min.';
const gewerk = (frage) => (GEWERK.find(([w]) => hat(frage, ...w)) || [null, null])[1];

// Landtag zur Antwortzeile der Abgeordneten: Direktmandat(e) im Landtagswahlkreis oder der Grund, warum es fehlt
const ltZeile = (lt) => { if (!lt) return ''; if (!lt.gefunden) return lt.parlament ? ' · ' + esc(lt.parlament.split(',')[0]) + ': Wahlkreis nicht bestimmbar' + (/offenen Lizenz/.test(lt.grund || '') ? ' (Grenzen nicht offen lizenziert)' : '') : '';
  const d = lt.direktmandate || [], w = lt.weitere_abgeordnete || [];
  return ' · Landtagswahlkreis ' + esc(lt.wahlkreis.name) + ': ' + (d.length ? d.map((a) => b(esc(a.name)) + ' (' + esc(a.fraktion) + ')').join(', ') : w.length ? w.length + ' Abgeordnete aus dem Wahlkreis, kein Direktmandat' : b('kein Direktmandat')); };
export const ANTWORT = {
  schulen: { url: (pt) => 'api/v1/schulen' + k5(pt), lies: (d) => { const n = d.in_der_naehe, s = n && n.schulen && n.schulen[0];
    return { t: s ? 'Nächste Schule: ' + b(esc(s.name)) + ', ' + weg(s.entfernung_m) + ' Luftlinie · ' + fmt(n.anzahl) + ' Schulen im Umkreis von ' + weg(n.radius_m) : 'Im Umkreis von ' + weg(n ? n.radius_m : 2000) + ' ist keine Schule in OpenStreetMap eingetragen.', q: 'OSM', a: 'schulen' }; } },
  bodenrichtwert: { url: (pt) => 'api/v1/bodenrichtwert' + k5(pt), lies: (d) => { const w = d.werte && d.werte[0];
    if (!d.abgedeckt) return { t: 'Für diesen Ort ist kein offener Bodenrichtwert-Dienst eingebunden' + (d.land ? ' (' + esc(d.land) + ')' : '') + '. Auskunft gibt der Gutachterausschuss.', q: 'BORIS', a: 'bodenrichtwerte', leer: true };
    if (!w) return { t: 'Für diesen Punkt meldet der Dienst des Landes keine Bodenrichtwertzone, oft bei Straßen-, Grün- oder Gewässerflächen.', q: 'BORIS', a: 'bodenrichtwerte', leer: true };
    return { t: 'Bodenrichtwert: ' + b(fmt(w.wert_eur_je_m2) + ' € je m²') + ' Grundstück, ohne Gebäude' + (w.zone ? ' · Zone ' + esc(w.zone) : '') + (w.nutzung ? ', ' + esc(w.nutzung) : '') + (w.stichtag || d.stichtag ? ' · Stichtag ' + dat(w.stichtag || d.stichtag) : ''), q: 'BORIS', a: 'bodenrichtwerte' }; } },
  laerm: { url: (pt) => 'api/v1/laerm' + k5(pt), lies: (d) => { const s = d.strasse, e = d.schiene, t = [];
    if (s && s.abgedeckt) t.push(s.ueber_kartierschwelle && s.lden ? 'Straßenlärm: ' + b(esc(s.lden.text)) + ' über 24 Stunden' + (s.lnight ? ', nachts ' + esc(s.lnight.text) : '') + '. Die WHO empfiehlt für Straßenverkehr unter 53 dB(A), nachts unter 45 dB(A).' : 'Straßenlärm: ' + b('unter 55 dB(A)') + ' über 24 Stunden (unterhalb der kartierten Werte).');
    else t.push('Für ' + esc(s && s.gebiet || 'dieses Land') + ' gibt es keine offene Straßenlärmkarte.');
    if (e && e.im_laermband) t.push('Schienenlärm der Bundesbahnstrecken: ' + [e.lden ? esc(e.lden.text) + ' über 24 Stunden' : null, e.lnight ? 'nachts ' + esc(e.lnight.text) : null].filter(Boolean).join(', ') + '.');
    return { t: t.join(' '), q: 'Lärmkarten', a: 'strassenlaerm' }; } },
  internet: { url: (pt) => 'api/v1/breitband' + k5(pt), lies: (d, f) => { const w = d.werte || {};
    if (!d.in_den_daten) return { t: 'Für diese 100-m-Zelle meldet der Breitbandatlas keine Haushalte.', q: 'Breitbandatlas', a: 'breitband', leer: true };
    const gf = w.hh_glasfaser_1000 && w.hh_glasfaser_1000.wert, gb = w.hh_1000 && w.hh_1000.wert;
    return { t: hat(f, 'glasfaser', 'ftth') ? 'Glasfaser bis ins Haus: ' + b(pz(gf || 0)) + ' der Haushalte in der 100-m-Zelle (Block um den Punkt) · Gigabit (1.000 Mbit/s) über Kabelnetz oder Glasfaser zusammen: ' + pz(gb || 0)
      : 'Mindestens 1.000 Mbit/s: ' + b(pz(gb || 0)) + ' der Haushalte in der 100-m-Zelle · davon unabhängig Glasfaser bis ins Haus: ' + pz(gf || 0), q: 'Breitbandatlas', a: 'breitband' }; } },
  gemeinde: { url: (pt) => 'api/v1/gemeinde' + k5(pt), lies: (d, f) => { if (!d.gefunden) return null; const w = d.werte || {}, z = (k, e) => w[k] && w[k].wert != null ? esc(w[k].name) + ': ' + b(fmt(w[k].wert) + e) + (w[k].zeit ? ' (' + esc(w[k].zeit) + ')' : '') : null;
    const vg = (k) => { const v = w[k] && w[k].vergleich; if (!v) return ''; const s = [v.kreis && 'im Kreis ' + fmt(v.kreis.median) + ' %', v.land && v.land.gemeinden >= 3 && 'in ' + esc(v.land.name) + ' ' + fmt(v.land.median) + ' %', v.deutschland && 'in Deutschland ' + fmt(v.deutschland.median) + ' %'].filter(Boolean); return s.length ? ' · Zum Vergleich, mittlere Gemeinde (Median): ' + s.join(', ') + (v.deutschland && v.deutschland.einwohner_gewichtet ? '; nach Einwohnern gewichtet in Deutschland ' + fmt(v.deutschland.einwohner_gewichtet) + ' %' : '') : ''; };
    const hk = hat(f, 'gewerbesteuer') ? 'hebesatz_gewerbesteuer' : hat(f, 'grundsteuer') ? 'hebesatz_grundsteuer_b' : hat(f, 'einwohner') ? null : 'hebesatz_gewerbesteuer';
    const teile = hat(f, 'gewerbesteuer') ? [z('hebesatz_gewerbesteuer', ' %')] : hat(f, 'grundsteuer') ? [z('hebesatz_grundsteuer_b', ' %'), z('hebesatz_grundsteuer_a', ' %')] : hat(f, 'einwohner') ? [z('einwohner', '')] : [z('hebesatz_gewerbesteuer', ' %'), z('hebesatz_grundsteuer_b', ' %'), z('einwohner', '')];
    const t = teile.filter(Boolean); return t.length ? { t: esc(d.name) + ': ' + t.join(' · ') + (hk ? vg(hk) + (hk === 'hebesatz_gewerbesteuer' && !hat(f, 'gewerbesteuer') ? ' (Gewerbesteuer)' : '') : '') + (hat(f, 'gewerbesteuer', 'grundsteuer') || !hat(f, 'einwohner') ? ' · Je höher der Hebesatz, desto höher die Steuer: Die Gemeinde multipliziert damit den Betrag, den das Finanzamt festsetzt.' : ''), q: 'Regionalstatistik', a: 'gemeinden' } : { t: 'Für ' + esc(d.name) + ' ist dieser Wert nicht veröffentlicht.', q: 'Regionalstatistik', a: 'gemeinden', leer: true }; } },
  gebaeude: { url: (pt) => 'api/v1/gebaeude' + k5(pt), lies: (d) => { const u = d.umgebung, w = u && u.werte, top = (x) => x && x.verteilung && x.verteilung[0];
    if (!u || !u.zellen_mit_gebaeuden || !w) return { t: 'Im Umkreis von rund 150 m führt der Zensus 2022 keine Gebäude mit Wohnraum, oder die Zahlen sind geheim gehalten.', q: 'Zensus 2022', a: 'gebaeude100', leer: true };
    const e = top(w.energietraeger), h = top(w.heizungsart);
    return { t: 'Gebäude mit Wohnraum im Quadrat von 300 m um den Punkt heizen meist mit ' + (e ? b(esc(e.name)) + ' (' + pz(e.anteil_prozent) + ' der Angaben)' : '–') + (h ? ' · überwiegende Heizungsart ' + esc(h.name) + ' (' + pz(h.anteil_prozent) + ')' : ''), q: 'Zensus 2022', a: 'gebaeude100' }; } },
  kennzahlen: { url: (pt, f) => hat(f, 'einwohner', 'bevoelkerung') ? 'api/v1/gemeinde' + k5(pt) : 'api/v1/wirtschaft' + k5(pt), lies: (d, f) => {
    if (hat(f, 'einwohner', 'bevoelkerung')) return d.gefunden && d.werte.einwohner ? { t: 'Einwohner in ' + esc(d.name) + ': ' + b(fmt(d.werte.einwohner.wert)) + ' (' + esc(d.werte.einwohner.zeit) + ')', q: 'Regionalstatistik', a: 'gemeinden' } : null;
    if (hat(f, 'insolvenz')) { const i = d.insolvenzen; return i ? { t: 'Unternehmensinsolvenzen im Kreis ' + esc(i.jahr) + ': ' + b(fmt(i.unternehmen)) + ' (Deutschland ' + fmt(i.unternehmen_deutschland) + ')', q: 'Regionalstatistik', a: 'wirtschaft' } : null; }
    if (hat(f, 'einkommen', 'kaufkraft', 'zuzug', 'wegzug', 'statistik', 'kennzahl')) return null; // die Liste der Kennzahlen darunter ist nach dem Wort gefiltert
    const a = d.arbeitsmarkt; return a && a.quote_prozent != null ? { t: 'Arbeitslosenquote im Kreis ' + esc(a.jahr) + ': ' + b(pz(a.quote_prozent)) + (a.quote_deutschland_prozent != null ? ' (Deutschland ' + pz(a.quote_deutschland_prozent) + ')' : '') + ' · ' + fmt(a.arbeitslose) + ' Arbeitslose, davon ' + fmt(a.langzeitarbeitslose) + ' langzeitarbeitslos', q: 'Regionalstatistik', a: 'wirtschaft' } : null; } },
  miete: { url: (pt, f) => hat(f, 'wohngeld', 'mietenstufe') ? 'api/v1/mietenstufe' + k5(pt) : 'api/v1/gitter' + k5(pt), lies: (d, f) => {
    if (hat(f, 'wohngeld', 'mietenstufe')) return d.gefunden && d.mietenstufe ? { t: 'Wohngeld-Mietenstufe in ' + esc(d.gemeinde) + ': ' + b(esc(d.mietenstufe.stufe)) + ' von VII' + (d.mietenstufe_2027 ? ' · ab 2027 laut Entwurf ' + esc(d.mietenstufe_2027.stufe) : ''), q: 'WoGV', a: 'mietenstufen' } : null;
    const z = d.zelle_100m, w100 = z && z.in_den_daten && z.werte && z.werte.miete, w1 = d.werte && d.werte.miete;
    const m100 = w100 && typeof w100.wert === 'number' ? w100.wert : null, m1 = w1 && typeof w1.wert === 'number' ? w1.wert : null;
    if (m100 == null && m1 == null) return { t: 'Für diese Gitterzelle veröffentlicht der Zensus 2022 keine Miete: Dort wohnt niemand, oder der Wert ist geheim gehalten.', q: 'Zensus 2022', a: 'gitter', leer: true };
    return { t: 'Nettokaltmiete laut Zensus 2022: ' + b(f1.format(m100 != null ? m100 : m1) + ' € je m²') + ' in der ' + (m100 != null ? '100-m' : '1-km') + '-Zelle' + (m100 != null && m1 != null ? ' (1-km-Zelle ' + f1.format(m1) + ' €)' : '') + ' · Bestandsmieten im Mai 2022, keine Angebotsmieten', q: 'Zensus 2022', a: m100 != null ? 'gitter100' : 'gitter' }; } },
  wetter: { url: (pt) => 'api/live/warnungen?lat=' + pt.lat.toFixed(4) + '&lon=' + pt.lon.toFixed(4), lies: (d) => { const w = (d.warnungen || []).slice().sort((x, y) => y.stufe - x.stufe)[0];
    return { t: w ? b(esc(w.ueberschrift || w.ereignis)) + (w.von ? ' · ' + new Date(w.von).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ' bis ' + new Date(w.bis).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '') + (d.anzahl > 1 ? ' · ' + d.anzahl + ' Warnungen' : '') : b('Keine Wetterwarnung') + ' des Deutschen Wetterdienstes für diese Gemeinde.', q: 'DWD', a: 'wetter' }; } },
  hochwasser: { url: (pt) => 'api/v1/standort' + k5(pt), lies: (d) => { const g = d.hochwassergefahr, u = d.ueberflutungstiefe; if (!g && !u) return null;
    const tief = (u && u.szenarien || []).filter((s) => s.tiefe), hq = tief.find((s) => s.id === 'hq100'), ex = tief.find((s) => s.id === 'selten');
    if (g && g.in_gefahrenflaeche || u && u.betroffen) return { t: b('In einer Hochwasser-Gefahrenfläche') + (hq ? ': bei einem hundertjährlichen Hochwasser Wassertiefe ' + b(esc(hq.tiefe)) : g && g.szenarien && g.szenarien.length ? ' (' + esc(g.szenarien.map((s) => s.szenario).join(', ')) + ')' : '') + (ex ? ', bei Extremhochwasser ' + esc(ex.tiefe) : '') + '. Grundlage sind die Gefahrenkarten der Länder (Maßstab etwa 1:25.000), nicht flurstücksgenau.', q: 'BfG', a: 'hochwasser' };
    return { t: b('Keine Hochwasser-Gefahrenfläche') + ' am Punkt in den Gefahrenkarten der Länder. Kartiert sind nur Gewässer mit erheblichem Risiko; Starkregen kann trotzdem überfluten (Zeile Starkregen unten).', q: 'BfG', a: 'hochwasser' }; } },
  luft: { url: (pt, f) => hat(f, 'pollen', 'heuschnupfen', 'uv', 'sonnenbrand') ? 'api/live/gesundheit?lat=' + pt.lat.toFixed(4) + '&lon=' + pt.lon.toFixed(4) : null, ort: true, lies: (d, f) => {
    if (hat(f, 'uv', 'sonnenbrand')) { const u = d.uv || (d.jetzt && d.jetzt.gesundheit && d.jetzt.gesundheit.uv); return u ? { t: 'UV-Index heute: ' + b(u.heute.index + ' (' + esc(u.heute.stufe) + ')') + ' · Messort ' + esc(u.ort), q: 'DWD', a: 'gesundheit' } : null; }
    if (hat(f, 'pollen', 'heuschnupfen')) { const p = d.pollen || (d.jetzt && d.jetzt.gesundheit && d.jetzt.gesundheit.pollen), t0 = p && p.tage && p.tage[0]; if (!t0) return null;
      const be = t0.arten.filter((x) => x.index > 0); return { t: 'Pollenflug heute: ' + (be.length ? be.map((x) => esc(x.art) + ' ' + b(esc(x.stufe))).join(', ') : b('keine Belastung') + ' bei allen acht Pollenarten') + ' · Gebiet ' + esc(p.gebiet), q: 'DWD', a: 'gesundheit' }; }
    const l = d.jetzt && d.jetzt.luft; return l && !l.fehler && l.station ? { t: 'Luftqualität: ' + b(esc(l.klasse)) + ' an der Messstation ' + esc(l.station) + ', ' + f1.format(l.entfernung_km).replace(',0', '') + ' km (Index des Umweltbundesamts, schlechtester gemessener Stoff)', q: 'UBA', a: 'luft' } : null; } },
  unfaelle: { url: (pt) => 'api/v1/unfaelle' + k5(pt), lies: (d) => { const k = d.je_kategorie || {};
    return { t: b(fmt(d.anzahl || 0)) + ' Unfälle mit Verletzten im Umkreis von ' + weg(d.radius_m) + ', ' + (d.jahre ? d.jahre[0] + ' bis ' + d.jahre[d.jahre.length - 1] : '') + (d.anzahl ? ', davon ' + fmt((k[1] || 0) + (k[2] || 0)) + ' mit Getöteten oder Schwerverletzten' : ''), q: 'Unfallatlas', a: 'unfaelle' }; } },
  nahverkehr: { url: (pt) => 'api/v1/haltestellen' + k5(pt), lies: (d) => { const h = (d.haltestellen || []).find((x) => x.abfahrten.werktag > 0);
    if (!h) return { t: 'Im Umkreis von ' + weg(d.radius_m || 500) + ' fährt laut Fahrplan an Werktagen nichts ab.', q: 'DELFI', a: 'haltestellen', leer: true };
    return { t: b(fmt(d.abfahrten.werktag)) + ' Abfahrten am Werktag an ' + fmt(d.anzahl) + ' Haltestellen im Umkreis von ' + weg(d.radius_m) + ' · nächste: ' + esc(h.name.replace(/^[^,]+, /, '')) + ', ' + weg(h.entfernung_m) + ' (' + esc(h.verkehrsmittel.join(', ')) + (h.linien && h.linien.length ? ' ' + esc(h.linien.slice(0, 4).join(', ')) : '') + ')', q: 'DELFI', a: 'haltestellen' }; } },
  nahversorgung: { url: (pt) => 'api/v1/umfeld' + k5(pt), lies: (d, f) => { const id = umArt(f), a = (d.arten || []).find((x) => x.id === id); if (!a) return null; const n = a.naechste && a.naechste[0];
    return { t: n ? 'Nächste' + (/^(Kita|Apotheke|Arztpraxis|Zahnarztpraxis|Tankstelle)$/.test(a.name) ? '' : 'r') + ' ' + esc(a.name) + ': ' + b(esc(n.name || a.name)) + ', ' + weg(n.entfernung_m) + ' Luftlinie' + (a.anzahl_im_umkreis ? ' · ' + fmt(a.anzahl_im_umkreis) + ' im Umkreis von ' + weg(a.gesucht_bis_m) : '') : 'Im Umkreis von ' + weg(a.gesucht_bis_m) + ' ist kein Eintrag „' + esc(a.name) + '“ in OpenStreetMap.', q: 'OSM', a: 'umfeld' }; } },
  auftraege: { url: (pt, f) => 'api/v1/vergabe?lat=' + pt.lat.toFixed(4) + '&lon=' + pt.lon.toFixed(4) + '&umkreis=50' + (gewerk(f) ? '&gewerk=' + gewerk(f) : ''), lies: (d, f) => { const a = d.ausschreibungen || {}, g = gewerk(f), gn = g && d.gewerke && d.gewerke[g] ? d.gewerke[g].name : null, e = (a.liste || [])[0];
    return { t: b(fmt(a.anzahl || 0)) + ' offene Ausschreibungen' + (gn ? ' für ' + esc(gn) : '') + ' im Umkreis von ' + d.umkreis_km + ' km' + (e ? ' · nächste Frist ' + dat(e.frist) + ': ' + esc(e.titel) + ' (' + esc(e.ort || e.kreis || '') + ')' : ''), q: 'Bekanntmachungen', a: 'vergabe' }; } },
  bauwetter: { url: (pt) => 'api/live/bauwetter?lat=' + pt.lat.toFixed(4) + '&lon=' + pt.lon.toFixed(4), lies: (d) => { const T = d.tage || []; if (!T.length) return null; const n = (k) => T.filter((t) => t.merkmale.includes(k)).length, t = [];
    const tg = (k) => (k === 1 ? '1 Tag' : k + ' Tage'); if (n('frost')) t.push(tg(n('frost')) + ' mit Frost'); if (n('kalt')) t.push(tg(n('kalt')) + ' unter 5 °C (Beton und Mörtel brauchen Schutz)'); if (n('regen')) t.push(tg(n('regen')) + ' mit viel Regen'); if (n('boeen') + n('sturm')) t.push(tg(n('boeen') + n('sturm')) + ' mit starken Böen (Kran)');
    return { t: 'Bauwetter, ' + T.length + ' Tage in der Arbeitszeit: ' + (t.length ? b(t.join(', ')) : b('kein Frost, kein starker Regen, keine starken Böen')), q: 'DWD', a: 'bauwetter' }; } },
  baugrund: { url: (pt, f) => 'api/v1/' + (hat(f, 'altlast') ? 'altlasten' : hat(f, 'grundwasser') ? 'grundwasser' : hat(f, 'radon', 'erdfall', 'geologie') ? 'georisiko' : 'boden') + k5(pt), lies: (d, f) => {
    const nicht = (was, a) => ({ t: esc(d.grund || ('Für ' + (d.land || 'dieses Land') + ' ist kein offener Dienst für ' + was + ' eingebunden.')), q: 'Land', a, leer: true });
    if (hat(f, 'altlast')) { if (!d.abgedeckt) return nicht('Altlasten', 'altlasten'); return { t: d.anzahl ? b(fmt(d.anzahl)) + ' erfasste Altlasten oder Verdachtsflächen im Umkreis von ' + weg(d.radius_m) : b('Keine erfasste Altlast') + ' im Umkreis von ' + weg(d.radius_m) + '. Kein Eintrag heißt nicht, dass der Boden frei ist; verbindlich ist die Bodenschutzbehörde.', q: 'Land', a: 'altlasten' }; }
    if (hat(f, 'grundwasser')) { if (!d.abgedeckt) return nicht('Grundwasser', 'grundwasser'); const fa = d.flurabstand && d.flurabstand[0];
      return { t: fa ? 'Grundwasser: ' + esc(fa.bezeichnung.replace(/,.*$/, '')) + ' ' + b(esc(fa.klasse)) + ' unter Gelände, also so tief steht das Grundwasser unter der Oberfläche (Übersichtskarte aus Messstellen; Keller und Baugrube danach planen)' : d.hoechster_grundwasserstand_m_nhn != null ? 'Höchster Grundwasserstand: ' + b(f1.format(d.hoechster_grundwasserstand_m_nhn) + ' m über NHN') : 'Für diesen Punkt meldet der Grundwasserdienst des Landes keinen Wert.', q: 'Land', a: 'grundwasser', leer: !fa && d.hoechster_grundwasserstand_m_nhn == null }; }
    if (hat(f, 'radon', 'erdfall', 'geologie')) { if (!d.abgedeckt) return nicht('Georisiken', 'georisiko'); return { t: d.treffer ? b(fmt(d.anzahl)) + ' Hinweise zum Untergrund: ' + d.hinweise.slice(0, 2).map((h) => esc(h.text)).join('; ') : b('Kein Hinweis') + ' in den geprüften Karten des Landes (' + esc((d.geprueft || []).slice(0, 3).join(', ')) + ').', q: 'Land', a: 'georisiko' }; }
    if (!d.abgedeckt) return nicht('Bodenkarten', 'bodenkarte'); return { t: d.kartiert ? 'Boden: ' + b(esc(d.bodeneinheit)) : 'Für diesen Punkt ist in der Bodenkarte des Landes nichts kartiert.', q: 'Land', a: 'bodenkarte', leer: !d.kartiert }; } },
  planung: { url: (pt, f) => 'api/v1/' + (hat(f, 'denkmal') ? 'denkmal' : hat(f, 'flurstueck') ? 'flurstueck' : 'bebauungsplan') + k5(pt), lies: (d, f) => {
    if (!d.abgedeckt) return { t: 'Für diesen Ort ist kein offener Dienst dafür eingebunden. Auskunft gibt das Bauamt der Gemeinde.', q: 'Land', a: hat(f, 'denkmal') ? 'denkmal' : hat(f, 'flurstueck') ? 'flurstueck' : 'bebauungsplan', leer: true };
    if (hat(f, 'denkmal')) return { t: d.in_denkmal && d.denkmale[0] ? 'Denkmal am Punkt: ' + b(esc(d.denkmale[0].name || d.denkmale[0].art || 'eingetragen')) : b('Kein Denkmal') + ' am Punkt in der Denkmalkarte des Landes eingetragen.', q: 'Land', a: 'denkmal' };
    if (hat(f, 'flurstueck')) { const s = d.flurstueck; return s ? { t: 'Flurstück ' + b(esc(s.flurstueck)) + ', Flur ' + esc(s.flur) + ', Gemarkung ' + esc(s.gemarkung) + (s.flaeche_m2 ? ', ' + fmt(s.flaeche_m2) + ' m²' : ''), q: 'Kataster', a: 'flurstueck' } : null; }
    const p = d.plaene || [];
    if (!p.length) return { t: (d.im_dienst_vollstaendig ? b('Kein Bebauungsplan') + ' in Kraft laut Dienst.' : b('Kein Bebauungsplan') + ' im Dienst erfasst; der Dienst ist nicht vollständig.') + ' Ohne Plan gilt im bebauten Ortsteil: Neues muss sich in die Umgebung einfügen (§ 34 BauGB); im Außenbereich ist Bauen nur ausnahmsweise erlaubt (§ 35 BauGB). Verbindlich ist das Bauamt.', q: 'Land', a: 'bebauungsplan' };
    return { t: 'Bebauungsplan: ' + b(esc(p[0].name || p[0].nummer)) + (p[0].art ? ' (' + esc(p[0].art) + ')' : '') + (p[0].in_kraft_seit ? ', in Kraft seit ' + dat(p[0].in_kraft_seit) : '') + (p.length > 1 ? ' · ' + (p.length - 1) + ' weitere' : '') + (p[0].dokument && /^https:/.test(p[0].dokument) ? ' · <a href="' + esc(p[0].dokument) + '" target="_blank" rel="noopener">Plan ansehen</a>' : ''), q: 'Land', a: 'bebauungsplan' }; } },
  solarflaeche: { url: (pt) => 'api/v1/solarflaeche' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Keine Angabe für diesen Punkt.'), q: 'BKG', a: 'solarflaeche', leer: true };
    const k = d.kulisse, sg = d.schutzgebiete && !d.schutzgebiete.fehler ? d.schutzgebiete.gebiete || [] : [];
    return { t: b(esc(d.ergebnis_text)) + ' · ' + (k.streifen_500m ? 'im Streifen von 500 m an ' + (k.naechster_verkehrsweg === 'Bahnstrecke' ? 'Bahn' : 'Autobahn') + (k.streifen_200m ? ' (auch im Streifen von 200 m)' : '') : 'nächste Autobahn oder Bahn ' + esc(k.abstand_text)) + (sg.filter((g) => !/Naturschutzgebiet|Nationalpark|Naturmonument|FFH|Vogelschutz/.test(g.art)).length ? ' · Hinweis: ' + esc(sg.filter((g) => !/Naturschutzgebiet|Nationalpark|Naturmonument|FFH|Vogelschutz/.test(g.art)).map((g) => g.art).join(', ')) : '') + (d.umspannwerk ? ' · Umspannwerk ab 110 kV ' + f1.format(d.umspannwerk.entfernung_km).replace(',0', '') + ' km' : ''), q: 'Vorprüfung', a: 'solarflaeche' }; } },
  wohnbau: { url: (pt) => 'api/v1/wohnbau' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Keine Angabe für diesen Punkt.'), q: 'Vorprüfung', a: 'flaechennutzungsplan', leer: true };
    const bp = d.planungsrecht.bebauungsplan || {}, fn = d.planungsrecht.flaechennutzungsplan || {}, hw = (d.lage && d.lage.hochwasser_und_wasserschutz) || {};
    // Antwortet ein Dienst nicht, darf daraus keine Fehlanzeige werden (Befund der Richterin, 28. Dezember 2026)
    const weg = (x) => /nicht verfügbar|antwortet/i.test((x && x.grund) || '');
    const bpT = bp.abgedeckt ? ((bp.plaene || []).length ? 'Bebauungsplan ' + b(esc(bp.plaene[0].name || bp.plaene[0].nummer || 'vorhanden')) : 'Kein Bebauungsplan in den offenen Daten des Landes') : weg(bp) ? 'Bebauungsplan: Der Dienst des Landes antwortet gerade nicht, also ungeprüft' : 'Bebauungspläne hat dieses Land nicht offen veröffentlicht';
    const fnT = fn.abgedeckt ? (fn.gefunden ? ' · Flächennutzungsplan: ' + b(esc(fn.eintraege.map((e) => e.darstellung || 'Plan gilt').join(', '))) : ' · kein Flächennutzungsplan in den offenen Daten') : weg(fn) ? ' · Flächennutzungsplan: Der Dienst antwortet gerade nicht, also ungeprüft' : ' · Flächennutzungspläne hat dieses Land nicht offen veröffentlicht';
    const bl = d.bauluecken || {};
    return { t: bpT + fnT + (hw.in_ueberschwemmungsgebiet ? ' · ' + b('Überschwemmungsgebiet') : '') + (bl.abgedeckt ? ' · Baulücken und Potenziale (' + esc(bl.gilt_fuer) + '): ' + b(String(bl.anzahl)) : '') + ' · Eigentum, Erschließung und Baulasten stehen in keiner offenen Quelle', q: 'Vorprüfung', a: 'flaechennutzungsplan' }; } },
  rechenzentrum: { url: (pt) => 'api/v1/rechenzentrum' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Keine Angabe für diesen Punkt.'), q: 'Vorprüfung', a: 'rechenzentrum', leer: true };
    const u = d.strom && d.strom.umspannwerk, h = d.strom && d.strom.umspannwerk_ab_220kv, km = (v) => f1.format(v).replace(',0', '') + ' km';
    return { t: (d.ausschluesse.length ? b('Hier steht etwas dagegen: ' + esc(d.ausschluesse.join(', '))) : 'Nichts von dem, was hier geprüft wird, steht dagegen (Schutzgebiet, Wald, Gewässer)') + ((d.hochwasser || []).length ? ' · Hochwasser: ' + esc(d.hochwasser.join(', ')) : '') + (u ? ' · Umspannwerk ab 110 kV ' + b(km(u.entfernung_km)) : '') + (h ? ', ab 220 kV ' + km(h.entfernung_km) : '') + ' · ob das Stromnetz hier noch Leistung frei hat, ist nicht veröffentlicht (Netzbetreiber fragen)', q: 'Vorprüfung', a: 'rechenzentrum' }; } },
  fahrraddiebstahl: { url: (pt) => 'api/v1/fahrraddiebstahl' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Keine Angabe für diesen Ort.'), q: 'Polizei', a: 'fahrraddiebstahl', leer: true };
    const z1 = (v) => String(v).replace('.', ',');
    return { t: 'Planungsraum ' + esc(d.planungsraum.name) + ' (' + esc(d.planungsraum.bezirk) + ', ' + z1(d.planungsraum.flaeche_km2) + ' km²): ' + b(fmt(d.faelle) + ' Fahrraddiebstähle') + ' bei der Polizei angezeigt in den letzten 12 Monaten, ' + z1(d.je_km2) + ' je km² · Berlin: ' + z1(d.berlin.je_km2) + ' je km²', q: 'Polizei Berlin', a: 'fahrraddiebstahl' }; } },
  aufzuege: { url: (pt) => 'api/v1/aufzuege' + k5(pt), lies: (d) => { if (!d.eingerichtet) return { t: 'Ob Aufzüge und Rolltreppen am Bahnhof gerade gehen, kann diese Seite noch nicht anzeigen: Die Daten der Deutschen Bahn sind hier noch nicht freigeschaltet. Den aktuellen Stand zeigt die Bahn auf ihren Bahnhofsseiten.', q: 'DB', a: 'aufzuege', leer: true };
    const s = d.stationen || []; if (!s.length) return { t: 'Kein Bahnhof der DB mit Aufzug oder Rolltreppe im Umkreis von 1,5 km.', q: 'DB', a: 'aufzuege', leer: true };
    return { t: s.map((x) => esc(x.name || 'Bahnhof ' + x.nummer) + ': ' + (x.ausser_betrieb ? b(x.ausser_betrieb + ' von ' + x.anlagen.length) + ' außer Betrieb' : b('alle ' + x.anlagen.length) + ' in Betrieb')).join(' · '), q: 'DB', a: 'aufzuege' }; } },
  luftbild: { url: (pt) => 'api/v1/luftbild' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Kein Luftbild für diesen Punkt.'), q: 'Land', a: 'luftbild', leer: true };
    const j = (d.zeitreise && d.zeitreise.jahrgaenge) || [];
    return { t: (d.luftbild ? b(esc(d.luftbild.name)) : esc(d.luftbild_fehlt)) + (j.length ? ' · frühere Luftbilder aus ' + b(j.length + ' Jahrgängen') + ', der älteste von ' + j[j.length - 1].jahr : d.luftbild ? ' · frühere Jahrgänge bietet das Land nicht offen an' : ''), q: 'Land', a: 'luftbild', leer: !d.luftbild }; } },
  abgeordnete: { url: (pt) => 'api/v1/abgeordnete' + k5(pt), lies: (d) => { if (!d.gefunden) return { t: esc(d.grund || 'Kein Wahlkreis gefunden.'), q: 'Bundeswahlleiterin', a: 'abgeordnete', leer: true };
    const w = d.wahlkreis, dm = d.direktmandat, wt = d.weitere_abgeordnete || [];
    return { t: 'Bundestagswahlkreis ' + w.nummer + ' ' + esc(w.name) + ': ' + (dm ? b(esc(dm.name)) + ' (' + esc(dm.fraktion) + ', Direktmandat)' : b('kein Direktmandat')) + (wt.length ? ' · aus dem Wahlkreis außerdem ' + wt.map((a) => esc(a.name) + ' (' + esc(a.fraktion) + ')').join(', ') : '') + ltZeile(d.landtag), q: 'abgeordnetenwatch', a: 'abgeordnete' }; } },
  fahrzeiten: { url: (pt) => 'api/v1/fahrzeiten' + k5(pt), lies: (d, f) => { if (!d.gefunden) return { t: esc(d.grund || 'Für diese Gemeinde nennt der Deutschlandatlas keine Fahrzeiten.'), q: 'Deutschlandatlas', a: 'fahrzeiten', leer: true };
    const W = Object.fromEntries(d.werte.map((w) => [w.id, w])), id = FZWORT.find(([w]) => hat(f, ...w)), ids = id ? [id[1]] : ['hausarzt', 'notaufnahme', 'apotheke'];
    const t = ids.map((i) => W[i]).filter((w) => w && w.minuten != null).map((w, n) => (n ? '' : 'Mit dem Auto bis zur nächsten ') + esc(w.ziel.replace(/ \(.*\)$/, '')) + ': ' + b(min(w.minuten)) + (n ? '' : ' im Mittel der Gemeinde ' + esc(d.gemeinde)) + ' (Kreis ' + min(w.kreis_minuten) + ', Deutschland ' + min(w.deutschland_minuten) + ')');
    return t.length ? { t: t.join(' · '), q: 'Deutschlandatlas', a: 'fahrzeiten' } : { t: 'Für diese Gemeinde nennt der Deutschlandatlas diesen Wert nicht.', q: 'Deutschlandatlas', a: 'fahrzeiten', leer: true }; } },
  angebote: { url: (pt) => 'api/v1/angebote' + k5(pt), lies: (d) => { const e = (d.eintraege || [])[0];
    if (!d.abgedeckt) return { t: 'Für diesen Ort veröffentlicht keine Stelle eine Flächen- oder Leerstandsbörse als offene Daten. Angebote des Bundes und Zwangsversteigerungen: Verweise darunter.', q: 'Börse', a: 'angebote', leer: true };
    if (!e) return { t: 'Im Umkreis von ' + weg(d.radius_m) + ' steht in der offenen Börse nichts.', q: 'Börse', a: 'angebote', leer: true };
    const t = [d.anzahl_gewerbeflaechen ? fmt(d.anzahl_gewerbeflaechen) + ' freie Gewerbeflächen' : null, d.anzahl_baugrundstuecke ? fmt(d.anzahl_baugrundstuecke) + ' Baugrundstücke' : null, d.anzahl_leerstand ? fmt(d.anzahl_leerstand) + ' leere Laden- und Gewerbeeinheiten' : null].filter(Boolean).join(', ');
    return { t: b(t) + ' im Umkreis von ' + weg(d.radius_m) + ' · nächste: ' + esc(e.titel) + ', ' + esc(e.ort || '') + ', ' + weg(e.entfernung_m) + (e.groesse_m2 ? ', ' + fmt(e.groesse_m2) + ' m²' : ''), q: 'Börse', a: 'angebote' }; } },
  baustellen: { ort: true, lies: (o) => { const L = o.baustellen && o.baustellen.land; if (!L) return null;
    if (!L.abgedeckt) return { t: 'Für dieses Land liegen keine offenen Baustellenmeldungen vor.', q: 'Land', a: 'baustellen', leer: true };
    const m = (L.meldungen || []).filter((x) => !x.geplant), e = m[0];
    return { t: e ? b(fmt(m.length)) + ' laufende Baustellen und Sperrungen in der Nähe · nächste: ' + esc(e.titel) + ', ' + f1.format(e.entfernung_km).replace(',0', '') + ' km' + (e.bis ? ', bis ' + dat(e.bis) : '') : b('Keine laufende Baustelle') + ' in den Meldungen in der Nähe.', q: 'Land', a: 'baustellen' }; } },
};

/** Antwortzeile für Thema und Frage am Punkt; ortUrl ist die Adresse des Gesamtpakets (für Themen mit ort: true). Gibt HTML oder null. */
export async function antwortZeile(id, frage, pt, ortUrl) {
  const A = ANTWORT[id]; if (!A || !pt) return null;
  const u = A.url && A.url(pt, frage);
  const d = u ? await holJ(u) : A.ort ? await holJ(ortUrl) : null;
  if (!d || d.error) return null;
  let r = null; try { r = A.lies(d, frage); } catch (e) { r = null; }
  if (!r) return null;
  return '<p>' + r.t + '</p><small>' + esc(r.q) + ' · <a href="quellen.html#' + esc(r.a) + '">Quelle</a></small>';
}
