// GET /api/live/strom  ->  aktuelle Stromerzeugung nach Energieträgern und Netzlast in Deutschland (SMARD)
import { json } from '../../../lib/core.js';

const BASE = 'https://www.smard.de/app/chart_data';
const LAST = 410;
const TRAEGER = [
  { id: 4067, name: 'Wind an Land', erneuerbar: true }, { id: 1225, name: 'Wind auf See', erneuerbar: true },
  { id: 4068, name: 'Photovoltaik', erneuerbar: true }, { id: 4066, name: 'Biomasse', erneuerbar: true },
  { id: 1226, name: 'Wasserkraft', erneuerbar: true }, { id: 1228, name: 'Sonstige Erneuerbare', erneuerbar: true },
  { id: 1223, name: 'Braunkohle', erneuerbar: false }, { id: 4069, name: 'Steinkohle', erneuerbar: false },
  { id: 4071, name: 'Erdgas', erneuerbar: false }, { id: 4070, name: 'Pumpspeicher', erneuerbar: false },
  { id: 1227, name: 'Sonstige Konventionelle', erneuerbar: false },
];
const get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(15000), cf: { cacheTtl: 600, cacheEverything: true } }); return r.ok ? r.json() : null; };
const reihe = async (id, ts) => { const d = await get(`${BASE}/${id}/DE/${id}_DE_quarterhour_${ts}.json`); return d && Array.isArray(d.series) ? new Map(d.series) : null; };

/** Jüngste Viertelstunde, für die alle gelieferten Reihen einen Wert haben. Werte sind MWh je Viertelstunde. */
export function juengste(reihen) {
  const da = reihen.filter(Boolean);
  if (!da.length) return null;
  const zeiten = [...da[0].keys()].sort((a, b) => b - a);
  return zeiten.find((t) => da.every((m) => m.get(t) != null)) ?? null;
}

export async function onRequestGet() {
  try {
    const idx = await get(`${BASE}/${LAST}/DE/index_quarterhour.json`);
    const wochen = idx && Array.isArray(idx.timestamps) ? idx.timestamps.slice(-2).reverse() : [];
    for (const ts of wochen) {
      const [last, ...erz] = await Promise.all([reihe(LAST, ts), ...TRAEGER.map((t) => reihe(t.id, ts))]);
      if (!last || erz.filter(Boolean).length < TRAEGER.length - 2) continue;
      const t = juengste([last, ...erz]);
      if (t == null) continue;
      const mw = (m) => Math.round(m.get(t) * 4);
      const traeger = TRAEGER.map((x, i) => (erz[i] ? { name: x.name, erneuerbar: x.erneuerbar, mw: mw(erz[i]) } : null)).filter(Boolean).sort((a, b) => b.mw - a.mw);
      const summe = traeger.reduce((s, x) => s + x.mw, 0), ern = traeger.filter((x) => x.erneuerbar).reduce((s, x) => s + x.mw, 0);
      return json({
        zeit: new Date(t).toISOString(), aufloesung: 'Viertelstunde, auf Megawatt umgerechnet',
        erzeugung_mw: summe, netzlast_mw: mw(last), anteil_erneuerbar_prozent: summe ? Math.round((ern / summe) * 1000) / 10 : null, traeger,
        fehlend: TRAEGER.filter((x, i) => !erz[i]).map((x) => x.name),
        quelle: 'Bundesnetzagentur | SMARD.de', lizenz: 'CC BY 4.0',
        hinweis: 'Vorläufige Werte der Übertragungsnetzbetreiber, rund eine Stunde verzögert. Erzeugung und Netzlast weichen wegen Stromhandel mit dem Ausland voneinander ab.',
      }, 200, 600);
    }
    return json({ error: 'SMARD liefert gerade keine vollständigen Werte.' }, 502, 60);
  } catch (e) {
    return json({ error: 'SMARD ist nicht erreichbar.' }, 502, 30);
  }
}
