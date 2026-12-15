// Wegezeiten zwischen zwei Punkten: mit Bus und Bahn nach dem Soll-Fahrplan (DELFI über gtfs.de, CC BY 4.0),
// zu Fuß und mit dem Rad geschätzt aus der Luftlinie. Daten aus tools/wege/build.py (public/data/wege/, Aufbau dort).
// Die Rechnung läuft im Browser: der kostenlose Tarif der Functions erlaubt nur 10 ms Rechenzeit je Anfrage.
// Verfahren: Connection Scan (Verbindungen nach Abfahrt sortiert, einmal durchlaufen) für Abfahrten von der Haustür
// alle 10 Minuten zwischen 7 und 9 Uhr am Stichtag (ein Dienstag). Zu Fuß zur Haltestelle und von ihr weg: seit 1.161.0 über
// das Fußwegenetz (public/app/fuss.js), sonst Luftlinie mal 1,3; 4,5 km/h, Halte bis 1 km Luftlinie. Umsteigen am selben Halt mindestens 2 Minuten.
// rechne(a, b, laden, fussLaden) mit a, b = { lat, lon }; laden(pfad) liefert das JSON einer Datei unter data/wege/ oder null;
// fussLaden wie in fuss.js (für Tests).
import { fussVon, MAX_FUSS_M } from './fuss.js';

export const MAX_KM = 60;
const ZUGANG_M = 1000, UMWEG = 1.3, GEHEN = 4.5 / 3.6, RAD = 15 / 3.6, UMSTIEG_S = 120;
const VON_MIN = 7 * 60, BIS_MIN = 9 * 60, TAKT_MIN = 10, PUFFER = { lat: 0.1, lon: 0.15 };
const MITTEL = { 0: 'Straßenbahn', 1: 'U-Bahn', 2: 'Zug', 3: 'Bus', 4: 'Fähre', 5: 'Seilbahn', 6: 'Seilbahn', 7: 'Standseilbahn', 11: 'Obus', 12: 'Einschienenbahn' };
export const QUELLE = { quelle: 'DELFI e. V., Soll-Fahrplandaten Deutschland, als GTFS aufbereitet von gtfs.de', lizenz: 'CC BY 4.0', kurz: 'DELFI-Fahrplan, gtfs.de' };
export const HINWEIS = 'Soll-Fahrplan eines Dienstags, keine Echtzeit: Verspätungen, Ausfälle und Baustellen nach dem Stand der Daten fehlen. '
  + 'Gerechnet wird mit Abfahrt von der Haustür alle 10 Minuten zwischen 7 und 9 Uhr; „typisch“ ist der Median dieser Abfahrten, also mit der Wartezeit, die entsteht, wenn man zu einer beliebigen Zeit losgeht. '
  + 'Fußwege laufen über das Wegenetz aus OpenStreetMap (4,5 km/h; ohne Ampeln und Steigungen), wo es fehlt, Luftlinie mal 1,3; das Rad ist aus der Weglänge zu Fuß geschätzt (15 km/h), keine Radroute. Umsteigen am selben Halt mindestens 2 Minuten. Tarife und Barrierefreiheit sind nicht berücksichtigt.';

