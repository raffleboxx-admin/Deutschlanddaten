#!/usr/bin/env python3
"""Bohrpunkte der Staatlichen Geologischen Dienste aus dem INSPIRE-Datensatz der BGR
(German Borehole Locations, GBL; GeoNutzV) für Länder ohne eigenen offenen Dienst.

  python3 tools/bohrungen_gbl/build.py [Ordner mit den ZIP-Dateien]

Ohne Ordner lädt das Skript die Dateien von download.bgr.de (zusammen rund 290 MB).
Schreibt public/data/bohrungen/<Land>/<x>_<y>.json: Blöcke von 0,1 Grad, je Bohrung
[Länge, Breite, Tiefe in m oder null, Zweck-Nummer oder null], und meta.json.
Braucht lxml und pyproj. Die BGR erneuert die Dateien unregelmäßig; von Hand erneuern.
"""
import pathlib
import json, os, sys, zipfile, urllib.request, math, collections, datetime
from lxml import etree
from pyproj import Transformer

LAENDER = {  # Landesschlüssel: (Dateiname bei der BGR, Name)
    '02': ('Hamburg', 'Hamburg'), '08': ('Baden_Wuerttemberg', 'Baden-Württemberg'), '09': ('Bavaria', 'Bayern'),
    '13': ('Mecklenburg_Western_Pomerania', 'Mecklenburg-Vorpommern'), '15': ('Saxony_Anhalt', 'Sachsen-Anhalt'), '16': ('Thuringia', 'Thüringen'),
}
URL = 'https://download.bgr.de/bgr/geologie/GBL-INSPIRE/gml/GBL-INSPIRE_{}.zip'
BLOCK = 0.1
NS = {'ge': 'http://inspire.ec.europa.eu/schemas/ge-core/4.0', 'gml': 'http://www.opengis.net/gml/3.2', 'base': 'http://inspire.ec.europa.eu/schemas/base/3.3',
      'swe': 'http://www.opengis.net/swe/2.0', 'xlink': 'http://www.w3.org/1999/xlink'}
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'bohrungen')


def lade(ordner, datei):
    p = os.path.join(ordner, 'GBL-INSPIRE_%s.zip' % datei)
    if not os.path.exists(p):
        print('lade', datei, file=sys.stderr)
        req = urllib.request.Request(URL.format(datei), headers={'User-Agent': 'opendata-client'})
        with urllib.request.urlopen(req, timeout=600) as r, open(p + '.teil', 'wb') as f:
            while True:
                b = r.read(1 << 20)
                if not b: break
                f.write(b)
        os.replace(p + '.teil', p)
    return p


def bohrungen(zpfad):
    z = zipfile.ZipFile(zpfad)
    gml = [n for n in z.namelist() if n.lower().endswith('.gml')]
    if len(gml) != 1: raise SystemExit('keine eindeutige GML-Datei in ' + zpfad)
    trans = {}
    with z.open(gml[0]) as f:
        for _, el in etree.iterparse(f, tag='{%s}Borehole' % NS['ge'], huge_tree=True):
            pos = el.find('ge:location/gml:Point', NS)
            if pos is None: el.clear(); continue
            srs = pos.get('srsName', '').rsplit('/', 1)[-1]
            p = pos.findtext('gml:pos', namespaces=NS).split()
            if srs not in trans: trans[srs] = Transformer.from_crs('EPSG:' + srs, 'EPSG:4326', always_xy=True)
            lon, lat = trans[srs].transform(float(p[0]), float(p[1]))
            l = el.findtext('ge:boreholeLength/swe:Quantity/swe:value', namespaces=NS)
            tiefe = round(float(l), 1) if l not in (None, '') and float(l) > 0 else None
            zw = el.find('ge:purpose', NS)
            zweck = zw.get('{%s}href' % NS['xlink']).rsplit('/', 1)[-1] if zw is not None and zw.get('{%s}href' % NS['xlink']) else None
            kenn = el.findtext('ge:inspireId/base:Identifier/base:localId', namespaces=NS) or ''
            yield lon, lat, tiefe, zweck, kenn.replace('Borehole_', '', 1)
            el.clear()
            while el.getprevious() is not None: del el.getparent()[0]


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'quelle')
    os.makedirs(ordner, exist_ok=True)
    zwecke, meta = [], {'quelle': 'Staatliche Geologische Dienste der Länder, bereitgestellt von der Bundesanstalt für Geowissenschaften und Rohstoffe (BGR): INSPIRE German Borehole Locations (GBL)',
                        'lizenz': 'GeoNutzV', 'abruf': datetime.date.today().isoformat(), 'block_grad': BLOCK, 'laender': {}}
    for ls, (datei, name) in LAENDER.items():
        zp = lade(ordner, datei)
        bl, n, ohne = collections.defaultdict(list), 0, collections.Counter()
        for lon, lat, tiefe, zweck, kenn in bohrungen(zp):
            if not (5 < lon < 16 and 47 < lat < 56): ohne['lage'] += 1; continue
            if zweck and zweck not in zwecke: zwecke.append(zweck)
            bl[(math.floor(lon / BLOCK), math.floor(lat / BLOCK))].append([round(lon, 5), round(lat, 5), tiefe, zwecke.index(zweck) if zweck else None])
            n += 1
        d = os.path.join(ZIEL, ls)
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(d): os.remove(os.path.join(d, f))
        for (x, y), v in bl.items():
            with open(os.path.join(d, '%d_%d.json' % (x, y)), 'w') as f: json.dump(v, f, separators=(',', ':'))
        stand = zipfile.ZipFile(zp).infolist()
        stand = max(i.date_time for i in stand if i.filename.lower().endswith('.gml'))
        meta['laender'][ls] = {'land': name, 'anzahl': n, 'bloecke': len(bl), 'stand_datei': '%04d-%02d-%02d' % stand[:3]}
        print(name, n, 'Bohrungen in', len(bl), 'Blöcken, verworfen', dict(ohne), file=sys.stderr)
    st = sorted(v['stand_datei'] for v in meta['laender'].values())
    meta['stand'] = 'Dateien der Länder vom %s bis %s' % (st[0], st[-1])
    meta['zwecke'] = zwecke
    with open(os.path.join(ZIEL, 'meta.json'), 'w') as f: json.dump(meta, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
