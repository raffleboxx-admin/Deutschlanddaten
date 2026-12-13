#!/usr/bin/env python3
"""Denkmalliste Schleswig-Holstein als Flächen in Blöcken für v1/denkmal.

Quelle: Landesamt für Denkmalpflege Schleswig-Holstein, Datensatz „Geodaten Denkmalliste SH“
(GeoJSON, EPSG:25832, CC BY 4.0) aus dem Open-Data-Portal des Landes:
https://opendata.schleswig-holstein.de/dataset/geodaten-denkmalliste-sh

Aufruf:  python3 tools/denkmal_sh/build.py <geodaten-denkmalliste-sh.geojson>
Ergebnis: public/data/denkmal/sh/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Je Block: Liste [art, name, adresse, gemeinde, nummer, flaechen]; flaechen = Polygone als Ringe,
Koordinaten in Millionstel Grad relativ zur Blockecke. Ein Denkmal steht in jedem Block, den sein Rechteck berührt.
"""
import collections, datetime, json, pathlib, shutil, sys
from pyproj import Transformer

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'denkmal' / 'sh'
X0, Y0, KANTE = 7.5, 53.0, 0.05


def main(pfad):
    d = json.loads(pathlib.Path(pfad).read_text(encoding='utf-8'))
    tr = Transformer.from_crs(25832, 4326, always_xy=True)
    bloecke, arten, stand = collections.defaultdict(list), collections.Counter(), collections.Counter()
    for f in d['features']:
        g, p = f.get('geometry'), f.get('properties') or {}
        if not g or g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        wgs = [[[tr.transform(x, y) for x, y, *_ in ring] for ring in poly] for poly in polys]
        xs = [pt[0] for poly in wgs for pt in poly[0]]; ys = [pt[1] for poly in wgs for pt in poly[0]]
        adr = ' '.join(v for v in [(p.get('Strasse') or '').strip(), (p.get('Hausnummer') or '').strip()] if v)
        eintrag = [p.get('LayerName') or 'Denkmal', (p.get('Ansprache') or '').strip() or None, adr or None, (p.get('Gemeinde') or '').strip() or None, (p.get('ObjNummer') or '').strip() or None]
        arten[eintrag[0]] += 1; stand[p.get('Stand') or ''] += 1
        for ix in range(int((min(xs) - X0) // KANTE), int((max(xs) - X0) // KANTE) + 1):
            for iy in range(int((min(ys) - Y0) // KANTE), int((max(ys) - Y0) // KANTE) + 1):
                bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                fl = [[[v for x, y in ring for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for ring in poly] for poly in wgs]
                bloecke[(ix, iy)].append(eintrag + [fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'Landesamt für Denkmalpflege Schleswig-Holstein, Geodaten Denkmalliste SH', 'quelle_url': 'https://opendata.schleswig-holstein.de/dataset/geodaten-denkmalliste-sh',
            'lizenz': 'CC BY 4.0', 'stand': stand.most_common(1)[0][0], 'abruf': datetime.date.today().isoformat(),
            'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'bloecke': sorted('%d_%d' % k for k in bloecke), 'anzahl': sum(arten.values()), 'arten': dict(arten)}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Denkmäler,', len(bloecke), 'Blöcke, Stand', meta['stand'], dict(arten))


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
