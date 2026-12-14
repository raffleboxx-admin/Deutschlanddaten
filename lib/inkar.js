// INKAR des BBSR: rund 500 Kennzahlen je Kreis (Zeitreihen) und je Gemeinde (jüngster Wert). Aufbereitung: tools/inkar/build.py.
import { datei, kreiseGeo } from './dateien.js';
import { kreisAt } from './core.js';
import { gemeindeAusAssets } from './gemeinde.js';

const lade = async (ctx, p) => { const r = await datei(ctx, p); return r.ok ? r.json() : null; };
const letzter = (jahre, reihe) => { if (!reihe) return null; for (let i = reihe.length - 1; i >= 0; i--) if (reihe[i] != null) return { jahr: jahre[i], wert: reihe[i] }; return null; };
const erster = (jahre, reihe) => { if (!reihe) return null; for (let i = 0; i < reihe.length; i++) if (reihe[i] != null) return { jahr: jahre[i], wert: reihe[i] }; return null; };

export async function inkarMeta(ctx) { const m = await lade(ctx, '/data/inkar/meta.json'); if (!m) throw new Error('INKAR-Daten fehlen'); return m; }

export const fuss = (m) => ({ quelle: m.quelle, quelle_url: m.quelle_url, daten_url: m.daten_url, lizenz: m.lizenz, lizenz_url: m.lizenz_url, stand: m.stand, abgerufen: m.abruf, veraenderung: m.veraenderung, hinweis: m.hinweis });

/** Auswahl der Kennzahlen: kuerzel (Liste), thema (Teil des Themas) oder suche (Teil von Name oder Beschreibung), sonst alle. */
export function auswahl(m, { kuerzel, thema, suche } = {}) {
  let l = m.kennzahlen;
  if (kuerzel && kuerzel.length) { const s = new Set(kuerzel); l = l.filter((e) => s.has(e.kuerzel)); }
  if (thema) { const t = thema.toLowerCase(); l = l.filter((e) => (e.thema || '').toLowerCase().includes(t)); }
  if (suche) { const t = suche.toLowerCase(); l = l.filter((e) => (e.name + ' ' + (e.beschreibung || '')).toLowerCase().includes(t)); }
  return l;
}

/** Werte für einen Kreis und optional eine Gemeinde: je Kennzahl Zeitreihe des Kreises, jüngster Wert von Gemeinde, Land und Bund. */
export async function kennzahlenFuer(ctx, { kreis, gemeinde = null, liste, mitReihe = true }) {
  const m = await inkarMeta(ctx);
  const [K, L, G] = await Promise.all([lade(ctx, `/data/inkar/k/${kreis}.json`), lade(ctx, '/data/inkar/laender.json'), gemeinde ? lade(ctx, `/data/inkar/g/${gemeinde.slice(0, 5)}.json`) : null]);
  if (!K) return null;
  const g = G && gemeinde ? G[gemeinde] || null : null, land = L ? L[kreis.slice(0, 2)] || {} : {}, bund = L ? L.DG || {} : {};
  const kennzahlen = (liste || m.kennzahlen).map((e) => {
    const r = K[e.kuerzel], z = { kuerzel: e.kuerzel, name: e.name, beschreibung: e.beschreibung, thema: e.thema, grundlage: e.grundlage };
    if (gemeinde) z.gemeinde = g && g[e.kuerzel] != null ? { jahr: e.jahr_gemeinde, wert: g[e.kuerzel] } : null;
    z.kreis = letzter(e.jahre, r); z.kreis_frueher = r ? erster(e.jahre, r) : null;
    z.land = letzter(e.jahre, land[e.kuerzel]); z.bund = letzter(e.jahre, bund[e.kuerzel]);
    if (mitReihe && r) z.reihe_kreis = e.jahre.map((j, i) => [j, r[i]]).filter((x) => x[1] != null);
    return z;
  }).filter((z) => z.kreis || z.gemeinde);
  return { kreis, gemeinde: gemeinde ? { ags: gemeinde, mit_werten: !!g } : null, anzahl: kennzahlen.length, kennzahlen, ...fuss(m) };
}

/** Jüngster Wert einer Kennzahl für alle Kreise (für die Kreiskarte), dazu Bund. */
export async function alleKreise(ctx, e) {
  const kr = await lade(ctx, '/data/kreise.json'); if (!kr) throw new Error('Kreisliste fehlt');
  const [W, L] = await Promise.all([Promise.all(kr.map((k) => lade(ctx, `/data/inkar/k/${k.ags}.json`).then((K) => [k.ags, K ? letzter(e.jahre, K[e.kuerzel]) : null]))), lade(ctx, '/data/inkar/laender.json')]);
  const werte = {}, jahre = new Set(); for (const [ags, z] of W) { werte[ags] = z ? z.wert : null; if (z) jahre.add(z.jahr); }
  return { werte, jahre: [...jahre].sort(), bund: letzter(e.jahre, ((L || {}).DG || {})[e.kuerzel]) };
}

/** Kreis und Gemeinde zu einer Koordinate. */
export async function orteAm(ctx, lon, lat) {
  const kreis = kreisAt(await kreiseGeo(ctx), lon, lat); if (!kreis) return null;
  const g = await gemeindeAusAssets(ctx, lon, lat, kreis).catch(() => null);
  return { kreis: g && g.gefunden ? g.kreis : kreis, gemeinde: g && g.gefunden ? g.ags : null, gemeinde_name: g && g.gefunden ? g.name : null };
}
