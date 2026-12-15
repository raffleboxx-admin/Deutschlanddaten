// GET /api/v1/ort?lat=50.94&lon=6.96  ->  Ortsauskunft: alles, was an dieser Koordinate gilt, in einer Antwort.
// Bündelt die anderen Schnittstellen. Jeder Block trägt Quelle, Stand und Lizenz; fällt ein Dienst aus, steht dort "fehler" statt eines Werts.
// Bewusst keine Gesamtnote und keine Aussage über Bewohner: nur Sachangaben zum Ort.
import { json, coords, asset, kreisAt, profile } from '../../../lib/core.js';
import { zelleAusAssets, zelle100AusAssets } from '../../../lib/gitter.js';
import { gemeindeAusAssets } from '../../../lib/gemeinde.js';
import { wirtschaftNachKreis } from '../../../lib/wirtschaft.js';
import { ladenAusAssets } from '../../../lib/laden.js';
import { bahnAusAssets } from '../../../lib/bahn.js';
import { breitbandAusAssets, mobilfunkAusAssets } from '../../../lib/breitband.js';
import * as wetter from '../live/wetter.js';
import * as warnungen from '../live/warnungen.js';
import * as radar from '../live/radar.js';
import * as luft from '../live/luft.js';
import * as gesundheit from '../live/gesundheit.js';
import * as waldbrand from '../live/waldbrand.js';
import * as hochwasser from '../live/hochwasser.js';
import * as baustellen from '../live/baustellen.js';
import { unfaelleAusAssets } from '../../../lib/unfaelle.js';
import { haltestellenAusAssets } from '../../../lib/haltestellen.js';
import { gueteklasseAm } from '../../../lib/oevguete.js';
import { umfeldAusAssets } from '../../../lib/umfeld.js';
import { vergleichAm } from '../../../lib/vergleich.js';

const km = (lat1, lon1, lat2, lon2) => { const r = Math.PI / 180, x = (lon2 - lon1) * r * Math.cos(((lat1 + lat2) / 2) * r), y = (lat2 - lat1) * r; return Math.round(Math.sqrt(x * x + y * y) * 6371 * 10) / 10; };
const naechste = (liste, c) => liste.map((s) => ({ ...s, entfernung_km: km(c.lat, c.lon, s.lat, s.lon) })).sort((a, b) => a.entfernung_km - b.entfernung_km)[0];

