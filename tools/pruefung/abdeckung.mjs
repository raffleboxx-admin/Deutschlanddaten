// Prüfschritt Abdeckung: fragt je Bundesland zwei Orte (Landeshauptstadt, ländlicher Ort) bei allen Schnittstellen am Punkt ab und
// ordnet jede Antwort ein: ja (Daten), leer (gültig, aber nichts am Punkt), nk (nur nicht kommerziell), fehlt (Land nicht abgedeckt, mit Grund), fehler.
//   node tools/pruefung/abdeckung.mjs [Basisadresse]   (Standard: Produktion)
//   node tools/pruefung/abdeckung.mjs --aus-datei      (schreibt nur die Tabelle neu, aus public/data/abdeckung.json)
// Schreibt public/data/abdeckung.json (Rohergebnis je Ort und Thema) und docs/analyse/abdeckung.md (Tabelle Land x Thema).
// Höchstens drei Anfragen gleichzeitig; die Schnittstellen fragen ihrerseits Landesdienste ab.
import { readFileSync, writeFileSync } from 'node:fs';

const AUS_DATEI = process.argv[2] === '--aus-datei';
const BASIS = (!AUS_DATEI && process.argv[2] || 'https://lagebild-dah.pages.dev').replace(/\/$/, '');
export const ORTE = [
  ['01', 'SH', 'Kiel', 54.3233, 10.1228], ['01', 'SH', 'Heide', 54.196, 9.093],
  ['02', 'HH', 'Hamburg-Mitte', 53.5503, 9.9925], ['02', 'HH', 'Bergedorf', 53.4875, 10.2133],
  ['03', 'NI', 'Hannover', 52.3744, 9.7386], ['03', 'NI', 'Soltau', 52.9867, 9.8433],
  ['04', 'HB', 'Bremen', 53.0758, 8.8072], ['04', 'HB', 'Bremerhaven', 53.5396, 8.5809],
  ['05', 'NW', 'Düsseldorf', 51.2277, 6.7735], ['05', 'NW', 'Schmallenberg', 51.1544, 8.2869],
  ['06', 'HE', 'Wiesbaden', 50.0826, 8.24], ['06', 'HE', 'Alsfeld', 50.7514, 9.2711],
  ['07', 'RP', 'Mainz', 49.9929, 8.2473], ['07', 'RP', 'Daun', 50.1978, 6.8314],
  ['08', 'BW', 'Stuttgart', 48.7758, 9.1829], ['08', 'BW', 'Sigmaringen', 48.087, 9.2165],
  ['09', 'BY', 'München', 48.1374, 11.5755], ['09', 'BY', 'Cham', 49.2256, 12.656],
  ['10', 'SL', 'Saarbrücken', 49.2402, 6.9969], ['10', 'SL', 'St. Wendel', 49.4669, 7.1683],
  ['11', 'BE', 'Berlin-Mitte', 52.5219, 13.4132], ['11', 'BE', 'Spandau', 52.5363, 13.205],
  ['12', 'BB', 'Potsdam', 52.3906, 13.0645], ['12', 'BB', 'Prenzlau', 53.3167, 13.8667],
  ['13', 'MV', 'Schwerin', 53.6355, 11.4012], ['13', 'MV', 'Neustrelitz', 53.363, 13.0636],
  ['14', 'SN', 'Dresden', 51.0504, 13.7373], ['14', 'SN', 'Annaberg-Buchholz', 50.5793, 13.0042],
  ['15', 'ST', 'Magdeburg', 52.1205, 11.6276], ['15', 'ST', 'Stendal', 52.606, 11.8586],
  ['16', 'TH', 'Erfurt', 50.9787, 11.0328], ['16', 'TH', 'Schleiz', 50.5785, 11.8106],
];

