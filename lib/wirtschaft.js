// Arbeit und Wirtschaft je Kreis aus public/data/wirtschaft.json (tools/wirtschaft/build.py, Regionalstatistik, dl-de/by-2-0)
import { asset } from './core.js';

export const HINWEIS = 'Werte für den ganzen Kreis, nicht für den Ort. Arbeitslose und Quoten: Jahresdurchschnitt laut Arbeitsmarktstatistik der Bundesagentur für Arbeit; die Quote „alle“ bezieht sich auf alle zivilen Erwerbspersonen. Beschäftigte: nur sozialversicherungspflichtig Beschäftigte, ohne Beamte und Selbständige; der Saldo aus Arbeitsort und Wohnort zeigt, ob mehr Menschen in den Kreis zur Arbeit kommen als hinaus pendeln. Insolvenzen: beantragte Verfahren im Jahr, zugeordnet nach dem Sitz des Schuldners; „insgesamt“ enthält Verbraucher und ehemals Selbständige. Fehlt ein Wert, ist er geheim zu halten oder nicht gemeldet. Keine Rangliste: Unterschiede zwischen Kreisen haben viele Ursachen.';

export function wirtschaftBlock(d, ags) {
  const w = d.kreise[ags]; if (!w) return null;
  const saldo = w.beschaeftigte_arbeitsort != null && w.beschaeftigte_wohnort != null ? w.beschaeftigte_arbeitsort - w.beschaeftigte_wohnort : null;
  const dl = d.deutschland || {};
  return {
    gilt_fuer: 'Kreis', ags,
    arbeitsmarkt: { jahr: d.staende.arbeitslose.zeit, arbeitslose: w.arbeitslose, langzeitarbeitslose: w.langzeitarbeitslose, unter_25: w.unter_25, ab_55: w.ab_55, quote_prozent: w.quote_alle_prozent, quote_abhaengige_prozent: w.quote_abhaengige_prozent, quote_deutschland_prozent: dl.quote_alle_prozent ?? null },
    beschaeftigte: { stichtag: d.staende.beschaeftigte_arbeitsort.zeit, am_arbeitsort: w.beschaeftigte_arbeitsort, am_wohnort: w.beschaeftigte_wohnort, saldo },
    betriebe: { jahr: d.staende.niederlassungen.zeit, niederlassungen: w.niederlassungen, baugewerbe: w.niederlassungen_bau },
    gewerbe: { jahr: d.staende.gewerbe.zeit, anmeldungen: w.anmeldungen, neuerrichtungen: w.neuerrichtungen, abmeldungen: w.abmeldungen, aufgaben: w.aufgaben },
    insolvenzen: { jahr: d.staende.insolvenzen_unternehmen.zeit, unternehmen: w.unternehmen_beantragt, unternehmen_eroeffnet: w.unternehmen_eroeffnet, unternehmen_mangels_masse: w.unternehmen_mangels_masse, betroffene_arbeitnehmer: w.betroffene_arbeitnehmer, forderungen_tsd_eur: w.forderungen_tsd_eur, insgesamt: w.alle_beantragt, unternehmen_deutschland: dl.unternehmen_beantragt ?? null },
    hinweis: HINWEIS, quelle: d.quelle, lizenz: d.lizenz, abruf: d.abruf,
  };
}

export async function wirtschaftNachKreis(ctx, ags) { return wirtschaftBlock(await asset(ctx, '/data/wirtschaft.json'), ags); }
