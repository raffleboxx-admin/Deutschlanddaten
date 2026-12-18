// Aufzüge und Rolltreppen an Bahnhöfen im Umkreis (v1/aufzuege) aus FaSta v2 der DB InfraGO (DB API Marketplace, CC BY 4.0).
// Braucht die Geheimnisse DB_CLIENT_ID und DB_API_KEY (Cloudflare Pages, legt der Nutzer an); ohne sie meldet die Schnittstelle eingerichtet: false.
export const FASTA = 'https://apis.deutschebahn.com/db-api-marketplace/apis/fasta/v2';
export const QUELLE = 'DB InfraGO AG, FaSta – Station Facilities Status (DB API Marketplace)';
export const LIZENZ = 'CC BY 4.0';
export const RADIUS_M = 1500;
const ZUSTAND = { ACTIVE: 'in Betrieb', INACTIVE: 'außer Betrieb', UNKNOWN: 'unbekannt' };
const ART = { ELEVATOR: 'Aufzug', ESCALATOR: 'Rolltreppe' };
export const HINWEIS = 'Zustand der Aufzüge und Rolltreppen an Bahnhöfen der DB im Umkreis, wie die DB ihn meldet (alle paar Minuten neu). Aufzüge anderer Betreiber (U-Bahn, Straßenbahn) fehlen.';

const entf = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r; return Math.round(Math.sqrt(x * x + y * y) * 6371000); };

/** Antwort von /facilities zu Stationen ordnen: nächste zuerst, je Station Anlagen mit Zustand. */
export function ordnen(anlagen, lon, lat, radius = RADIUS_M) {
  const je = new Map();
  for (const a of anlagen || []) {
    if (typeof a.geocoordX !== 'number' || typeof a.geocoordY !== 'number') continue;
    const m = entf(lon, lat, a.geocoordX, a.geocoordY); if (m > radius) continue;
    const s = je.get(a.stationnumber) || { nummer: a.stationnumber, name: null, entfernung_m: m, anlagen: [] };
    s.entfernung_m = Math.min(s.entfernung_m, m);
    s.anlagen.push({ art: ART[a.type] || a.type, beschreibung: a.description || null, zustand: ZUSTAND[a.state] || 'unbekannt', grund: a.stateExplanation && a.state !== 'ACTIVE' ? a.stateExplanation : null, wieder_ab: a.operationalResumeDate || null });
    je.set(a.stationnumber, s);
  }
  return [...je.values()].sort((a, b) => a.entfernung_m - b.entfernung_m).map((s) => ({ ...s, ausser_betrieb: s.anlagen.filter((x) => x.zustand === 'außer Betrieb').length }));
}

export async function aufzuegeAm(ctx, lon, lat, holen = fetch) {
  const id = ctx.env && ctx.env.DB_CLIENT_ID, key = ctx.env && ctx.env.DB_API_KEY;
  if (!id || !key) return { eingerichtet: false, hinweis: 'Für diese Angabe braucht die Seite einen Zugang zum DB API Marketplace; er ist noch nicht eingerichtet.', quelle: QUELLE, lizenz: LIZENZ };
  const h = { 'DB-Client-ID': id, 'DB-Api-Key': key, accept: 'application/json', 'user-agent': 'opendata-client' };
  const dy = RADIUS_M / 111320, dx = dy / Math.cos((lat * Math.PI) / 180);
  const r = await holen(`${FASTA}/facilities?area=${[lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(5)).join(',')}`, { headers: h, cf: { cacheTtlByStatus: { '200-299': 300, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('FaSta ' + r.status);
  const stationen = ordnen(await r.json(), lon, lat).slice(0, 3);
  await Promise.all(stationen.map(async (s) => {
    try { const q = await holen(`${FASTA}/stations/${s.nummer}`, { headers: h, cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true }, signal: AbortSignal.timeout(8000) }); if (q.ok) s.name = (await q.json()).name || null; } catch (e) { /* ohne Namen */ }
  }));
  return { eingerichtet: true, radius_m: RADIUS_M, stationen, stand: new Date().toISOString(), hinweis: HINWEIS, quelle: QUELLE, lizenz: LIZENZ };
}
