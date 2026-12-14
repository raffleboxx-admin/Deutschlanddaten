// GET /api/live/warnungen  ->  amtliche Wetterwarnungen des DWD je Kreis (über Bright Sky; fällt Bright Sky aus, unmittelbar aus den CAP-Dateien des DWD)
import { json } from '../../../lib/core.js';
import { zipTexte } from '../../../lib/zip.js';

// Der DWD führt Eisenach noch getrennt; seit 2021 gehört die Stadt zum Wartburgkreis.
const ALT = { '16056': '16063' };
const STUFE = { minor: 1, moderate: 2, severe: 3, extreme: 4 };

/** Kreisschlüssel aus einer Warnzellen-Kennung des DWD: 1 = Kreis, 7 = Stadtteil, 8 = Gemeinde, 9 = Teil eines Kreises, danach der AGS. */
export const kreisVonZelle = (id) => {
  const s = String(id);
  if (s.length !== 9 || !'1789'.includes(s[0])) return null;
  const ags = s.slice(1, 6);
  return ALT[ags] || ags;
};

const vorab = (w) => (/^VORABINFORMATION/.test(w.ereignis || '') ? 1 : 0);

const CAP = 'https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_DWD_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMDWD_COMMUNEUNION_DE.zip';
const feld = (x, n) => { const m = new RegExp('<' + n + '>([^<]*)</' + n + '>').exec(x); return m ? m[1].trim() : null; };
/** Eine CAP-Meldung des DWD in die Form von Bright Sky (nur die genutzten Felder); Aufhebungen (msgType Cancel) bleiben weg. */
export function capAlsWarnung(xml) {
  if (feld(xml, 'msgType') === 'Cancel') return null;
  const info = xml.slice(xml.indexOf('<info>')), zellen = [...info.matchAll(/<valueName>WARNCELLID<\/valueName>\s*<value>(\d+)<\/value>/g)].map((m) => Number(m[1]));
  return { status: (feld(xml, 'status') || '').toLowerCase(), severity: (feld(info, 'severity') || '').toLowerCase(), event_de: feld(info, 'event'), headline_de: feld(info, 'headline'),
    onset: feld(info, 'onset'), effective: feld(info, 'effective'), expires: feld(info, 'expires'), warn_cell_ids: zellen };
}
async function meldungen(holen) {
  try { const res = await holen('https://api.brightsky.dev/alerts', { cf: { cacheTtl: 300, cacheEverything: true } });
    if (res.ok) { const d = await res.json(); if (Array.isArray(d.alerts)) return { alerts: d.alerts, quelle: 'Deutscher Wetterdienst über Bright Sky' }; } } catch (e) { /* weiter mit dem DWD */ }
  const res = await holen(CAP, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('DWD HTTP ' + res.status);
  const texte = await zipTexte(await res.arrayBuffer(), (n) => /\.xml$/i.test(n));
  return { alerts: texte.map((t) => capAlsWarnung(t.text)).filter(Boolean), quelle: 'Deutscher Wetterdienst (CAP-Dateien, opendata.dwd.de)' };
}

export async function onRequestGet(ctx = {}, holen = fetch) {
  try {
    const { alerts, quelle } = await meldungen(holen), kreise = {};
    for (const a of alerts) {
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
      quelle, lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString(),
      stufen: { 1: 'Wetterwarnung', 2: 'Warnung vor markantem Wetter', 3: 'Unwetterwarnung', 4: 'Warnung vor extremem Unwetter' },
      hinweis: 'Warnungen gelten für Gemeinden. Ein Kreis ist aufgeführt, sobald mindestens eine seiner Gemeinden betroffen ist.',
      anzahl_kreise: Object.keys(kreise).length, kreise,
    }, 200, 300);
  } catch (e) {
    return json({ error: 'Der Wetterdienst ist nicht erreichbar.' }, 502, 30);
  }
}
