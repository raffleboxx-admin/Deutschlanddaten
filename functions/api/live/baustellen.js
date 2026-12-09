// GET /api/live/baustellen  ->  gemeldete Baustellen und Sperrungen aus Hamburg, Baden-Württemberg und Berlin
// Nur diese drei Länder bieten die Daten offen lizenziert und ohne Anmeldung an (docs/recherche/bauprojekte.md, Abschnitt 4).
import { json } from '../../../lib/core.js';

const kurz = (t, n = 600) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t ? (t.length > n ? t.slice(0, n - 1) + '…' : t) : null; };
const r5 = c => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];
const ok = c => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && c[0] > 5 && c[0] < 16 && c[1] > 47 && c[1] < 56;
const tagDe = s => { const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
const tagIso = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : null;
const mitte = l => l[Math.floor(l.length / 2)];

export const QUELLEN = {
  HH: { land: 'Hamburg', url: 'https://geodienste.hamburg.de/hh_wfs_baustellen?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&typename=de.hh.up:baustelle&outputFormat=application/geo%2Bjson&srsName=EPSG:4326',
    quelle: 'Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende (Baustellen-WFS)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, c = f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates; if (!ok(c)) return null;
      return { titel: kurz(p.titel, 160), art: 'Baustelle', sperrung: null, von: tagDe(p.baubeginn), bis: tagDe(p.bauende), text: kurz([p.anlass, p.umfang].filter(Boolean).join('. ')), traeger: kurz(p.organisation, 120), punkt: r5(c), linie: null }; } },
  BW: { land: 'Baden-Württemberg', url: 'https://api.mobidata-bw.de/datasets/traffic/roadworks/roadworks_geojson.json',
    quelle: 'MobiData BW (Baustellen und Sperrungen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; const l = g.type === 'LineString' ? g.coordinates.filter(ok).map(r5) : null, c = g.type === 'Point' ? g.coordinates : l && l.length ? mitte(l) : null; if (!ok(c)) return null;
      return { titel: kurz(p.street, 160), art: 'Baustelle', sperrung: p.type === 'ROAD_CLOSED' ? 'Straße gesperrt' : null, von: tagIso(p.starttime), bis: tagIso(p.endtime), text: kurz(p.description), traeger: null, punkt: r5(c), linie: l && l.length > 1 ? l : null }; } },
  BE: { land: 'Berlin', url: 'https://api.viz.berlin.de/daten/baustellen_sperrungen_viz.json',
    quelle: 'Verkehrsinformationszentrale Berlin (Baustellen und Sperrungen)', lizenz: 'dl-de/by-2-0',
    lies(f) { const p = f.properties || {}, g = f.geometry || {}; if (!['Baustelle', 'Bauarbeiten', 'Sperrung'].includes(p.subtype)) return null; // Störungen und Gefahrenmeldungen sind keine Baustellen
      const gs = g.type === 'GeometryCollection' ? g.geometries || [] : [g], pt = gs.find(x => x.type === 'Point'), ln = gs.find(x => x.type === 'LineString');
      const l = ln ? ln.coordinates.filter(ok).map(r5) : null, c = pt ? pt.coordinates : l && l.length ? mitte(l) : null; if (!ok(c)) return null; const v = p.validity || {};
      return { titel: kurz(p.street, 160), art: p.subtype === 'Sperrung' ? 'Sperrung' : 'Baustelle', sperrung: p.severity && p.severity !== 'keine Sperrung' ? p.severity : null, von: tagIso(v.from), bis: tagIso(v.to), text: kurz([p.section, p.content].filter(Boolean).join('. ')), traeger: null, punkt: r5(c), linie: l && l.length > 1 ? l : null }; } },
};

async function lade(kz, heute) {
  const q = QUELLEN[kz], res = await fetch(q.url, { cf: { cacheTtl: 900, cacheEverything: true } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const d = await res.json(), out = []; let i = 0;
  for (const f of d.features || []) {
    const b = q.lies(f); i++; if (!b) continue;
    if (b.bis && b.bis < heute) continue; // abgelaufene Meldungen nicht zeigen
    out.push({ id: kz + '-' + i, land: kz, ...b, geplant: !!(b.von && b.von > heute) });
  }
  return { out, gesamt: (d.features || []).length };
}

export async function onRequestGet() {
  const heute = new Date().toISOString().slice(0, 10), kzs = Object.keys(QUELLEN);
  const erg = await Promise.allSettled(kzs.map(k => lade(k, heute)));
  const baustellen = [], quellen = kzs.map((k, i) => {
    const q = QUELLEN[k], e = erg[i], basis = { kuerzel: k, land: q.land, quelle: q.quelle, lizenz: q.lizenz };
    if (e.status !== 'fulfilled') return { ...basis, fehler: 'Der Dienst antwortet gerade nicht.' };
    baustellen.push(...e.value.out); return { ...basis, anzahl: e.value.out.length, in_quelle: e.value.gesamt };
  });
  if (!baustellen.length) return json({ error: 'Keiner der drei Baustellendienste antwortet gerade.', quellen }, 502, 60);
  return json({
    abgerufen: new Date().toISOString(), stand: 'laufend gepflegt von den Ländern; hier höchstens 15 Minuten zwischengespeichert',
    hinweis: 'Nur Hamburg, Baden-Württemberg und Berlin: Andere Länder bieten ihre Baustellen nicht offen und ohne Anmeldung an. Jedes Land meldet nach eigenen Regeln (Hamburg größere Maßnahmen als Punkt, Baden-Württemberg und Berlin Abschnitte als Linie). Abgelaufene Meldungen sind ausgelassen; "geplant" heißt Beginn in der Zukunft. Autobahnen sind nicht vollständig enthalten.',
    quellen, anzahl: baustellen.length, baustellen,
  }, 200, 900);
}
