#!/usr/bin/env python3
"""Grünflächen und Wald ab 1 ha aus OpenStreetMap im 100-m-Raster für v1/gruen.

Quelle: OpenStreetMap-Mitwirkende, ODbL 1.0 (die aufbereiteten Dateien stehen ebenfalls unter ODbL).
Aufruf: python3 tools/gruen/build.py germany-latest.osm.pbf     (braucht osmium, shapely, pyproj, rasterio; rund 20 Minuten)
   -> public/data/gruen/meta.json und public/data/gruen/b/<bx>_<by>.bin (gebündelt, siehe lib/dateien.js)

Erfasst werden Flächen ab 1 ha (Schwelle der WHO Europa: Grünfläche ab 1 ha in 300 m Entfernung):
  Grün (öffentlich zugänglich): leisure=park, leisure=garden mit Namen, leisure=common, landuse=recreation_ground,
                                landuse=village_green; ohne access=private/no
  Wald:                         landuse=forest, natural=wood
Raster wie das Zensus-Gitter 100 m (EPSG:3035, Ursprung x0/y0 wie public/data/gitter100/meta.json); eine Zelle zählt,
wenn ihre Mitte in der Fläche liegt. Block: 100 × 100 Zellen, zwei Bitebenen (erst Grün, dann Wald) zu je 1.250 Byte,
Zelle (cx % 100, cy % 100) an Bit Nummer (cy % 100) * 100 + (cx % 100), niedrigstes Bit zuerst; leere Blöcke fehlen.
"""
import datetime, json, pathlib, sys

import numpy as np
import osmium
import shapely
from pyproj import Transformer
from rasterio import features
from affine import Affine

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'gruen'
X0, Y0, ZELLE, BLOCK = 4031000, 2689000, 100, 100
SPALTEN, ZEILEN = 6720, 8640
MIN_M2 = 10000
TR = Transformer.from_crs(4326, 3035, always_xy=True)


def klasse(t):
    if t.get('access') in ('private', 'no'):
        return None
    if t.get('landuse') == 'forest' or t.get('natural') == 'wood':
        return 1
    l, u = t.get('leisure'), t.get('landuse')
    if l in ('park', 'common') or u in ('recreation_ground', 'village_green') or (l == 'garden' and t.get('name')):
        return 0
    return None


def TAGS():
    return osmium.filter.TagFilter(('leisure', 'park'), ('leisure', 'garden'), ('leisure', 'common'), ('landuse', 'recreation_ground'),
                                   ('landuse', 'village_green'), ('landuse', 'forest'), ('natural', 'wood'))


def main(pbf):
    wkb = osmium.geom.WKBFactory()
    geo = [[], []]
    zahl, flaeche = [0, 0], [0.0, 0.0]
    raster = [np.zeros((ZEILEN, SPALTEN), dtype=np.uint8) for _ in range(2)]
    tf = Affine(ZELLE, 0, X0, 0, ZELLE, Y0)  # Zeile wächst mit dem Nordwert wie im Zensus-Gitter

    def leeren(k):
        if geo[k]:
            features.rasterize(((g, 1) for g in geo[k]), out=raster[k], transform=tf, all_touched=False)
            geo[k].clear()

    # Erst die passenden Wege und Relationen samt ihrer Knoten in eine kleine Datei ziehen: der Ortsindex für ganz
    # Deutschland bräuchte sonst mehr als 15 GB Arbeitsspeicher.
    klein = pathlib.Path(pbf).with_name('gruen-vorfilter.osm.pbf')
    if not klein.exists():
        with osmium.BackReferenceWriter(str(klein), ref_src=pbf, overwrite=True) as w:
            for o in osmium.FileProcessor(pbf, osmium.osm.WAY | osmium.osm.RELATION).with_filter(TAGS()):
                w.add(o)
    fp = osmium.FileProcessor(str(klein)).with_areas(TAGS()).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
    for o in fp:
        k = klasse(o.tags)
        if k is None:
            continue
        try:
            g = shapely.from_wkb(wkb.create_multipolygon(o))
        except Exception:
            continue
        g = shapely.transform(g, lambda xy: np.column_stack(TR.transform(xy[:, 0], xy[:, 1])))
        if not g.is_valid:
            g = g.buffer(0)
        a = g.area
        if a < MIN_M2:
            continue
        geo[k].append(g); zahl[k] += 1; flaeche[k] += a
        if len(geo[k]) >= 20000:
            leeren(k)
    leeren(0); leeren(1)

    (ZIEL / 'b').mkdir(parents=True, exist_ok=True)
    for f in (ZIEL / 'b').glob('*'):
        f.unlink()
    bloecke, zellen = 0, [int(raster[0].sum()), int(raster[1].sum())]
    for by in range(ZEILEN // BLOCK):
        for bx in range(SPALTEN // BLOCK):
            s = (slice(by * BLOCK, (by + 1) * BLOCK), slice(bx * BLOCK, (bx + 1) * BLOCK))
            a, b = raster[0][s], raster[1][s]
            if not a.any() and not b.any():
                continue
            daten = np.packbits(a.reshape(-1), bitorder='little').tobytes() + np.packbits(b.reshape(-1), bitorder='little').tobytes()
            (ZIEL / 'b' / f'{bx}_{by}.bin').write_bytes(daten)
            bloecke += 1
    zeit = osmium.io.Reader(pbf).header().get('osmosis_replication_timestamp') or ''
    meta = {
        'quelle': 'OpenStreetMap-Mitwirkende', 'quelle_url': 'https://www.openstreetmap.org/copyright', 'lizenz': 'ODbL 1.0',
        'stand': 'OpenStreetMap-Daten vom ' + (zeit[:10] or 'unbekannten Datum'), 'abruf': datetime.date.today().isoformat(),
        'raster': {'x0': X0, 'y0': Y0, 'zelle_m': ZELLE, 'block': BLOCK, 'spalten': SPALTEN, 'zeilen': ZEILEN},
        'ebenen': [{'id': 'gruen', 'name': 'Park oder andere öffentliche Grünfläche ab 1 ha', 'flaechen': zahl[0], 'zellen': zellen[0], 'km2': round(flaeche[0] / 1e6)},
                   {'id': 'wald', 'name': 'Wald ab 1 ha', 'flaechen': zahl[1], 'zellen': zellen[1], 'km2': round(flaeche[1] / 1e6)}],
        'mindestflaeche_m2': MIN_M2, 'bloecke': bloecke,
        'hinweis': 'Flächen ab 1 ha aus OpenStreetMap, von Freiwilligen erfasst und nicht vollständig; Privatgärten, Friedhöfe, Kleingärten, '
                   'Straßengrün und Felder zählen nicht. Raster 100 m: eine Zelle zählt, wenn ihre Mitte in der Fläche liegt. '
                   'Ob eine Fläche frei zugänglich ist, ist nur so gut wie die Angabe in OpenStreetMap.',
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print(zahl, 'Flächen,', zellen, 'Zellen,', bloecke, 'Blöcke;', meta['stand'])


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(WURZEL / 'tools'))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
