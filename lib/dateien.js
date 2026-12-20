// Zugriff auf die Datendateien der Seite. Ordner mit vielen kleinen Blockdateien liegen gebündelt vor
// (tools/gemeinsam/buendel.py): mehrere benachbarte Blöcke in einer Datei pack-<gruppe>.bin mit Inhaltsverzeichnis.
// Grund: Cloudflare Pages erlaubt höchstens 20.000 Dateien je Auftritt.
// Aufbau einer Paketdatei: 4 Byte "DDP1", 4 Byte Länge des Inhaltsverzeichnisses (uint32, little endian),
// Inhaltsverzeichnis als JSON {Dateiname: [Versatz, Länge]}, dann die Dateien hintereinander (Versatz ab Ende des Verzeichnisses).
// BUENDEL ist reines JSON zwischen den Markierungen; tools/gemeinsam/buendel.py liest es von hier.
// Gruppe: bei f die Blocknummern geteilt durch f (abgerundet), bei praefix die ersten Zeichen des Namens.
/* BUENDEL-ANFANG */
export const BUENDEL = {
  "/data/gitter100/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/gebaeude100/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/gitter/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/haltestellen/t/": { "f": 3, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/schulen_amtlich/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/unfaelle/t/": { "f": 3, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/umfeld/t/": { "f": 3, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/anfahrt/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/mobilfunk/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/breitband/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/ueberflutung/b/": { "f": 2, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/denkmal/sh/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/denkmal/sh_arch/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/regionalplan_nw/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/regionalplan_th/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/windgebiete/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/wasserschutz_bfg/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/bohrungen/08/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/bohrungen/09/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/bohrungen/13/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/bohrungen/15/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/bohrungen/16/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/laerm_hh/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/baeume/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/baeume/berlin/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/baeume/leipzig/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/grundwasser/bb/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/oevguete/t/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/waermesh/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/klima/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/laden/b/": { "f": 2, "muster": "^(\\d+)_(\\d+)\\.json$" },
  "/data/gruen/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin$" },
  "/data/gemeinden/": { "praefix": 3, "muster": "^(\\d{5})\\.json$" },
  "/data/inkar/k/": { "praefix": 3, "muster": "^(\\d{5})\\.json$" },
  "/data/inkar/g/": { "praefix": 3, "muster": "^(\\d{5})\\.json$" },
  "/data/fahrzeiten/": { "praefix": 2, "muster": "^(\\d{5})\\.json$" },
  "/data/abgeordnete/wk/": { "praefix": 2, "muster": "^(\\d{3})\\.json$" },
  "/data/abgeordnete/lt/": { "praefix": 2, "muster": "^([A-Z]{2})-(\\d+)\\.json$" },
  "/data/solarflaeche/b/": { "f": 4, "muster": "^(\\d+)_(\\d+)\\.bin\\.gz$" },
  "/data/solarflaeche/k/": { "f": 1, "muster": "^(\\d+)_(\\d+)_\\d+\\.png$" }
};
/* BUENDEL-ENDE */
const MAGIC = 0x31504444; // "DDP1"

// Paket zu einem Dateipfad, oder null, wenn der Pfad nicht in einem gebündelten Ordner liegt
export function paketFuer(pfad) {
  const i = pfad.lastIndexOf('/') + 1, ordner = pfad.slice(0, i), name = pfad.slice(i), c = BUENDEL[ordner];
  if (!c) return null;
  const m = name.match(new RegExp(c.muster)); if (!m) return null;
  const gruppe = c.praefix ? name.slice(0, c.praefix) : Math.floor(Number(m[1]) / c.f) + '_' + Math.floor(Number(m[2]) / c.f);
  return { paket: ordner + 'pack-' + gruppe + '.bin', name };
}

export function paketLesen(buf) {
  const dv = new DataView(buf); if (buf.byteLength < 8 || dv.getUint32(0, true) !== MAGIC) return null;
  const n = dv.getUint32(4, true);
  return { verzeichnis: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), buf, start: 8 + n };
}

// Je Anfrage wird jedes Paket nur einmal geladen, auch wenn mehrere Schnittstellen in v1/ort es brauchen
const ZWISCHEN = new WeakMap();
function merker(ctx) { let m = ZWISCHEN.get(ctx); if (!m) ZWISCHEN.set(ctx, (m = new Map())); return m; }

// Wie ctx.env.ASSETS.fetch, findet aber auch Dateien in Paketen. Antwortet wie ein Abruf (Response, 404 wenn nicht vorhanden).
export async function datei(ctx, pfad) {
  const roh = () => ctx.env.ASSETS.fetch(new URL(pfad, ctx.request.url)), p = paketFuer(pfad);
  if (!p) return roh();
  const m = merker(ctx);
  if (!m.has(p.paket)) m.set(p.paket, ctx.env.ASSETS.fetch(new URL(p.paket, ctx.request.url))
    .then(async (r) => (r.ok ? paketLesen(await r.arrayBuffer()) : null)).catch(() => null));
  const pk = await m.get(p.paket);
  if (!pk) return roh(); // noch nicht gebündelt (lokal nach einem Aufbereitungslauf)
  const e = pk.verzeichnis[p.name];
  if (!e) return new Response('nicht gefunden', { status: 404 });
  return new Response(pk.buf.slice(pk.start + e[0], pk.start + e[0] + e[1]));
}

// Kreisgrenzen, von vielen Länder-Schnittstellen gebraucht: je Anfrage einmal laden
export async function kreiseGeo(ctx) {
  const m = merker(ctx);
  if (!m.has('kreise_geo')) m.set('kreise_geo', datei(ctx, '/data/kreise_geo.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const g = await m.get('kreise_geo'); if (!g) throw new Error('Kreisgrenzen fehlen');
  return g;
}

// Meter je Grad Länge und Breite an einer Breite (Kugel mit 6.371 km Radius, für Entfernungen im Umkreis genau genug)
export function massstab(lat) { const ky = 6371000 * Math.PI / 180; return { kx: ky * Math.cos(lat * Math.PI / 180), ky }; }

// Alle Blöcke eines gekachelten Datensatzes, die den Umkreis berühren. m ist die meta.json des Datensatzes
// (x0, y0, kante_grad und die Liste vorhandener Blöcke in bloecke oder kacheln); ordner endet mit '/'.
// Ergebnis: [{ bx, by, daten }] mit der Ecke des Blocks in Grad und dem Inhalt (JSON oder ArrayBuffer bei endung '.bin').
export async function bloeckeImUmkreis(ctx, ordner, m, lon, lat, radius_m, endung = '.json') {
  const { kx, ky } = massstab(lat), vorhanden = new Set(m.bloecke || m.kacheln), aus = [], b = (v, v0) => Math.floor((v - v0) / m.kante_grad);
  for (let ix = b(lon - radius_m / kx, m.x0); ix <= b(lon + radius_m / kx, m.x0); ix++) for (let iy = b(lat - radius_m / ky, m.y0); iy <= b(lat + radius_m / ky, m.y0); iy++) {
    const k = ix + '_' + iy; if (!vorhanden.has(k)) continue;
    const r = await datei(ctx, ordner + k + endung); if (!r.ok) continue;
    aus.push({ bx: m.x0 + ix * m.kante_grad, by: m.y0 + iy * m.kante_grad, daten: endung === '.bin' ? await r.arrayBuffer() : await r.json() });
  }
  return aus;
}
