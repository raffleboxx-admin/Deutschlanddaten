"""Grundwasserflurabstand Brandenburg als Raster für v1/grundwasser.

Aufruf:  python3 tools/grundwasser/brandenburg.py <Ordner mit GW_Flurabstand.shp und .dbf>
Quelle:  Landesamt für Umwelt Brandenburg, „Grundwasserflurabstand für den oberen genutzten Grundwasserleiter des Landes
         Brandenburg“ (Projekt Karten des Grundwasserflurabstandes Brandenburg 2013, Stichtagsmessungen Frühjahr 2011),
         https://data.geobasis-bb.de/geofachdaten/Wasser/Grundwasser/grundwasserflurabstand.zip (273 MB, Shapefile),
         Metadaten A140C263-7D61-447B-81C2-8824792AE190; Lizenz dl-de/by-2-0, Quellenvermerk „Landesamt für Umwelt Brandenburg“
Braucht: numpy, Pillow

Die 43.498 Flächen (13 Klassen von „bis 1 m“ bis „über 50 m“) werden auf ein Raster von 50 m in EPSG:25833 gelegt
(Koordinaten im Shapefile mit vorangestellter Zone 3, also minus 3.000.000 m). Große Flächen zuerst, Löcher als 0, kleinere
Flächen danach; so füllen die Flächen in Löchern ihre Löcher selbst. Eine Zelle gilt der Klasse, deren Fläche ihren Mittelpunkt
überdeckt (Pillow zeichnet Polygone nach diesem Prinzip). 0 heißt: keine Fläche.

Schreibt:
  public/data/grundwasser/bb/b/ix_iy.bin   Blöcke von 100 x 100 Zellen (5 km), je Zelle ein Byte (Klasse 0..13), Zeilen von Süd nach Nord
  public/data/grundwasser/bb/meta.json     Ursprung, Zellgröße, Klassen, Quelle, Lizenz, Blockliste
Danach bündelt buendeln() die Blöcke (Eintrag in BUENDEL in lib/dateien.js).
"""
import pathlib, sys
sys.dont_write_bytecode = True
import os, json, mmap, struct, shutil, datetime
import numpy as np
from PIL import Image, ImageDraw

WURZEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'grundwasser' / 'bb'
ZELLE, BLOCK, VERSATZ = 50, 100, 3_000_000
KLASSEN = {1: [0, 1], 2: [1, 2], 3: [2, 3], 4: [3, 4], 5: [4, 5], 6: [5, 7.5], 7: [7.5, 10], 8: [10, 15], 9: [15, 20], 10: [20, 30], 11: [30, 40], 12: [40, 50], 13: [50, None]}


def dbf_klassen(pfad):
    with open(pfad, 'rb') as f:
        h = f.read(32)
        n, hl, rl = struct.unpack('<IHH', h[4:12])
        felder, pos = [], 1
        while True:
            d = f.read(32)
            if d[0] == 13:
                break
            name, laenge = d[:11].split(b'\0')[0].decode(), d[16]
            felder.append((name, pos, laenge)); pos += laenge
        _, p, l = next(x for x in felder if x[0] == 'KLASSE')
        f.seek(hl)
        return [int(f.read(rl)[p:p + l].decode().strip() or 0) for _ in range(n)]


def polygone(pfad):
    with open(pfad, 'rb') as f:
        m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        o = 100
        while o < len(m):
            _, laenge = struct.unpack('>ii', m[o:o + 8])
            typ, = struct.unpack('<i', m[o + 8:o + 12])
            if typ == 5:
                n_teile, n_punkte = struct.unpack('<ii', m[o + 44:o + 52])
                teile = list(struct.unpack(f'<{n_teile}i', m[o + 52:o + 52 + 4 * n_teile]))
                a = o + 52 + 4 * n_teile
                pkt = np.frombuffer(m[a:a + 16 * n_punkte], dtype='<f8').reshape(-1, 2)
                yield [pkt[teile[i]:(teile[i + 1] if i + 1 < n_teile else n_punkte)] for i in range(n_teile)]
            else:
                yield []
            o += 8 + 2 * laenge


