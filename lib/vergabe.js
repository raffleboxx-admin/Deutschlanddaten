// Öffentliche Bauaufträge im Umkreis: Auswahl aus public/data/vergabe.json (Bekanntmachungsservice des Bundes, CC0). Aufbau siehe tools/vergabe/build.py.
export const UMKREIS_STANDARD_KM = 50, UMKREIS_MIN_KM = 10, UMKREIS_MAX_KM = 200, OHNE_FRIST_TAGE = 21;
const LINK = 'https://oeffentlichevergabe.de/ui/de/search/details?noticeId=';

export function vergabeImUmkreis(d, lon, lat, umkreis = UMKREIS_STANDARD_KM, hoechstens = 40, jetzt = new Date()) {
  const rad = Math.PI / 180, ky = 111.195, kx = ky * Math.cos(lat * rad), lokal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' }).format(jetzt).replace(' ', 'T');
  const vor = (n) => new Date(jetzt.getTime() - n * 864e5).toISOString().slice(0, 10);
  const lage = (x) => { const p = x.nuts && d.kreise[x.nuts]; return p ? { km: Math.hypot((p[0] - lon) * kx, (p[1] - lat) * ky), kreis: p[2] } : null; };
  const offen = (x) => (x.frist ? (x.frist.length > 10 ? x.frist : x.frist + 'T23:59') >= lokal : x.tag >= vor(OHNE_FRIST_TAGE));
  const kopf = (x, l) => ({ titel: x.titel, auftraggeber: x.auftraggeber, kreis: l.kreis, ort: x.ort || undefined, entfernung_km: Math.round(l.km), veroeffentlicht: x.tag, cpv: x.cpv || undefined, link: LINK + x.id });
  const aus = [], zu = []; let ausAlle = 0, ohneLage = 0;
  for (const x of d.ausschreibungen) {
    if (!offen(x)) continue; ausAlle++;
    const l = lage(x); if (!l) { ohneLage++; continue; } if (l.km > umkreis) continue;
    aus.push({ ...kopf(x, l), frist: x.frist || null, wert_geschaetzt_eur: x.wert_geschaetzt || undefined, verfahren: x.verfahren || undefined, lose: x.lose || undefined, unterlagen: x.unterlagen || undefined });
  }
  for (const x of d.zuschlaege) {
    const l = lage(x); if (!l || l.km > umkreis) continue;
    zu.push({ ...kopf(x, l), auftragnehmer: x.auftragnehmer, wert_eur: x.wert || undefined, zuschlag_am: x.datum || undefined });
  }
  aus.sort((a, b) => (a.frist || '9') < (b.frist || '9') ? -1 : (a.frist || '9') > (b.frist || '9') ? 1 : a.entfernung_km - b.entfernung_km);
  zu.sort((a, b) => (a.veroeffentlicht < b.veroeffentlicht ? 1 : a.veroeffentlicht > b.veroeffentlicht ? -1 : a.entfernung_km - b.entfernung_km));
  const mitWert = zu.filter((z) => z.wert_eur);
  return { gilt_fuer: `Kreise, deren Mittelpunkt höchstens ${umkreis} km entfernt ist`, umkreis_km: umkreis,
    ausschreibungen: { anzahl: aus.length, neu_seit_7_tagen: aus.filter((a) => a.veroeffentlicht >= vor(7)).length, mit_frist: aus.filter((a) => a.frist).length, liste: aus.slice(0, hoechstens) },
    zuschlaege: { anzahl: zu.length, zeitraum_tage: d.tage.length, mit_wert: mitWert.length, summe_wert_eur: mitWert.reduce((s, z) => s + z.wert_eur, 0), liste: zu.slice(0, hoechstens) },
    bundesweit: { ausschreibungen_offen: ausAlle, ohne_kreisangabe: ohneLage, zuschlaege: d.zuschlaege.length },
    offen_heisst: `Angebotsfrist noch nicht abgelaufen; ohne Fristangabe: in den letzten ${OHNE_FRIST_TAGE} Tagen veröffentlicht`,
    hinweis: d.hinweis, quelle: d.quelle, quelle_url: d.quelle_url, stand: d.stand, lizenz: d.lizenz };
}
