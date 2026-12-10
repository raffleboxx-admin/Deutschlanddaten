"""Hamburger Gebäude aus dem 3D-Gebäudemodell LoD2-DE der Stadt (Landesbetrieb Geoinformation und Vermessung).

Aufruf:  python3 tools/hamburg/build.py <Ordner mit den entpackten LoD2_*.gml> --stand JJJJ-MM-TT
Quelle:  https://daten-hamburg.de/opendata/3d_stadtmodell_lod2/LoD2-DE_HH_<Stand>.zip (628 MB, Deflate64: mit `unzip` entpacken)
Lizenz:  Datenlizenz Deutschland – Namensnennung – Version 2.0
Braucht: lxml, numpy, shapely >= 2.1, pyproj, mapbox-vector-tile

Schreibt nach public/tiles/hh/:
  13/x/y.pbf, 14/x/y.pbf  Vektorkacheln, Ebene "b": Grundriss je Gebäude mit
                          h = mittlere Dachhöhe über Gelände (m), r = Firsthöhe (m), d = Dachform (AdV-Schlüssel),
                          e = Traufhöhe (m), nur wenn das Dach geneigt oder gestuft ist und in dach/ als Fläche liegt
  dach/x_y.bin            Dachflächen je Kachel der Zoomstufe 14 als Dreiecke (Aufbau unten), ohne ebene Dächer
  meta.json               Quelle, Stand, Lizenz, Zahlen

Aufbau dach/x_y.bin (Little Endian): uint32 Zahl der Teile; je Teil uint32 Punkte n, uint32 Indizes m,
dann n × (int16 x, int16 y, uint16 z), dann m × uint16 (Dreiecke), bei ungeradem m zwei Füllbytes.
x, y: Lage in der Kachel in 1/8192 der Kachelbreite (Web-Mercator, y nach Süden); z: Höhe über dem Gelände
des Gebäudes in Schritten von 2 cm (höchstens 32767, damit die Karte alle drei Werte als int16 lesen kann). Enthalten sind die Dachflächen und senkrechte Flächen von jeder freien
Dachkante hinunter zur Traufhöhe (Giebel, Stufen); die Wände bis zur Traufe zeichnet die Karte aus dem Grundriss.
"""
import sys
sys.dont_write_bytecode = True
import os, glob, json, math, shutil, struct, argparse, collections, datetime
from multiprocessing import Pool
import numpy as np
import pyproj
import shapely
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
import mapbox_vector_tile
from mapbox_vector_tile.encoder import on_invalid_geometry_make_valid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lod2

ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'tiles', 'hh')
Z, E = 14, 8192                       # Dach und feinste Kachel: Zoom 14, 8192 Einheiten je Kachel (rund 18 cm)
N = (2 ** Z) * E
ZS = 0.02                             # Höhenschritt der Dachdateien in Metern
FLACH = 0.5                           # bis zu diesem Höhenunterschied gilt ein Dach als eben (Höhengenauigkeit der Quelle etwa 1 m)
STUFE = 0.3                           # freie Dachkanten bekommen erst ab dieser Höhe über der Traufe eine senkrechte Fläche
_tr = None


