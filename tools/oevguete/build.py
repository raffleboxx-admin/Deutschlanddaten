#!/usr/bin/env python3
"""ÖPNV-Güteklassen Baden-Württemberg für den Block gueteklasse in v1/haltestellen.

Quelle: Verkehrsministerium Baden-Württemberg (berechnet von Ramboll Management Consultants), Datensatz „ÖPNV - Güteklassen
Baden-Württemberg“ auf MobiData BW (https://mobidata-bw.de/dataset/opnv-guteklassen), Lizenz dl-de/by-2-0.
Die Lieferung besteht aus rund 24.000 Flächen um Haltestellen (Isochronen), je mit Güteklasse A (beste) bis I,
Haltestellenkategorie und Verkehrsmittel; dazu Flächen „innerhalb von 1260 m um eine Haltestelle der Kategorie VII“.
Das Skript verschmilzt die Flächen kumulativ (Klasse X = alle Flächen der Klassen A bis X; shapely) und rastert sie auf
Zellen von rund 58 m × 56 m; je Zelle gilt die beste Klasse am Zellmittelpunkt. Gespeichert in Kacheln von 0,1 Grad, lauflängenkodiert.

Ausgabe: public/data/oevguete/meta.json, public/data/oevguete/t/<ix>_<iy>.bin (gebündelt, siehe lib/dateien.js); Aufbau
einer Kachel: Läufe aus je 1 Byte Klasse (0 keine, 1 = A bis 9 = I, 10 = Umkreis Kategorie VII) und 2 Byte Länge (uint16 LE),
über SP × ZE Zellen Zeile für Zeile von Norden nach Süden, je Zeile von Westen nach Osten.
Aufruf: python3 tools/oevguete/build.py [gueteklassen_baden_wuerttemberg_isochronen.zip]   (braucht shapely und numpy; rund zehn Minuten)
"""
import io, json, math, pathlib, struct, sys, urllib.request, zipfile
from collections import defaultdict
from datetime import date

import numpy as np
from shapely import make_valid, union_all, clip_by_rect, contains_xy, prepare
from shapely.geometry import Polygon, MultiPolygon

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
ZIEL = WURZEL / 'public' / 'data' / 'oevguete'
URL = 'https://mobidata-bw.de/vm/gueteklassen_baden_wuerttemberg_isochronen.zip'
SEITE = 'https://mobidata-bw.de/dataset/opnv-guteklassen'
KANTE, X0, Y0 = 0.1, 7.0, 47.0
SP, ZE = 125, 200  # Zellen je Kachel: 0,0008 Grad Länge × 0,0005 Grad Breite, in Baden-Württemberg rund 58 m × 56 m
VII = 'VII'  # Kennung für „Gebiete innerhalb von 1260 m um eine Haltestelle der Kategorie VII“
KLASSEN = list('ABCDEFGHI') + [VII]


def shp_teile(roh):
    o, aus = 100, []
    while o < len(roh):
        _, laenge = struct.unpack('>ii', roh[o:o + 8])
        typ, = struct.unpack('<i', roh[o + 8:o + 12])
        teile = []
        if typ in (5, 15):
            n_teile, n_punkte = struct.unpack('<ii', roh[o + 44:o + 52])
            ix = list(struct.unpack(f'<{n_teile}i', roh[o + 52:o + 52 + 4 * n_teile])) + [n_punkte]
            a = o + 52 + 4 * n_teile
            pkt = list(struct.iter_unpack('<dd', roh[a:a + 16 * n_punkte]))
            teile = [pkt[ix[i]:ix[i + 1]] for i in range(n_teile)]
        aus.append(teile)
        o += 8 + 2 * laenge
    return aus


def dbf(roh):
    n = struct.unpack('<I', roh[4:8])[0]
    hl, rl = struct.unpack('<HH', roh[8:12])
    felder, o = [], 32
    while roh[o] != 0x0D:
        felder.append((roh[o:o + 11].split(b'\0')[0].decode(), roh[o + 16]))
        o += 32
    aus = []
    for i in range(n):
        r, p, d = roh[hl + i * rl:hl + (i + 1) * rl], 1, {}
        for name, l in felder:
            d[name] = r[p:p + l].decode('utf-8', 'replace').strip()
            p += l
        aus.append(d)
    return aus


def flaeche(r):
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2


