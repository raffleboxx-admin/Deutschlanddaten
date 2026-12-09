// GET /api/v1/ort?lat=50.94&lon=6.96  ->  Ortsauskunft: alles, was an dieser Koordinate gilt, in einer Antwort.
// Bündelt die anderen Schnittstellen. Jeder Block trägt Quelle, Stand und Lizenz; fällt ein Dienst aus, steht dort "fehler" statt eines Werts.
// Bewusst keine Gesamtnote und keine Aussage über Bewohner: nur Sachangaben zum Ort.
import { json, coords, asset, kreisAt, profile } from '../../../lib/core.js';
import { zelleAusAssets } from '../../../lib/gitter.js';
import * as wetter from '../live/wetter.js';
import * as warnungen from '../live/warnungen.js';
import * as radar from '../live/radar.js';
import * as luft from '../live/luft.js';
import * as hochwasser from '../live/hochwasser.js';

const km = (lat1, lon1, lat2, lon2) => { const r = Math.PI / 180, x = (lon2 - lon1) * r * Math.cos(((lat1 + lat2) / 2) * r), y = (lat2 - lat1) * r; return Math.round(Math.sqrt(x * x + y * y) * 6371 * 10) / 10; };
const naechste = (liste, c) => liste.map((s) => ({ ...s, entfernung_km: km(c.lat, c.lon, s.lat, s.lon) })).sort((a, b) => a.entfernung_km - b.entfernung_km)[0];

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), c = coords(url);
  if (c.error) return json({ error: c.error }, 400, 0);
  const [geo, meta, kreise] = await Promise.all([asset(ctx, '/data/kreise_geo.json'), asset(ctx, '/data/ebenen.json'), asset(ctx, '/data/kreise.json')]);
  const ags = kreisAt(geo, c.lon, c.lat);
  if (!ags) return json({ error: 'Für diese Koordinate wurde kein Kreis gefunden.' }, 404, 3600);
  const ruf = async (mod, pfad) => { try { const r = await mod.onRequestGet({ ...ctx, request: new Request(new URL(pfad, url)) }); const j = await r.json(); return r.ok ? j : { fehler: j.error || 'Dienst nicht erreichbar.' }; } catch (e) { return { fehler: 'Dienst nicht erreichbar.' }; } };
  const q = `?lat=${c.lat}&lon=${c.lon}`;
  const [W, WA, R, L, H, G] = await Promise.all([ruf(wetter, '/api/live/wetter' + q), ruf(warnungen, '/api/live/warnungen'), ruf(radar, '/api/live/radar' + q), ruf(luft, '/api/live/luft'), ruf(hochwasser, '/api/live/hochwasser'),
    zelleAusAssets(ctx, c.lon, c.lat).catch(() => ({ fehler: 'Gitterdaten nicht erreichbar.' }))]);
  const p = profile(meta, kreise, ags);

  const jetzt = {};
  jetzt.wetter = W.fehler ? W : { ...W, lizenz: 'CC BY 4.0' };
  jetzt.warnungen = WA.fehler ? WA : { gilt_fuer: 'Kreis', stufe: (WA.kreise[ags] || {}).stufe || 0, warnungen: (WA.kreise[ags] || {}).warnungen || [], stufen: WA.stufen, hinweis: WA.hinweis, quelle: WA.quelle, lizenz: WA.lizenz, abgerufen: WA.abgerufen };
  if (R.fehler) jetzt.niederschlag = R; else {
    const mess = R.reihe.filter((x) => x.art === 'Messung').pop() || R.reihe[0], vor = R.reihe.filter((x) => x.art === 'Vorhersage');
    jetzt.niederschlag = { gilt_fuer: 'Radarzelle 1 km', jetzt_mm_je_stunde: mess.mm_je_stunde, zeit: mess.zeit, vorhersage_bis: vor.length ? vor[vor.length - 1].zeit : null, vorhersage_hoechstwert_mm_je_stunde: vor.length ? Math.max(...vor.map((x) => x.mm_je_stunde)) : null, reihe: R.reihe, einheit: R.einheit, hinweis: R.hinweis, quelle: R.quelle, lizenz: R.lizenz };
  }
  if (L.fehler) jetzt.luft = L; else { const s = naechste(L.stationen, c); jetzt.luft = { gilt_fuer: 'nächste Messstation', station: s.name, ort: s.ort, art: s.art, entfernung_km: s.entfernung_km, index: s.index, klasse: s.klasse, werte: s.werte, stunde_ab: s.stunde_ab, einheit: L.einheit, hinweis: L.hinweis + ' Die Station steht nicht an der angefragten Koordinate; je weiter entfernt, desto weniger sagt ihr Wert über den Ort.', quelle: L.quelle, lizenz: L.lizenz }; }
  if (H.fehler) jetzt.hochwasser = H; else { const s = naechste(H.pegel, c); jetzt.hochwasser = { gilt_fuer: 'nächster Pegel der Länder', pegel: s.name, gewaesser: s.gewaesser, entfernung_km: s.entfernung_km, klasse: s.klasse, klassenname: s.klassenname, zeit_ortszeit: s.zeit_ortszeit, link: s.link, hinweis: H.hinweis + ' Der nächste Pegel muss nicht an dem Gewässer liegen, das den Ort betrifft.', quelle: H.quelle, lizenz: H.lizenz, stand: H.stand }; }

  return json({
    anfrage: { lat: c.lat, lon: c.lon },
    hinweis: 'Sachangaben zum Ort aus offenen amtlichen Quellen. Keine Gesamtbewertung, keine Aussage über Bewohner, keine Auskunft zur Versicherbarkeit. Die Koordinate wird nicht gespeichert.',
    kreis: { ags: p.ags, name: p.name, typ: p.typ, land: p.land, einwohner: p.einwohner },
    jetzt,
    nachbarschaft_1km: G,
    starkregen: { art: 'Kartendienst, keine Zahl je Punkt', dienst: 'https://sgx.geodatenzentrum.de/wms_starkregen', ebenen: { aussergewoehnlich: 'tiefe_agw', extrem: 'tiefe_extrem' }, abdeckung: 'ohne Bayern und Baden-Württemberg',
      hinweis: 'Simulation möglicher Überflutungstiefen bei Starkregen, ohne Kanalnetz und Versickerung. Hinweiskarte, ersetzt keine Prüfung vor Ort.', quelle: 'Hinweiskarte Starkregengefahren, © BKG', lizenz: 'dl-de/by-2-0' },
    kreiswerte: { gilt_fuer: 'ganzer Kreis', module: p.module },
  }, 200, 300);
}