def flaeche(r):
    x, y = r[:, 0], r[:, 1]
    return 0.5 * float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def main():
    ordner = pathlib.Path(sys.argv[1])
    shp = next(ordner.rglob('GW_Flurabstand.shp'))
    klassen = dbf_klassen(shp.with_suffix('.dbf'))
    polys = list(polygone(shp))
    assert len(polys) == len(klassen), (len(polys), len(klassen))
    alle = np.concatenate([r for p in polys for r in p])
    x0 = int((alle[:, 0].min() - VERSATZ) // (ZELLE * BLOCK) * ZELLE * BLOCK)
    y0 = int(alle[:, 1].min() // (ZELLE * BLOCK) * ZELLE * BLOCK)
    nx = int(np.ceil((alle[:, 0].max() - VERSATZ - x0) / (ZELLE * BLOCK))) * BLOCK
    ny = int(np.ceil((alle[:, 1].max() - y0) / (ZELLE * BLOCK))) * BLOCK
    bild = Image.new('L', (nx, ny), 0)
    zeichne = ImageDraw.Draw(bild)
    reihenfolge = sorted(range(len(polys)), key=lambda i: -sum(abs(flaeche(r)) for r in polys[i]))
    for i in reihenfolge:
        k = klassen[i]
        if not 1 <= k <= 13:
            continue
        ringe = polys[i]
        # Shapefile: äußere Ringe im Uhrzeigersinn (negative Fläche nach der Formel), Löcher gegen den Uhrzeigersinn
        for aussen in (True, False):
            for r in ringe:
                if (flaeche(r) < 0) != aussen or len(r) < 3:
                    continue
                px = (r[:, 0] - VERSATZ - x0) / ZELLE
                py = ny - (r[:, 1] - y0) / ZELLE          # Bildzeilen von oben
                zeichne.polygon(list(zip(px.tolist(), py.tolist())), fill=k if aussen else 0)
    a = np.flipud(np.array(bild, dtype=np.uint8))        # Zeile 0 = Süden
    shutil.rmtree(WURZEL, ignore_errors=True)
    (WURZEL / 'b').mkdir(parents=True)
    bloecke = []
    for iy in range(ny // BLOCK):
        for ix in range(nx // BLOCK):
            b = a[iy * BLOCK:(iy + 1) * BLOCK, ix * BLOCK:(ix + 1) * BLOCK]
            if b.any():
                (WURZEL / 'b' / f'{ix}_{iy}.bin').write_bytes(b.tobytes())
                bloecke.append(f'{ix}_{iy}')
    belegt = int((a > 0).sum())
    meta = {
        'quelle': 'Landesamt für Umwelt Brandenburg: Grundwasserflurabstand für den oberen genutzten Grundwasserleiter des Landes Brandenburg',
        'quelle_url': 'https://data.geobasis-bb.de/geofachdaten/Wasser/Grundwasser/grundwasserflurabstand.zip',
        'lizenz': 'dl-de/by-2-0', 'quellenvermerk': 'Landesamt für Umwelt Brandenburg', 'stand_daten': 'Stichtagsmessungen Frühjahr 2011, Karte 2013',
        'abruf': datetime.date.today().isoformat(), 'stand': datetime.date.today().isoformat(),
        'crs': 'EPSG:25833', 'x0': x0, 'y0': y0, 'zelle_m': ZELLE, 'block': BLOCK, 'nx': nx, 'ny': ny,
        'klassen': {str(k): {'grenzen_m': v, 'text': ('bis 1 m' if k == 1 else f'über {str(v[0]).replace(".", ",")} m' if v[1] is None else f'über {str(v[0]).replace(".", ",")} bis {str(v[1]).replace(".", ",")} m')} for k, v in KLASSEN.items()},
        'flaechen': len(polys), 'zellen_belegt': belegt, 'bloecke': bloecke,
    }
    (WURZEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(polys)} Flächen, Raster {nx} x {ny} Zellen zu {ZELLE} m, {belegt} belegt ({belegt * ZELLE * ZELLE / 1e6:.0f} km²), {len(bloecke)} Blöcke')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
