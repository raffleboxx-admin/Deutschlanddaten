#!/usr/bin/env python3
"""Fußwegenetz aus OpenStreetMap für Fußwege über Straßen und Wege, gerechnet im Browser (public/app/fuss.js).

Quelle: OpenStreetMap-Mitwirkende, ODbL 1.0 (die aufbereiteten Kacheln stehen ebenfalls unter ODbL).
Aufruf: python3 tools/fuss/build.py germany-latest.osm.pbf   (braucht osmium und numpy; rund 25 Minuten, bis 10 GB Arbeitsspeicher)
   -> public/data/fuss/meta.json und public/data/fuss/t/<ix>_<iy>.bin (gzip), nicht gebündelt: der Browser lädt sie unmittelbar.

Welche Wege: alle mit highway außer Autobahnen und Kraftfahrstraßen, Feld- und Reitwegen, Baustellen und Planungen;
Zufahrten, Parkplatzgassen und Grundstückszufahrten (service=*) nur als Gasse; Gehwege und Überwege (footway=sidewalk/crossing)
gehören dazu, weil viele Fußwege nur an sie anschließen, ebenso Fahrbahnen mit foot=use_sidepath (Gehen auf dem Gehweg daneben);
ohne foot=no und ohne private Wege. Flächen (area=yes) bleiben weg. Sackgassen-Stummel unter 15 m fallen weg.
Netz: Knoten an Kreuzungen und Wegenden, dazu Zwischenpunkte, sodass keine Kante länger als 300 m ist, und Punkte auf
den Kachelgrenzen. Kantenlänge entlang der Geometrie in Metern.

Kachel 0,1 Grad Breite × 0,15 Grad Länge ab x0/y0. Datei (gzip): b'FW1\\n', dann Varints (vorzeichenlos LEB128):
  Zahl der Knoten n; je Knoten zickzack-Differenz von x und y zum vorigen Knoten (Einheit 1e-6 Grad, ab Südwestecke der Kachel;
  Knoten nach y, dann x sortiert); danach je Knoten i: Zahl k der Kanten zu Knoten j > i, je Kante j - i und Länge in Metern.
Knoten genau auf einer Kachelgrenze (x = 0 oder 150000, y = 0 oder 100000) gibt es in beiden Kacheln; der Browser legt sie zusammen.
"""
import datetime, gzip, json, math, pathlib, shutil, sys, time
from array import array

import numpy as np
import osmium

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'fuss'
X0, Y0, KB, KH = 5.0, 47.0, 0.15, 0.1          # Ursprung und Kachelgröße in Grad (Länge, Breite)
E = 1_000_000                                  # Einheiten je Grad
KBE, KHE = round(KB * E), round(KH * E)
MAX_KANTE_M = 300
AUS = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'construction', 'proposed', 'raceway', 'bus_guideway', 'platform', 'corridor',
       'elevator', 'escalator', 'abandoned', 'track', 'bridleway', 'busway', 'services', 'rest_area', 'razed', 'planned', 'disused', 'no', 'via_ferrata'}
FUSS_JA = ('yes', 'designated', 'permissive')


def begehbar(t):
    h = t.get('highway')
    if not h or h in AUS or t.get('area') == 'yes':
        return False
    if h == 'service' and t.get('service') not in (None, 'alley'):
        return False
    if t.get('foot') in ('no', 'private'):
        return False
    if t.get('access') in ('private', 'no') and t.get('foot') not in FUSS_JA:
        return False
    return True


def varint(buf, v):
    while v > 127:
        buf.append((v & 127) | 128); v >>= 7
    buf.append(v)


def zz(v):
    return (v << 1) if v >= 0 else ((-v << 1) - 1)


def meter(ax, ay, bx, by):  # Einheiten 1e-6 Grad
    c = math.cos(math.radians((ay + by) / 2 / E))
    return math.hypot((bx - ax) * c, by - ay) * 0.11132