def welt(x, y):
    """UTM 32 -> Lage im Web-Mercator-Raster der Zoomstufe 14 (Einheit 1/8192 Kachel)."""
    global _tr
    if _tr is None:
        _tr = pyproj.Transformer.from_crs(25832, 4326, always_xy=True)
    lon, lat = _tr.transform(x, y)
    s = np.sin(np.radians(lat))
    return (lon + 180.0) / 360.0 * N, (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * N


def dreiecke(ringe):
    """Zerlegt eine ebene Fläche im Raum (Außenring, Löcher) in Dreiecke. Liefert Punkte (n, 3) und Indexdreier."""
    teile = [r[:-1] if len(r) > 3 and np.allclose(r[0], r[-1]) else r for r in ringe]
    teile = [t for t in teile if len(t) >= 3]
    if not teile:
        return None, []
    p = np.vstack(teile)
    a = teile[0]
    b = np.roll(a, -1, axis=0)
    n = np.array([np.sum((a[:, 1] - b[:, 1]) * (a[:, 2] + b[:, 2])), np.sum((a[:, 2] - b[:, 2]) * (a[:, 0] + b[:, 0])), np.sum((a[:, 0] - b[:, 0]) * (a[:, 1] + b[:, 1]))])
    weg = int(np.argmax(np.abs(n)))
    if abs(n[weg]) < 1e-9:
        return None, []
    ax = [i for i in range(3) if i != weg]
    if len(teile) == 1 and len(a) == 3:
        return p, [(0, 1, 2)]
    off = p[0, ax]
    flach = [(t[:, ax] - off) for t in teile]
    try:
        poly = Polygon(flach[0], flach[1:])
        if not poly.is_valid:
            raise ValueError
        nr = {(round(float(q[0]), 3), round(float(q[1]), 3)): i for i, q in enumerate(np.vstack(flach))}
        tri = []
        for g in shapely.constrained_delaunay_triangles(poly).geoms:
            c = list(g.exterior.coords)[:3]
            idx = [nr.get((round(u, 3), round(v, 3))) for u, v in c]
            if None in idx:
                raise ValueError
            tri.append(tuple(idx))
        if tri:
            return p, tri
    except Exception:
        pass
    m = len(teile[0])                 # Notbehelf: Fächer über den Außenring
    return p[:m], [(0, i, i + 1) for i in range(1, m - 1)]


def koerper(k):
    """Ein Gebäude -> Grundriss, Höhen und Dachnetz. Lage in Rastereinheiten, Höhen in Metern über Gelände."""
    if not k['boden'] or not k['dach']:
        return None
    gz = min(float(r[:, 2].min()) for P in k['boden'] for r in P)
    polys = []
    for P in k['boden']:
        rr = [np.column_stack(welt(r[:, 0], r[:, 1])) for r in P]
        try:
            q = Polygon(rr[0], rr[1:])
            polys.append(q if q.is_valid else q.buffer(0))
        except Exception:
            continue
    polys = [q for q in polys if not q.is_empty and q.area > 0]
    if not polys:
        return None
    grund = polys[0] if len(polys) == 1 else unary_union(polys)
    zmin = min(float(r[:, 2].min()) for P in k['dach'] for r in P)
    zmax = max(float(r[:, 2].max()) for P in k['dach'] for r in P)
    fl = sm = 0.0
    for P in k['dach']:
        a = P[0]
        b = np.roll(a, -1, axis=0)
        f = abs(float(np.sum(a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]))) / 2
        fl += f
        sm += f * float(a[:-1, 2].mean())
    mittel = sm / fl if fl > 0 else (zmin + zmax) / 2
    e, h, r = max(zmin - gz, 0.0), max(mittel - gz, 0.0), max(zmax - gz, 0.0)
    try:
        d = int(k['dachform'])
    except (TypeError, ValueError):
        d = 0
    netz = None
    if zmax - zmin >= FLACH and r > 0:
        P3, T3, kanten = [], [], collections.Counter()
        n0 = 0
        for P in k['dach']:
            if max(float(q[:, 2].max()) for q in P) <= zmin + 0.03:
                continue                                  # liegt auf Traufhöhe: deckt der Deckel des Blocks ab
            p, tri = dreiecke(P)
            if p is None:
                continue
            P3.append(p)
            T3.extend((a + n0, b + n0, c + n0) for a, b, c in tri)
            n0 += len(p)
        for P in k['dach']:                               # freie Kanten: kommen in allen Dachflächen genau einmal vor
            for ring in P:
                q = np.round(ring, 2)
                for i in range(len(q) - 1):
                    a, b = tuple(q[i]), tuple(q[i + 1])
                    if a != b:
                        kanten[(a, b) if a < b else (b, a)] += 1
        if P3:
            p = np.round(np.vstack(P3), 2)
            nr, punkte, T = {}, [], []                    # gleiche Punkte nur einmal: Flächen teilen sich First und Grate

            def index(q):
                k = (float(q[0]), float(q[1]), float(q[2]))
                if k not in nr:
                    nr[k] = len(punkte)
                    punkte.append(k)
                return nr[k]
            for a, b, c in T3:
                ia, ib, ic = index(p[a]), index(p[b]), index(p[c])
                if ia != ib and ib != ic and ia != ic:
                    T.append((ia, ib, ic))
            for (a, b), zahl in kanten.items():           # freie Kante über der Traufe: senkrechte Fläche hinunter zur Traufhöhe
                if zahl != 1 or max(a[2], b[2]) <= zmin + STUFE:
                    continue
                ia, ib = index(a), index(b)
                ua = index((a[0], a[1], zmin)) if a[2] > zmin + 0.03 else ia
                ub = index((b[0], b[1], zmin)) if b[2] > zmin + 0.03 else ib
                if ua != ia and ub != ib:
                    T += [(ia, ib, ub), (ia, ub, ua)]
                elif ua != ia:
                    T.append((ia, ib, ua))
                elif ub != ib:
                    T.append((ia, ib, ub))
            if T:
                p = np.array(punkte)
                gx, gy = welt(p[:, 0], p[:, 1])
                netz = (np.column_stack([gx, gy, p[:, 2] - gz]).astype(np.float64), np.array(T, dtype=np.int64))
    return (shapely.to_wkb(grund), round(e, 1), round(h, 1), round(r, 1), d, netz)


