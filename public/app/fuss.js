// Fußwege über Straßen und Wege: kürzester Weg im Fußwegenetz aus OpenStreetMap (ODbL), Daten aus tools/fuss/build.py
// (public/data/fuss/, Aufbau dort). Die Rechnung läuft im Browser (Dijkstra), weil Functions nur 10 ms Rechenzeit haben.
// fussVon(p, maxM) lädt die Kacheln um p und rechnet die Wege bis maxM; zu(q) gibt dann die Weglänge in Metern bis q
// oder null. Start und Ziel werden an die nächste Kante angebunden (Luftlinie bis dorthin zählt mit), höchstens 400 m.
export const GEHEN_KMH = 4.5, ANBINDUNG_M = 400, MAX_FUSS_M = 6000;
export const QUELLE = { quelle: 'OpenStreetMap-Mitwirkende, Fußwegenetz', lizenz: 'ODbL 1.0', kurz: 'OSM-Wegenetz' };
export const minuten = (m) => Math.max(1, Math.round(m / (GEHEN_KMH / 0.06)));

const ROH = new Map();
let META = null;
// Laden im Browser; Tests geben eine eigene Funktion (Name -> Uint8Array oder null)
const browserLaden = async (pfad) => {
  try {
    const r = await fetch('data/fuss/' + pfad); if (!r.ok) return null;
    let buf = await r.arrayBuffer(); const h = new Uint8Array(buf, 0, 2);
    if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return new Uint8Array(buf);
  } catch (e) { return null; }
};

/** Liest eine Kachel (entpackt): Knoten x, y (Einheit 1e-6 Grad ab Kachelecke) und Kanten a, b, Länge. */
export function lies(u) {
  if (!u || u[0] !== 70 || u[1] !== 87 || u[2] !== 49) return null; // "FW1"
  let p = 4;
  const v = () => { let r = 0, s = 0, b; do { b = u[p++]; r += (b & 127) * 2 ** s; s += 7; } while (b & 128); return r; };
  const z = () => { const r = v(); return r % 2 ? -(r + 1) / 2 : r / 2; };
  const n = v(), x = new Int32Array(n), y = new Int32Array(n);
  let vx = 0, vy = 0;
  for (let i = 0; i < n; i++) { vx += z(); vy += z(); x[i] = vx; y[i] = vy; }
  const ea = [], eb = [], el = [];
  for (let i = 0; i < n; i++) { const k = v(); for (let j = 0; j < k; j++) { ea.push(i); eb.push(i + v()); el.push(v()); } }
  return { n, x, y, ea: Int32Array.from(ea), eb: Int32Array.from(eb), el: Float32Array.from(el) };
}

const kachel = (laden, name) => { if (!ROH.has(name)) ROH.set(name, laden('t/' + name + '.bin').then(lies).catch(() => null)); return ROH.get(name); };

function netz(meta, teile) {
  const E = 1 / meta.einheit_grad, KB = Math.round(meta.kachel_laenge_grad * E), KH = Math.round(meta.kachel_breite_grad * E);
  let N = 0, M = 0; for (const [, , t] of teile) { N += t.n; M += t.ea.length; }
  const lon = new Float64Array(N), lat = new Float64Array(N), rand = new Map(), idx = [];
  let n = 0;
  for (const [ix, iy, t] of teile) {
    const map = new Int32Array(t.n);
    for (let i = 0; i < t.n; i++) {
      const gx = ix * KB + t.x[i], gy = iy * KH + t.y[i];
      if (t.x[i] === 0 || t.x[i] === KB || t.y[i] === 0 || t.y[i] === KH) {
        const k = gx + ',' + gy, alt = rand.get(k);
        if (alt !== undefined) { map[i] = alt; continue; }
        rand.set(k, n);
      }
      lon[n] = meta.x0 + gx / E; lat[n] = meta.y0 + gy / E; map[i] = n++;
    }
    idx.push(map);
  }
  const ka = new Int32Array(M), kb = new Int32Array(M), kl = new Float32Array(M), grad = new Int32Array(n + 1);
  let m = 0;
  teile.forEach(([, , t], ti) => { const map = idx[ti]; for (let e = 0; e < t.ea.length; e++) { const a = map[t.ea[e]], b = map[t.eb[e]]; if (a === b) continue; ka[m] = a; kb[m] = b; kl[m] = t.el[e]; grad[a + 1]++; grad[b + 1]++; m++; } });
  for (let i = 0; i < n; i++) grad[i + 1] += grad[i];
  const ziel = new Int32Array(2 * m), gew = new Float32Array(2 * m), pos = grad.slice(0, n);
  for (let e = 0; e < m; e++) { ziel[pos[ka[e]]] = kb[e]; gew[pos[ka[e]]++] = kl[e]; ziel[pos[kb[e]]] = ka[e]; gew[pos[kb[e]]++] = kl[e]; }
  // Raster für die Anbindung: Kanten nach ihrer Mitte in Zellen von 0,002 Grad
  const Z = 0.002, zellen = new Map();
  for (let e = 0; e < m; e++) {
    const k = Math.floor((lon[ka[e]] + lon[kb[e]]) / 2 / Z) + ',' + Math.floor((lat[ka[e]] + lat[kb[e]]) / 2 / Z);
    let l = zellen.get(k); if (!l) zellen.set(k, (l = [])); l.push(e);
  }
  return { n, lon, lat, ka, kb, kl, m, grad, ziel, gew, zellen, Z };
}

