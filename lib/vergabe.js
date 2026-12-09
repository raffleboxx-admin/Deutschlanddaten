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
  ausbau: { name: 'Ausbau', cpv: ['4532', '4534', '4541', '4542', '4543', '4544', '4545'], wort: /trockenbau|estrich|fliesen|maler|putz|bodenbelag|parkett|tischler|schreiner|fenster|türen|metallbau|schlosser|fassade|wdvs|dämm|aufzug|naturstein/i },
};
export const GEWERK_SONST = 'sonstiges';
const ALLGEMEIN = /^(45000|45200|45300|45400|45100|45210000|45500)/;
export function gewerk(x) {
  const c = x.cpv || '';
  if (c && !ALLGEMEIN.test(c)) { let best = null, len = 0; for (const [k, g] of Object.entries(GEWERKE)) for (const p of g.cpv) if (c.startsWith(p) && p.length > len) { best = k; len = p.length; } if (best) return best; }
  for (const k of ['gleis', 'elektro', 'hls', 'dach', 'ausbau', 'erdbau', 'tiefbau', 'rohbau']) if (GEWERKE[k].wort.test(x.titel || '')) return k;
  return GEWERK_SONST;
}
const LINK = 'https://oeffentlichevergabe.de/ui/de/search/details?noticeId=';

export function vergabeImUmkreis(d, lon, lat, umkreis = UMKREIS_STANDARD_KM, hoechstens = 40, jetzt = new Date(), nurGewerk = null) {
  const rad = Math.PI / 180, ky = 111.195, kx = ky * Math.cos(lat * rad), lokal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' }).format(jetzt).replace(' ', 'T');
  const vor = (n) => new Date(jetzt.getTime() - n * 864e5).toISOString().slice(0, 10);
  const lage = (x) => { const p = x.nuts && d.kreise[x.nuts]; return p ? { km: Math.hypot((p[0] - lon) * kx, (p[1] - lat) * ky), kreis: p[2] } : null; };
  const offen = (x) => (x.frist ? (x.frist.length > 10 ? x.frist : x.frist + 'T23:59') >= lokal : x.tag >= vor(OHNE_FRIST_TAGE));
  const kopf = (x, l) => ({ titel: x.titel, auftraggeber: x.auftraggeber, kreis: l.kreis, ort: x.ort || undefined, entfernung_km: Math.round(l.km), veroeffentlicht: x.tag, cpv: x.cpv || undefined, gewerk: gewerk(x), link: LINK + x.id });
  const aus = [], zu = [], vorab = [], jeGewerk = Object.fromEntries([...Object.keys(GEWERKE), GEWERK_SONST].map((k) => [k, 0])), passt = (x) => !nurGewerk || nurGewerk.includes(gewerk(x)); let ausAlle = 0, ohneLage = 0;
  for (const x of d.ausschreibungen) {
    if (!offen(x)) continue; ausAlle++;
    const l = lage(x); if (!l) { ohneLage++; continue; } if (l.km > umkreis) continue;
    jeGewerk[gewerk(x)]++; if (!passt(x)) continue;
    aus.push({ ...kopf(x, l), frist: x.frist || null, wert_geschaetzt_eur: x.wert_geschaetzt || undefined, verfahren: x.verfahren || undefined, lose: x.lose || undefined, unterlagen: x.unterlagen || undefined });
  }
  for (const x of d.zuschlaege) {
    const l = lage(x); if (!l || l.km > umkreis || !passt(x)) continue;
    zu.push({ ...kopf(x, l), auftragnehmer: x.auftragnehmer, wert_eur: x.wert || undefined, zuschlag_am: x.datum || undefined });
  }
  for (const x of d.vorinformationen || []) {
    const l = lage(x); if (!l || l.km > umkreis || !passt(x)) continue;
    vorab.push({ ...kopf(x, l), wert_geschaetzt_eur: x.wert_geschaetzt || undefined });
  }
  // Marktübersicht: wer im Umkreis Zuschläge bekommen und wer ausgeschrieben oder vergeben hat
  const zaehl = (m, k, wert) => { if (!k) return; const e = m.get(k) || { name: k, anzahl: 0, summe_wert_eur: 0 }; e.anzahl++; e.summe_wert_eur += wert || 0; m.set(k, e); };
  const firmen = new Map(), geber = new Map();
  for (const z of zu) { z.auftragnehmer.forEach((f) => zaehl(firmen, f, z.auftragnehmer.length === 1 ? z.wert_eur : 0)); zaehl(geber, z.auftraggeber, 0); }
  for (const a of aus) zaehl(geber, a.auftraggeber, 0);
  const top = (m, mitWert) => [...m.values()].sort((a, b) => b.anzahl - a.anzahl || b.summe_wert_eur - a.summe_wert_eur || a.name.localeCompare(b.name)).slice(0, 8).map((e) => (mitWert ? { name: e.name, zuschlaege: e.anzahl, summe_wert_eur: e.summe_wert_eur || undefined } : { name: e.name, bekanntmachungen: e.anzahl }));
  aus.sort((a, b) => (a.frist || '9') < (b.frist || '9') ? -1 : (a.frist || '9') > (b.frist || '9') ? 1 : a.entfernung_km - b.entfernung_km);
  zu.sort((a, b) => (a.veroeffentlicht < b.veroeffentlicht ? 1 : a.veroeffentlicht > b.veroeffentlicht ? -1 : a.entfernung_km - b.entfernung_km));
  const mitWert = zu.filter((z) => z.wert_eur);
  return { gewerk: nurGewerk, gewerke: Object.fromEntries(Object.entries(jeGewerk).map(([k, n]) => [k, { name: k === GEWERK_SONST ? 'Sonstige und ohne Zuordnung' : GEWERKE[k].name, offen: n }])), gilt_fuer: `Kreise, deren Mittelpunkt höchstens ${umkreis} km entfernt ist`, umkreis_km: umkreis,
    ausschreibungen: { anzahl: aus.length, neu_seit_7_tagen: aus.filter((a) => a.veroeffentlicht >= vor(7)).length, mit_frist: aus.filter((a) => a.frist).length, liste: aus.slice(0, hoechstens) },
    zuschlaege: { anzahl: zu.length, zeitraum_tage: d.tage.length, mit_wert: mitWert.length, summe_wert_eur: mitWert.reduce((s, z) => s + z.wert_eur, 0), liste: zu.slice(0, hoechstens) },
    vorinformationen: { anzahl: vorab.length, liste: vorab.slice(0, 15) },
    markt: { auftragnehmer: top(firmen, true), auftraggeber: top(geber, false), hinweis: 'Gezählt werden nur die gemeldeten Zuschläge und Ausschreibungen im Zeitraum der Daten; die Summe nennt nur Aufträge mit einem einzigen Auftragnehmer und gemeldetem Wert. Keine Aussage über Marktanteile.' },
    gewerk_hinweis: 'Zuordnung nach CPV-Code der Bekanntmachung, bei allgemeinem Code nach Stichwort im Titel; grobe Hilfe, keine amtliche Einteilung.',
    bundesweit: { ausschreibungen_offen: ausAlle, ohne_kreisangabe: ohneLage, zuschlaege: d.zuschlaege.length },
    offen_heisst: `Angebotsfrist noch nicht abgelaufen; ohne Fristangabe: in den letzten ${OHNE_FRIST_TAGE} Tagen veröffentlicht`,
    hinweis: d.hinweis, quelle: d.quelle, quelle_url: d.quelle_url, stand: d.stand, lizenz: d.lizenz };
}
