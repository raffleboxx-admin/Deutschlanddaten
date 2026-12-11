// GET /api/v1/baupreise[?reihe=wohngebaeude&von=2023-2&betrag=250000][&format=csv]
//   ->  Baupreisindizes des Statistischen Bundesamts (2021 = 100, vierteljährlich, Bundesdurchschnitt) und die Umrechnung eines Betrags von einem Quartal auf den jüngsten Stand
import { json, asset, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';

const r1 = (x) => Math.round(x * 10) / 10;
export const quartalText = (q) => { const [j, n] = q.split('-'); return n + '. Quartal ' + j; };
// Berichtsmonat der Erhebung: Februar, Mai, August, November
export const berichtsmonat = (q) => ['Februar', 'Mai', 'August', 'November'][q.split('-')[1] - 1] + ' ' + q.split('-')[0];

export function kennzahlen(D, reihe) {
  // letzter vorhandener Wert: nach der Fortschreibung über Eurostat enden die übrigen Reihen früher
  const w = reihe.werte; let n = w.length - 1; while (n > 0 && w[n] == null) n--; const rate = (a, b) => (a != null && b != null ? r1((a / b - 1) * 100) : null);
  return { id: reihe.id, name: reihe.name, gruppe: reihe.gruppe, index: w[n], quartal: D.quartale[n], veraenderung_vorjahr_prozent: n >= 4 ? rate(w[n], w[n - 4]) : null, veraenderung_vorquartal_prozent: n >= 1 ? rate(w[n], w[n - 1]) : null };
}
// Betrag vom Quartal „von“ auf das Quartal „bis“ fortschreiben (Verhältnis der Indexstände)
export function umrechnen(D, reihe, von, bis, betrag) {
  const a = reihe.werte[D.quartale.indexOf(von)], b = reihe.werte[D.quartale.indexOf(bis)];
  if (a == null || b == null) return null;
  const faktor = b / a;
  return { reihe: reihe.id, name: reihe.name, von, bis, index_von: a, index_bis: b, faktor: Math.round(faktor * 10000) / 10000, veraenderung_prozent: r1((faktor - 1) * 100),
    betrag: betrag ?? null, betrag_fortgeschrieben: betrag != null ? Math.round(betrag * faktor * 100) / 100 : null };
}

export async function onRequestGet(ctx) {
  const u = new URL(ctx.request.url), format = u.searchParams.get('format') || 'json';
  if (!['json', 'csv'].includes(format)) return json({ error: FORMAT_FEHLER.replace(', csv oder geojson', ' oder csv') }, 400, 60);
  let D; try { D = await asset(ctx, '/data/baupreise.json'); } catch (e) { return json({ error: 'Die Baupreisindizes sind gerade nicht verfügbar.' }, 502, 60); }
  const rid = u.searchParams.get('reihe'), von = u.searchParams.get('von'), bisP = u.searchParams.get('bis'), bS = u.searchParams.get('betrag');
  const ids = D.reihen.map((r) => r.id), letztes = D.quartale[D.quartale.length - 1], bis = bisP || letztes;
  if (rid && !ids.includes(rid)) return json({ error: 'Parameter reihe: ' + ids.join(', ') + '.' }, 400, 60);
  for (const [n, q] of [['von', von], ['bis', bisP]]) if (q && !D.quartale.includes(q)) return json({ error: `Parameter ${n}: Quartal als JJJJ-Q zwischen ${D.quartale[0]} und ${letztes}.` }, 400, 60);
  const betrag = bS == null || bS === '' ? null : Number(String(bS).replace(',', '.'));
  if (betrag != null && !(betrag > 0 && betrag < 1e12)) return json({ error: 'Parameter betrag: Zahl größer als 0.' }, 400, 60);
  if ((betrag != null || bisP) && !von) return json({ error: 'Für die Umrechnung fehlt der Parameter von (Quartal als JJJJ-Q).' }, 400, 60);
  const gewaehlt = D.reihen.filter((r) => !rid || r.id === rid);
  const kopf = { quelle: D.meta.quelle, lizenz: D.meta.lizenz, stand: quartalText(letztes) + ' (Berichtsmonat ' + berichtsmonat(letztes) + ')', basis: D.basis,
    hinweis: 'Bundesdurchschnitt, einschließlich Umsatzsteuer, Neubau in konventioneller Bauart; je Quartal ein Berichtsmonat (Februar, Mai, August, November). Keine regionalen Werte und keine einzelnen Gewerke. Die Umrechnung ist das Verhältnis zweier Indexstände; ob und wie ein Vertrag Preise anpasst, regelt allein der Vertrag.' };
  const body = { ...kopf, veroeffentlicht: D.meta.veroeffentlicht, abgerufen: D.meta.abruf, fortschreibung: D.meta.fortschreibung || null, quartale: D.quartale,
    reihen: gewaehlt.map((r) => ({ ...kennzahlen(D, r), werte: r.werte })),
    umrechnung: von ? umrechnen(D, gewaehlt.length === 1 ? gewaehlt[0] : D.reihen[0], von, bis, betrag) : null, quelle_url: D.meta.url };
  const zeilen = []; for (const r of gewaehlt) D.quartale.forEach((q, i) => zeilen.push({ reihe: r.id, name: r.name, quartal: q, index: r.werte[i] }));
  return ausgabe(format, body, zeilen, kopf, 86400, 'baupreise');
}