def polygon(teile):
    """Shape-Teile -> Polygone: Außenringe laufen im Uhrzeigersinn (Fläche negativ), Löcher gegen ihn."""
    aussen, loecher = [], []
    for t in teile:
        if len(t) >= 4:
            (aussen if flaeche(t) < 0 else loecher).append(t)
    if not aussen:
        aussen, loecher = loecher, []
    polys = [Polygon(a) for a in aussen]
    for l in loecher:
        lp = Polygon(l)
        for i, p in enumerate(polys):
            if p.contains(lp.representative_point()):
                polys[i] = Polygon(p.exterior.coords, [*[x.coords for x in p.interiors], l])
                break
    return make_valid(MultiPolygon(polys) if len(polys) > 1 else polys[0])


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=600).read()
    z = zipfile.ZipFile(io.BytesIO(roh))
    nam = lambda e: next(n for n in z.namelist() if n.lower().endswith(e))
    geo, att = shp_teile(z.read(nam('.shp'))), dbf(z.read(nam('.dbf')))
    assert len(geo) == len(att)
    je = defaultdict(list)
    for teile, a in zip(geo, att):
        k = a['Gueteklass'] if a['Gueteklass'] in KLASSEN else (VII if 'Kategorie VII' in a['Gueteklass'] else None)
        if k and teile:
            je[k].append(polygon(teile))
    print({k: len(v) for k, v in je.items()}, file=sys.stderr)
    vereint, bisher = {}, None
    for k in KLASSEN:  # kumulativ: Fläche der Klasse X = alle Flächen der Klassen A bis X
        if je[k]:
            bisher = union_all(je[k] + ([bisher] if bisher is not None else []))
            vereint[k] = bisher
            print(k, 'vereint', file=sys.stderr)
    x1, y1, x2, y2 = bisher.bounds
    ix0, iy0 = math.floor((x1 - X0) / KANTE), math.floor((y1 - Y0) / KANTE)
    ix1, iy1 = math.floor((x2 - X0) / KANTE), math.floor((y2 - Y0) / KANTE)
    gx0, gy1 = X0 + ix0 * KANTE, Y0 + (iy1 + 1) * KANTE
    breite, hoehe = (ix1 - ix0 + 1) * SP, (iy1 - iy0 + 1) * ZE
    ergebnis = np.zeros((hoehe, breite), dtype=np.uint8)
    reihe = [(c + 1, vereint[k]) for c, k in enumerate(KLASSEN) if k in vereint]
    for ix in range(ix0, ix1 + 1):  # je Kachel: Zellmittelpunkte gegen die kumulativen Flächen, beste Klasse zuerst
        for iy in range(iy0, iy1 + 1):
            bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
            xs = bx + (np.arange(SP) + 0.5) * (KANTE / SP)
            ys = by + KANTE - (np.arange(ZE) + 0.5) * (KANTE / ZE)
            gx, gy = np.meshgrid(xs, ys)
            t = np.zeros(gx.shape, dtype=np.uint8)
            offen = np.ones(gx.shape, dtype=bool)
            for code, g in reihe:
                teil = clip_by_rect(g, bx, by, bx + KANTE, by + KANTE)
                if teil.is_empty:
                    continue
                prepare(teil)
                drin = np.zeros(gx.shape, dtype=bool)
                drin[offen] = contains_xy(teil, gx[offen], gy[offen])
                t[drin] = code
                offen &= ~drin
                if not offen.any():
                    break
            c0, r0 = (ix - ix0) * SP, (iy1 - iy) * ZE
            ergebnis[r0:r0 + ZE, c0:c0 + SP] = t
    (ZIEL / 't').mkdir(parents=True, exist_ok=True)
    for alt in list((ZIEL / 't').glob('*.json')) + list((ZIEL / 't').glob('*.bin')):
        alt.unlink()
    n = 0
    for ix in range(ix0, ix1 + 1):
        for iy in range(iy0, iy1 + 1):
            c0, r0 = (ix - ix0) * SP, (iy1 - iy) * ZE
            t = ergebnis[r0:r0 + ZE, c0:c0 + SP].ravel()
            if not t.any():
                continue
            # Lauflängen: je Lauf 1 Byte Klasse (0 = keine, 1 = A ... 10 = VII) und 2 Byte Länge, Zeile für Zeile von Norden
            grenzen = np.flatnonzero(np.diff(t)) + 1
            starts = np.concatenate(([0], grenzen)); laengen = np.diff(np.concatenate((starts, [t.size])))
            aus = bytearray()
            for s0, l in zip(starts, laengen):
                while l > 0:
                    m = min(int(l), 65535)
                    aus += struct.pack('<BH', int(t[s0]), m)
                    l -= m
            (ZIEL / 't' / f'{ix}_{iy}.bin').write_bytes(bytes(aus))
            n += 1
    (ZIEL / 'meta.json').write_text(json.dumps({
        'quelle': 'Verkehrsministerium Baden-Württemberg: ÖPNV-Güteklassen Baden-Württemberg (berechnet von Ramboll Management Consultants), über MobiData BW',
        'quelle_url': SEITE, 'lizenz': 'dl-de/by-2-0', 'stand': 'Datensatz aktualisiert 1. Oktober 2026 (Dateien vom März 2026)', 'abruf': date.today().isoformat(),
        'land': '08', 'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'spalten': SP, 'zeilen': ZE, 'kacheln': n, 'klassen': KLASSEN,
    }, ensure_ascii=False, indent=1), encoding='utf-8')
    print(n, 'Kacheln', file=sys.stderr)
    from gemeinsam.buendel import buendeln
    buendeln()


if __name__ == '__main__':
    main()
