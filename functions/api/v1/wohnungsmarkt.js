// GET /api/v1/wohnungsmarkt                     ->  aktuelle Lage in Deutschland: Kaufpreise (Häuserpreisindex), Mieten (Verbraucherpreise), Baugenehmigungen
// GET /api/v1/wohnungsmarkt?lat=53.55&lon=9.99  ->  dazu der Kreis: Wohnungsbestand, Neubau, Baulandpreise
// GET /api/v1/wohnungsmarkt?kreis=09162          ->  dasselbe für einen Kreisschlüssel; reihen=nein lässt die Zeitreihen weg
import { json, asset, coords, kreisAt } from '../../../lib/core.js';
import { kreiseGeo } from '../../../lib/dateien.js';

const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
const rate = (a, b) => (a != null && b != null && b !== 0 ? r1((a / b - 1) * 100) : null);
const zeitText = (z) => (/^\d{4}-Q\d$/.test(z) ? z.slice(6) + '. Quartal ' + z.slice(0, 4) : /^\d{4}-\d\d$/.test(z) ? ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][+z.slice(5) - 1] + ' ' + z.slice(0, 4) : z);

// Kennzahlen einer Reihe: jüngster Wert, Veränderung zum Vorjahr, Höchststand
export function lage(r) {
  const n = r.werte.length - 1, z = r.zeit[n];
  const vj = r.zeit.indexOf(String(+z.slice(0, 4) - 1) + z.slice(4));
  let hi = 0; r.werte.forEach((w, i) => { if (w > r.werte[hi]) hi = i; });
  return { name: r.name, einheit: r.einheit, zeit: z, zeit_text: zeitText(z), wert: r.werte[n], veraenderung_vorjahr_prozent: vj >= 0 ? rate(r.werte[n], r.werte[vj]) : null,
    hoechststand: { zeit: r.zeit[hi], zeit_text: zeitText(r.zeit[hi]), wert: r.werte[hi], abstand_prozent: rate(r.werte[n], r.werte[hi]) },
    tabelle: r.tabelle, aktualisiert: r.aktualisiert };
}

// Baugenehmigungen schwanken von Monat zu Monat stark: Summe der letzten zwölf Monate gegen die zwölf davor
export function zwoelfMonate(r) {
  const w = r.werte, n = w.length; if (n < 24) return null;
  const s = (a, b) => w.slice(a, b).reduce((x, y) => x + y, 0);
  return { von: r.zeit[n - 12], bis: r.zeit[n - 1], text: zeitText(r.zeit[n - 12]) + ' bis ' + zeitText(r.zeit[n - 1]), veraenderung_prozent: rate(s(n - 12, n), s(n - 24, n - 12)),
    gegenueber_2021_prozent: rate(s(n - 12, n) / 12, 100) };
}

export function deutschland(D, mitReihen) {
  const R = D.deutschland, out = {};
  for (const [k, r] of Object.entries(R)) out[k] = { ...lage(r), ...(mitReihen ? { reihe: { zeit: r.zeit, werte: r.werte } } : {}) };
  out.baugenehmigungen.zwoelf_monate = zwoelfMonate(R.baugenehmigungen);
  const m = out.mieten, v = out.verbraucherpreise;
  out.mieten.verglichen_mit_verbraucherpreisen = m.veraenderung_vorjahr_prozent != null && v.veraenderung_vorjahr_prozent != null ? r1(m.veraenderung_vorjahr_prozent - v.veraenderung_vorjahr_prozent) : null;
  return out;
}