export const meterZw = (la1, lo1, la2, lo2) => { const c = Math.cos(((la1 + la2) / 2) * Math.PI / 180); return Math.hypot((la2 - la1) * 111320, (lo2 - lo1) * 111320 * c); };
const fussS = (m) => Math.round((m * UMWEG) / GEHEN);
const uhr = (s) => { const m = Math.round(s / 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const median = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };

const KACHELN = new Map();
const browserLaden = (p) => fetch('data/wege/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const kachel = (laden, name) => { if (!KACHELN.has(name)) KACHELN.set(name, laden('t/' + name + '.json')); return KACHELN.get(name); };
let META = null;

// Kacheln im Rechteck um beide Punkte laden und zu einem Netz zusammenführen
async function netz(meta, a, b, laden) {
  const x0 = meta.x0, y0 = meta.y0, k = meta.kante_grad;
  const lo1 = Math.min(a.lon, b.lon) - PUFFER.lon, lo2 = Math.max(a.lon, b.lon) + PUFFER.lon, la1 = Math.min(a.lat, b.lat) - PUFFER.lat, la2 = Math.max(a.lat, b.lat) + PUFFER.lat;
  const namen = [];
  for (let ix = Math.floor((lo1 - x0) / k); ix <= Math.floor((lo2 - x0) / k); ix++) for (let iy = Math.floor((la1 - y0) / k); iy <= Math.floor((la2 - y0) / k); iy++) namen.push([ix, iy]);
  const teile = (await Promise.all(namen.map(async ([ix, iy]) => { const t = await kachel(laden, ix + '_' + iy); return t ? [ix, iy, t] : null; }))).filter(Boolean);
  const halt = new Map(), fuss = new Map(), fahrten = new Map();
  let n = 0;
  for (const [ix, iy, t] of teile) {
    for (const [id, x, y, name] of t.n) halt.set(id, { lat: y0 + iy * k + y / 1e5, lon: x0 + ix * k + x / 1e5, name });
    for (let i = 0; i < t.f.length; i += 3) { let l = fuss.get(t.f[i]); if (!l) fuss.set(t.f[i], (l = [])); l.push([t.f[i + 1], t.f[i + 2]]); }
    for (const [f, art, linie] of t.z) fahrten.set(f, [art, linie]);
    n += t.c.length / 5;
  }
  // Spalten: von, nach, ab (s), an (s), Fahrt, Merker
  const von = new Int32Array(n), nach = new Int32Array(n), ab = new Int32Array(n), an = new Int32Array(n), fa = new Int32Array(n), mk = new Uint8Array(n);
  let o = 0;
  for (const [, , t] of teile) {
    let zeit = 0; const c = t.c;
    for (let i = 0; i < c.length; i += 5, o++) {
      zeit += c[i + 2];
      von[o] = t.h[c[i]]; nach[o] = t.h[c[i + 1]]; ab[o] = zeit * 60; an[o] = (zeit + (c[i + 3] >> 2)) * 60; mk[o] = c[i + 3] & 3; fa[o] = t.z[c[i + 4]][0];
    }
  }
  const ord = new Uint32Array(n); for (let i = 0; i < n; i++) ord[i] = i;
  ord.sort((p, q) => ab[p] - ab[q] || an[p] - an[q]);
  return { halt, fuss, fahrten, von, nach, ab, an, fa, mk, ord, n, kacheln: teile.length };
}

function nahe(halt, p, F) {
  const r = [];
  for (const [id, h] of halt) {
    const m = meterZw(p.lat, p.lon, h.lat, h.lon); if (m > ZUGANG_M) continue;
    const w = F ? F.zu(h) : null;
    r.push([id, w != null ? Math.round(w / GEHEN) : fussS(m)]);
  }
  return r;
}

// Ein Durchlauf ab Zeitpunkt t0 (Sekunden): früheste Ankunft am Ziel und der Weg dorthin
function lauf(N, zug, abg, t0, L) {
  const { von, nach, ab, an: ank, fa, mk, ord, n, fuss } = N, { idx, nH, nF, fidx } = L;
  const an = new Float64Array(nH).fill(Infinity), bereit = new Float64Array(nH).fill(Infinity), jt = new Int8Array(nH), ja = new Int32Array(nH), jb = new Int32Array(nH);
  const drin = new Int32Array(nF).fill(-1);
  for (const [id, s] of zug) { const i = idx.get(id); if (t0 + s < an[i]) { an[i] = bereit[i] = t0 + s; jt[i] = 1; ja[i] = s; } }
  let best = Infinity, ziel = -1;
  const abgI = new Map(abg.map(([id, s]) => [idx.get(id), s]));
  const ankunft = (i, t) => { const e = abgI.get(i); if (e !== undefined && t + e < best) { best = t + e; ziel = i; } };
  let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (ab[ord[m]] < t0) lo = m + 1; else hi = m; }
  for (let k = lo; k < n; k++) {
    const p = ord[k], t = ab[p];
    if (t >= best) break;
    const f = fidx.get(fa[p]);
    if (drin[f] < 0) { const v = idx.get(von[p]); if (mk[p] & 1 || !(bereit[v] <= t)) continue; drin[f] = k; }
    if (mk[p] & 2) continue;
    const w = idx.get(nach[p]), tz = ank[p];
    if (tz < an[w]) {
      an[w] = tz; bereit[w] = tz + UMSTIEG_S; jt[w] = 2; ja[w] = drin[f]; jb[w] = k; ankunft(w, tz);
      for (const [j0, s] of fuss.get(nach[p]) || []) { const j = idx.get(j0); if (j === undefined || tz + s >= an[j]) continue; an[j] = bereit[j] = tz + s; jt[j] = 3; ja[j] = w; jb[j] = s; ankunft(j, tz + s); }
    }
  }
  if (ziel < 0) return null;
  const teile = [{ art: 'fuss', s: abgI.get(ziel) }]; let i = ziel, schutz = 0;
  while (jt[i] !== 1) {
    if (schutz++ > 200) return null;
    if (jt[i] === 2) { const pa = ord[ja[i]], pb = ord[jb[i]]; teile.unshift({ art: 'fahrt', fahrt: fa[pa], von: von[pa], ab: ab[pa], nach: nach[pb], an: ank[pb] }); i = idx.get(von[pa]); }
    else if (jt[i] === 3) { teile.unshift({ art: 'fuss', s: jb[i] }); i = ja[i]; }
    else return null;
  }
  teile.unshift({ art: 'fuss', s: ja[i] });
  const erste = teile.find((x) => x.art === 'fahrt');
  let vorher = 0; for (const x of teile) { if (x === erste) break; vorher += x.s; }
  return { los: erste.ab - vorher, an: best, teile };
}

export async function rechne(a, b, laden = browserLaden, fussLaden) {
  if (!META) META = laden('meta.json');
  const meta = await META; if (!meta) { META = null; return { fehler: 'Die Fahrplandaten sind gerade nicht abrufbar.' }; }
  const luft = meterZw(a.lat, a.lon, b.lat, b.lon);
  // Fußwege über das Wegenetz: bis 6 km Luftlinie der ganze Weg, sonst nur die Wege zu den Haltestellen
  const fv = (p, m) => fussVon(p, m, ...(fussLaden ? [fussLaden] : [])).catch(() => null);
  const ganz = luft <= MAX_FUSS_M / 1.4 ? await fv(a, Math.min(MAX_FUSS_M, luft * 1.8 + 300)) : null;
  const [FA, FB] = await Promise.all([ganz || fv(a, ZUGANG_M * 1.6), fv(b, ZUGANG_M * 1.6)]);
  const wegM = ganz ? ganz.zu(b) : null;
  const kopf = { ...QUELLE, stand: meta.stand, stichtag: meta.stichtag, hinweis: HINWEIS, luftlinie_m: Math.round(luft),
    fuss_min: Math.round((wegM != null ? wegM / GEHEN : fussS(luft)) / 60), rad_min: Math.round((wegM != null ? wegM : luft * UMWEG) / RAD / 60),
    fussweg_m: wegM, fuss_ueber: wegM != null ? 'Wegenetz' : 'Luftlinie mal 1,3', fussnetz: FA || FB ? { quelle: (FA || FB).quelle, lizenz: (FA || FB).lizenz, stand: (FA || FB).stand } : null };
  if (luft > MAX_KM * 1000) return { ...kopf, oepnv: null, grund: 'Die Orte liegen mehr als ' + MAX_KM + ' km auseinander; so weit rechnet diese Seite nicht.' };
  const N = await netz(meta, a, b, laden);
  const zug = nahe(N.halt, a, FA), abg = nahe(N.halt, b, FB);
  if (!zug.length || !abg.length) return { ...kopf, oepnv: null, grund: !zug.length ? 'Im Umkreis von 1 km um den Start hält zwischen 7 und 10 Uhr nichts.' : 'Im Umkreis von 1 km um das Ziel hält zwischen 7 und 10 Uhr nichts.' };
  const idx = new Map(), fidx = new Map();
  for (const id of N.halt.keys()) idx.set(id, idx.size);
  for (let p = 0; p < N.n; p++) { if (!idx.has(N.von[p])) idx.set(N.von[p], idx.size); if (!idx.has(N.nach[p])) idx.set(N.nach[p], idx.size); if (!fidx.has(N.fa[p])) fidx.set(N.fa[p], fidx.size); }
  const L = { idx, nH: idx.size, nF: fidx.size, fidx };
  const dauern = [], gesehen = new Map();
  for (let t = VON_MIN; t < BIS_MIN; t += TAKT_MIN) {
    const r = lauf(N, zug, abg, t * 60, L); if (!r) continue;
    dauern.push(r.an - t * 60);
    const key = r.teile.filter((x) => x.art === 'fahrt').map((x) => x.fahrt + ':' + x.ab).join('|');
    if (!gesehen.has(key)) gesehen.set(key, r);
  }
  if (!dauern.length) return { ...kopf, oepnv: null, grund: 'Bei Abfahrt zwischen 7 und 9 Uhr findet die Rechnung keine Verbindung mit Ankunft bis 10 Uhr.' };
  const name = (id) => (N.halt.get(id) || {}).name || 'Halt';
  const verbindungen = [...gesehen.values()].sort((x, y) => x.los - y.los).map((r) => {
    const fahrten = r.teile.filter((x) => x.art === 'fahrt');
    return { ab: uhr(r.los), an: uhr(r.an), dauer_min: Math.round((r.an - r.los) / 60), umstiege: Math.max(0, fahrten.length - 1),
      abschnitte: r.teile.filter((x) => x.art === 'fahrt' || x.s >= 60).map((x) => x.art === 'fuss' ? { art: 'zu Fuß', min: Math.round(x.s / 60) }
        : { art: MITTEL[(N.fahrten.get(x.fahrt) || [])[0]] || 'Fahrt', linie: (N.fahrten.get(x.fahrt) || [])[1] || '', von: name(x.von), ab: uhr(x.ab), nach: name(x.nach), an: uhr(x.an) }) };
  });
  const mins = verbindungen.map((v) => v.dauer_min), schnell = verbindungen[mins.indexOf(Math.min(...mins))];
  return { ...kopf, oepnv: { schnellste_min: schnell.dauer_min, typisch_min: Math.round(median(dauern) / 60), umstiege_schnellste: schnell.umstiege,
    verbindungen_7_bis_9: verbindungen.length, verbindungen: verbindungen.slice(0, 14), abfahrt_fenster: '07:00–09:00' } };
}

// Kurztext für eine Zeile: „typisch 34 Min., schnellste 27 Min. (1 Umstieg)“
export function kurz(w) {
  if (!w || w.fehler) return 'gerade nicht abrufbar';
  if (!w.oepnv) return w.grund || 'keine Verbindung';
  const o = w.oepnv; return 'typisch ' + o.typisch_min + ' Min., schnellste ' + o.schnellste_min + ' Min.' + (o.umstiege_schnellste ? ' (' + o.umstiege_schnellste + (o.umstiege_schnellste === 1 ? ' Umstieg)' : ' Umstiege)') : ' (ohne Umstieg)');
}
