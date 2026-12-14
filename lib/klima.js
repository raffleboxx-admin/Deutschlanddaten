// Klima am Ort: vieljährige Mittel 1991–2020 des DWD je 1-km-Zelle (tools/klima/build.py) und der jüngste
// berechnete Tageswert für den Boden an der nächsten DWD-Station (Frosteindringtiefe, Bodentemperatur, Bodenfeuchte).
import { datei, massstab } from './dateien.js';
import { laea } from './gitter.js';

const CDC = 'https://opendata.dwd.de/climate_environment/CDC/derived_germany/soil/daily/recent/';
const CACHE = { cacheTtlByStatus: { '200-299': 21600, '300-599': 0 }, cacheEverything: true };

/** Werte der Zelle aus einem Block (Aufbau siehe tools/klima/build.py). */
export function klimaAusBlock(meta, buf, cx, cy) {
  const R = meta.raster, n = R.block * R.block, pos = (cy % R.block) * R.block + (cx % R.block);
  const dv = buf && buf.byteLength >= 2 * n * meta.felder.length ? new DataView(buf) : null;
  const werte = {};
  meta.felder.forEach((f, i) => {
    const c = dv ? dv.getInt16(2 * (i * n + pos), true) : meta.leer;
    werte[f.id] = { name: f.name, wert: c === meta.leer ? null : c / f.faktor, einheit: f.einheit };
  });
  return werte;
}

export async function klimaAm(ctx, lon, lat) {
  const m = await datei(ctx, '/data/klima/meta.json'); if (!m.ok) throw new Error('Klimadaten fehlen');
  const meta = await m.json(), R = meta.raster, [x, y] = laea(lon, lat);
  const cx = Math.floor((x - R.x0) / R.zelle_m), cy = Math.floor((y - R.y0) / R.zelle_m);
  let buf = null;
  if (cx >= 0 && cy >= 0 && cx < R.spalten && cy < R.zeilen) {
    const r = await datei(ctx, `/data/klima/b/${Math.floor(cx / R.block)}_${Math.floor(cy / R.block)}.bin`);
    if (r.ok) buf = await r.arrayBuffer();
  }
  const werte = klimaAusBlock(meta, buf, cx, cy), leer = Object.values(werte).every((w) => w.wert == null);
  return { zeitraum: meta.zeitraum, gilt_fuer: 'Rasterzelle 1 km × 1 km', werte, ...(leer ? { hinweis_zelle: 'Für diese Zelle liegt kein Wert vor (außerhalb Deutschlands oder am Rand).' } : {}),
    hinweis: meta.hinweis, quelle: meta.quelle, quelle_url: meta.quelle_url, lizenz: meta.lizenz, stand: meta.stand };
}

/** Letzte Zeile einer Tagesdatei der Bodenwerte (Semikolon, Kopfzeile, Fehlwert -999). */
export function bodenAusText(text) {
  const z = text.split(/\r?\n/).filter((l) => l.trim());
  if (z.length < 2) return null;
  const kopf = z[0].split(';').map((s) => s.trim()), t = z[z.length - 1].split(';').map((s) => s.trim());
  const w = (k) => { const i = kopf.indexOf(k); if (i < 0) return null; const v = Number(t[i]); return Number.isFinite(v) && v > -999 ? v : null; };
  const d = t[kopf.indexOf('Datum')] || '';
  if (!/^\d{8}$/.test(d)) return null;
  return { datum: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
    frosteindringtiefe_cm: w('ZFUMI'), auftauschicht_cm: w('ZTUMI'),
    bodentemperatur_c: { '5_cm': w('TS05'), '10_cm': w('TS10'), '20_cm': w('TS20'), '50_cm': w('TS50'), '100_cm': w('TS100') },
    bodenfeuchte_prozent_nfk: { lehmiger_schluff_0_60_cm: w('BFGL_AG'), sand_0_60_cm: w('BFGS_AG') } };
}

async function gunzip(buf) {
  const s = new Response(buf).body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).text();
}

export async function bodenAm(ctx, lon, lat, holen = fetch) {
  const r = await datei(ctx, '/data/klima/boden_stationen.json'); if (!r.ok) throw new Error('Bodenstationen fehlen');
  const d = await r.json(), { kx, ky } = massstab(lat);
  const naechste = d.stationen.map((s) => ({ s, m: Math.hypot((s[3] - lon) * kx, (s[2] - lat) * ky) })).sort((a, b) => a.m - b.m).slice(0, 3);
  for (const { s, m } of naechste) {
    try {
      const a = await holen(`${CDC}derived_germany_soil_daily_recent_v2_${s[0]}.txt.gz`, { cf: CACHE, headers: { 'user-agent': 'opendata-client' } });
      if (!a.ok) continue;
      const w = bodenAusText(await gunzip(await a.arrayBuffer()));
      if (!w) continue;
      return { station: { id: s[0], name: s[1], lat: s[2], lon: s[3], hoehe_m: s[4], entfernung_km: Math.round(m / 100) / 10 }, ...w,
        hinweis: 'Vom DWD mit Agrarmodellen (AMBETI, AMBAV) aus den Messungen der Station berechnet, für einen typischen Boden ohne Bewuchs (Temperatur, Frost) bzw. unter Gras (Feuchte, in Prozent der nutzbaren Feldkapazität). Frosteindringtiefe am Mittag. Erscheint mit ein bis zwei Tagen Verzug; Boden, Bewuchs und Schnee am Grundstück können stark abweichen.',
        quelle: 'Deutscher Wetterdienst, Climate Data Center: berechnete Tageswerte für Boden', quelle_url: CDC, lizenz: 'CC BY 4.0' };
    } catch { /* nächste Station */ }
  }
  throw new Error('Bodenwerte nicht erreichbar');
}
