// Vergleich je Thema: Wert am Ort neben Kreis und Deutschland. Nur wo beide Seiten dieselbe Größe messen oder der Unterschied benannt ist.
// Kreis- und Bundeswerte aus public/data/vergleich.json (tools/analyse/vergleich.py), Zensus aus den Kreiswerten, Baulandpreise und
// Grundschulnähe aus INKAR. Keine Rangaussage, keine Gesamtnote.
import { datei } from './dateien.js';
import { laea } from './gitter.js';
import { kennzahlenFuer, inkarMeta, auswahl } from './inkar.js';

const ZENSUS = { quelle: 'Statistische Ämter des Bundes und der Länder, Zensus 2022', stand: 'Stichtag 15. Mai 2022', lizenz: 'dl-de/by-2-0' };
const OSM = { quelle: '© OpenStreetMap-Mitwirkende', lizenz: 'ODbL 1.0' };
const NAH = { supermarkt: 'Supermarkt', apotheke: 'Apotheke', arzt: 'Arztpraxis', kita: 'Kita', schule: 'Schule' };
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

/** Liegt (lon2, lat2) in derselben oder einer angrenzenden 1-km-Zelle des Zensus-Gitters wie (lon, lat)? */
export function imBlock(lon, lat, lon2, lat2) {
  const [a, b] = laea(lon, lat), [c, d] = laea(lon2, lat2);
  return Math.abs(Math.floor(a / 1000) - Math.floor(c / 1000)) <= 1 && Math.abs(Math.floor(b / 1000) - Math.floor(d / 1000)) <= 1;
}

/**
 * Baut den Vergleich aus den Teilen der Ortsauskunft. V: vergleich.json, mod: Kreiswerte (profile().module), ink: INKAR-Kennzahlen des Kreises.
 * Jede Zeile: name, einheit, hier {wert, text, gilt_fuer} oder null, kreis {wert}, bund {wert}, quelle, lizenz, stand, hinweis.
 */
