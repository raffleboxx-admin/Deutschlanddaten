// Vorprüfung für Wohnbau am Punkt (v1/wohnbau): fügt vorhandene Bausteine zusammen, ohne Eignungsurteil (wie v1/rechenzentrum).
// Planungsrecht: Bebauungsplan (Länderdienste), Flächennutzungsplan (SH, MV); Lage: Übersichtsraster der Flächensuche (Siedlung, Wald,
// Wasser), Schutzgebiete (BfN), Überschwemmungs- und Wasserschutzgebiete (BfG); Lärm: Straße (Länder), Schiene (EBA); Boden: Altlasten
// (wo offen); Preis: Bodenrichtwert; Umfeld: Fahrzeiten (Deutschlandatlas); Baulücken einzelner Städte (lib/bauluecken.js). Eigentum, Erschließung und Baulasten sind nicht offen.
import { solarflaecheAm } from './solarflaeche.js';
import { bebauungsplanAm } from './bebauungsplan.js';
import { fnpAm } from './fnp.js';
import { strassenlaermAusAssets, schienenlaermAm } from './laerm.js';
import { altlastenAm } from './altlasten.js';
import { bodenrichtwertAm } from './bodenrichtwert.js';
import { fahrzeitenAm } from './fahrzeiten.js';
import { baulueckenAm } from './bauluecken.js';
import { kreiseGeo } from './dateien.js';
import { kreisAt } from './core.js';

export const HINWEIS = 'Vorprüfung aus offenen Daten, kein Eignungsurteil und keine Aussage über Baurecht. Ob gebaut werden darf, entscheidet die Bauaufsicht nach Bebauungsplan oder § 34/35 BauGB. Eigentum und Verfügbarkeit, Erschließung, Baulasten und der Zustand des Bodens stehen in keiner offenen Quelle; Auskunft geben Gemeinde, Grundbuchamt und Bauaufsicht.';
export const FEHLT = ['Eigentum und Verfügbarkeit der Fläche', 'Erschließung (Straße, Kanal, Anschlüsse) und Erschließungsbeiträge', 'Baulastenverzeichnis', 'Baulücken und Innenentwicklungspotenziale (nur einzelne Städte offen)'];
const ruhig = (p) => p.catch(() => null);

export async function wohnbauAm(ctx, lon, lat, holen = fetch) {
  const kr = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kr) return { gefunden: false, grund: 'Der Punkt liegt in keinem Kreis (außerhalb Deutschlands oder auf dem Meer).' };
  const [sol, bp, fnp, sl, sch, al, brw, fz, bl] = await Promise.all([
    ruhig(solarflaecheAm(ctx, lon, lat, holen)), ruhig(bebauungsplanAm(ctx, lon, lat, holen)), ruhig(fnpAm(kr.slice(0, 2), lon, lat, holen)),
    ruhig(strassenlaermAusAssets(ctx, lon, lat, holen)), ruhig(schienenlaermAm(lon, lat, holen)), ruhig(altlastenAm(ctx, lon, lat, undefined, holen)),
    ruhig(bodenrichtwertAm(lon, lat, kr, holen)), ruhig(fahrzeitenAm(ctx, lon, lat)), ruhig(baulueckenAm(kr, lon, lat, holen))]);
  const nicht = (x) => ({ abgedeckt: false, grund: (x && x.grund) || 'Gerade nicht verfügbar.' });
  const aus = (sol && sol.ausschluesse) || [];
  const fzw = fz && fz.gefunden ? Object.fromEntries(fz.werte.filter((w) => ['hausarzt', 'grundschule', 'supermarkt', 'apotheke'].includes(w.id)).map((w) => [w.id, { minuten: w.minuten, deutschland_minuten: w.deutschland_minuten, jahr: w.jahr }])) : null;
  return {
    gefunden: true, kreis: kr,
    planungsrecht: {
      bebauungsplan: bp ? (bp.abgedeckt ? { abgedeckt: true, plaene: (bp.plaene || []).map((p) => ({ name: p.name, nummer: p.nummer, art: p.art, in_kraft_seit: p.in_kraft_seit, dokument: p.dokument || null })), abdeckung: bp.abdeckung || null, quelle: bp.quelle, lizenz: bp.lizenz } : nicht(bp)) : nicht(null),
      flaechennutzungsplan: fnp || nicht(null),
    },
    lage: sol && sol.gefunden ? {
      uebersicht: aus.filter((a) => /Siedlung|Wald|Gewässer|militär|Truppen|Natura/i.test(a)), gilt_fuer: sol.gilt_fuer,
      schutzgebiete: sol.schutzgebiete, hochwasser_und_wasserschutz: sol.wasser, hang: sol.hang || null,
      hinweis: 'Übersichtsdaten 1:250.000: „Siedlung“ heißt bebauter Bereich, nicht Baurecht; Wald und Schutzgebiete schließen Wohnbau meist aus.',
    } : nicht(sol),
    laerm: { strasse: sl && sl.abgedeckt ? { lden: sl.lden, lnight: sl.lnight, quelle: sl.quelle, lizenz: sl.lizenz } : nicht(sl ? { grund: sl.hinweis } : null),
      schiene: sch ? { im_laermband: sch.im_laermband, lden: sch.lden, lnight: sch.lnight, quelle: sch.quelle, lizenz: sch.lizenz } : nicht(null) },
    altlasten: al ? (al.abgedeckt ? { abgedeckt: true, anzahl: al.anzahl != null ? al.anzahl : (al.flaechen || []).length, radius_m: al.radius_m, quelle: al.quelle, lizenz: al.lizenz } : nicht(al)) : nicht(null),
    bodenrichtwert: brw ? (brw.abgedeckt ? { abgedeckt: true, stichtag: brw.stichtag, werte: (brw.werte || []).slice(0, 3).map((w) => ({ wert_eur_je_m2: w.wert_eur_je_m2, nutzung: w.nutzung, entwicklungszustand: w.entwicklungszustand })), quelle: brw.quelle, lizenz: brw.lizenz } : nicht(brw)) : nicht(null),
    fahrzeiten: fzw ? { werte: fzw, gilt_fuer: fz.gilt_fuer, quelle: fz.quelle, lizenz: fz.lizenz } : nicht(fz),
    bauluecken: bl || nicht(null),
    fehlt: bl && bl.abgedeckt ? FEHLT.slice(0, 3) : FEHLT, gilt_fuer: 'Punkt; Übersichtsraster 100 m; Fahrzeiten für die Gemeinde', hinweis: HINWEIS,
    quelle: 'Zusammenstellung aus offenen Quellen der Länder und des Bundes; je Teil Quelle und Lizenz', lizenz: 'je Teil angegeben',
  };
}
