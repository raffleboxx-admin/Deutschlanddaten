// GET /api/live/warnungen  ->  amtliche Wetterwarnungen des DWD je Kreis (über Bright Sky)
import { json } from '../../../lib/core.js';

// Der DWD führt Eisenach noch getrennt; seit 2021 gehört die Stadt zum Wartburgkreis.
const ALT = { '16056': '16063' };
const STUFE = { minor: 1, moderate: 2, severe: 3, extreme: 4 };

/** Kreisschlüssel aus einer Warnzellen-Kennung des DWD: 1 = Kreis, 7 = Stadtteil, 8 = Gemeinde, danach der AGS. */
export const kreisVonZelle = (id) => {
  const s = String(id);
  if (s.length !== 9 || !'178'.includes(s[0])) return null;
  const ags = s.slice(1, 6);
  return ALT[ags] || ags;
};

const vorab = (w) => (/^VORABINFORMATION/.test(w.ereignis || '') ? 1 : 0);

export async function onRequestGet() {
  try {
    const res = await fetch('https://api.brightsky.dev/alerts', { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return json({ error: 'Der Wetterdienst antwortet gerade nicht.', status: res.status }, 502, 30);
    const d = await res.json(), kreise = {};
    for (const a of d.alerts || []) {
      if (a.status && a.status !== 'actual') continue;
      const stufe = STUFE[a.severity];
      if (!stufe) continue;
      const w = { ereignis: a.event_de || null, ueberschrift: a.headline_de || null, stufe, von: a.onset || a.effective || null, bis: a.expires || null };
      for (const ags of new Set((a.warn_cell_ids || []).map(kreisVonZelle).filter(Boolean))) {
        const k = (kreise[ags] = kreise[ags] || { stufe: 0, warnungen: [] });
        k.stufe = Math.max(k.stufe, stufe);
        if (!k.warnungen.some((x) => x.ereignis === w.ereignis && x.stufe === w.stufe && x.von === w.von && x.bis === w.bis)) k.warnungen.push(w);
      }
    }
    for (const k of Object.values(kreise)) k.warnungen.sort((a, b) => b.stufe - a.stufe || vorab(a) - vorab(b));
    return json({
      quelle: 'Deutscher Wetterdienst über Bright Sky', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString(),
      stufen: { 1: 'Wetterwarnung', 2: 'Warnung vor markantem Wetter', 3: 'Unwetterwarnung', 4: 'Warnung vor extremem Unwetter' },
      hinweis: 'Warnungen gelten für Gemeinden. Ein Kreis ist aufgeführt, sobald mindestens eine seiner Gemeinden betroffen ist.',
      anzahl_kreise: Object.keys(kreise).length, kreise,
    }, 200, 300);
  } catch (e) {
    return json({ error: 'Der Wetterdienst ist nicht erreichbar.' }, 502, 30);
  }
}