def datei(pfad):
    aus = []
    for k in lod2.lies(pfad):
        try:
            x = koerper(k)
        except Exception as ex:                           # ein einzelnes kaputtes Gebäude bricht den Lauf nicht ab
            x = None
        aus.append(x)
    return aus


def kachel(auftrag):
    """Schreibt eine Vektorkachel. auftrag = (z, x, y, [(wkb, eigenschaften), ...])"""
    z, x, y, liste = auftrag
    f = 2 ** (Z - z)                                      # Rastereinheiten je Kacheleinheit
    ext = E if z == Z else 4096
    kant = N / 2 ** z                                     # Kachelbreite in Rastereinheiten
    x0, y0 = x * kant, y * kant
    rand = kant * 64 / 4096
    rahmen = box(x0 - rand, y0 - rand, x0 + kant + rand, y0 + kant + rand)
    feats = []
    for wkb, eig in liste:
        g = shapely.from_wkb(wkb)
        if z < Z:
            if g.area * MQ < 12:
                continue
            g = g.simplify(4, preserve_topology=True)
        if not rahmen.contains(g):
            g = g.intersection(rahmen)
        if g.is_empty:
            continue
        g = shapely.transform(g, lambda c: np.round((c - [x0, y0]) * (ext / kant)))
        g = shapely.make_valid(g) if not g.is_valid else g
        if g.is_empty or g.area <= 0:
            continue
        if g.geom_type not in ('Polygon', 'MultiPolygon'):
            teile = [t for t in getattr(g, 'geoms', []) if t.geom_type in ('Polygon', 'MultiPolygon')]
            if not teile:
                continue
            g = unary_union(teile)
        feats.append({'geometry': g, 'properties': eig})
    if not feats:
        return 0
    daten = mapbox_vector_tile.encode([{'name': 'b', 'features': feats}], default_options={'extents': ext, 'y_coord_down': True, 'on_invalid_geometry': on_invalid_geometry_make_valid})
    ordner = os.path.join(ZIEL, str(z), str(x))
    os.makedirs(ordner, exist_ok=True)
    with open(os.path.join(ordner, '%d.pbf' % y), 'wb') as fh:
        fh.write(daten)
    return len(daten)


MQ = (40075016.686 * math.cos(math.radians(53.55)) / N) ** 2   # Quadratmeter je Rastereinheit im Quadrat


