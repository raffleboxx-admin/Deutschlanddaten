// Schulen: Zahl der Schulen und Schüler je Kreis, Abschlüsse, Klassengröße und Schüler je Lehrkraft je Land
// (public/data/schulen.json, tools/schulen/build.py) und die Schulen im Umkreis aus OpenStreetMap (lib/umfeld.js).
import { asset } from './core.js';
import { umfeldAusAssets } from './umfeld.js';
import { datei, bloeckeImUmkreis } from './dateien.js';

export const SCHULARTEN = {
  vorschule: 'Vorschulbereich', grundschulen: 'Grundschulen', orientierungsstufe: 'Orientierungsstufe', hauptschulen: 'Hauptschulen',
  mehrere_bildungsgaenge: 'Schulen mit mehreren Bildungsgängen', realschulen: 'Realschulen', gymnasien: 'Gymnasien',
  gesamtschulen: 'Integrierte Gesamtschulen', waldorfschulen: 'Freie Waldorfschulen', foerderschulen: 'Förderschulen', abendschulen: 'Abendschulen und Kollegs',
};
export const RADIUS_M = 2000;

export const HINWEIS_KREIS = 'Allgemeinbildende Schulen im ganzen Kreis, öffentliche und private, zu Beginn des Schuljahres. Eine Schule, die mehrere Schularten führt, zählt bei jeder Art; die Schulen lassen sich deshalb nicht zusammenzählen. Schüler je Schule ist ein Durchschnitt aus beiden Zahlen. Die Statistik rundet kleine Werte bei den Abschlüssen auf ein Vielfaches von drei. Abgänger ohne Abschluss: ohne Hauptschulabschluss, darunter Förderschüler mit eigenem Abschluss. Keine Bewertung einzelner Schulen.';
export const HINWEIS_LAND = 'Werte für das ganze Land. Klassen und Lehrkräfte führt die amtliche Statistik nicht für Kreise. Lehrkräfte in Vollzeitlehrer-Einheiten: Teilzeitkräfte zählen anteilig. Schüler je Lehrkraft ist nicht die Klassengröße: Eine Lehrkraft unterrichtet mehrere Klassen, und eine Klasse hat mehrere Lehrkräfte. Länder mit anderer Schulstruktur (Gymnasium ab Klasse 5 oder 7) sind nur eingeschränkt vergleichbar.';

const anteil = (a, b) => (a != null && b ? Math.round((1000 * a) / b) / 10 : null);

export function schulBlock(d, kreise, ags) {
  const k = d.kreise[ags], meta = kreise.find((x) => x.ags === ags);
  if (!k || !meta) return null;
  const land = ags.slice(0, 2), L = d.laender[land] || {}, D = d.laender.DG || {};
  const arten = Object.keys(SCHULARTEN).filter((a) => k.schulen[a] != null || k.schueler[a] != null).map((a) => ({
    id: a, name: SCHULARTEN[a], schulen: k.schulen[a] ?? null, schueler: k.schueler[a] ?? null,
    schueler_je_schule: k.schulen[a] && k.schueler[a] != null ? Math.round(k.schueler[a] / k.schulen[a]) : null,
  }));
  const ab = k.abschluesse || {};
  return {
    kreis: {
      gilt_fuer: 'ganzer Kreis', ags, name: meta.name, schuljahr: d.schuljahr_kreis, schueler_insgesamt: k.schueler_insgesamt ?? null,
      anteil_auslaendisch_prozent: anteil(k.schueler_auslaendisch, k.schueler_insgesamt), arten,
      abschluesse: { jahr: d.abschluesse_jahr, ...ab, anteil_ohne_abschluss_prozent: anteil(ab.ohne_hauptschulabschluss, ab.insgesamt), anteil_hochschulreife_prozent: anteil(ab.hochschulreife, ab.insgesamt) },
      hinweis: HINWEIS_KREIS, quelle: d.kreis_quelle, quelle_url: d.kreis_quelle_url, lizenz: d.kreis_lizenz, stand: d.tabellenstand && d.tabellenstand.schulen,
    },
    land: {
      gilt_fuer: 'ganzes Land', land: meta.land, schuljahr: d.schuljahr_land,
      schueler_je_klasse: { grundschulen: L.schueler_je_klasse?.grundschulen ?? null, sekundarstufe_1: L.schueler_je_klasse?.sekundarstufe_1 ?? null, gymnasien_sek1: L.schueler_je_klasse?.gymnasien_sek1 ?? null },
      schueler_je_lehrkraft: { allgemeinbildend: L.schueler_je_lehrkraft?.allgemeinbildend ?? null, grundschulen: L.schueler_je_lehrkraft?.grundschulen ?? null, sekundarstufe_1: L.schueler_je_lehrkraft?.sekundarstufe_1 ?? null },
      klassen: { grundschulen: L.klassen?.grundschulen ?? null, sekundarstufe_1: L.klassen?.sekundarstufe_1 ?? null },
      lehrkraefte_vzle: { allgemeinbildend: L.lehrkraefte_vzle?.allgemeinbildend ?? null },
      deutschland: { schueler_je_klasse: { grundschulen: D.schueler_je_klasse?.grundschulen ?? null, sekundarstufe_1: D.schueler_je_klasse?.sekundarstufe_1 ?? null }, schueler_je_lehrkraft: { allgemeinbildend: D.schueler_je_lehrkraft?.allgemeinbildend ?? null } },
      hinweis: HINWEIS_LAND, quelle: d.land_quelle, quelle_url: d.land_quelle_url, lizenz: d.land_lizenz,
    },
  };
}