// Kanten nahe p: [Kante, Abstand zur Kante in m, Anteil t ab Anfang]
function anbinden(G, p) {
  const c = Math.cos(p.lat * Math.PI / 180), mx = 111320 * c, my = 111320, r = 3, cx = Math.floor(p.lon / G.Z), cy = Math.floor(p.lat / G.Z), l = [];
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (const e of G.zellen.get((cx + dx) + ',' + (cy + dy)) || []) {
    const ax = (G.lon[G.ka[e]] - p.lon) * mx, ay = (G.lat[G.ka[e]] - p.lat) * my, bx = (G.lon[G.kb[e]] - p.lon) * mx, by = (G.lat[G.kb[e]] - p.lat) * my;
    const vx = bx - ax, vy = by - ay, q = vx * vx + vy * vy, t = q ? Math.min(1, Math.max(0, -(ax * vx + ay * vy) / q)) : 0;
    const d = Math.hypot(ax + t * vx, ay + t * vy);
    if (d <= ANBINDUNG_M) l.push([e, d, t]);
  }
  l.sort((a, b) => a[1] - b[1]);
  return l.length ? l.filter((x) => x[1] <= l[0][1] + 30).slice(0, 6) : [];
}

function dijkstra(G, start, maxM) {
  const dist = new Float64Array(G.n).fill(Infinity), heapN = [], heapD = [];
  const push = (i, d) => { let k = heapN.length; heapN.push(i); heapD.push(d); while (k) { const o = (k - 1) >> 1; if (heapD[o] <= d) break; heapN[k] = heapN[o]; heapD[k] = heapD[o]; k = o; } heapN[k] = i; heapD[k] = d; };
  const pop = () => { const i = heapN[0], d = heapD[0], li = heapN.pop(), ld = heapD.pop(); const n = heapN.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && heapD[c + 1] < heapD[c]) c++; if (heapD[c] >= ld) break; heapN[k] = heapN[c]; heapD[k] = heapD[c]; k = c; } heapN[k] = li; heapD[k] = ld; } return [i, d]; };
  for (const [i, d] of start) if (d < dist[i]) { dist[i] = d; push(i, d); }
  while (heapN.length) {
    const [i, d] = pop(); if (d > dist[i]) continue; if (d > maxM) break;
    for (let k = G.grad[i]; k < G.grad[i + 1]; k++) { const j = G.ziel[k], nd = d + G.gew[k]; if (nd < dist[j]) { dist[j] = nd; push(j, nd); } }
  }
  return dist;
}

/** Fußwege ab p bis maxM Meter; zu(q) -> Meter über das Wegenetz oder null (nicht erreichbar, kein Weg in 400 m, Netz fehlt). */
export async function fussVon(p, maxM = 2000, laden = browserLaden) {
  maxM = Math.min(maxM, MAX_FUSS_M);
  if (!META) META = laden('meta.json').then((u) => (u ? JSON.parse(new TextDecoder().decode(u)) : null)).catch(() => null);
  const meta = await META; if (!meta) { META = null; return null; }
  const rand = (maxM + ANBINDUNG_M + 200) / 111320, rl = rand / Math.cos(p.lat * Math.PI / 180);
  const kx = (v) => Math.floor((v - meta.x0) / meta.kachel_laenge_grad), ky = (v) => Math.floor((v - meta.y0) / meta.kachel_breite_grad), da = new Set(meta.kacheln);
  const namen = [];
  for (let ix = kx(p.lon - rl); ix <= kx(p.lon + rl); ix++) for (let iy = ky(p.lat - rand); iy <= ky(p.lat + rand); iy++) if (da.has(ix + '_' + iy)) namen.push([ix, iy]);
  const teile = (await Promise.all(namen.map(async ([ix, iy]) => { const t = await kachel(laden, ix + '_' + iy); return t ? [ix, iy, t] : null; }))).filter(Boolean);
  if (!teile.length) return null;
  const G = netz(meta, teile), A = anbinden(G, p);
  if (!A.length) return null;
  const start = [];
  for (const [e, d, t] of A) { start.push([G.ka[e], d + t * G.kl[e]]); start.push([G.kb[e], d + (1 - t) * G.kl[e]]); }
  const dist = dijkstra(G, start, maxM);
  const zu = (q) => {
    const B = anbinden(G, q); let best = Infinity;
    for (const [e, d, t] of B) {
      best = Math.min(best, dist[G.ka[e]] + t * G.kl[e] + d, dist[G.kb[e]] + (1 - t) * G.kl[e] + d);
      for (const [e2, d2, t2] of A) if (e2 === e) best = Math.min(best, d + d2 + Math.abs(t - t2) * G.kl[e]); // beide an derselben Kante
    }
    return best <= maxM + ANBINDUNG_M ? Math.round(best) : null;
  };
  return { zu, stand: meta.stand, lizenz: meta.lizenz, quelle: meta.quelle, hinweis: meta.hinweis, knoten: G.n, kacheln: teile.length, max_m: maxM };
}