def dachdatei(tx, ty, netze):
    """Packt die Dachnetze einer Kachel in Teile mit höchstens 65.535 Punkten."""
    teile, pv, pi, n = [], [], [], 0

    def zu():
        nonlocal pv, pi, n
        if n:
            teile.append((np.vstack(pv), np.concatenate(pi)))
        pv, pi, n = [], [], 0
    for p, t in netze:
        if len(p) > 65535:
            continue
        if n + len(p) > 65535:
            zu()
        q = np.empty((len(p), 3))
        q[:, 0] = np.clip(np.round(p[:, 0] - tx * E), -32768, 32767)
        q[:, 1] = np.clip(np.round(p[:, 1] - ty * E), -32768, 32767)
        q[:, 2] = np.clip(np.round(p[:, 2] / ZS), 0, 32767)
        pv.append(q)
        pi.append(t.reshape(-1) + n)
        n += len(p)
    zu()
    b = [struct.pack('<I', len(teile))]
    punkte = dreie = 0
    for v, i in teile:
        b.append(struct.pack('<II', len(v), len(i)))
        roh = np.zeros(len(v), dtype=[('x', '<i2'), ('y', '<i2'), ('z', '<u2')])
        roh['x'], roh['y'], roh['z'] = v[:, 0], v[:, 1], v[:, 2]
        b.append(roh.tobytes())
        b.append(i.astype('<u2').tobytes())
        if len(i) % 2:
            b.append(b'\0\0')
        punkte += len(v)
        dreie += len(i) // 3
    with open(os.path.join(ZIEL, 'dach', '%d_%d.bin' % (tx, ty)), 'wb') as fh:
        fh.write(b''.join(b))
    return punkte, dreie


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ordner')
    ap.add_argument('--stand', required=True, help='Stand der Quelle aus dem Dateinamen, JJJJ-MM-TT')
    a = ap.parse_args()
    dateien = sorted(glob.glob(os.path.join(a.ordner, '*.gml')) + glob.glob(os.path.join(a.ordner, '*.xml')))
    assert dateien, 'keine LoD2_*.gml oder *.xml in ' + a.ordner
    je14, je13, dach = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
    zahl = collections.Counter()
    with Pool() as pool:
        for i, liste in enumerate(pool.imap_unordered(datei, dateien, chunksize=4)):
            for x in liste:
                zahl['gelesen'] += 1
                if x is None:
                    zahl['ohne_geometrie'] += 1
                    continue
                wkb, e, h, r, d, netz = x
                g = shapely.from_wkb(wkb)
                eig = {'h': h, 'r': r, 'd': d}
                if netz is not None:
                    eig['e'] = e
                    c = g.centroid
                    dach[(int(c.x // E), int(c.y // E))].append(netz)
                    zahl['mit_dachflaechen'] += 1
                zahl['gebaeude'] += 1
                zahl['dachform_%d' % d] += 1
                x0, y0, x1, y1 = g.bounds
                for tx in range(int(x0 // E), int(x1 // E) + 1):
                    for ty in range(int(y0 // E), int(y1 // E) + 1):
                        je14[(tx, ty)].append((wkb, eig))
                for tx in range(int(x0 // (2 * E)), int(x1 // (2 * E)) + 1):
                    for ty in range(int(y0 // (2 * E)), int(y1 // (2 * E)) + 1):
                        je13[(tx, ty)].append((wkb, {'h': h, 'r': r}))
            if i % 100 == 99:
                print(i + 1, 'Dateien,', zahl['gebaeude'], 'Gebäude', flush=True)
        for z in ('13', '14', 'dach'):
            shutil.rmtree(os.path.join(ZIEL, z), ignore_errors=True)
        os.makedirs(os.path.join(ZIEL, 'dach'))
        auftraege = [(14, x, y, l) for (x, y), l in je14.items()] + [(13, x, y, l) for (x, y), l in je13.items()]
        groesse = sum(pool.imap_unordered(kachel, auftraege, chunksize=8))
    punkte = dreie = 0
    for (tx, ty), netze in dach.items():
        p, t = dachdatei(tx, ty, netze)
        punkte += p
        dreie += t
    dgr = sum(os.path.getsize(f) for f in glob.glob(os.path.join(ZIEL, 'dach', '*.bin')))
    meta = {
        'quelle': 'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV): 3D-Gebäudemodell LoD2-DE',
        'stand': a.stand, 'abruf': datetime.date.today().isoformat(), 'lizenz': 'Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0)',
        'herkunft': 'https://daten-hamburg.de/opendata/3d_stadtmodell_lod2/LoD2-DE_HH_%s.zip' % a.stand,
        'hinweis': 'Dachformen automatisch aus Laserscan und Luftbildern abgeleitet, Höhengenauigkeit laut Herausgeber etwa ± 1 m; Grundrisse aus dem Liegenschaftskataster. Höhen über dem Gelände am Gebäude.',
        'gebaeude': zahl['gebaeude'], 'mit_dachflaechen': zahl['mit_dachflaechen'], 'ohne_geometrie': zahl['ohne_geometrie'],
        'dachformen': {k[9:]: v for k, v in sorted(zahl.items()) if k.startswith('dachform_')},
        'kacheln': {'zoom': [13, 14], 'ebene': 'b', 'felder': {'h': 'mittlere Dachhöhe in m', 'r': 'Firsthöhe in m', 'e': 'Traufhöhe in m (nur bei Gebäuden mit Dachflächen)', 'd': 'Dachform, AdV-Schlüssel (nur Zoom 14)'}, 'bytes': groesse},
        'dach': {'zoom': Z, 'einheiten_je_kachel': E, 'hoehenschritt_m': ZS, 'dateien': len(dach), 'punkte': punkte, 'dreiecke': dreie, 'bytes': dgr},
    }
    with open(os.path.join(ZIEL, 'meta.json'), 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in meta.items() if k in ('gebaeude', 'mit_dachflaechen', 'ohne_geometrie', 'dachformen')}, ensure_ascii=False))
    print('Kacheln', len(je13), '+', len(je14), round(groesse / 1e6, 1), 'MB; Dach', len(dach), 'Dateien', punkte, 'Punkte', dreie, 'Dreiecke', round(dgr / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
