// Bundestagswahl 2025 am Ort: Ergebnis der Gemeinde (oder ihres Briefwahlverbunds), des Kreises, des Landes und des Bundes.
// Daten aus tools/wahl/build.py (Wahlbezirksstatistik der Bundeswahlleiterin).
import { datei, kreiseGeo } from './dateien.js';
import { kreisAt } from './core.js';
import { gemeindeAusAssets } from './gemeinde.js';

const P = '/data/wahl/btw2025/';
const r1 = (x) => Math.round(x * 10) / 10;

/** Vektor v (Aufbau in meta.aufbau) -> lesbares Ergebnis; Parteien ohne Stimmen bleiben weg, die stärksten zuerst. */
export function ergebnis(v, parteien) {
  const n = parteien.length, gz = v[3], ge = v[4 + n];
  const liste = (o, g) => parteien.map((p, i) => ({ partei: p, stimmen: v[o + i], anteil_prozent: g ? r1((100 * v[o + i]) / g) : null }))
    .filter((x) => x.stimmen > 0).sort((a, b) => b.stimmen - a.stimmen);
  return { wahlberechtigte: v[0], waehlende: v[1], wahlbeteiligung_prozent: v[0] ? r1((100 * v[1]) / v[0]) : null,
    gueltige_zweitstimmen: gz, zweitstimmen: liste(4, gz), gueltige_erststimmen: ge, erststimmen: liste(5 + n, ge) };
}

async function lade(ctx, pfad) { const r = await datei(ctx, pfad); if (!r.ok) throw new Error('Wahldaten fehlen: ' + pfad); return r.json(); }

export async function wahlAm(ctx, lon, lat) {
  const meta = await lade(ctx, P + 'meta.json'), kreis = kreisAt(await kreiseGeo(ctx), lon, lat);
  if (!kreis) return { gefunden: false, hinweis_punkt: 'Für diesen Punkt wurde kein Kreis gefunden.', quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
  const g = await gemeindeAusAssets(ctx, lon, lat, kreis).catch(() => null), land = kreis.slice(0, 2);
  const aus = { wahl: meta.wahl, wahltag: meta.wahltag, gefunden: true };
  if (g && g.gefunden) {
    const d = await lade(ctx, `${P}${land}.json`), e = d.gemeinden[g.ags];
    if (e && e.v) aus.gemeinde = { ags: g.ags, name: g.name, gilt_fuer: 'ganze Gemeinde', ...ergebnis(e.v, meta.parteien) };
    else if (e && e.verbund && d.verbuende[e.verbund]) { const vb = d.verbuende[e.verbund];
      aus.gemeinde = { ags: g.ags, name: g.name, gilt_fuer: 'Briefwahlverbund aus ' + vb.mitglieder.length + ' Gemeinden', verbund: vb.name, mitglieder: vb.mitglieder.map(([a, n]) => ({ ags: a, name: n })),
        hinweis_verbund: 'Diese Gemeinden zählen die Briefwahl gemeinsam aus; ein Ergebnis allein für die Gemeinde gibt es deshalb nicht.', ...ergebnis(vb.v, meta.parteien) }; }
    else aus.gemeinde = { ags: g.ags, name: g.name, ergebnis: null, hinweis: 'Für diese Gemeinde steht in der Wahlbezirksstatistik kein eigener Eintrag: Kleine Gemeinden wählen oft in einem gemeinsamen Wahlbezirk mit einer Nachbargemeinde, oder das Gebiet hat sich seit dem 31. Dezember 2024 geändert. Unten steht das Ergebnis des Kreises.' };
  }
  const k = meta.kreise[kreis];
  aus.kreis = k ? { ags: kreis, ...ergebnis(k, meta.parteien) } : { ags: kreis, ergebnis: null, hinweis: 'Kreis nicht im Gebietsstand der Wahl (31. Dezember 2024).' };
  aus.land = { name: meta.laender[land].name, ...ergebnis(meta.laender[land].v, meta.parteien) };
  aus.bund = ergebnis(meta.bund, meta.parteien);
  aus.hinweis = 'Summe aller Wahlbezirke einschließlich Briefwahl. Erststimmen nach der Partei der Bewerberin oder des Bewerbers. Ergebnis für ein Gebiet, keine Aussage über einzelne Wählerinnen und Wähler.';
  return { ...aus, quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
}