// Thema: Kennung, Name, Gruppe, Pfad, Bewertung der Antwort (j = JSON) -> [Status, Kurztext]
const abg = (j, treffer) => (j.abgedeckt === false ? (j.nur_nicht_kommerziell ? ['nk', j.grund || ''] : ['fehlt', j.grund || j.hinweis || '']) : [treffer === false ? 'leer' : 'ja', j.nur_stadt ? 'nur Stadt oder Kreis mit eigenem Dienst' : '']);
const zahl = (n, txt) => (n ? ['ja', n + ' ' + txt] : ['leer', 'nichts im Umkreis']);
export const THEMEN = [
  // Grundstück und Planung
  ['bodenrichtwert', 'Bodenrichtwert', 'Grundstück und Planung', '/api/v1/bodenrichtwert', (j) => abg(j, (j.werte || []).length > 0)],
  ['immobilienrichtwert', 'Immobilienrichtwert (Kaufpreis je m² Wohnfläche)', 'Grundstück und Planung', '/api/v1/immobilienrichtwert', (j) => abg(j, (j.werte || []).length > 0)],
  ['wohnlage', 'Wohnlage nach Mietspiegel', 'Grundstück und Planung', '/api/v1/wohnlage', (j) => abg(j, !!j.gefunden)],
  ['solarflaeche', 'Freiflächen-Solar: Vorprüfung der Fläche', 'Bau und Aufträge', '/api/v1/solarflaeche', (j) => (j.gefunden ? ['ja', j.ergebnis + (j.kulisse.benachteiligt === null ? ', benachteiligte Gebiete nicht offen' : '')] : ['fehlt', j.grund || ''])],
  ['abgeordnete.landtag', 'Landtagswahlkreis und Abgeordnete', 'Gemeinde und Kreis', '/api/v1/abgeordnete', (j) => (j.landtag && j.landtag.gefunden ? ['ja', 'WK ' + j.landtag.wahlkreis.nummer] : ['fehlt', (j.landtag && j.landtag.grund) || ''])],
  ['abgeordnete', 'Bundestagswahlkreis und Abgeordnete', 'Gemeinde und Kreis', '/api/v1/abgeordnete', (j) => (j.gefunden ? ['ja', 'WK ' + j.wahlkreis.nummer + (j.direktmandat ? '' : ', ohne Direktmandat')] : ['fehlt', j.grund || ''])],
  ['wohnbau.fnp', 'Flächennutzungsplan', 'Grundstück und Planung', '/api/v1/wohnbau', (j) => { const f = j.planungsrecht && j.planungsrecht.flaechennutzungsplan; return f && f.abgedeckt ? [f.gefunden ? 'ja' : 'leer', f.gefunden ? (f.eintraege[0].darstellung || 'Geltungsbereich') : 'kein Plan am Punkt'] : ['fehlt', (f && f.grund) || '']; }],
  ['rechenzentrum', 'Rechenzentrum: Vorprüfung des Standorts', 'Bau und Aufträge', '/api/v1/rechenzentrum', (j) => (j.gefunden ? ['ja', (j.strom.umspannwerk ? 'Umspannwerk ' + j.strom.umspannwerk.entfernung_km + ' km' : 'kein Umspannwerk') + (j.ausschluesse.length ? ', Ausschluss' : '')] : ['fehlt', j.grund || ''])],
  ['fahrraddiebstahl', 'Fahrraddiebstahl im Planungsraum (Berlin)', 'Wohnen und Umfeld', '/api/v1/fahrraddiebstahl', (j) => (j.gefunden ? ['ja', j.planungsraum.name + ': ' + j.faelle + ' Taten in 12 Monaten'] : ['fehlt', j.grund || ''])],
  ['luftbild', 'Luftbild des Landes am Punkt', 'Wohnen und Umfeld', '/api/v1/luftbild', (j) => (j.gefunden ? (j.luftbild ? ['ja', j.luftbild.name + (j.zeitreise && j.zeitreise.jahrgaenge ? ', ' + j.zeitreise.jahrgaenge.length + ' frühere Jahrgänge' : '')] : ['fehlt', j.luftbild_fehlt || '']) : ['fehlt', j.grund || ''])],
  ['fahrzeiten', 'Pkw-Fahrzeit zu Hausarzt und Notaufnahme (Gemeinde)', 'Wohnen und Umfeld', '/api/v1/fahrzeiten', (j) => (j.gefunden ? ['ja', 'Hausarzt ' + ((j.werte.find((w) => w.id === 'hausarzt') || {}).minuten ?? '–') + ' Min.'] : ['fehlt', j.grund || ''])],
  ['mietenstufe', 'Wohngeld-Mietenstufe der Gemeinde', 'Grundstück und Planung', '/api/v1/mietenstufe', (j) => (j.gefunden ? ['ja', 'Stufe ' + j.mietenstufe.stufe] : ['fehlt', j.grund || ''])],
  ['bebauungsplan', 'Bebauungsplan', 'Grundstück und Planung', '/api/v1/bebauungsplan', (j) => abg(j, j.anzahl > 0)],
  ['flurstueck', 'Flurstück', 'Grundstück und Planung', '/api/v1/flurstueck', (j) => abg(j, !!j.flurstueck)],
  ['satzungen', 'Satzungen (Stellplatz, Baumschutz)', 'Grundstück und Planung', '/api/v1/satzungen', (j) => abg(j)],
  ['denkmal', 'Denkmal', 'Grundstück und Planung', '/api/v1/denkmal', (j) => abg(j)],
  // Baugrund und Wasser
  ['boden', 'Bodenkarte des Landes', 'Baugrund und Wasser', '/api/v1/boden', (j) => abg(j, j.kartiert !== false)],
  ['grundwasser', 'Grundwasser-Flurabstand', 'Baugrund und Wasser', '/api/v1/grundwasser', (j) => abg(j, j.wert_vorhanden !== false)],
  ['georisiko', 'Georisiken (Erdfall, Bergbau, Rutschung)', 'Baugrund und Wasser', '/api/v1/georisiko', (j) => abg(j)],
  ['bohrungen', 'Bohrungen', 'Baugrund und Wasser', '/api/v1/bohrungen', (j) => abg(j, j.anzahl > 0)],
  ['altlasten', 'Altlasten', 'Baugrund und Wasser', '/api/v1/altlasten', (j) => abg(j, j.anzahl > 0)],
  ['wasserrecht', 'Wasserschutz- und Überschwemmungsgebiet', 'Baugrund und Wasser', '/api/v1/wasserrecht', (j) => abg(j)],
  ['waerme', 'Erdwärme, Wärmeplanung', 'Baugrund und Wasser', '/api/v1/waerme', (j) => abg(j, j.eingestuft !== false)],
  ['regionalplan', 'Regionalplan', 'Baugrund und Wasser', '/api/v1/regionalplan', (j) => abg(j, j.anzahl > 0 || !!(j.windgebiete && j.windgebiete.im_windenergiegebiet))],
  ['solar', 'Solarpotenzial Dach', 'Baugrund und Wasser', '/api/v1/solar', (j) => abg(j, j.gefunden)],
  ['standort.geologie', 'Geologie (Bund, 1:250.000)', 'Baugrund und Wasser', '/api/v1/standort', (j) => teil(j.geologie)],
  ['standort.hochwassergefahr', 'Hochwassergefahrenfläche', 'Baugrund und Wasser', '/api/v1/standort', (j) => teil(j.hochwassergefahr)],
  ['standort.starkregen', 'Starkregen-Gefahrenkarte', 'Baugrund und Wasser', '/api/v1/standort', (j) => (j.starkregen && j.starkregen.fehler ? ['fehler', j.starkregen.fehler] : j.starkregen && j.starkregen.verfuegbar === false ? ['fehlt', j.starkregen.grund || j.starkregen.hinweis || ''] : teil(j.starkregen))],
  ['standort.radon', 'Radon-Vorsorgegebiet', 'Baugrund und Wasser', '/api/v1/standort', (j) => teil(j.radon)],
  // Umwelt und Lärm
  ['emissionen', 'Industriebetriebe mit Emissionen (PRTR)', 'Umwelt und Lärm', '/api/v1/emissionen', (j) => abg(j, j.anzahl > 0)],
  ['klima', 'Klima 1991–2020 und Bodenfrost', 'Umwelt und Lärm', '/api/v1/klima', (j) => (j.klima_1991_2020 && j.klima_1991_2020.werte && j.klima_1991_2020.werte.temperatur_jahr.wert != null ? ['ja', j.boden_aktuell && j.boden_aktuell.fehler ? 'Bodenwerte fehlen' : ''] : ['fehler', 'kein Klimawert'])],
  ['gruen', 'Grünflächen und Wald in der Nähe', 'Umwelt und Lärm', '/api/v1/gruen', (j) => (j.gruen && j.gruen.fehler ? ['fehler', j.gruen.fehler] : ['ja', ''])],
  ['gruen.stadtklima', 'Stadtklima (Wärmebelastung Tag und Nacht)', 'Umwelt und Lärm', '/api/v1/gruen', (j) => (!j.stadtklima ? ['fehler', ''] : j.stadtklima.fehler ? ['fehler', j.stadtklima.fehler] : j.stadtklima.fehlt ? ['fehlt', ''] : ['ja', ''])],
  ['laerm.schiene', 'Lärm Schiene', 'Umwelt und Lärm', '/api/v1/laerm', (j) => (j.schiene && j.schiene.fehler ? ['fehler', j.schiene.fehler] : ['ja', ''])],
  ['laerm.strasse', 'Lärm Straße', 'Umwelt und Lärm', '/api/v1/laerm', (j) => (!j.strasse ? ['fehler', ''] : j.strasse.fehler ? ['fehler', j.strasse.fehler] : abg(j.strasse))],
  ['baeume', 'Straßenbäume', 'Umwelt und Lärm', '/api/v1/baeume', (j) => abg(j, j.anzahl > 0)],
  ['waldbrand', 'Waldbrand- und Graslandfeuergefahr', 'Umwelt und Lärm', '/api/live/waldbrand', (j) => (j.waldbrand && j.waldbrand.tage && j.waldbrand.tage.length ? ['ja', j.veraltet ? 'veraltet' : ''] : ['fehler', 'kein Index'])],
  ['gesundheit', 'Pollen und UV', 'Umwelt und Lärm', '/api/live/gesundheit', (j) => (j.pollen && j.pollen.gebiet && j.uv && j.uv.ort ? ['ja', ''] : ['fehler', 'Pollen oder UV fehlt'])],
  // Bau und Aufträge
  ['ort.baustellen', 'Baustellen des Landes', 'Bau und Aufträge', '/api/v1/ort', (j) => { const b = j.baustellen && j.baustellen.land; return !b ? ['fehler', ''] : b.fehler ? ['fehler', b.fehler] : b.abgedeckt === false ? ['fehlt', b.hinweis || ''] : ['ja', ''] }],
  ['zwangsversteigerung', 'Zwangsversteigerung (Verweis)', 'Bau und Aufträge', '/api/v1/zwangsversteigerung', (j) => abg(j, !!j.plz)],
  ['angebote', 'Freie Gewerbeflächen und Leerstand (offene Börsen)', 'Bau und Aufträge', '/api/v1/angebote', (j) => abg(j, j.anzahl > 0)],
  ['vergabe', 'Ausschreibungen 50 km', 'Bau und Aufträge', '/api/v1/vergabe', (j) => zahl(j.ausschreibungen && j.ausschreibungen.anzahl, 'offen')],
  ['bauprojekte', 'Arbeitsstellen Autobahn', 'Bau und Aufträge', '/api/v1/bauprojekte', (j) => ['ja', '']],
  ['energie', 'Energieanlagen in Planung', 'Bau und Aufträge', '/api/v1/energie', (j) => ['ja', '']],
  ['anfahrt', 'Anfahrt Schwertransport', 'Bau und Aufträge', '/api/v1/anfahrt', (j) => ['ja', '']],
  ['zaehlstellen', 'Verkehrsstärken', 'Bau und Aufträge', '/api/v1/zaehlstellen', (j) => zahl(j.anzahl, 'Zählstellen')],
  ['bauwetter', 'Bauwetter 7 Tage', 'Bau und Aufträge', '/api/live/bauwetter', (j) => ((j.tage || []).length ? ['ja', ''] : ['fehler', 'keine Tage'])],
  // Wohnen und Umfeld
  ['gitter', 'Zensus 1 km und 100 m', 'Wohnen und Umfeld', '/api/v1/gitter', (j) => ['ja', '']],
  ['gebaeude', 'Gebäude, Heizung, Baujahr', 'Wohnen und Umfeld', '/api/v1/gebaeude', (j) => (j.umgebung && j.umgebung.zellen_mit_gebaeuden ? ['ja', ''] : ['leer', ''])],
  ['breitband', 'Breitband', 'Wohnen und Umfeld', '/api/v1/breitband', (j) => (j.in_den_daten ? ['ja', ''] : ['leer', ''])],
  ['umfeld', 'Nahversorgung (OSM)', 'Wohnen und Umfeld', '/api/v1/umfeld', (j) => ['ja', '']],
  ['verkehrsmeldungen', 'Verkehrsmeldungen (BW, HH)', 'Wohnen und Umfeld', '/api/live/verkehrsmeldungen', (j) => (j.abgedeckt === false ? ['fehlt', 'nur Baden-Württemberg und Hamburg'] : zahl(j.anzahl, 'Meldungen'))],
  ['radzaehlung', 'Fahrradzählstellen (BW, München)', 'Wohnen und Umfeld', '/api/v1/radzaehlung', (j) => (j.abgedeckt === false ? ['fehlt', 'nur Baden-Württemberg und München'] : zahl(j.anzahl, 'Zählstellen'))],
  ['hamburg', 'Hamburg: Tempo, Parkhäuser, WC', 'Wohnen und Umfeld', '/api/v1/hamburg', (j) => (j.abgedeckt === false ? ['fehlt', 'nur Hamburg'] : j.hoechstgeschwindigkeit && j.hoechstgeschwindigkeit.fehler ? ['fehler', j.hoechstgeschwindigkeit.fehler] : ['ja', ''])],
  ['parken', 'Parkhäuser mit freien Plätzen (ParkAPI)', 'Wohnen und Umfeld', '/api/v1/parken', (j) => (j.abgedeckt === false ? ['fehlt', 'keine Anlage mit offener Lizenz im Umkreis'] : zahl(j.auto.anzahl + j.fahrrad.anzahl, 'Anlagen'))],
  ['sharing', 'Leihräder (nextbike)', 'Wohnen und Umfeld', '/api/v1/sharing', (j) => (j.abgedeckt === false ? ['fehlt', j.grund || ''] : zahl(j.anzahl_stationen, 'Stationen'))],
  ['haltestellen', 'Haltestellen', 'Wohnen und Umfeld', '/api/v1/haltestellen', (j) => zahl(j.anzahl, 'Haltestellen')],
  ['unfaelle', 'Unfälle im Umkreis', 'Wohnen und Umfeld', '/api/v1/unfaelle', (j) => (j.vollstaendigkeit && j.vollstaendigkeit.anteil_pct < 90 ? ['ja', 'Atlas ' + j.vollstaendigkeit.anteil_pct + ' % vollständig'] : ['ja', ''])],
  ['schulen', 'Schulen (Umkreis, Kreis, Land)', 'Wohnen und Umfeld', '/api/v1/schulen', (j) => (j.in_der_naehe && j.in_der_naehe.schulen && j.kreis && j.land && j.land.schueler_je_klasse.grundschulen != null ? (j.in_der_naehe.schulen.length ? ['ja', ''] : ['leer', 'keine Schule in 2 km']) : ['fehler', 'Block fehlt'])],
  ['laden', 'Ladesäulen', 'Wohnen und Umfeld', '/api/v1/laden', (j) => ['ja', '']],
  ['bahn', 'Bahnstrecken', 'Wohnen und Umfeld', '/api/v1/bahn', (j) => ['ja', '']],
  // Gemeinde und Kreis
  ['gemeinde', 'Gemeindedaten', 'Gemeinde und Kreis', '/api/v1/gemeinde', (j) => (j.gefunden ? ['ja', ''] : ['leer', j.hinweis_punkt || ''])],
  ['krankenhaus', 'Nächste Notaufnahme', 'Gemeinde und Kreis', '/api/v1/krankenhaus', (j) => (j.naechste_notaufnahme ? ['ja', Math.round(j.naechste_notaufnahme.entfernung_m / 1000) + ' km'] : ['leer', 'keine im Umkreis'])],
  ['wahl', 'Bundestagswahl 2025 (Gemeinde)', 'Gemeinde und Kreis', '/api/v1/wahl', (j) => (j.gemeinde && j.gemeinde.zweitstimmen ? ['ja', j.gemeinde.verbund ? 'Briefwahlverbund' : ''] : j.kreis && j.kreis.zweitstimmen ? ['leer', 'nur Kreis'] : ['fehler', ''])],
  ['kennzahlen', 'INKAR-Kennzahlen', 'Gemeinde und Kreis', '/api/v1/kennzahlen', (j) => (j.gemeinde && j.gemeinde.mit_werten ? ['ja', ''] : ['ja', 'nur Kreis'])],
  ['wirtschaft', 'Arbeitsmarkt, Insolvenzen', 'Gemeinde und Kreis', '/api/v1/wirtschaft', (j) => ['ja', '']],
];
const teil = (b) => (!b ? ['fehler', 'Block fehlt'] : b.fehler ? ['fehler', b.fehler] : ['ja', '']);