// Amtliche Schulverzeichnisse (bisher Nordrhein-Westfalen und Berlin): public/data/schulen_amtlich/, tools/schulen/amtlich.py
export const HINWEIS_AMTLICH = 'Schulen laut Schulverzeichnis des Landes, mit Schulform und Träger; Entfernung in Luftlinie zum eingetragenen Standort (bei Schulen mit mehreren Standorten meist der Hauptstandort). Über die Aufnahme entscheiden Schulträger und Schulamt, Einzugsbereiche stehen nicht im Verzeichnis.';
export async function amtlicheSchulen(ctx, land, lon, lat, radius = RADIUS_M) {
  const r = await datei(ctx, '/data/schulen_amtlich/meta.json'); if (!r.ok) return null;
  const m = await r.json(), L = m.laender[land]; if (!L) return null;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110540, liste = [];
  for (const { daten } of await bloeckeImUmkreis(ctx, '/data/schulen_amtlich/t/', m, lon, lat, radius)) for (const s of daten) {
    const e = Math.round(Math.hypot((s[0] - lon) * kx, (s[1] - lat) * ky)); if (e > radius) continue;
    liste.push({ name: s[2], schulform: s[3], traeger: s[4], anschrift: s[5], internet: s[6], entfernung_m: e, land: s[7] });
  }
  liste.sort((a, b) => a.entfernung_m - b.entfernung_m);
  return { gilt_fuer: `Umkreis ${radius} m Luftlinie`, radius_m: radius, anzahl: liste.length, schulen: liste.slice(0, 30).map(({ land: _, ...x }) => x),
    je_schulform: liste.reduce((o, x) => { if (x.schulform) o[x.schulform] = (o[x.schulform] || 0) + 1; return o; }, {}),
    hinweis: HINWEIS_AMTLICH, quelle: L.quelle, quelle_url: L.quelle_url, lizenz: L.lizenz, stand: L.abruf };
}

export async function schulenAm(ctx, ags, lon, lat) {
  const [d, kreise] = await Promise.all([asset(ctx, '/data/schulen.json'), asset(ctx, '/data/kreise.json')]);
  const b = schulBlock(d, kreise, ags); if (!b) return null;
  let naehe;
  if (lon != null) {
    try {
      const u = await umfeldAusAssets(ctx, lon, lat, RADIUS_M, { naechste: 40, nur: ['schule'] }), a = u.arten[0];
      naehe = { gilt_fuer: `Umkreis ${RADIUS_M} m Luftlinie`, radius_m: RADIUS_M, anzahl: a.anzahl_im_umkreis, schulen: a.naechste.filter((x) => x.entfernung_m <= RADIUS_M),
        hinweis: 'Schulen, die in OpenStreetMap eingetragen sind, ohne Schulart; von Freiwilligen gepflegt und nicht vollständig. Mehrere Einträge können zu einer Schule gehören (Gebäude, Gelände). Das amtliche Schulverzeichnis des Landes ist verbindlich.', quelle: u.quelle, lizenz: u.lizenz, stand: u.stand };
    } catch (e) { naehe = { fehler: 'Die Schulen im Umkreis sind gerade nicht abrufbar.' }; }
  }
  let amtlich = null;
  if (lon != null) { try { amtlich = await amtlicheSchulen(ctx, ags.slice(0, 2), lon, lat); } catch (e) { amtlich = { fehler: 'Das Schulverzeichnis ist gerade nicht abrufbar.' }; } }
  return { ...(amtlich ? { amtlich } : {}), ...(naehe ? { in_der_naehe: naehe } : {}), ...b };
}
