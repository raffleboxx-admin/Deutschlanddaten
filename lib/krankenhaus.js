// Krankenhäuser in der Nähe: nächste Notaufnahme (Stufe der allgemeinen Notfallversorgung), nächste Häuser mit Notfallmodul
// und die Standorte im Umkreis, aus dem Krankenhausverzeichnis der Statistischen Ämter (tools/krankenhaus/build.py).
import { datei, massstab } from './dateien.js';

export const RADIUS_STANDARD_M = 25000, RADIUS_MAX_M = 100000, HOECHSTENS = 10, WEIT_M = 150000;
const STUFE = { 0: 'keine Teilnahme an der allgemeinen Notfallversorgung', 1: 'Stufe 1: Basisnotfallversorgung', 2: 'Stufe 2: erweiterte Notfallversorgung', 3: 'Stufe 3: umfassende Notfallversorgung' };
const MODUL = { schwerverletzte: 'Schwerverletztenversorgung', kinder: 'Notfallversorgung Kinder', spezial: 'Spezialversorgung', schlaganfall: 'Schlaganfallversorgung', herz: 'Durchblutungsstörungen am Herzen' };
const HINWEIS = 'Entfernung in Luftlinie. Die Lage stammt aus OpenStreetMap (Eintrag gleichen Namens nahe der Postleitzahl, Feld lage = osm) oder ist nur der Mittelpunkt der Postleitzahl (lage = plz, oft mehrere Kilometer ungenau). Notfallstufen nach den Regeln des Gemeinsamen Bundesausschusses (§ 136c Abs. 4 SGB V), Stand der amtlichen Statistik; ob eine Notaufnahme gerade geöffnet oder aufnahmebereit ist, sagen die Daten nicht. Im Notfall 112.';

const eintrag = (s, m) => ({ name: s.name, standort: s.standort, anschrift: s.anschrift, entfernung_m: Math.round(m), lat: s.lat, lon: s.lon, lage: s.lage,
  notfallstufe: s.notfallstufe, notfallstufe_text: STUFE[s.notfallstufe] ?? null, notfallmodule: s.module.map((k) => MODUL[k] || k),
  betten: s.betten, tagesklinik: s.betten === 0, fachabteilungen: s.fachabteilungen.map(([n, b]) => ({ name: n, betten: b })),
  traeger: s.traeger, zulassung: s.zulassung, internet: s.internet, telefon: s.telefon });

export async function krankenhaeuserAm(ctx, lon, lat, radius = RADIUS_STANDARD_M) {
  const r = await datei(ctx, '/data/krankenhaeuser.json'); if (!r.ok) throw new Error('Krankenhausdaten fehlen');
  const d = await r.json(), { kx, ky } = massstab(lat);
  const l = d.standorte.map((s) => ({ s, m: Math.hypot((s.lon - lon) * kx, (s.lat - lat) * ky) })).sort((a, b) => a.m - b.m);
  const erstes = (f) => { const t = l.find((x) => x.m <= WEIT_M && f(x.s)); return t ? eintrag(t.s, t.m) : null; };
  const im = l.filter((x) => x.m <= radius);
  return { gilt_fuer: `Umkreis ${radius / 1000} km Luftlinie; nächste Notaufnahmen bis ${WEIT_M / 1000} km`,
    naechste_notaufnahme: erstes((s) => s.notfallstufe >= 1), naechste_stufe_3: erstes((s) => s.notfallstufe === 3),
    naechste_mit_modul: Object.fromEntries(Object.keys(MODUL).map((k) => [k, erstes((s) => s.module.includes(k))])),
    radius_m: radius, anzahl: im.length, standorte: im.slice(0, HOECHSTENS).map((x) => eintrag(x.s, x.m)), ...(im.length > HOECHSTENS ? { gekuerzt_auf: HOECHSTENS } : {}),
    hinweis: HINWEIS, quelle: d.quelle, quelle_url: d.quelle_url, lizenz: d.lizenz, stand: d.stand };
}
