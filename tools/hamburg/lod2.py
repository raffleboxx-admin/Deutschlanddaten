"""Liest das 3D-Stadtmodell LoD2-DE Hamburg (CityGML 1.0, je Quadratkilometer eine Datei).

Je Gebäude oder Gebäudeteil: Grundfläche, Dachflächen und Wandflächen als Ringe in
ETRS89 / UTM 32 mit Höhen in DHHN2016, dazu Dachform, Funktion und Geschosszahl.
"""
import numpy as np
from lxml import etree

NS = {'bldg': 'http://www.opengis.net/citygml/building/1.0', 'gml': 'http://www.opengis.net/gml'}
B = '{%s}' % NS['bldg']
G = '{%s}' % NS['gml']


def _ringe(flaeche):
    """Alle Polygone einer Begrenzungsfläche: je Polygon [Außenring, Löcher ...] als Felder (n, 3)."""
    aus = []
    for poly in flaeche.iter(G + 'Polygon'):
        ringe = []
        for teil in (G + 'exterior', G + 'interior'):
            for r in poly.findall(teil):
                pl = r.find('.//' + G + 'posList')
                if pl is None or not pl.text:
                    continue
                a = np.array(pl.text.split(), dtype=np.float64)
                if a.size >= 12 and a.size % 3 == 0:
                    ringe.append(a.reshape(-1, 3))
        if ringe:
            aus.append(ringe)
    return aus


def _text(el, name):
    k = el.find(B + name)
    return k.text.strip() if k is not None and k.text else None


def _koerper(el, kennung, erbe):
    d = {'id': kennung, 'funktion': _text(el, 'function') or erbe.get('funktion'), 'dachform': _text(el, 'roofType') or erbe.get('dachform'),
         'hoehe': _text(el, 'measuredHeight'), 'geschosse': _text(el, 'storeysAboveGround') or erbe.get('geschosse'), 'boden': [], 'dach': [], 'wand': []}
    for bb in el.findall(B + 'boundedBy'):
        for f in bb:
            art = etree.QName(f).localname
            ziel = {'GroundSurface': 'boden', 'RoofSurface': 'dach', 'WallSurface': 'wand'}.get(art)
            if ziel:
                d[ziel].extend(_ringe(f))
    return d


def lies(pfad):
    """Liefert die Körper einer Datei: Gebäude ohne Teile selbst, sonst jeden Gebäudeteil einzeln."""
    for _, el in etree.iterparse(pfad, tag=B + 'Building', huge_tree=True):
        kennung = el.get(G + 'id')
        haupt = _koerper(el, kennung, {})
        if haupt['boden'] or haupt['dach']:
            yield haupt
        for i, teil in enumerate(el.iterfind(B + 'consistsOfBuildingPart/' + B + 'BuildingPart')):
            k = _koerper(teil, '%s/%d' % (kennung, i + 1), haupt)
            if k['boden'] or k['dach']:
                yield k
        el.clear()
