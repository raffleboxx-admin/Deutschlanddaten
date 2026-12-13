// GET /api/v1/feed/vergabe?lat=53.55&lon=9.99&umkreis=50&gewerk=elektro  ->  offene Bauausschreibungen im Umkreis als Atom-Feed (für Feedreader und Outlook; nichts wird gespeichert)
import { coords } from '../../../../lib/core.js';
import { vergabeDaten } from '../../../../lib/vergabedb.js';
import { vergabeImUmkreis, UMKREIS_STANDARD_KM, UMKREIS_MIN_KM, UMKREIS_MAX_KM, GEWERKE, GEWERK_SONST } from '../../../../lib/vergabe.js';

const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const text = (t, status) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return text(c.error, 400);
  const roh = url.searchParams.get('umkreis'), km = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(km) || km < UMKREIS_MIN_KM || km > UMKREIS_MAX_KM) return text('Parameter umkreis: Zahl in Kilometern.', 400);
  const g = (url.searchParams.get('gewerk') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (g.some((k) => !(k in GEWERKE) && k !== GEWERK_SONST)) return text('Parameter gewerk unbekannt.', 400);
  let v; try { v = vergabeImUmkreis(await vergabeDaten(ctx, c.lon, c.lat, Math.round(km)), c.lon, c.lat, Math.round(km), 200, new Date(), g.length ? g : null, url.searchParams.get('q')); } catch (e) { return text('Die Vergabedaten sind gerade nicht verfügbar.', 502); }
  const liste = [...v.ausschreibungen.liste].sort((a, b) => (a.veroeffentlicht < b.veroeffentlicht ? 1 : -1)).slice(0, 60);
  const titel = 'Bauausschreibungen im Umkreis von ' + v.umkreis_km + ' km' + (g.length ? ' · ' + g.map((k) => (GEWERKE[k] || { name: 'Sonstige' }).name).join(', ') : '') + (v.suche ? ' · „' + v.suche.join(' ') + '“' : '');
  const eintrag = (a) => `<entry><id>${x(a.link)}</id><title>${x(a.titel)}</title><link href="${x(a.link)}"/><updated>${x(a.veroeffentlicht)}T06:00:00Z</updated><summary>${x([a.auftraggeber, a.kreis + ' (' + a.entfernung_km + ' km)', a.frist ? 'Frist ' + a.frist.replace('T', ' ') : null, a.unterlagen ? 'Unterlagen: ' + a.unterlagen : null].filter(Boolean).join(' · '))}</summary></entry>`;
  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><id>${x(url.href)}</id><title>${x(titel)}</title><subtitle>${x('Quelle: ' + v.quelle + ', ' + v.lizenz + '. ' + v.stand + '. Lage auf Postleitzahl oder Kreis genau; maßgeblich ist die Bekanntmachung beim Auftraggeber.')}</subtitle><link rel="self" href="${x(url.href)}"/><link href="${x(new URL('/', url).href)}"/><updated>${x((liste[0] || { veroeffentlicht: new Date().toISOString().slice(0, 10) }).veroeffentlicht)}T06:00:00Z</updated><author><name>Deutschland Digital Twin</name></author>${liste.map(eintrag).join('')}</feed>`;
  return new Response(xml, { headers: { 'content-type': 'application/atom+xml; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' } });
}
