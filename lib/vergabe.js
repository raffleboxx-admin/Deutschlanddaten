// Öffentliche Bauaufträge im Umkreis: Auswahl aus public/data/vergabe.json (Bekanntmachungsservice des Bundes, CC0). Aufbau siehe tools/vergabe/build.py.
export const UMKREIS_STANDARD_KM = 50, UMKREIS_MIN_KM = 10, UMKREIS_MAX_KM = 200, OHNE_FRIST_TAGE = 21;
// Gewerke: grobe Gruppen nach CPV-Code (Anfang des Codes); bei allgemeinem Code (45000000 und Ähnliche) entscheidet ein Stichwort im Titel.
export const GEWERKE = {
  rohbau: { name: 'Rohbau und Hochbau', cpv: ['4521', '45223', '45262'], wort: /rohbau|beton|maurer|mauerwerk|stahlbau|gerüst|hochbau|generalunternehmer|baumeister/i },
  tiefbau: { name: 'Tiefbau, Straße, Kanal', cpv: ['4523', '4524', '4522'], wort: /tiefbau|straßenbau|strassenbau|kanal|asphalt|pflaster|leitungsbau|brücke|verkehrssicherung|wegebau/i },
  erdbau: { name: 'Abbruch, Erdbau, Außenanlagen', cpv: ['4511', '4512'], wort: /abbruch|rückbau|erdarbeit|erdbau|baugrube|außenanlage|aussenanlage|freianlage|landschaftsbau|schadstoff/i },
  gleis: { name: 'Gleisbau', cpv: ['45234'], wort: /gleis|weiche|oberbau|estw|kabeltiefbau/i },
  dach: { name: 'Dach, Zimmerer, Holzbau', cpv: ['45261'], wort: /dach|zimmer|holzbau|klempner|spengler/i },
  elektro: { name: 'Elektro', cpv: ['4531'], wort: /elektro|starkstrom|schwachstrom|\belt\b|blitzschutz|brandmelde|photovoltaik|pv-anlage|beleuchtung|fernmelde/i },
  hls: { name: 'Heizung, Lüftung, Sanitär', cpv: ['4533'], wort: /heizung|lüftung|sanitär|\bhls\b|kälte|klima|wärmeversorgung|raumluft|rlt/i },
  planung: { name: 'Planung und Bauüberwachung', cpv: [], wort: /^$/ },
  ausbau: { name: 'Ausbau', cpv: ['4532', '4534', '4541', '4542', '4543', '4544', '4545'], wort: /trockenbau|estrich|fliesen|maler|putz|bodenbelag|parkett|tischler|schreiner|fenster|türen|metallbau|schlosser|fassade|wdvs|dämm|aufzug|naturstein/i },
};
export const GEWERK_SONST = 'sonstiges';
const ALLGEMEIN = /^(45000|45200|45300|45400|45100|45210000|45500)/;
export const LAENDER = { 1: 'Baden-Württemberg', 2: 'Bayern', 3: 'Berlin', 4: 'Brandenburg', 5: 'Bremen', 6: 'Hamburg', 7: 'Hessen', 8: 'Mecklenburg-Vorpommern', 9: 'Niedersachsen', A: 'Nordrhein-Westfalen', B: 'Rheinland-Pfalz', C: 'Saarland', D: 'Sachsen', E: 'Sachsen-Anhalt', F: 'Schleswig-Holstein', G: 'Thüringen' };
const SCHWELLE = { eu: 'EU-weit (oberhalb der Schwellenwerte)', national: 'national (unterhalb der Schwellenwerte)' };
export function gewerk(x) {
  if (x.art === 'planung') return 'planung';
  const c = x.cpv || '';
  if (c && !ALLGEMEIN.test(c)) { let best = null, len = 0; for (const [k, g] of Object.entries(GEWERKE)) for (const p of g.cpv) if (c.startsWith(p) && p.length > len) { best = k; len = p.length; } if (best) return best; }
  for (const k of ['gleis', 'elektro', 'hls', 'dach', 'ausbau', 'erdbau', 'tiefbau', 'rohbau']) if (GEWERKE[k].wort.test(x.titel || '')) return k;
  return GEWERK_SONST;
}
// Vorabinformation nach § 20 Abs. 4 VOB/A: Der Auftraggeber kündigt an, ausgewählte Unternehmen zur Angebotsabgabe aufzufordern
export const BEABSICHTIGT = 'Beabsichtigte Beschränkte Ausschreibung';
const LINK = 'https://oeffentlichevergabe.de/ui/de/search/details?noticeId=';
// Vergabeplattformen in NRW (tools/vergabe/nrw.py): Nennt eine Bekanntmachung keine eigene Adresse, führt der Verweis zur Startseite der Plattform
export const PLATTFORM_SEITE = { 'vergabe.NRW': 'https://www.evergabe.nrw.de/', 'Vergabeplattform Metropole Ruhr': 'https://www.vergabe.metropoleruhr.de/', 'Vergabemarktplatz Rheinland': 'https://www.vmp-rheinland.de/', 'Vergabeplattform des BLB NRW': 'https://evergabe.blb.nrw.de/', 'Vergabemarktplatz Westfalen': 'https://www.vergabe-westfalen.de/', 'Vergabeplattform Wirtschaftsregion Aachen': 'https://www.vergaben-wirtschaftsregion-aachen.de/' };
const verweis = (x) => (x.herkunft === 'nrw' ? { link: x.link || PLATTFORM_SEITE[x.plattform] || 'https://www.vergabe.nrw.de/', link_fuehrt_zu: x.link ? 'Bekanntmachung' : 'Startseite der Vergabeplattform; dort nach dem Titel suchen', quelle: x.plattform + ' (vergabe.NRW)', vergaberegel: x.vergaberegel || undefined } : { link: LINK + x.id });

