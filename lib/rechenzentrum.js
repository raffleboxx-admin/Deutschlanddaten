// Vorprüfung für Rechenzentren am Punkt (v1/rechenzentrum): fügt vorhandene Bausteine zusammen, ohne Eignungsurteil.
// Strom: nächste Umspannwerke ab 110 kV (OSM); Ausschlüsse: Schutzgebiete am Punkt (BfN), Überschwemmungsgebiete (BfG), Wald, Wasser
// aus der 100-m-Rasterkarte der Flächensuche; Kühlung: Klima 1991–2020 (DWD); Anbindung: Glasfaser in der 100-m-Zelle (Breitbandatlas);
// Erdbeben im Umkreis (GFZ); freie Gewerbeflächen aus offenen Börsen. Freie Netzkapazität, Internetknoten und Abwärmeabnehmer sind nicht offen.
import { solarflaecheAm, naechstesUmspannwerk } from './solarflaeche.js';
import { klimaAm } from './klima.js';
import { breitbandAusAssets } from './breitband.js';
import { erdbebenAm } from './erdbeben.js';
import { angeboteAm } from './angebote.js';
import { datei } from './dateien.js';

export const HINWEIS = 'Vorprüfung aus offenen Übersichtsdaten, kein Eignungsurteil. Entscheidend für ein Rechenzentrum sind freie Netzanschlusskapazität, Glasfaser-Trassen zu Internetknoten und ein Abnehmer für die Abwärme (Energieeffizienzgesetz); dazu gibt es keine offenen Daten. Auskunft geben Netzbetreiber, Gemeinde und Wirtschaftsförderung.';
const ABST = (m) => (m < 1000 ? 'rund ' + Math.round(m / 100) * 100 + ' m' : 'rund ' + (Math.round(m / 100) / 10).toLocaleString('de-DE') + ' km');
const entf = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r; return Math.sqrt(x * x + y * y) * 6371000; };

export async function rechenzentrumAm(ctx, lon, lat, holen = fetch) {
  const [sol, klima, bb, eb, ang, uwr] = await Promise.all([
    solarflaecheAm(ctx, lon, lat, holen), klimaAm(ctx, lon, lat).catch(() => null), breitbandAusAssets(ctx, lon, lat).catch(() => null),
    erdbebenAm(ctx, lon, lat).catch(() => null), angeboteAm(ctx, lon, lat, 15000).catch(() => null),
    datei(ctx, '/data/solarflaeche/umspannwerke.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  if (!sol.gefunden) return { gefunden: false, grund: sol.grund };
  // Umspannwerke: das nächste, das nächste ab 220 kV und die Zahl im Umkreis von 10 km
  const liste = (uwr && uwr.umspannwerke) || [];
  const hoch = naechstesUmspannwerk(liste.filter((u) => (u[2] || 0) >= 220), lon, lat);
  const im10 = liste.filter((u) => entf(lon, lat, u[0], u[1]) <= 10000).length;
  const uw = sol.umspannwerk;
  const ausschluss = [...(sol.ausschluesse_am_punkt || []), ...(sol.ausschluesse || []).filter((a) => /Wald|Gewässer|Naturschutz|Nationalpark|Biosphäre|militär|Truppen|Natura/i.test(a))];
  const wasser = sol.wasser && !sol.wasser.fehler ? (sol.wasser.gebiete || []).map((g) => g.art) : null;
  const kw = klima && klima.werte ? klima.werte : {}, w = (k) => (kw[k] && kw[k].wert != null ? kw[k].wert : null);
  const bw = bb && bb.werte ? bb.werte : {};
  const glas = bw.hh_glasfaser_1000 && bw.hh_glasfaser_1000.wert != null ? bw.hh_glasfaser_1000.wert : null, giga = bw.hh_1000 && bw.hh_1000.wert != null ? bw.hh_1000.wert : null;
  return {
    gefunden: true,
    strom: { umspannwerk: uw && uw.entfernung_km != null ? uw : null, umspannwerk_ab_220kv: hoch && hoch.entfernung_km != null ? hoch : null, umspannwerke_ab_110kv_10km: im10,
      hinweis: 'Luftlinie zu Umspannwerken, die in OpenStreetMap erfasst sind; ob dort Leistung frei ist, sagt nur der Netzbetreiber.', quelle: uwr && uwr.quelle, lizenz: uwr && uwr.lizenz },
    ausschluesse: ausschluss, hochwasser: wasser, schutzgebiete: sol.schutzgebiete,
    flaeche: { siedlung: (sol.ausschluesse || []).some((a) => /Siedlung/.test(a)), hinweis: 'Siedlungsfläche in der Übersichtskarte (1:250.000) schließt ein Rechenzentrum nicht aus, Gewerbe- und Industriegebiete zählen dazu; maßgeblich ist der Bebauungsplan.' },
    kuehlung: klima ? { temperatur_jahr: w('temperatur_jahr'), temperatur_juli: w('temperatur_juli'), sommertage: w('sommertage'), heisse_tage: w('heisse_tage'), zeitraum: klima.zeitraum, gilt_fuer: klima.gilt_fuer, quelle: klima.quelle, lizenz: klima.lizenz } : null,
    anbindung: bb ? { glasfaser_haushalte_prozent: glas, gigabit_haushalte_prozent: giga, gilt_fuer: bb.gilt_fuer, hinweis: 'Versorgung der Haushalte in der 100-m-Zelle (ohne Haushalte kein Wert); Trassen zu Internetknoten und Anschlüsse für Gewerbe sind nicht offen.', quelle: bb.quelle, lizenz: bb.lizenz, stand: bb.stand } : null,
    erdbeben: eb ? { anzahl: eb.anzahl != null ? eb.anzahl : (eb.beben || []).length, radius_km: 50, staerkstes: eb.staerkstes || null, quelle: eb.quelle, lizenz: eb.lizenz } : null,
    gewerbeflaechen: ang ? { abgedeckt: ang.abgedeckt, radius_km: 15, anzahl: ang.anzahl_gewerbeflaechen + ang.anzahl_baugrundstuecke, naechste: (ang.eintraege || []).filter((e) => e.art !== 'leerstand').slice(0, 3).map((e) => ({ titel: e.titel, ort: e.ort, entfernung: ABST(e.entfernung_m), groesse_m2: e.groesse_m2, link: e.link, quelle: e.quelle })), grund: ang.grund || null } : null,
    fehlt: ['freie Netzanschlusskapazität', 'Glasfaser-Trassen und Internetknoten', 'Abnehmer für Abwärme (Wärmenetze außerhalb einzelner Städte)'],
    gilt_fuer: 'Punkt; Rasterkarten 100 m und 1 km', hinweis: HINWEIS,
  };
}
