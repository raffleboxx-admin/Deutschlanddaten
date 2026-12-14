#!/usr/bin/env python3
"""Archäologische Kulturdenkmale Schleswig-Holstein als Flächen in Blöcken für v1/denkmal.

Quelle: Archäologisches Landesamt Schleswig-Holstein, „Denkmalliste unbeweglicher archäologischer
Kulturdenkmale“ (JSON, Geometrie als WKT in EPSG:25832, CC0) aus dem Open-Data-Portal des Landes:
https://opendata.schleswig-holstein.de/dataset/denkmalliste-unbeweglicher-archaologischer-kulturdenkmale-2026-08-21

Aufruf:  python3 tools/denkmal_sh/archaeologie.py <denkmalliste_sh.json> <Stand, z. B. 21.08.2026>
Ergebnis: public/data/denkmal/sh_arch/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Gleiches Blockformat wie tools/denkmal_sh/build.py: [art, name, adresse, gemeinde, nummer, flaechen].
"""
import collections, datetime, json, pathlib, re, shutil, sys
from pyproj import Transformer

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'denkmal' / 'sh_arch'
X0, Y0, KANTE = 7.5, 53.0, 0.05
ART = 'Archäologisches Kulturdenkmal'


def polygone(wkt):
    """MULTIPOLYGON/POLYGON aus WKT (ohne SRID-Vorsatz) als Liste von Polygonen aus Ringen [(x, y), …]."""
    w = re.sub(r'^SRID=\d+;', '', wkt.strip())
    typ = w.split('(', 1)[0].strip().upper()
    if typ not in ('POLYGON', 'MULTIPOLYGON'):
        return []
    rumpf = w[w.index('('):]
    polys = re.findall(r'\(\(.*?\)\)', rumpf) if typ == 'MULTIPOLYGON' else [rumpf[1:-1] if rumpf.startswith('((') else rumpf]
    aus = []
    for p in polys:
        ringe = re.findall(r'\(([^()]+)\)', p)
        aus.append([[tuple(float(v) for v in pt.split()[:2]) for pt in r.split(',')] for r in ringe])
    return aus


def main(pfad, stand):
    d = json.loads(pathlib.Path(pfad).read_text(encoding='utf-8'))
    tr = Transformer.from_crs(25832, 4326, always_xy=True)
    bloecke, arten, status, ohne = collections.defaultdict(list), collections.Counter(), collections.Counter(), 0
    for p in d['akd']:
        status[p.get('status')] += 1
        if 'gelöscht' in (p.get('status') or ''):
            continue
        polys = polygone(p.get('geometrie') or '')
        if not polys:
            ohne += 1
            continue
        wgs = [[[tr.transform(x, y) for x, y in ring] for ring in poly] for poly in polys]
        xs = [pt[0] for poly in wgs for pt in poly[0]]; ys = [pt[1] for poly in wgs for pt in poly[0]]
        bez = (p.get('objektbezeichnung') or '').strip()
        eig = (p.get('eigenname') or '').strip()
        name = bez + (' „' + eig + '“' if eig and eig != '-' else '')
        eintrag = [ART, name or None, None, (p.get('gemeinde') or '').strip() or None, (p.get('objektnummer') or '').strip() or None]
        arten[bez] += 1
        for ix in range(int((min(xs) - X0) // KANTE), int((max(xs) - X0) // KANTE) + 1):
            for iy in range(int((min(ys) - Y0) // KANTE), int((max(ys) - Y0) // KANTE) + 1):
                bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                fl = [[[v for x, y in ring for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for ring in poly] for poly in wgs]
                bloecke[(ix, iy)].append(eintrag + [fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'Archäologisches Landesamt Schleswig-Holstein, Denkmalliste unbeweglicher archäologischer Kulturdenkmale',
            'quelle_url': 'https://opendata.schleswig-holstein.de/dataset/denkmalliste-unbeweglicher-archaologischer-kulturdenkmale-2026-08-21',
            'lizenz': 'CC0', 'stand': stand, 'abruf': datetime.date.today().isoformat(),
            'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'bloecke': sorted('%d_%d' % k for k in bloecke),
            'anzahl': sum(arten.values()), 'ohne_flaeche': ohne, 'arten': dict(arten.most_common(15)), 'status': dict(status)}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Denkmale,', ohne, 'ohne Fläche,', len(bloecke), 'Blöcke, Status', dict(status))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
