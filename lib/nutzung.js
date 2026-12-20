// Nutzung zählen, ohne Personen zu erfassen (Möglichkeit B in docs/analyse/wert-2026-12.md).
// Je Anfrage ein Datenpunkt in Workers Analytics Engine (Bindung NUTZUNG, legt der Nutzer an): nur Schnittstelle,
// Herkunftsklasse und Status. Keine IP-Adresse, keine Koordinaten, keine Suchwörter, kein Referrer, kein Zeitstempel über den
// der Analytics Engine hinaus. Ohne Bindung tut die Funktion nichts.

// Pfad auf die Schnittstelle kürzen: /api/v1/ort → v1/ort, /ort/05162016-kaarst → ort/gemeinde
export function schnittstelle(pfad) {
  const p = String(pfad || '').replace(/\/+$/, '');
  let m = /^\/api\/(v1|live)\/([a-z0-9_-]+)/i.exec(p);
  if (m) return (m[1] + '/' + m[2]).toLowerCase();
  if (/^\/api(\/|$)/.test(p)) return 'api/' + ((/^\/api\/([a-z0-9_.-]+)/i.exec(p) || [])[1] || 'uebersicht').toLowerCase();
  if (p === '/ort' || p === '') return p === '/ort' ? 'ort/uebersicht' : 'andere';
  if (/^\/ort\/l\//.test(p)) return 'ort/land';
  if (/^\/ort\/k\//.test(p)) return 'ort/kreis';
  if (/^\/ort\/\d{8}-/.test(p)) return 'ort/gemeinde';
  return 'andere';
}

// Grobe Herkunft aus dem User-Agent, damit eigene Prüfläufe und Crawler die Zählung nicht verfälschen
export function herkunft(ua) {
  const u = String(ua || '');
  if (/opendata-client|HeadlessChrome|Playwright/i.test(u)) return 'pruefung';
  if (/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly/i.test(u)) return 'crawler';
  if (!u || /^(curl|python|node|go-http|axios|wget|java|okhttp|undici)/i.test(u)) return 'skript';
  return 'browser';
}

export function zaehlen(env, request, status) {
  const ds = env && env.NUTZUNG;
  if (!ds || typeof ds.writeDataPoint !== 'function') return false;
  try {
    const s = schnittstelle(new URL(request.url).pathname);
    ds.writeDataPoint({ blobs: [s, herkunft(request.headers.get('user-agent')), String(status || 0)], doubles: [1], indexes: [s] });
    return true;
  } catch (e) { return false; }
}