// Abstand in km vom Punkt c zur Linie (Liste von [lon, lat]), über die Strecken zwischen den Stützpunkten gerechnet
function abstandLinie(c, linie) {
  const r = Math.PI / 180, kx = 6371 * r * Math.cos(c.lat * r), ky = 6371 * r; let best = Infinity;
  for (let i = 0; i < linie.length; i++) {
    const ax = (linie[i][0] - c.lon) * kx, ay = (linie[i][1] - c.lat) * ky, b = linie[i + 1] || linie[i], bx = (b[0] - c.lon) * kx, by = (b[1] - c.lat) * ky;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return Math.round(best * 10) / 10;
}
const STAEDTE_MIT_BAUSTELLEN = { 13003: 'HRO', '09162': 'MUC', '09161': 'IN', '05334002': 'AC', '05913': 'DO', '05515': 'MS', '05315': 'K', '06412': 'F' }; // Städte mit eigenem offenem Dienst, Schlüssel ist der Kreis oder, bei kreisangehörigen Städten, die Gemeinde
const LAENDER_MIT_BAUSTELLEN = { Hamburg: 'HH', 'Baden-Württemberg': 'BW', Berlin: 'BE', Brandenburg: 'BB', Sachsen: 'SN', 'Schleswig-Holstein': 'SH' };
export const UMKREIS_KM = 1, UMKREIS_AUTOBAHN_KM = 3;

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const [geo, meta, kreise] = await Promise.all([asset(ctx, '/data/kreise_geo.json'), asset(ctx, '/data/ebenen.json'), asset(ctx, '/data/kreise.json')]);
  const ags = kreisAt(geo, c.lon, c.lat);
  if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
  const ruf = async (mod, pfad) => { try { const r = await mod.onRequestGet({ ...ctx, request: new Request(new URL(pfad, url)) }); const j = await r.json(); return r.ok ? j : { fehler: j.error || 'Dienst nicht erreichbar.' }; } catch (e) { return { fehler: 'Dienst nicht erreichbar.' }; } };
  const q = `?lat=${c.lat}&lon=${c.lon}`;
  const WBp = ruf(waldbrand, '/api/live/waldbrand' + q);
  const [GS, W, WA, R, L, H, B, AS, U, HS, G, BB, MF, GM] = await Promise.all([ruf(gesundheit, '/api/live/gesundheit' + q), ruf(wetter, '/api/live/wetter' + q), ruf(warnungen, '/api/live/warnungen' + q).then((x) => (x.fehler ? ruf(warnungen, '/api/live/warnungen') : x)), ruf(radar, '/api/live/radar' + q), ruf(luft, '/api/live/luft'), ruf(hochwasser, '/api/live/hochwasser'), ruf(baustellen, '/api/live/baustellen'), asset(ctx, '/data/arbeitsstellen.json').catch(() => null), unfaelleAusAssets(ctx, c.lon, c.lat, undefined, false, ags).catch(() => ({ fehler: 'Unfalldaten nicht erreichbar.' })), Promise.all([haltestellenAusAssets(ctx, c.lon, c.lat, 1000, 8), gueteklasseAm(ctx, c.lon, c.lat).catch(() => null)]).then(([h, g]) => (g && g.abgedeckt ? { ...h, gueteklasse: g } : h)).catch(() => ({ fehler: 'Haltestellendaten nicht erreichbar.' })),
    zelleAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Gitterdaten nicht erreichbar.' })),
    breitbandAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Breitbanddaten nicht erreichbar.' })),
    mobilfunkAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Mobilfunkdaten nicht erreichbar.' })),
    gemeindeAusAssets(ctx, c.lon, c.lat, ags).catch(() => ({ fehler: 'Gemeindedaten nicht erreichbar.' }))]);
  const p = profile(meta, kreise, ags);

  const jetzt = {};
  jetzt.wetter = W.fehler ? W : { ...W, lizenz: 'CC BY 4.0' };
  jetzt.warnungen = WA.fehler ? WA : WA.warnungen ? { ...WA, gilt_fuer: 'Gemeinde', hinweis: 'Warnungen des Deutschen Wetterdienstes für das Warngebiet der Gemeinde am Punkt.' } : { gilt_fuer: 'Kreis', stufe: (WA.kreise[ags] || {}).stufe || 0, warnungen: (WA.kreise[ags] || {}).warnungen || [], stufen: WA.stufen, hinweis: WA.hinweis, quelle: WA.quelle, lizenz: WA.lizenz, abgerufen: WA.abgerufen };
  if (R.fehler) jetzt.niederschlag = R; else {
    const mess = R.reihe.filter((x) => x.art === 'Messung').pop() || R.reihe[0], vor = R.reihe.filter((x) => x.art === 'Vorhersage');
    jetzt.niederschlag = { gilt_fuer: 'Radarzelle 1 km', jetzt_mm_je_stunde: mess.mm_je_stunde, zeit: mess.zeit, vorhersage_bis: vor.length ? vor[vor.length - 1].zeit : null, vorhersage_hoechstwert_mm_je_stunde: vor.length ? Math.max(...vor.map((x) => x.mm_je_stunde)) : null, reihe: R.reihe, einheit: R.einheit, hinweis: R.hinweis, quelle: R.quelle, lizenz: R.lizenz };
  }
  jetzt.gesundheit = GS.fehler ? GS : (({ anfrage, ...rest }) => rest)(GS);
  { const WB = await WBp; jetzt.waldbrand = WB.fehler ? WB : (({ anfrage, heute, ...rest }) => rest)(WB); }
  if (L.fehler) jetzt.luft = L; else { const s = naechste(L.stationen, c); jetzt.luft = { gilt_fuer: 'nächste Messstation', station: s.name, ort: s.ort, art: s.art, entfernung_km: s.entfernung_km, index: s.index, klasse: s.klasse, werte: s.werte, stunde_ab: s.stunde_ab, einheit: L.einheit, hinweis: L.hinweis + ' Die Station steht nicht an der angefragten Koordinate; je weiter entfernt, desto weniger sagt ihr Wert über den Ort.', quelle: L.quelle, lizenz: L.lizenz }; }
  if (H.fehler) jetzt.hochwasser = H; else { const s = naechste(H.pegel, c); jetzt.hochwasser = { gilt_fuer: 'nächster Pegel der Länder', pegel: s.name, gewaesser: s.gewaesser, entfernung_km: s.entfernung_km, klasse: s.klasse, klassenname: s.klassenname, zeit_ortszeit: s.zeit_ortszeit, link: s.link, hinweis: H.hinweis + ' Der nächste Pegel muss nicht an dem Gewässer liegen, das den Ort betrifft.', quelle: H.quelle, lizenz: H.lizenz, stand: H.stand }; }

  // Baustellen im Umkreis: Meldungen der Länder nur für Hamburg, Baden-Württemberg, Berlin, Brandenburg, Sachsen, Schleswig-Holstein und die Städte Rostock, München, Ingolstadt, Aachen, Dortmund, Münster, Köln, Frankfurt am Main; Autobahn-Arbeitsstellen bundesweit
  const kz = LAENDER_MIT_BAUSTELLEN[p.land] || STAEDTE_MIT_BAUSTELLEN[ags] || (GM && STAEDTE_MIT_BAUSTELLEN[GM.ags]), bau = { gilt_fuer: `Umkreis ${UMKREIS_KM} km (Autobahn-Arbeitsstellen: ${UMKREIS_AUTOBAHN_KM} km)` };
  if (!kz) bau.land = { abgedeckt: false, hinweis: `Für ${p.land} gibt es keine offen lizenzierten Baustellendaten ohne Anmeldung; hier stehen deshalb nur Arbeitsstellen auf Autobahnen.` };
  else if (B.fehler || !(B.quellen || []).some((x) => x.kuerzel === kz && !x.fehler)) bau.land = { abgedeckt: true, fehler: 'Der Baustellendienst antwortet gerade nicht.' }; // auch wenn eine ältere Antwort die Quelle noch nicht kennt
  else { const q = B.quellen.find((x) => x.kuerzel === kz);
    bau.land = { abgedeckt: true, quelle: q.quelle, lizenz: q.lizenz, abgerufen: B.abgerufen,
      meldungen: B.baustellen.filter((b) => b.land === kz).map((b) => ({ titel: b.titel, art: b.art, sperrung: b.sperrung, von: b.von, bis: b.bis, geplant: b.geplant, text: b.text, traeger: b.traeger, entfernung_km: b.linie ? abstandLinie(c, b.linie) : km(c.lat, c.lon, b.punkt[1], b.punkt[0]) }))
        .filter((b) => b.entfernung_km <= UMKREIS_KM).sort((a, b) => a.geplant - b.geplant || a.entfernung_km - b.entfernung_km)
        .filter((b, i, l) => l.findIndex((x) => x.titel === b.titel && x.von === b.von && x.bis === b.bis && x.text === b.text) === i).slice(0, 12) }; }
  bau.autobahn = !AS ? { fehler: 'Die Arbeitsstellen auf Autobahnen sind gerade nicht verfügbar.' } : { quelle: AS.meta.quelle, lizenz: AS.meta.lizenz, stand: AS.meta.stand, hinweis: AS.meta.hinweis,
    meldungen: AS.features.map((f) => ({ name: f.properties.name, strasse: f.properties.strasse, arten: f.properties.arten, von: f.properties.von, bis: f.properties.bis || null, geplant: !!f.properties.geplant, entfernung_km: Math.min(...f.geometry.coordinates.map((l) => abstandLinie(c, l))) }))
      .filter((b) => b.entfernung_km <= UMKREIS_AUTOBAHN_KM).sort((a, b) => a.geplant - b.geplant || a.entfernung_km - b.entfernung_km).slice(0, 8) };

  const [Z100, UM] = await Promise.all([zelle100AusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Gitterdaten nicht erreichbar.' })), umfeldAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Umfelddaten nicht erreichbar.' }))]);
  const VG = await vergleichAm(ctx, p.ags, { lon: c.lon, lat: c.lat, mod: p.module, Z100, G, BB, U, HS, UM }).catch(() => ({ fehler: 'Vergleichswerte nicht erreichbar.' }));
  return json({
    anfrage: { lat: c.lat, lon: c.lon },
    hinweis: 'Sachangaben zum Ort aus offenen amtlichen Quellen. Keine Gesamtbewertung, keine Aussage über Bewohner, keine Auskunft zur Versicherbarkeit. Die Koordinate wird nicht gespeichert.',
    kreis: { ags: p.ags, name: p.name, typ: p.typ, land: p.land, einwohner: p.einwohner },
    gemeinde: GM,
    laden: await ladenAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Ladesäulendaten nicht erreichbar.' })),
    bahn: await bahnAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Bahndaten nicht erreichbar.' })),
    wirtschaft: await wirtschaftNachKreis(ctx, ags).catch(() => ({ fehler: 'Wirtschaftsdaten nicht erreichbar.' })),
    jetzt,
    nachbarschaft_1km: G,
    nachbarschaft_100m: Z100,
    breitband: BB,
    mobilfunk: MF,
    baustellen: bau,
    unfaelle: U,
    haltestellen: HS,
    umfeld: UM,
    starkregen: { art: 'Kartendienst, keine Zahl je Punkt', dienst: 'https://sgx.geodatenzentrum.de/wms_starkregen', ebenen: { aussergewoehnlich: 'tiefe_agw', extrem: 'tiefe_extrem' }, abdeckung: 'ohne Bayern und Baden-Württemberg',
      hinweis: 'Simulation möglicher Überflutungstiefen bei Starkregen, ohne Kanalnetz und Versickerung. Hinweiskarte, ersetzt keine Prüfung vor Ort.', quelle: 'Hinweiskarte Starkregengefahren, © BKG', lizenz: 'dl-de/by-2-0' },
    kreiswerte: { gilt_fuer: 'ganzer Kreis', module: p.module },
    vergleich: VG,
  }, 200, 300);
}
