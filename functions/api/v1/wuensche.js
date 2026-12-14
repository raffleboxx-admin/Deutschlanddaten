// GET  /api/v1/wuensche                 ->  freigegebene öffentliche Wünsche und Fragen mit Antworten
// POST /api/v1/wuensche {text, name?, email?, oeffentlich?}  ->  neuer Wunsch; erscheint erst nach Freigabe
// Verwaltung (Kopfzeile authorization: Bearer <ADMIN_TOKEN>): GET ?alle=1 zeigt alles; POST {aktion:"bearbeiten", id, status?, antwort?, loeschen?}
import { json } from '../../../lib/core.js';
import { pruefe, speichere, alle, bearbeite, sichtbar, GRENZEN } from '../../../lib/wuensche.js';

const HINWEIS = 'Einsendungen erscheinen erst nach Freigabe durch den Betreiber. Gespeichert werden Text, auf Wunsch ein Name und eine E-Mail-Adresse, und das Datum; keine IP-Adresse. Die E-Mail-Adresse sieht nur der Betreiber, sie erscheint nie auf der Seite oder in dieser Schnittstelle.';
const darf = (ctx) => { const t = ctx.env.ADMIN_TOKEN, h = ctx.request.headers.get('authorization') || ''; return !!t && t.length >= 16 && h === 'Bearer ' + t; };
const AUS = { eingerichtet: false, hinweis: 'Der Speicher für Einsendungen ist noch nicht eingerichtet. Bis dahin bitte per E-Mail oder als Meldung auf GitHub.' };

export async function onRequestGet(ctx) {
  const kv = ctx.env.WUENSCHE;
  if (!kv) return json({ ...AUS, anzahl: 0, wuensche: [], grenzen: GRENZEN }, 200, 60);
  try {
    const liste = await alle(kv);
    if (new URL(ctx.request.url).searchParams.get('alle')) return darf(ctx) ? json({ eingerichtet: true, anzahl: liste.length, wuensche: liste }, 200, 0) : json({ error: 'Nur mit gültigem Verwaltungsschlüssel.' }, 401, 0);
    const frei = liste.filter((e) => e.status === 'frei' && e.oeffentlich).map(sichtbar);
    return json({ eingerichtet: true, anzahl: frei.length, wuensche: frei, grenzen: GRENZEN, hinweis: HINWEIS }, 200, 60);
  } catch (e) { return json({ error: 'Die Einsendungen sind gerade nicht lesbar.' }, 502, 0); }
}

export async function onRequestPost(ctx) {
  const kv = ctx.env.WUENSCHE;
  if (!kv) return json({ error: AUS.hinweis, eingerichtet: false }, 503, 0);
  let roh; try { roh = await ctx.request.json(); } catch (e) { return json({ error: 'Erwartet wird JSON.' }, 400, 0); }
  try {
    if (roh && roh.aktion === 'bearbeiten') {
      if (!darf(ctx)) return json({ error: 'Nur mit gültigem Verwaltungsschlüssel.' }, 401, 0);
      const r = await bearbeite(kv, roh); return r.fehler ? json({ error: r.fehler }, r.status, 0) : json(r, 200, 0);
    }
    const p = pruefe(roh); if (p.fehler) return json({ error: p.fehler }, 400, 0);
    const s = await speichere(kv, p.eintrag); if (s.fehler) return json({ error: s.fehler }, 429, 0);
    return json({ ok: true, id: p.eintrag.id, oeffentlich: p.eintrag.oeffentlich, hinweis: p.eintrag.oeffentlich ? 'Danke. Der Eintrag erscheint nach der Freigabe.' : 'Danke. Der Eintrag geht nur an den Betreiber und erscheint nicht auf der Seite.' }, 201, 0);
  } catch (e) { return json({ error: 'Die Einsendung konnte nicht gespeichert werden.' }, 502, 0); }
}
export const onRequestOptions = () => new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400' } });