export function vergleichBauen({ lon, lat, V, mod = [], Z100, G, BB, U, HS, UM, ink = null }) {
  const kv = V && V.kreis ? V.kreis : {}, bv = V ? V.bund : {}, m = (id) => mod.find((x) => x.module === id && x.status === 'ok');
  const t = {};
  // Wohnen: Miete und Leerstand, Zensus 2022 in allen drei Spalten
  const zeile = (id, name, einheit) => { const k = m(id); const z = Z100 && Z100.werte && Z100.werte[id] && Z100.werte[id].wert != null ? [Z100.werte[id].wert, '100-m-Zelle'] : G && G.werte && G.werte[id] && G.werte[id].wert != null ? [G.werte[id].wert, '1-km-Zelle'] : null;
    return k ? { name, einheit, hier: z ? { wert: z[0], gilt_fuer: z[1] } : null, kreis: { wert: k.value }, bund: { wert: k.bund }, ...ZENSUS } : null; };
  t.miete = [zeile('miete', 'Nettokaltmiete', '€ je m²'), zeile('leerstand', 'Leerstand', '%')].filter(Boolean);
  // Unfälle: Dichte je km² und Jahr. Am Ort Unfallatlas im Umkreis, Kreis und Bund amtliche Zahl 2025 durch Katasterfläche
  if (U && !U.fehler && U.radius_m && kv.unfaelle != null && kv.flaeche_km2) {
    const fl = Math.PI * (U.radius_m / 1000) ** 2, j = (U.jahre || []).length || 1;
    t.unfaelle = [{ name: 'Unfälle mit Personenschaden je km² und Jahr', einheit: 'je km² und Jahr', hier: { wert: r1(U.anzahl / j / fl), gilt_fuer: `Umkreis ${U.radius_m} m, ${U.jahre[0]} bis ${U.jahre[U.jahre.length - 1]}` },
      kreis: { wert: r1(kv.unfaelle / kv.flaeche_km2) }, bund: { wert: r1(bv.unfaelle / bv.flaeche_km2) },
      quelle: 'Am Ort: Unfallatlas der Statistischen Ämter; Kreis und Deutschland: Verkehrsunfallstatistik 2025, Fläche BBSR INKAR', lizenz: 'dl-de/by-2-0', stand: '2025',
      hinweis: 'Die Kreisfläche schließt Felder und Wald ein; an Straßen in Städten liegt die Dichte deshalb fast immer über dem Kreiswert. Die Zahl sagt nichts über das Risiko je Fahrt oder je Fußweg.' }];
  }
  // Internet: Gigabit-Anteil, Breitbandatlas in allen drei Spalten
  if (BB && !BB.fehler && kv.gigabit != null) {
    const h = BB.in_den_daten && BB.werte && BB.werte.hh_1000 ? BB.werte.hh_1000.wert : null;
    t.internet = [{ name: 'Haushalte mit mindestens 1.000 Mbit/s', einheit: '%', hier: h == null ? null : { wert: h, gilt_fuer: '100-m-Zelle' }, kreis: { wert: kv.gigabit }, bund: { wert: bv.gigabit },
      quelle: BB.quelle, lizenz: BB.lizenz, stand: BB.stand, hinweis: 'Kreis und Deutschland nach Einwohnern gewichtet.' }];
  }
  // Nahverkehr: Abfahrten am Werktag. Kreis und Bund: Einwohneranteil in Quadratkilometern mit mindestens 100 Abfahrten
  if (HS && !HS.fehler && HS.abfahrten && kv.oepnv != null) {
    const a = HS.abfahrten.werktag;
    t.nahverkehr = [{ name: 'Mindestens 100 Abfahrten am Werktag', einheit: '% der Einwohner', hier: { wert: a, text: (a >= 100 ? 'ja, ' : 'nein, ') + a.toLocaleString('de-DE') + ' Abfahrten', gilt_fuer: `Umkreis ${HS.radius_m} m` },
      kreis: { wert: kv.oepnv }, bund: { wert: bv.oepnv }, quelle: HS.quelle, lizenz: HS.lizenz, stand: HS.stand,
      hinweis: 'Kreis und Deutschland: Anteil der Einwohner, deren Quadratkilometer mindestens 100 Abfahrten am Werktag hat. Am Ort zählen alle Haltestellen im Umkreis.' }];
  }
  // Nahversorgung: Einrichtung im eigenen oder angrenzenden Quadratkilometer, wie in der Kreisrechnung
  if (UM && !UM.fehler && Array.isArray(UM.arten)) {
    t.nahversorgung = Object.entries(NAH).map(([id, name]) => {
      const a = UM.arten.find((x) => x.id === id); if (!a || kv[id] == null) return null;
      const n = (a.naechste || [])[0], drin = n && n.entfernung_m <= (a.gesucht_bis_m || UM.radius_m) && imBlock(lon, lat, n.lon, n.lat);
      const text = drin ? `ja, ${n.entfernung_m.toLocaleString('de-DE')} m` : n && n.entfernung_m <= (a.gesucht_bis_m || UM.radius_m) ? `nein, nächste ${n.entfernung_m.toLocaleString('de-DE')} m` : `nein, keine im Umkreis von ${(UM.radius_m / 1000).toLocaleString('de-DE')} km`;
      return { name, einheit: '% der Einwohner', hier: { wert: drin ? 1 : 0, text, gilt_fuer: 'im eigenen oder angrenzenden km²' }, kreis: { wert: kv[id] }, bund: { wert: bv[id] }, ...OSM, stand: UM.stand || null,
        hinweis: 'Gezählt wird, ob eine Einrichtung im eigenen oder einem angrenzenden Quadratkilometer des Zensus-Gitters liegt: am Ort ja oder nein, im Kreis und in Deutschland als Anteil der Einwohner.' };
    }).filter(Boolean);
  }
  // Aus INKAR: Baulandpreise (Kaufwerte) und Grundschule bis 1 km, am Ort ohne eigenen Wert in dieser Antwort
  if (ink) {
    const k = (kz) => ink.kennzahlen.find((x) => x.kuerzel === kz), bl = k('d_KW_BL'), gs = k('a_P01_PRIM_ANT'), ib = { quelle: ink.quelle, lizenz: ink.lizenz, veraenderung: ink.veraenderung };
    if (bl && bl.kreis) t.bodenrichtwert = [{ name: 'Durchschnitt der Kaufpreise für Bauland (kein Bodenrichtwert)', einheit: '€ je m²', hier: null, kreis: { wert: r1(bl.kreis.wert), jahr: bl.kreis.jahr }, bund: bl.bund ? { wert: r1(bl.bund.wert), jahr: bl.bund.jahr } : null, ...ib, stand: String(bl.kreis.jahr),
      hinweis: 'Durchschnitt der tatsächlichen Kaufpreise für baureifes Land, kein Bodenrichtwert. Den Bodenrichtwert am Ort liefert /api/v1/bodenrichtwert.' }];
    if (gs && gs.kreis) {
      const s = UM && Array.isArray(UM.arten) ? UM.arten.find((x) => x.id === 'schule') : null, n = s && s.naechste && s.naechste[0];
      t.schulen = [{ name: 'Grundschule bis 1 km', einheit: '% der Einwohner', hier: n ? { wert: n.entfernung_m, text: `nächste Schule ${n.entfernung_m.toLocaleString('de-DE')} m`, gilt_fuer: 'jede Schulart (OpenStreetMap)' } : null,
        kreis: { wert: r1(gs.kreis.wert), jahr: gs.kreis.jahr }, bund: gs.bund ? { wert: r1(gs.bund.wert), jahr: gs.bund.jahr } : null, ...ib, stand: String(gs.kreis.jahr),
        hinweis: 'Kreis und Deutschland: Anteil der Einwohner mit höchstens 1.000 m Luftlinie zur nächsten Grundschule (BBSR). Am Ort: nächste Schule jeder Art aus OpenStreetMap.' }];
    }
  }
  for (const k of Object.keys(t)) if (!t[k] || !t[k].length) delete t[k];
  return { gilt_fuer: 'Ort, Kreis und Deutschland', themen: t, hinweis: 'Je Thema derselbe Maßstab in allen Spalten, wo die Daten das hergeben; Abweichungen stehen in hinweis. Keine Rangfolge, keine Bewertung.' };
}

/** Lädt die Vergleichsdaten und baut den Block. Fehler einzelner Teile lassen die übrigen Zeilen stehen. */
export async function vergleichAm(ctx, ags, teile) {
  const r = await datei(ctx, '/data/vergleich.json'); const V = r.ok ? await r.json() : null;
  let ink = null;
  try { const m = await inkarMeta(ctx); ink = await kennzahlenFuer(ctx, { kreis: ags, liste: auswahl(m, { kuerzel: ['d_KW_BL', 'a_P01_PRIM_ANT'] }), mitReihe: false }); } catch (e) { ink = null; }
  return vergleichBauen({ ...teile, V: V ? { kreis: V.kreise[ags] || {}, bund: V.bund } : null, ink });
}