/** Lage einer Bekanntmachung: Mittelpunkt des Postleitzahlgebiets, wenn sie eine Postleitzahl nennt, sonst Punkt des Kreises; null ohne beides. */
export function lageVon(d, x) { const o = x.plz && (d.orte || {})[x.plz], p = o || (x.nuts && (d.kreise || {})[x.nuts]); return p ? { kreis: o ? o[3] : p[2], lon: p[0], lat: p[1], genau: o ? 'Postleitzahl' : 'Kreis', plz: o ? x.plz : undefined } : null; }
// Stichwortsuche: höchstens fünf Wörter ab zwei Zeichen, alle müssen in Titel, Auftraggeber oder Ort vorkommen
export function suchwoerter(q) { return String(q || '').toLocaleLowerCase('de').slice(0, 80).split(/[\s,;]+/).filter((w) => w.length >= 2).slice(0, 5); }
export function vergabeImUmkreis(d, lon, lat, umkreis = UMKREIS_STANDARD_KM, hoechstens = 40, jetzt = new Date(), nurGewerk = null, suche = null) {
  const woerter = suchwoerter(suche), trifft = (x) => { if (!woerter.length) return true; const t = ((x.titel || '') + ' ' + (x.auftraggeber || '') + ' ' + (x.ort || '')).toLocaleLowerCase('de'); return woerter.every((w) => t.includes(w)); };
  const rad = Math.PI / 180, ky = 111.195, kx = ky * Math.cos(lat * rad), lokal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' }).format(jetzt).replace(' ', 'T');
  const vor = (n) => new Date(jetzt.getTime() - n * 864e5).toISOString().slice(0, 10);
  // Lage: aus der Datenbank vorberechnet (_lage), sonst aus Postleitzahl oder Kreis (lageVon)
  const lage = (x) => { const p = x._lage !== undefined ? x._lage : lageVon(d, x); return p ? { ...p, km: Math.hypot((p.lon - lon) * kx, (p.lat - lat) * ky) } : null; };
  const offen = (x) => (x.frist ? (x.frist.length > 10 ? x.frist : x.frist + 'T23:59') >= lokal : x.tag >= vor(OHNE_FRIST_TAGE));
  const kopf = (x, l) => ({ titel: x.titel, auftraggeber: x.auftraggeber, kreis: l.kreis, ort: x.ort || undefined, plz: l.plz, lage_genau_auf: l.genau, entfernung_km: Math.round(l.km), veroeffentlicht: x.tag, cpv: x.cpv || undefined, gewerk: gewerk(x), verfahrensart: SCHWELLE[x.schwelle] || undefined, ...verweis(x), lon: l.lon, lat: l.lat });
  const aus = [], zu = [], vorab = [], jeGewerk = Object.fromEntries([...Object.keys(GEWERKE), GEWERK_SONST].map((k) => [k, 0])), passt = (x) => (nurGewerk ? nurGewerk.includes(gewerk(x)) : x.art !== 'planung'); let ausAlle = 0, ohneLage = 0;
  const abd = { eu: 0, national: 0, ohne_angabe: 0 }, jeLand = {};
  for (const x of d.ausschreibungen) {
    if (!offen(x)) continue; ausAlle++;
    const sw = x.schwelle || 'ohne_angabe'; abd[sw]++;
    const ld = LAENDER[x.land || (x.nuts ? x.nuts[2] : '')]; if (ld) { const e = jeLand[ld] || (jeLand[ld] = { offen: 0, eu: 0, national: 0, ohne_angabe: 0 }); e.offen++; e[sw]++; }
    const l = lage(x); if (!l) { ohneLage++; continue; } if (l.km > umkreis || !trifft(x)) continue;
    jeGewerk[gewerk(x)]++; if (!passt(x)) continue;
    aus.push({ ...kopf(x, l), frist: x.frist || null, wert_geschaetzt_eur: x.wert_geschaetzt || undefined, verfahren: x.verfahren || undefined, beabsichtigt: x.verfahren === BEABSICHTIGT || undefined, lose: x.lose || undefined, unterlagen: x.unterlagen || undefined });
  }
  for (const x of d.zuschlaege) {
    const l = lage(x); if (!l || l.km > umkreis || !passt(x) || !trifft(x)) continue;
    zu.push({ ...kopf(x, l), auftragnehmer: x.auftragnehmer || [], wert_eur: x.wert || undefined, zuschlag_am: x.datum || undefined });
  }
  for (const x of d.vorinformationen || []) {
    const l = lage(x); if (!l || l.km > umkreis || !passt(x) || !trifft(x)) continue;
    vorab.push({ ...kopf(x, l), wert_geschaetzt_eur: x.wert_geschaetzt || undefined });
  }
  // Marktübersicht: wer im Umkreis Zuschläge bekommen und wer ausgeschrieben oder vergeben hat
  const zaehl = (m, k, wert) => { if (!k) return; const e = m.get(k) || { name: k, anzahl: 0, summe_wert_eur: 0 }; e.anzahl++; e.summe_wert_eur += wert || 0; m.set(k, e); };
  const firmen = new Map(), geber = new Map();
  for (const z of zu) { z.auftragnehmer.forEach((f) => zaehl(firmen, f, z.auftragnehmer.length === 1 ? z.wert_eur : 0)); zaehl(geber, z.auftraggeber, 0); }
  for (const a of aus) zaehl(geber, a.auftraggeber, 0);
  const top = (m, mitWert) => [...m.values()].sort((a, b) => b.anzahl - a.anzahl || b.summe_wert_eur - a.summe_wert_eur || a.name.localeCompare(b.name)).slice(0, 8).map((e) => (mitWert ? { name: e.name, zuschlaege: e.anzahl, summe_wert_eur: e.summe_wert_eur || undefined } : { name: e.name, bekanntmachungen: e.anzahl }));
  const nachLink = (a, b) => (a.link < b.link ? -1 : a.link > b.link ? 1 : 0); // eindeutig, gleich ob aus Datei oder Datenbank
  aus.sort((a, b) => (a.frist || '9') < (b.frist || '9') ? -1 : (a.frist || '9') > (b.frist || '9') ? 1 : a.entfernung_km - b.entfernung_km || nachLink(a, b));
  zu.sort((a, b) => (a.veroeffentlicht < b.veroeffentlicht ? 1 : a.veroeffentlicht > b.veroeffentlicht ? -1 : a.entfernung_km - b.entfernung_km || nachLink(a, b)));
  const mitWert = zu.filter((z) => z.wert_eur);
  // Aus der Datenbank kommen nur die Zeilen im Umkreis; die bundesweiten Zählungen rechnet der Import vor (tools/vergabe/d1.mjs)
  const st = d.statistik; if (st) { ausAlle = st.offen_bundesweit; ohneLage = st.ohne_kreisangabe; abd.eu = st.eu_weit; abd.national = st.national; abd.ohne_angabe = st.ohne_angabe; for (const k of Object.keys(jeLand)) delete jeLand[k]; Object.assign(jeLand, st.je_land); }
  const zeitraum = { von: d.zuschlaege_seit || d.tage[0], bis: d.tage[d.tage.length - 1] };
  return { gewerk: nurGewerk, suche: woerter.length ? woerter : null, gewerke: Object.fromEntries(Object.entries(jeGewerk).map(([k, n]) => [k, { name: k === GEWERK_SONST ? 'Sonstige und ohne Zuordnung' : GEWERKE[k].name, offen: n }])), gilt_fuer: `Erfüllungsorte im Umkreis von ${umkreis} km; gemessen zum Mittelpunkt des Postleitzahlgebiets, ohne Postleitzahl zum Punkt des Kreises`, umkreis_km: umkreis,
    ausschreibungen: { anzahl: aus.length, neu_seit_7_tagen: aus.filter((a) => a.veroeffentlicht >= vor(7)).length, mit_frist: aus.filter((a) => a.frist).length, liste: aus.slice(0, hoechstens) },
    zuschlaege: { anzahl: zu.length, zeitraum_tage: d.zeitraum_tage ?? d.tage.length, zeitraum, mit_wert: mitWert.length, summe_wert_eur: mitWert.reduce((s, z) => s + z.wert_eur, 0), liste: zu.slice(0, hoechstens) },
    vorinformationen: { anzahl: vorab.length, liste: vorab.slice(0, 15) },
    markt: { auftragnehmer: top(firmen, true), auftraggeber: top(geber, false), hinweis: 'Gezählt werden nur die gemeldeten Zuschläge und Ausschreibungen im Zeitraum der Daten; die Summe nennt nur Aufträge mit einem einzigen Auftragnehmer und gemeldetem Wert. Keine Aussage über Marktanteile.' },
    gewerk_hinweis: 'Zuordnung nach CPV-Code der Bekanntmachung, bei allgemeinem Code nach Stichwort im Titel; grobe Hilfe, keine amtliche Einteilung. Planungsleistungen (CPV 71, Architektur- und Ingenieurbüros) erscheinen nur mit gewerk=planung.',
    bundesweit: { ausschreibungen_offen: ausAlle, ohne_kreisangabe: ohneLage, zuschlaege: st ? st.zuschlaege : d.zuschlaege.length },
    abdeckung: { offen_bundesweit: ausAlle, eu_weit: abd.eu, national: abd.national, ohne_angabe: abd.ohne_angabe, je_land: Object.fromEntries(Object.entries(jeLand).sort((a, b) => a[0].localeCompare(b[0]))),
      hinweis: 'Gezählt sind alle offenen Bekanntmachungen über Bau- und Planungsleistungen in den Daten. EU-weite Verfahren müssen gemeldet werden und sind vollständig zu erwarten. Nationale Verfahren unterhalb der Schwellenwerte kommen nur von Vergabeplattformen, die an den Bekanntmachungsservice melden; wie viele fehlen, ist nicht bekannt. Für Nordrhein-Westfalen kommen die nationalen Verfahren zusätzlich unmittelbar aus den offenen Daten der Vergabeplattformen des Landes (siehe quellen_zusatz). Ohne Angabe heißt: Die Bekanntmachung nennt keine Rechtsgrundlage; das sind fast immer nationale Verfahren im Kurzformat. Unterschiede zwischen den Ländern zeigen deshalb auch, wie viel gemeldet wird, nicht nur, wie viel gebaut wird.' },
    offen_heisst: `Angebotsfrist noch nicht abgelaufen; ohne Fristangabe: in den letzten ${OHNE_FRIST_TAGE} Tagen veröffentlicht`,
    hinweis: d.hinweis, quelle: d.quelle, quelle_url: d.quelle_url, stand: d.stand, lizenz: d.lizenz, quellen_zusatz: d.quellen_zusatz || undefined, speicher: d.speicher || 'datei' };
}
