// GET /api/v1/baustoffpreise[?reihe=betonstahl&von=2024-03&betrag=50000][&format=csv]
//   ->  Erzeugerpreisindizes ausgewählter Baustoffe (Destatis, 2021 = 100, monatlich, Inlandsabsatz ohne Umsatzsteuer) und die Fortschreibung eines Betrags zwischen zwei Monaten
import { json, asset, ausgabe, FORMAT_FEHLER } from '../../../lib/core.js';

const r1 = (x) => Math.round(x * 10) / 10, MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const monatText = (m) => MON[m.split('-')[1] - 1] + ' ' + m.split('-')[0];

export function kennzahlen(reihe) {
  const w = reihe.werte, n = w.length - 1, rate = (a, b) => (a != null && b != null ? r1((a / b - 1) * 100) : null);
  return { id: reihe.id, name: reihe.name, gruppe: reihe.gruppe, gp: reihe.gp, bezeichnung: reihe.bezeichnung, index: w[n], veraenderung_vorjahr_prozent: n >= 12 ? rate(w[n], w[n - 12]) : null, veraenderung_vormonat_prozent: n >= 1 ? rate(w[n], w[n - 1]) : null };
}
// Betrag vom Monat „von“ auf den Monat „bis“ fortschreiben (Verhältnis der Indexstände)
export function umrechnen(D, reihe, von, bis, betrag) {
  const a = reihe.werte[D.monate.indexOf(von)], b = reihe.werte[D.monate.indexOf(bis)];
  if (a == null || b == null) return null;
  const faktor = b / a;
  return { reihe: reihe.id, name: reihe.name, von, bis, index_von: a, index_bis: b, faktor: Math.round(faktor * 10000) / 10000, veraenderung_prozent: r1((faktor - 1) * 100),
    betrag: betrag ?? null, betrag_fortgeschrieben: betrag != null ? Math.round(betrag * faktor * 100) / 100 : null };
}

export async function onRequestGet(ctx) {
  const u = new URL(ctx.request.url), format = u.searchParams.get('format') || 'json';
  if (!['json', 'csv'].includes(format)) return json({ error: FORMAT_FEHLER.replace(', csv oder geojson', ' oder csv') }, 400, 60);
  let D; try { D = await asset(ctx, '/data/baustoffpreise.json'); } catch (e) { return json({ error: 'Die Baustoffpreise sind gerade nicht verfügbar.' }, 502, 60); }
  const rid = u.searchParams.get('reihe'), von = u.searchParams.get('von'), bisP = u.searchParams.get('bis'), bS = u.searchParams.get('betrag');
  const ids = D.reihen.map((r) => r.id), letzter = D.monate[D.monate.length - 1], bis = bisP || letzter;
  if (rid && !ids.includes(rid)) return json({ error: 'Parameter reihe: ' + ids.join(', ') + '.' }, 400, 60);
  for (const [n, q] of [['von', von], ['bis', bisP]]) if (q && !D.monate.includes(q)) return json({ error: `Parameter ${n}: Monat als JJJJ-MM zwischen ${D.monate[0]} und ${letzter}.` }, 400, 60);
  const betrag = bS == null || bS === '' ? null : Number(String(bS).replace(',', '.'));
  if (betrag != null && !(betrag > 0 && betrag < 1e12)) return json({ error: 'Parameter betrag: Zahl größer als 0.' }, 400, 60);
  if ((betrag != null || bisP) && !von) return json({ error: 'Für die Umrechnung fehlt der Parameter von (Monat als JJJJ-MM).' }, 400, 60);
  if (von && !rid) return json({ error: 'Für die Umrechnung fehlt der Parameter reihe: ' + ids.join(', ') + '.' }, 400, 60);
  const gewaehlt = D.reihen.filter((r) => !rid || r.id === rid);
  const kopf = { quelle: D.meta.quelle, lizenz: D.meta.lizenz, stand: monatText(letzter), basis: D.basis,
    hinweis: 'Erzeugerpreise der Hersteller im Inland, Bundesdurchschnitt, ohne Umsatzsteuer; die jüngsten Monate sind vorläufig. Das sind keine Einkaufspreise beim Händler und keine regionalen Werte. Die Umrechnung ist das Verhältnis zweier Indexstände; ob und wie ein Vertrag Stoffpreise anpasst (Stoffpreisgleitklausel), regelt allein der Vertrag.' };
  const body = { ...kopf, bericht: D.meta.bericht, abgerufen: D.meta.abruf, monate: D.monate,
    reihen: gewaehlt.map((r) => ({ ...kennzahlen(r), werte: r.werte })), umrechnung: von ? umrechnen(D, gewaehlt[0], von, bis, betrag) : null, quelle_url: D.meta.url };
  const zeilen = []; for (const r of gewaehlt) D.monate.forEach((m, i) => zeilen.push({ reihe: r.id, name: r.name, monat: m, index: r.werte[i] }));
  return ausgabe(format, body, zeilen, kopf, 86400, 'baustoffpreise');
}
