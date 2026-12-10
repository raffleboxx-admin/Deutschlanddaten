// Hamburger U-, S- und A-Bahnen nach Soll-Fahrplan: rechnet jede Sekunde aus hh/fahrplan.json, wo die Züge laut Fahrplan gerade sind.
// Keine Echtzeit. Aufbau der Datei: tools/hamburg/fahrplan.py.
const HH = [9.7, 53.38, 10.33, 53.75], AB_ZOOM = 10.5, KY = 111320, KX = KY * Math.cos(53.55 * Math.PI / 180);
const tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const TAG = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 1, Sun: 2 }, VOR = { Mon: 2, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 1 };
const uhr = (s) => { s = ((Math.round(s / 60) * 60) % 86400 + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0'); };

// Uhrzeit in Hamburg als Sekunden seit Mitternacht, dazu die Tagesart heute und die des Vortags (für Fahrten über Mitternacht)
export function jetzt(ms = Date.now()) {
  const o = {}; tf.formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; });
  return { s: +o.hour * 3600 + +o.minute * 60 + +o.second + (ms % 1000) / 1000, tag: TAG[o.weekday], vortag: VOR[o.weekday] };
}

function vorbereiten(d) {
  for (const m of d.muster) {
    const k = [0]; for (let i = 1; i < m.p.length; i++) k.push(k[i - 1] + Math.hypot((m.p[i][0] - m.p[i - 1][0]) * KX, (m.p[i][1] - m.p[i - 1][1]) * KY));
    m.k = k; m.dauer = m.h[m.h.length - 1][2];
  }
  return d;
}
function ort(m, meter) {
  const k = m.k; let a = 0, b = k.length - 1;
  while (b - a > 1) { const c = (a + b) >> 1; if (k[c] <= meter) a = c; else b = c; }
  const t = k[b] > k[a] ? Math.max(0, Math.min(1, (meter - k[a]) / (k[b] - k[a]))) : 0;
  return [m.p[a][0] + (m.p[b][0] - m.p[a][0]) * t, m.p[a][1] + (m.p[b][1] - m.p[a][1]) * t];
}
function erste(l, ab) { let a = 0, b = l.length; while (a < b) { const c = (a + b) >> 1; if (l[c] < ab) a = c + 1; else b = c; } return a; }

// Alle Züge, die zum Zeitpunkt z (aus jetzt()) laut Fahrplan unterwegs sind, als GeoJSON
export function zuege(d, z) {
  const fs = [];
  for (const m of d.muster) for (const [liste, t] of [[m.s[z.tag], z.s], [m.s[z.vortag], z.s + 86400]]) {
    for (let i = erste(liste, t - m.dauer); i < liste.length && liste[i] <= t; i++) {
      const e = t - liste[i], h = m.h; let j = 0;
      while (j < h.length - 2 && h[j + 1][3] <= e) j++;
      let meter, steht = false, naechster = h[j + 1];
      if (e < h[j][3]) { meter = h[j][1]; steht = true; naechster = h[j]; }
      else if (e >= h[j + 1][2]) { meter = h[j + 1][1]; steht = true; }
      else { const dt = h[j + 1][2] - h[j][3]; meter = h[j][1] + (h[j + 1][1] - h[j][1]) * (dt > 0 ? (e - h[j][3]) / dt : 1); }
      const l = d.linien[m.l];
      fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: ort(m, meter) },
        properties: { n: l.name, c: l.farbe, z: m.z, halt: d.halte[naechster[0]], steht: steht ? 1 : 0, an: uhr(liste[i] + naechster[2]), ab: uhr(liste[i] + naechster[3]) } });
    }
  }
  return { type: 'FeatureCollection', features: fs };
}

// Hängt die Ebenen hh-zug (Punkt) und hh-zugn (Linienname) an die Karte; lädt die Datei erst, wenn Hamburg im Bild ist
export function bahnEbene(map, font, basis = 'hh/fahrplan.json') {
  let d = null, laedt = false, uhrwerk = null;
  const leer = { type: 'FeatureCollection', features: [] };
  const imBild = () => { if (map.getZoom() < AB_ZOOM) return false; const b = map.getBounds(); return b.getWest() < HH[2] && b.getEast() > HH[0] && b.getSouth() < HH[3] && b.getNorth() > HH[1]; };
  const an = () => { try { return map.getLayoutProperty('hh-zug', 'visibility') !== 'none'; } catch (e) { return false; } };
  const tick = () => { const q = map.getSource('hhzug'); if (!q || !d) return; if (document.hidden) return; q.setData(imBild() && an() ? zuege(d, jetzt()) : leer); };
  const pruefen = () => {
    if (!d && !laedt && imBild() && an()) { laedt = true; fetch(basis).then((r) => r.ok ? r.json() : Promise.reject()).then((j) => { d = vorbereiten(j); tick(); }).catch(() => { laedt = false; }); }
    if (!uhrwerk) uhrwerk = setInterval(tick, 1000);
    tick();
  };
  try {
    map.addSource('hhzug', { type: 'geojson', data: leer, attribution: 'Bahnen nach Soll-Fahrplan: hvv, dl-de/by-2-0' });
    map.addLayer({ id: 'hh-zug', type: 'circle', source: 'hhzug', minzoom: AB_ZOOM, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, 3, 14, 6.5, 17, 10], 'circle-color': ['get', 'c'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10.5, 1, 14, 2] } });
    if (font) map.addLayer({ id: 'hh-zugn', type: 'symbol', source: 'hhzug', minzoom: 12.5, layout: { 'text-field': ['get', 'n'], 'text-font': font, 'text-size': 11, 'text-offset': [0, -1.1], 'text-anchor': 'bottom', 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1020', 'text-halo-width': 1.5 } });
  } catch (e) { return null; }
  map.on('moveend', pruefen); pruefen();
  return { pruefen, daten: () => d };
}