async function holen(pfad, lat, lon) {
  for (let v = 0; v < 2; v++) {
    try {
      const r = await fetch(`${BASIS}${pfad}?lat=${lat}&lon=${lon}${v ? '&_v=' + Date.now() : ''}`, { headers: { 'user-agent': 'opendata-client' }, signal: AbortSignal.timeout(45000) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return { j };
      if (v) return { fehler: (j.error || 'HTTP ' + r.status) };
    } catch (e) { if (v) return { fehler: e.name === 'TimeoutError' ? 'Zeitüberschreitung' : e.message }; }
  }
}

/** Ergebnis mit dem letzten Stand abgleichen: neue Fehler, wo vorher eine Antwort war, übernehmen den alten Eintrag (Feld uebernommen = dessen Stand). */
export function uebernehmen(neu, vorher) {
  const k = (x) => x.land + '|' + x.ort + '|' + x.thema, alt = new Map((vorher.ergebnis || []).map((x) => [k(x), x]));
  return neu.map((x) => { const a = alt.get(k(x)); return x.status === 'fehler' && a && ['ja', 'leer', 'nk'].includes(a.status) ? { ...a, uebernommen: a.uebernommen || vorher.stand, fehler_jetzt: x.text } : x; });
}
/** Von welchem Standort Cloudflare antwortet (und damit die Länderdienste abfragt): { colo, land } aus /cdn-cgi/trace, sonst null. */
export async function messort() {
  try { const t = await (await fetch(BASIS + '/cdn-cgi/trace', { signal: AbortSignal.timeout(15000) })).text(), f = (n) => (t.match(new RegExp('^' + n + '=(.*)$', 'm')) || [])[1] || null; return { colo: f('colo'), land: f('loc') }; } catch (e) { return null; }
}
export async function pruefen() {
  const pfade = [...new Set(THEMEN.map((t) => t[3]))], auftraege = [];
  for (const o of ORTE) for (const p of pfade) auftraege.push([o, p]);
  const antworten = new Map(); let i = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < auftraege.length) { const [o, p] = auftraege[i++]; antworten.set(o[2] + p, await holen(p, o[3], o[4])); } }));
  const ergebnis = [];
  for (const o of ORTE) for (const t of THEMEN) {
    const a = antworten.get(o[2] + t[3]); let s;
    try { s = a.fehler ? ['fehler', a.fehler] : t[4](a.j); } catch (e) { s = ['fehler', 'Antwort unerwartet: ' + e.message]; }
    ergebnis.push({ land: o[1], ort: o[2], thema: t[0], status: s[0], text: String(s[1] || '').slice(0, 300) });
  }
  return ergebnis;
}