export function kreisLage(D, B, M, K, ags) {
  const b = D.bestand.kreise[ags], k = K.find((x) => x.ags === ags);
  if (!b) return null;
  const [wg, wo, fl] = b, [, woDe, flDe] = D.bestand.deutschland, popDe = K.reduce((s, x) => s + (x.pop || 0), 0);
  const out = { ags, name: k ? k.name : null, gilt_fuer: 'ganzer Kreis',
    bestand: { stichtag: D.bestand.stichtag, wohngebaeude: wg, wohnungen: wo, wohnflaeche_1000_qm: fl,
      wohnungen_je_1000_einwohner: k && k.pop ? r1(wo / k.pop * 1000) : null, deutschland_wohnungen_je_1000_einwohner: r1(woDe / popDe * 1000),
      wohnflaeche_je_wohnung_qm: wo ? r1(fl * 1000 / wo) : null, deutschland_wohnflaeche_je_wohnung_qm: r1(flDe * 1000 / woDe),
      hinweis: D.bestand.hinweis + ' Die Wohnfläche zählt nur Wohnungen in Wohngebäuden, die Zahl der Wohnungen auch solche in Nichtwohngebäuden; die Fläche je Wohnung ist deshalb eine Näherung.',
      quelle: 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle ' + D.bestand.tabelle, stand: D.bestand.stand, lizenz: 'dl-de/by-2-0' } };
  const g = B && B.kreise[ags], e = B && B.ergaenzung && B.ergaenzung.kreise[ags];
  if (g) {
    const i = B.jahre.length - 1, fi = B.ergaenzung ? B.ergaenzung.felder.indexOf('wohnungen_fertig') : -1, fertig = e && fi >= 0 ? e[fi] : null, fertigDe = fi >= 0 && B.ergaenzung.deutschland ? B.ergaenzung.deutschland[fi] : null;
    const frueher = g.slice(0, i).map((x) => x[1]).filter((x) => x != null), schnitt = frueher.length ? frueher.reduce((a, c) => a + c, 0) / frueher.length : null;
    out.neubau = { jahr: B.jahre[i], genehmigte_wohnungen: g[i][1], schnitt_vorjahre: schnitt != null ? Math.round(schnitt) : null, vorjahre: B.jahre[0] + '–' + B.jahre[i - 1],
      veraenderung_gegen_schnitt_prozent: rate(g[i][1], schnitt), fertiggestellte_wohnungen: fertig,
      fertig_je_1000_wohnungen: fertig != null && wo ? r1(fertig / wo * 1000) : null, deutschland_fertig_je_1000_wohnungen: fertigDe != null ? r1(fertigDe / woDe * 1000) : null,
      hinweis: 'Nur neue Wohnungen in Wohngebäuden; die Kreisreihe der Statistik endet mit ' + B.jahre[i] + '. Für Deutschland gibt es jüngere Monatswerte (Block deutschland.baugenehmigungen).',
      quelle: B.quelle, stand: B.stand, lizenz: B.lizenz };
  }
  const l = M && M.bauland.kreise[ags];
  if (l) {
    const f = M.bauland.felder, s = (a) => Object.fromEntries(f.map((n, j) => [n, a[j]]));
    const x = s(l), de = s(M.bauland.deutschland);
    out.bauland = { jahr: M.bauland.jahr, kaufwert_eur_je_qm: x.kaufwert_eur_je_qm, baureif_kaufwert_eur_je_qm: x.baureif_kaufwert_eur_je_qm, faelle: x.faelle,
      kleine_fallzahl: x.faelle != null && x.faelle < 10, deutschland_baureif_kaufwert_eur_je_qm: de.baureif_kaufwert_eur_je_qm, hinweis: M.bauland.hinweis, quelle: M.quelle, lizenz: M.lizenz };
  }
  return out;
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), p = url.searchParams, mitReihen = p.get('reihen') !== 'nein';
  let D; try { D = await asset(ctx, '/data/wohnungsmarkt.json'); } catch (e) { return json({ error: 'Die Daten zum Wohnungsmarkt sind gerade nicht verfügbar.' }, 502, 60); }
  let ags = p.get('kreis'), anfrage = {};
  if (ags) { if (!/^\d{5}$/.test(ags)) return json({ error: 'Parameter kreis: fünfstelliger Kreisschlüssel, zum Beispiel 09162.' }, 400, 0); anfrage = { kreis: ags }; }
  else if (p.has('lat') || p.has('lon')) {
    const c = coords(url); if (c.error) return json({ error: c.error }, 400, 0);
    try { ags = kreisAt(await kreiseGeo(ctx), c.lon, c.lat); } catch (e) { return json({ error: 'Die Kreisgrenzen sind gerade nicht lesbar.' }, 502, 60); }
    if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
    anfrage = { lat: c.lat, lon: c.lon };
  }
  let kreis = null;
  if (ags) {
    const [B, M, K] = await Promise.all(['/data/baugenehmigungen.json', '/data/baumarkt.json', '/data/kreise.json'].map((f) => asset(ctx, f).catch(() => null)));
    kreis = kreisLage(D, B, M, K || [], ags);
    if (!kreis) return json({ error: 'Unbekannter Kreisschlüssel.' }, 404, 3600);
  }
  return json({ anfrage, deutschland: deutschland(D, mitReihen), kreis, hinweis: D.hinweis, quelle: D.quelle, quelle_url: D.quelle_url, lizenz: D.lizenz, abgerufen: D.abruf,
    angebotsmieten: 'Angebotsmieten und Angebotspreise einzelner Orte erheben Immobilienportale und Datenhändler; diese Daten sind nicht offen lizenziert und fehlen deshalb.' }, 200, 86400);
}