def netz_bauen(wegliste, netz):
    """wegliste: Folgen von (OSM-Knoten, x, y) in 1e-6 Grad; netz: Menge der Netzknoten. Ergebnis: Kacheln."""
    kacheln = {}  # (ix, iy) -> (dict Knoten -> Index, Liste Kanten)

    def kachel(ix, iy):
        k = kacheln.get((ix, iy))
        if k is None:
            k = kacheln[(ix, iy)] = ({}, [])
        return k

    def kn(k, x, y):
        d = k[0]; key = (x, y); i = d.get(key)
        if i is None:
            i = d[key] = len(d)
        return i

    def kante(ax, ay, bx, by, m):
        # Teilstück innerhalb einer Kachel (Mitte entscheidet)
        mx, my = (ax + bx) / 2, (ay + by) / 2
        ix, iy = int((mx - X0 * E) // KBE), int((my - Y0 * E) // KHE)
        k = kachel(ix, iy)
        a, b = kn(k, ax - X0 * E - ix * KBE, ay - Y0 * E - iy * KHE), kn(k, bx - X0 * E - ix * KBE, by - Y0 * E - iy * KHE)
        if a != b:
            k[1].append((a, b, max(1, round(m))))

    def schnitte(ax, ay, bx, by):
        # Punkte, an denen die Strecke Kachelgrenzen schneidet, als Anteil t; Schnittpunkt exakt auf der Grenze
        ts = []
        for (a, b, o, s, ist_x) in ((ax, bx, X0 * E, KBE, True), (ay, by, Y0 * E, KHE, False)):
            if a == b:
                continue
            lo, hi = sorted((a, b))
            g = math.floor((lo - o) / s) + 1
            while o + g * s < hi:
                ts.append(((o + g * s - a) / (b - a), ist_x))
                g += 1
        out = []
        for t, ist_x in sorted(ts):
            if ist_x:
                x = ax + t * (bx - ax); x = round((x - X0 * E) / KBE) * KBE + X0 * E; y = round(ay + t * (by - ay))
            else:
                y = ay + t * (by - ay); y = round((y - Y0 * E) / KHE) * KHE + Y0 * E; x = round(ax + t * (bx - ax))
            out.append((int(x), int(y)))
        return out

    wege = 0
    for pts in wegliste:
        wege += 1
        sx, sy = pts[0][1], pts[0][2]; laenge = 0.0
        px, py = sx, sy
        for i in range(1, len(pts)):
            ref, x, y = pts[i]
            for (cx, cy) in schnitte(px, py, x, y) + [(x, y)]:
                m = meter(px, py, cx, cy)
                grenze = (cx, cy) != (x, y)
                laenge += m
                if grenze:
                    kante(sx, sy, cx, cy, laenge); sx, sy, laenge = cx, cy, 0.0
                px, py = cx, cy
            if ref in netz or i == len(pts) - 1 or laenge + meter(x, y, pts[i + 1][1], pts[i + 1][2]) > MAX_KANTE_M:
                if laenge > 0 or (x, y) != (sx, sy):
                    kante(sx, sy, x, y, laenge)
                sx, sy, laenge = x, y, 0.0
    return kacheln, wege


def stummel_weg(d, ka, min_m=15):
    """Kanten unter min_m, deren eines Ende sonst nirgends anschließt (und nicht auf der Kachelgrenze liegt), fallen weg."""
    grad = [0] * len(d)
    for a, b, m in ka:
        grad[a] += 1; grad[b] += 1
    xy = list(d)
    rand = lambda i: xy[i][0] in (0, KBE) or xy[i][1] in (0, KHE)
    return [(a, b, m) for a, b, m in ka if m >= min_m or not ((grad[a] == 1 and not rand(a)) or (grad[b] == 1 and not rand(b)))]


def kachel_bytes(d, ka):
    """Kachel als Bytes (ungepackt): d Knoten (x, y) -> Index, ka Kanten (a, b, Meter)."""
    pos = sorted(d, key=lambda p: (p[1], p[0]))
    neu = {p: i for i, p in enumerate(pos)}
    alt = [neu[p] for p in d]  # alter Index -> neuer
    adj = {}
    gesehen = set()
    for a, b, m in ka:
        a, b = alt[a], alt[b]
        if a > b:
            a, b = b, a
        if (a, b) in gesehen:
            continue
        gesehen.add((a, b))
        adj.setdefault(a, []).append((b, m))
    buf = bytearray(b'FW1\n')
    varint(buf, len(pos))
    vx = vy = 0
    for x, y in pos:
        varint(buf, zz(int(x - vx))); varint(buf, zz(int(y - vy))); vx, vy = x, y
    for i in range(len(pos)):
        l = sorted(adj.get(i, ()))
        varint(buf, len(l))
        for j, m in l:
            varint(buf, j - i); varint(buf, m)
    return buf, pos, gesehen


def main(pbf):
    t0 = time.time()
    klein = pathlib.Path(pbf).with_name('fuss-vorfilter.osm.pbf')
    if not klein.exists():
        with osmium.BackReferenceWriter(str(klein), ref_src=pbf, overwrite=True) as w:
            for o in osmium.FileProcessor(pbf, osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('highway')):
                if begehbar(o.tags):
                    w.add(o)
        print('Vorfilter', round(time.time() - t0), 's', flush=True)
    # Durchgang 1: wie oft wird jeder Knoten benutzt (Kreuzungen)
    refs = array('q')
    for o in osmium.FileProcessor(str(klein), osmium.osm.WAY):
        if not begehbar(o.tags):
            continue
        r = [n.ref for n in o.nodes]
        refs.extend(r); refs.extend((r[0], r[-1]))   # Enden zählen doppelt: ein Wegende ist immer ein Knoten
    ids, zahl = np.unique(np.frombuffer(refs, dtype=np.int64), return_counts=True)
    del refs
    # Ein Knoten ist Netzknoten, wenn er mehr als einmal vorkommt (Kreuzung oder Ende; Enden wurden doppelt gezählt)
    netzknoten = ids[zahl >= 2]
    del ids, zahl
    print('Netzknoten', len(netzknoten), round(time.time() - t0), 's', flush=True)

    # Durchgang 2: Wege mit Koordinaten, an Netzknoten, nach höchstens 300 m und an Kachelgrenzen teilen
    netz = set(netzknoten.tolist()); del netzknoten

    def wegliste():
        for o in osmium.FileProcessor(str(klein), osmium.osm.WAY | osmium.osm.NODE).with_locations():
            if not o.is_way() or not begehbar(o.tags):
                continue
            try:
                yield [(n.ref, round(n.lon * E), round(n.lat * E)) for n in o.nodes]
            except osmium.InvalidLocationError:
                continue

    kacheln, wege = netz_bauen(wegliste(), netz)

    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 't').mkdir(parents=True)
    n_kn = n_ka = groesse = 0
    namen = []
    for (ix, iy), (d, ka) in sorted(kacheln.items()):
        buf, pos, gesehen = kachel_bytes(d, stummel_weg(d, ka))
        daten = gzip.compress(bytes(buf), 9, mtime=0)
        (ZIEL / 't' / f'{ix}_{iy}.bin').write_bytes(daten)
        n_kn += len(pos); n_ka += len(gesehen); groesse += len(daten); namen.append(f'{ix}_{iy}')
    zeit = osmium.io.Reader(pbf).header().get('osmosis_replication_timestamp') or ''
    meta = {
        'quelle': 'OpenStreetMap-Mitwirkende', 'quelle_url': 'https://www.openstreetmap.org/copyright', 'lizenz': 'ODbL 1.0',
        'stand': 'OpenStreetMap-Daten vom ' + (zeit[:10] or 'unbekannten Datum'), 'abruf': datetime.date.today().isoformat(),
        'x0': X0, 'y0': Y0, 'kachel_breite_grad': KH, 'kachel_laenge_grad': KB, 'einheit_grad': 1 / E, 'kacheln': namen,
        'knoten': n_kn, 'kanten': n_ka, 'wege': wege, 'bytes': groesse,
        'hinweis': 'Fußwegenetz aus OpenStreetMap: Straßen und Wege, auf denen Gehen erlaubt ist, ohne Autobahnen, Kraftfahrstraßen, Feld- und Reitwege '
                   'und Grundstückszufahrten. Gehwege neben der Straße zählen über die Straße. Steigungen, Ampeln, Treppen, Barrieren und Öffnungszeiten '
                   '(etwa von Parks) sind nicht berücksichtigt.',
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print(len(namen), 'Kacheln,', n_kn, 'Knoten,', n_ka, 'Kanten,', round(groesse / 1e6, 1), 'MB;', meta['stand'], round(time.time() - t0), 's')


if __name__ == '__main__':
    main(sys.argv[1])
