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

// Am Punkt (?lat=&lon=): Warnungen der Gemeinde aus dem WFS dwd:Warnungen_Gemeinden (Punktfilter), feiner als die Kreisübersicht
const WFS_W = 'https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&typeNames=dwd:Warnungen_Gemeinden&propertyName=NAME,WARNCELLID,EVENT,SEVERITY,HEADLINE,DESCRIPTION,INSTRUCTION,ONSET,EXPIRES';
/** Warnungen am Punkt aus den WFS-Merkmalen, je Meldung einmal, schwerste zuerst. */
export function warnungenAmPunkt(features) {
  const aus = [], gesehen = new Set();
  for (const f of features) {
    const p = f.properties || {}, stufe = STUFE[String(p.SEVERITY || '').toLowerCase()]; if (!stufe) continue;
    const w = { ereignis: p.EVENT || null, ueberschrift: p.HEADLINE || null, stufe, von: p.ONSET || null, bis: p.EXPIRES || null, beschreibung: p.DESCRIPTION || null, hinweise: p.INSTRUCTION || null, gebiet: p.NAME || null };
    const k = [w.ereignis, w.stufe, w.von, w.bis].join('|'); if (gesehen.has(k)) continue; gesehen.add(k); aus.push(w);
  }
  return aus.sort((a, b) => b.stufe - a.stufe || vorab(a) - vorab(b));
}
async function amPunkt(url, holen) {
  const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
  if (!(lat >= 47 && lat <= 55.2 && lon >= 5.5 && lon <= 15.5)) return json({ error: 'lat und lon müssen in Deutschland liegen.' }, 400, 0);
  const u = `${WFS_W}&CQL_FILTER=${encodeURIComponent(`INTERSECTS(THE_GEOM,POINT(${lat.toFixed(4)} ${lon.toFixed(4)}))`)}`;
  try {
    const r = await holen(u, { headers: { 'user-agent': 'opendata-client' }, cf: { cacheTtlByStatus: { '200-299': 120, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('DWD HTTP ' + r.status);
    const w = warnungenAmPunkt((await r.json()).features || []);
    return json({ anfrage: { lat, lon }, gilt_fuer: 'Warngebiet der Gemeinde am Punkt', anzahl: w.length, stufe: w.reduce((m, x) => Math.max(m, x.stufe), 0), warnungen: w,
      stufen: { 1: 'Wetterwarnung', 2: 'Warnung vor markantem Wetter', 3: 'Unwetterwarnung', 4: 'Warnung vor extremem Unwetter' },
      quelle: 'Deutscher Wetterdienst: Wetterwarnungen auf Gemeindeebene (WFS dwd:Warnungen_Gemeinden)', lizenz: 'CC BY 4.0', abgerufen: new Date().toISOString() }, 200, 120);
  } catch (e) { return json({ error: 'Der Wetterdienst ist nicht erreichbar.' }, 502, 30); }
}

export async function onRequestGet(ctx = {}, holen = fetch) {
  const url = ctx.request ? new URL(ctx.request.url) : null;
  if (url && url.searchParams.has('lat')) return amPunkt(url, holen);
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