// Blickwinkel: wer fragt, was, und welche Themen beantworten das. Schnittstellen nur für eine Stadt (v1/hamburg) zählen nicht mit. Setzung, keine Messung; dient nur der Rangfolge der Lücken.
export const BLICKWINKEL = [
  ['kauf', 'Hauskäufer und Eigentümer', 'Was darf ich hier bauen, was ist der Boden wert, droht Wasser, wie werde ich heizen?',
    ['bodenrichtwert', 'immobilienrichtwert', 'bebauungsplan', 'flurstueck', 'denkmal', 'standort.hochwassergefahr', 'standort.starkregen', 'wasserrecht', 'altlasten', 'waerme', 'laerm.strasse', 'laerm.schiene', 'standort.radon', 'gebaeude']],
  ['miete', 'Mieter und Umziehende', 'Wie laut ist es, was gibt es in der Nähe, wie komme ich weg, wie schnell ist das Netz?',
    ['laerm.strasse', 'laerm.schiene', 'umfeld', 'haltestellen', 'sharing', 'parken', 'breitband', 'unfaelle', 'gesundheit', 'waldbrand', 'baeume', 'gemeinde', 'schulen', 'wohnlage', 'mietenstufe', 'fahrzeiten', 'emissionen', 'krankenhaus', 'luftbild', 'fahrraddiebstahl']],
  ['bau', 'Bauunternehmen', 'Wo gibt es Aufträge, kann ich morgen arbeiten, was steckt im Boden, wie komme ich hin?',
    ['vergabe', 'bauwetter', 'boden', 'grundwasser', 'bohrungen', 'altlasten', 'georisiko', 'anfahrt', 'ort.baustellen', 'zaehlstellen', 'verkehrsmeldungen', 'flurstueck', 'bebauungsplan', 'bauprojekte', 'klima', 'angebote']],
  ['plan', 'Architekten und Planungsbüros', 'Was gilt planungsrechtlich, welche Satzungen, welcher Baugrund, welche Wassergefahr?',
    ['bebauungsplan', 'flurstueck', 'satzungen', 'regionalplan', 'denkmal', 'boden', 'grundwasser', 'georisiko', 'wasserrecht', 'waerme', 'standort.starkregen', 'bohrungen', 'standort.geologie']],
  ['energie', 'Energieberater und Installateure', 'Geht Erdwärme, gibt es ein Wärmenetz, wie alt und wie beheizt sind die Gebäude?',
    ['waerme', 'solar', 'regionalplan', 'gebaeude', 'energie', 'standort.geologie', 'grundwasser', 'wasserrecht', 'boden', 'solarflaeche', 'rechenzentrum', 'wohnbau.fnp']],
  ['presse', 'Redaktionen und Kommunen', 'Wie steht die Gemeinde da, wo wird gebaut und vergeben, wo passieren Unfälle?',
    ['gemeinde', 'kennzahlen', 'wirtschaft', 'unfaelle', 'gitter', 'gebaeude', 'vergabe', 'ort.baustellen', 'schulen', 'wahl', 'radzaehlung', 'angebote', 'mietenstufe', 'fahrzeiten', 'abgeordnete', 'abgeordnete.landtag']],
];
const DA = new Set(['ja', 'leer']);
// Einwohner je Land aus den Kreisdaten des Projekts (Summe der Kreise; Grundlage der Häufigkeitszahlen, Zensus 2022)
export function einwohnerJeLand() {
  const k = JSON.parse(readFileSync(new URL('../../public/data/kreise.json', import.meta.url))), e = {}, kurz = Object.fromEntries(ORTE.map((o) => [o[0], o[1]]));
  for (const x of k) e[kurz[x.ags.slice(0, 2)]] = (e[kurz[x.ags.slice(0, 2)]] || 0) + (x.pop || 0);
  return e;
}
export function blickwinkel(ergebnis, ew = einwohnerJeLand()) {
  const laender = [...new Set(ORTE.map((o) => o[1]))], alle = laender.reduce((a, l) => a + (ew[l] || 0), 0);
  const quote = (ids, land) => { const e = ergebnis.filter((x) => ids.includes(x.thema) && x.land === land); return e.length ? e.filter((x) => DA.has(x.status)).length / e.length : 0; };
  const anteil = (ids, land) => Math.round(100 * (land ? quote(ids, land) : laender.reduce((a, l) => a + quote(ids, l) * (ew[l] || 0), 0) / alle));
  const tab = ['| Blickwinkel | Kernfrage | ' + laender.join(' | ') + ' | gesamt, nach Einwohnern |', '|---|---|' + laender.map(() => '--:').join('|') + '|--:|'];
  for (const [, name, frage, ids] of BLICKWINKEL) tab.push(`| ${name} | ${frage} | ${laender.map((l) => anteil(ids, l) + ' %').join(' | ')} | **${anteil(ids)} %** |`);
  // Wert einer Lücke: Zahl der Blickwinkel, die das Thema brauchen, mal Einwohner (Mio.) der Länder ohne Daten; fehlt es an einem
  // der zwei Orte eines Landes, zählt das Land halb
  const mio = (n) => (n / 1e6).toFixed(1).replace('.', ',');
  const luecken = THEMEN.map((t) => {
    const e = ergebnis.filter((x) => x.thema === t[0]), ohne = e.filter((x) => x.status === 'fehlt' || x.status === 'nk');
    const wer = BLICKWINKEL.filter((b) => b[3].includes(t[0])).map((b) => b[1]);
    const lae = [...new Set(ohne.map((x) => x.land))], betroffen = lae.reduce((a, l) => a + (ew[l] || 0) * (ohne.filter((x) => x.land === l).length / e.filter((x) => x.land === l).length), 0);
    return { name: t[1], ohne: ohne.length, orte: e.length, laender: lae.map((l) => (ohne.filter((x) => x.land === l).length < e.filter((x) => x.land === l).length ? l + ' (teils)' : l)), wer, betroffen, wert: (wer.length * betroffen) / 1e6 };
  }).filter((l) => l.wert > 0).sort((a, b) => b.wert - a.wert);
  const rang = ['| Rang | Thema | Orte ohne Daten | Länder ohne Daten | Einwohner ohne Daten (Mio.) | gebraucht von | Wert |', '|--:|---|--:|---|--:|---|--:|'];
  luecken.forEach((l, i) => rang.push(`| ${i + 1} | ${l.name} | ${l.ohne} von ${l.orte} | ${l.laender.join(', ')} | ${mio(l.betroffen)} | ${l.wer.join(', ')} | ${Math.round(l.wert)} |`));
  return tab.join('\n') + '\n\nProzent = Anteil der Themen des Blickwinkels, zu denen an den zwei geprüften Orten des Landes Daten vorliegen (✓ oder ○); „gesamt“ gewichtet die Länder nach Einwohnern.\n\nWert = Zahl der Blickwinkel, die das Thema brauchen, mal Einwohner (Mio.) der Länder ohne Daten. Fehlt das Thema nur an einem der zwei Orte eines Landes (meist: nur eine Stadt hat einen Dienst), zählt das Land halb. Die Blickwinkel und ihre Themen sind eine Setzung (siehe `BLICKWINKEL` im Skript).\n\n' + rang.join('\n');
}

