#!/usr/bin/env python3
"""Windenergiebereiche der Regionalplanung NRW als Flächen in Blöcken für v1/regionalplan.

Quelle: Landesamt für Natur, Umwelt und Klima NRW (LANUK), „Windenergiebereiche der Regionalplanung NRW“
(Geodatabase, EPSG:25832, dl-de/zero-2-0 laut Open.NRW), Datei
https://www.opengeodata.nrw.de/produkte/umwelt_klima/energie/planung_wind/Windenergiebereiche-Regionalplanung-NRW_EPSG25832_Geodatabase.zip

Aufruf:  python3 tools/regionalplan_nw/build.py <Windenergiebereiche_NRW.gdb oder daraus erzeugtes GeoJSON in EPSG:4326>
(Für die Geodatabase wird ogr2ogr gebraucht.)
Ergebnis: public/data/regionalplan_nw/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Je Block: Liste [planungsregion, stand, flaeche_ha, flaechen]; flaechen = Polygone als Ringe in Millionstel Grad relativ zur Blockecke.
"""
import collections, datetime, json, pathlib, shutil, subprocess, sys, tempfile

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'regionalplan_nw'
X0, Y0, KANTE = 5.8, 50.3, 0.05


def lade(pfad):
    p = pathlib.Path(pfad)
    if p.suffix.lower() == '.gdb':
        with tempfile.TemporaryDirectory() as t:
            ziel = pathlib.Path(t) / 'w.geojson'
            subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-dim', 'XY', '-lco', 'COORDINATE_PRECISION=6', str(ziel), str(p), 'Windenergiebereiche_NRW'], check=True)
            return json.loads(ziel.read_text(encoding='utf-8'))
    return json.loads(p.read_text(encoding='utf-8'))


def main(pfad):
    d = lade(pfad)
    bloecke, regionen = collections.defaultdict(list), collections.Counter()
    stand = {}
    for f in d['features']:
        g, p = f.get('geometry'), f.get('properties') or {}
        if not g or g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        xs = [pt[0] for poly in polys for pt in poly[0]]; ys = [pt[1] for poly in polys for pt in poly[0]]
        reg = (p.get('Planungsregion') or '').strip() or None
        st = (p.get('Stand_Text') or '').strip() or None
        regionen[reg] += 1; stand[reg] = st
        eintrag = [reg, st, round(p.get('Area_ha') or 0, 1)]
        for ix in range(int((min(xs) - X0) // KANTE), int((max(xs) - X0) // KANTE) + 1):
            for iy in range(int((min(ys) - Y0) // KANTE), int((max(ys) - Y0) // KANTE) + 1):
                bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                fl = [[[v for x, y, *_ in ring for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for ring in poly] for poly in polys]
                bloecke[(ix, iy)].append(eintrag + [fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'Landesamt für Natur, Umwelt und Klima NRW (LANUK): Windenergiebereiche der Regionalplanung NRW',
            'quelle_url': 'https://www.opengeodata.nrw.de/produkte/umwelt_klima/energie/planung_wind/', 'lizenz': 'dl-de/zero-2-0',
            'stand_je_region': stand, 'abruf': datetime.date.today().isoformat(), 'x0': X0, 'y0': Y0, 'kante_grad': KANTE,
            'bloecke': sorted('%d_%d' % k for k in bloecke), 'anzahl': sum(regionen.values()), 'regionen': dict(regionen)}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Flächen,', len(bloecke), 'Blöcke,', dict(regionen))


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
