// Vergabedaten aus Cloudflare D1 (Bindung VERGABE_DB), sonst aus public/data/vergabe.json.
// Die Datenbank füllt tools/vergabe/d1.mjs (Schema unten). Sie behält Zuschläge über das 60-Tage-Fenster der Datei hinaus;
// offene Ausschreibungen und Vorinformationen gelten nur, solange die Quelle sie im letzten Import führt.
// Eine Abfrage liest nur die Zeilen im Umkreis: Index über Breitenband (0,1 Grad) und Länge.
import { asset } from './core.js';

export const SCHEMA = `CREATE TABLE IF NOT EXISTS eintrag (typ TEXT NOT NULL, id TEXT NOT NULL, tag TEXT NOT NULL, frist_ende TEXT, band INTEGER, lon REAL, lat REAL, hash TEXT NOT NULL, daten TEXT NOT NULL, PRIMARY KEY (typ, id));
CREATE INDEX IF NOT EXISTS eintrag_ort ON eintrag (band, lon);
CREATE TABLE IF NOT EXISTS meta (schluessel TEXT PRIMARY KEY, wert TEXT NOT NULL);`;
export const band = (lat) => Math.floor(lat * 10);
export const fristEnde = (f) => (f ? (f.length > 10 ? f : f + 'T23:59') : null);
export const ZUSCHLAG_TAGE = 60; const OHNE_FRIST_TAGE = 21, VORAB_TAGE = 60;
const tagVor = (jetzt, n) => new Date(jetzt.getTime() - n * 864e5).toISOString().slice(0, 10);
const lokal = (jetzt) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' }).format(jetzt).replace(' ', 'T');

/** Gültiges Datum JJJJ-MM-TT oder null. */
export function seitPruefen(s) { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return null; const t = new Date(s + 'T00:00:00Z'); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s ? s : null; }

/** Daten im Umkreis in der Form von vergabe.json (mit _lage je Zeile, statistik und speicher); seit: Zuschläge ab diesem Tag. */
export async function vergabeDaten(ctx, lon, lat, km, jetzt = new Date(), seit = null) {
  const db = ctx.env && ctx.env.VERGABE_DB;
  if (db) { try { const d = await ausDatenbank(db, lon, lat, km, jetzt, seit); if (d) return d; } catch (e) { console.log('VERGABE_DB:', e && e.message); } }
  const d = await asset(ctx, '/data/vergabe.json');
  if (!seit) return { ...d, speicher: 'datei' };
  return { ...d, zuschlaege: d.zuschlaege.filter((x) => x.tag >= seit), zuschlaege_seit: seit > d.tage[0] ? seit : d.tage[0], speicher: 'datei' };
}

// Bänder Deutschlands (47,2 bis 55,1 Grad Nord): Für jedes schreibt der Import die Kennungen der offenen Einträge nach meta, auch leer
export const BAND_VON = 470, BAND_BIS = 551;

async function ausDatenbank(db, lon, lat, km, jetzt, seit) {
  const dLat = km / 111.195, dLon = km / (111.195 * Math.cos(lat * Math.PI / 180)), baender = [];
  for (let b = band(lat - dLat); b <= band(lat + dLat); b++) baender.push(b);
  const von = seit || tagVor(jetzt, ZUSCHLAG_TAGE), schluessel = ['kopf', ...baender.map((b) => 'offen:' + b)];
  const sql = `SELECT typ, daten FROM eintrag WHERE band IN (${baender.map(() => '?').join(',')}) AND lon BETWEEN ? AND ?
    AND ((typ = 'a' AND (frist_ende >= ? OR (frist_ende IS NULL AND tag >= ?))) OR (typ = 'z' AND tag >= ?) OR (typ = 'v' AND tag >= ?))`;
  const [m, r] = await db.batch([
    db.prepare(`SELECT schluessel, wert FROM meta WHERE schluessel IN (${schluessel.map(() => '?').join(',')})`).bind(...schluessel),
    db.prepare(sql).bind(...baender, lon - dLon, lon + dLon, lokal(jetzt), tagVor(jetzt, OHNE_FRIST_TAGE), von, tagVor(jetzt, VORAB_TAGE)),
  ]);
  const meta = Object.fromEntries((m.results || []).map((z) => [z.schluessel, z.wert]));
  if (!meta.kopf) return null;
  const kopf = JSON.parse(meta.kopf), offen = new Set();
  for (const b of baender) for (const k of (meta['offen:' + b] || '').split(' ')) if (k) offen.add(k);
  const ab = von < kopf.historie_ab ? kopf.historie_ab : von;
  const d = { ...kopf.kopf, statistik: kopf.statistik, tage: kopf.tage, ausschreibungen: [], zuschlaege: [], vorinformationen: [], speicher: 'd1', zuschlaege_seit: ab,
    zeitraum_tage: Math.round((Date.parse(kopf.tage[kopf.tage.length - 1]) - Date.parse(ab)) / 864e5) + 1 };
  for (const z of r.results || []) {
    const x = JSON.parse(z.daten);
    if (z.typ === 'z') d.zuschlaege.push(x); else if (offen.has(z.typ + ':' + x.id)) (z.typ === 'a' ? d.ausschreibungen : d.vorinformationen).push(x);
  }
  return d;
}