const ZEICHEN = { ja: '✓', leer: '○', nk: 'NK', fehlt: '–', fehler: '✗' };
export function tabelle(ergebnis) {
  const laender = [...new Set(ORTE.map((o) => o[1]))], z = [];
  z.push('| Thema | ' + laender.join(' | ') + ' | Länder mit Daten |', '|---|' + laender.map(() => ':-:').join('|') + '|:-:|');
  let gruppe = '';
  for (const t of THEMEN) {
    if (t[2] !== gruppe) { gruppe = t[2]; z.push(`| **${gruppe}** |` + laender.map(() => ' ').join('|') + '| |'); }
    let n = 0;
    const zellen = laender.map((l) => {
      const e = ergebnis.filter((x) => x.land === l && x.thema === t[0]), s = e.map((x) => x.status);
      const da = s.filter((x) => x === 'ja' || x === 'leer').length;
      if (da === e.length) n++; else if (da) n += 0.5;
      return s.every((x) => x === s[0]) ? ZEICHEN[s[0]] : s.map((x) => ZEICHEN[x]).join('/');
    });
    z.push(`| ${t[1]} | ${zellen.join(' | ')} | ${String(n).replace('.', ',')} |`);
  }
  return z.join('\n');
}

export function einzeln(ergebnis) {
  const z = ['| Land | Ort | Thema | Stand | Grund laut Schnittstelle |', '|---|---|---|---|---|'], name = Object.fromEntries(THEMEN.map((t) => [t[0], t[1]]));
  for (const x of ergebnis) if (x.status !== 'ja' && x.status !== 'leer') z.push(`| ${x.land} | ${x.ort} | ${name[x.thema]} | ${ZEICHEN[x.status]} | ${x.text.replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 160)} |`);
  return z.join('\n');
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const datei = new URL('../../public/data/abdeckung.json', import.meta.url), alt = AUS_DATEI && JSON.parse(readFileSync(datei));
  const t0 = Date.now(), roh = alt ? alt.ergebnis : await pruefen(), stand = alt ? alt.stand : new Date().toISOString().slice(0, 10);
  // Schutz vor Scheinausfällen (28. Dezember 2026): Die Prüfung läuft auf Rechnern von GitHub in den USA; Cloudflare fragt die Länder dann von dort ab, und
  // mehrere Länder sperren seit 24. Dezember 2026 Zugriffe aus dem Ausland. Ein „fehler“, wo der letzte Stand „ja“, „leer“ oder „nk“ war, übernimmt deshalb
  // den letzten Stand und merkt in `uebernommen`, von wann er ist. Erst wenn der Wächter aus Deutschland denselben Ausfall sieht, ist es einer.
  const vorher = alt ? null : (() => { try { return JSON.parse(readFileSync(datei)); } catch (x) { return null; } })();
  const e = vorher ? uebernehmen(roh, vorher) : roh, ort = alt ? (alt.messort || null) : await messort();
  // Blickwinkel und Einwohner stehen mit in der Datei, damit die Seite datenlage.html die Werte selbst rechnen kann
  writeFileSync(datei, JSON.stringify({ stand, basis: alt ? alt.basis : BASIS, messort: ort, orte: ORTE.map(([ags, land, ort, lat, lon]) => ({ land, ort, lat, lon })), themen: THEMEN.map((t) => ({ id: t[0], name: t[1], gruppe: t[2], pfad: t[3] })),
    blickwinkel: BLICKWINKEL.map(([id, name, frage, themen]) => ({ id, name, frage, themen })), einwohner: einwohnerJeLand(), ergebnis: e }, null, 0));
  writeFileSync(new URL('../../docs/analyse/abdeckung-tabelle.md', import.meta.url), `<!-- erzeugt von tools/pruefung/abdeckung.mjs am ${stand}; nicht von Hand ändern -->\n` + '## Land und Thema\n\n' + tabelle(e) + '\n\n## Blickwinkel und Lücken\n\n' + blickwinkel(e) + '\n\n## Fehlt und Fehler im Einzelnen\n\n' + einzeln(e) + '\n');
  const ue = e.filter((x) => x.uebernommen); if (ue.length) console.log(ue.length, 'Einträge vom letzten Stand übernommen (jetzt Fehler); Messort', JSON.stringify(ort));
  const f = e.filter((x) => x.status === 'fehler');
  console.log(e.length, 'Prüfungen in', Math.round((Date.now() - t0) / 1000), 's;', f.length, 'Fehler'); for (const x of f) console.log('  ✗', x.land, x.ort, x.thema, x.text);
  if (f.length) process.exitCode = 1;
}
