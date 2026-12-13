// GET /api/v1/feed/fristen?lat=53.55&lon=9.99&umkreis=50&gewerk=elektro  ->  Abgabefristen der offenen Bauausschreibungen im Umkreis als Kalender (iCalendar). Zum Abonnieren; nichts wird gespeichert.
import { coords } from '../../../../lib/core.js';
import { vergabeDaten } from '../../../../lib/vergabedb.js';
import { vergabeImUmkreis, UMKREIS_STANDARD_KM, UMKREIS_MIN_KM, UMKREIS_MAX_KM, GEWERKE, GEWERK_SONST } from '../../../../lib/vergabe.js';

const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
const falt = (z) => { const t = []; let r = z; while (r.length > 73) { t.push(r.slice(0, 73)); r = ' ' + r.slice(73); } t.push(r); return t.join('\r\n'); };
const text = (t, status) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
const kennung = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

// Frist als Kalenderzeit: mit Uhrzeit ein Termin von 30 Minuten vor der Frist bis zur Frist (Ortszeit Berlin), ohne Uhrzeit ein ganztägiger Eintrag
export function fristZeilen(frist) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(frist || '')); if (!m) return null;
  const d = m[1] + m[2] + m[3];
  if (m[4] == null) { const n = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1)); return ['DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + n.toISOString().slice(0, 10).replace(/-/g, '')]; }
  const min = +m[4] * 60 + +m[5], ab = Math.max(0, min - 30), zz = (x) => String(x).padStart(2, '0');
  return ['DTSTART;TZID=Europe/Berlin:' + d + 'T' + zz(Math.floor(ab / 60)) + zz(ab % 60) + '00', 'DTEND;TZID=Europe/Berlin:' + d + 'T' + m[4] + m[5] + '00'];
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return text(c.error, 400);
  const roh = url.searchParams.get('umkreis'), km = roh == null ? UMKREIS_STANDARD_KM : Number(roh);
  if (!Number.isFinite(km) || km < UMKREIS_MIN_KM || km > UMKREIS_MAX_KM) return text('Parameter umkreis: Zahl in Kilometern.', 400);
  const g = (url.searchParams.get('gewerk') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (g.some((k) => !(k in GEWERKE) && k !== GEWERK_SONST)) return text('Parameter gewerk unbekannt.', 400);
  const jetzt = new Date();
  let v; try { v = vergabeImUmkreis(await vergabeDaten(ctx, c.lon, c.lat, Math.round(km), jetzt), c.lon, c.lat, Math.round(km), 200, jetzt, g.length ? g : null, url.searchParams.get('q')); } catch (e) { return text('Die Vergabedaten sind gerade nicht verfügbar.', 502); }
  const stempel = jetzt.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const name = 'Abgabefristen Bau, ' + v.umkreis_km + ' km' + (g.length ? ', ' + g.map((k) => (GEWERKE[k] || { name: 'Sonstige' }).name).join(', ') : '');
  const z = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Deutschland Digital Twin//Abgabefristen//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + esc(name), 'X-WR-TIMEZONE:Europe/Berlin', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:STANDARD', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:MEZ', 'END:STANDARD',
    'BEGIN:DAYLIGHT', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:MESZ', 'END:DAYLIGHT', 'END:VTIMEZONE'];
  let n = 0;
  for (const a of v.ausschreibungen.liste) {
    const zeit = fristZeilen(a.frist); if (!zeit) continue; n++;
    z.push('BEGIN:VEVENT', 'UID:frist-' + kennung(a.link || a.titel) + '@deutschland-digital-twin', 'DTSTAMP:' + stempel, ...zeit, 'SUMMARY:' + esc('Frist: ' + a.titel),
      'DESCRIPTION:' + esc([a.auftraggeber, a.kreis ? a.kreis + ' (' + a.entfernung_km + ' km)' : null, a.lose > 1 ? a.lose + ' Lose' : null, a.link ? 'Bekanntmachung: ' + a.link : null, a.unterlagen ? 'Unterlagen: ' + a.unterlagen : null, 'Maßgeblich ist die Frist in der Bekanntmachung des Auftraggebers. Quelle: ' + v.quelle + ', ' + v.lizenz + '.'].filter(Boolean).join('\n')),
      ...(a.link ? ['URL:' + a.link] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  z.push('END:VCALENDAR');
  return new Response(z.map(falt).join('\r\n') + '\r\n', { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*', 'x-eintraege': String(n) } });
}
