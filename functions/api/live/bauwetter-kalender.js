// GET /api/live/bauwetter-kalender?lat=&lon=  ->  Bauwetter als Kalender (iCalendar): je Tag mit Frost, viel Regen oder starken Böen ein ganztägiger Eintrag. Zum Abonnieren im Kalender; nichts wird gespeichert.
import { onRequestGet as bauwetter } from './bauwetter.js';

const KURZ = { frost: 'Frost', kalt: 'unter 5 °C', nachtfrost: 'Nachtfrost', regen: 'viel Regen', boeen: 'starke Böen', sturm: 'Sturmböen' };
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const falt = (z) => { const t = []; let r = z; while (r.length > 73) { t.push(r.slice(0, 73)); r = ' ' + r.slice(73); } t.push(r); return t.join('\r\n'); };

export async function onRequestGet(ctx) {
  const r = await bauwetter(ctx), j = await r.json();
  if (!r.ok) return new Response(j.error || 'Nicht verfügbar.', { status: r.status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const stempel = j.abgerufen.replace(/[-:]/g, '').slice(0, 15) + 'Z', ort = j.anfrage.lat.toFixed(2) + ',' + j.anfrage.lon.toFixed(2);
  const z = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Deutschland Digital Twin//Bauwetter//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Bauwetter ' + esc(j.station || ort), 'REFRESH-INTERVAL;VALUE=DURATION:PT3H', 'X-PUBLISHED-TTL:PT3H'];
  for (const t of j.tage) {
    if (!t.merkmale.length) continue;
    const d = t.tag.replace(/-/g, ''), n = new Date(t.tag + 'T12:00:00Z'); n.setUTCDate(n.getUTCDate() + 1);
    z.push('BEGIN:VEVENT', 'UID:bauwetter-' + d + '-' + ort + '@deutschland-digital-twin', 'DTSTAMP:' + stempel, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + n.toISOString().slice(0, 10).replace(/-/g, ''),
      'SUMMARY:' + esc('Bauwetter: ' + t.merkmale.map((k) => KURZ[k]).join(', ')),
      'DESCRIPTION:' + esc(`Arbeitszeit 6 bis 18 Uhr: ${t.temperatur_min} bis ${t.temperatur_max} °C, ${t.niederschlag_mm} mm Niederschlag, Böen bis ${t.boeen_max_kmh ?? '–'} km/h.\nVorhersage, keine Entscheidung vor Ort. Quelle: ${j.quelle}, ${j.lizenz}.`), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  z.push('END:VCALENDAR');
  return new Response(z.map(falt).join('\r\n') + '\r\n', { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' } });
}
