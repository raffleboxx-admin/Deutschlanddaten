#!/usr/bin/env python3
"""Zensus-2022-Gitter (1 km) aus den Originaldateien der Statistischen Ämter aufbereiten.

Aufruf:  python3 tools/gitter/build.py [Arbeitsverzeichnis]
Lädt die ZIP-Dateien von destatis.de (falls noch nicht vorhanden) und schreibt nach public/data/gitter/:
  meta.json          Raster, Felder, Quelle, Stand, Lizenz
  <feld>.u16.gz      ganzes Raster eines Feldes, gzip, Uint16 Little Endian, Zeile 0 im Süden
  b/<bx>_<by>.bin    Blöcke von 32 x 32 Zellen mit allen Feldern hintereinander (für die Schnittstelle)
Kodierung je Zelle: 0 = kein Wert veröffentlicht; sonst (Wert * faktor + 1), Bit 15 = Aussagewert eingeschränkt (KLAMMERN).
"""
import pathlib
import csv, gzip, io, json, os, struct, sys, urllib.request, zipfile
from array import array

BASIS = 'https://www.destatis.de/static/DE/zensus/gitterdaten/'
FELDER = [  # id, ZIP, Spalte, Faktor, Name, Einheit, Erklärung
    ('einwohner', 'Zensus2022_Bevoelkerungszahl', 'Einwohner', 1, 'Einwohner', 'je km²', 'Einwohnerzahl der Gitterzelle von 1 km²'),
    ('miete', 'Zensus2022_Durchschn_Nettokaltmiete', 'durchschnMieteQM', 100, 'Miete', '€ je m²', 'Durchschnittliche Nettokaltmiete je m² der vermieteten Wohnungen in Wohngebäuden (ohne Wohnheime)'),
    ('leerstand', 'Leerstandsquote_in_Gitterzellen', 'Leerstandsquote', 100, 'Leerstand', '%', 'Anteil der leerstehenden Wohnungen an allen bewohnten und leerstehenden Wohnungen in Wohngebäuden (ohne Wohnheime)'),
    ('eigentum', 'Eigentuemerquote_in_Gitterzellen', 'Eigentuemerquote', 100, 'Eigentümerquote', '%', 'Anteil der von Eigentümern bewohnten Wohnungen'),
    ('alter', 'Durchschnittsalter_in_Gitterzellen', 'Durchschnittsalter', 100, 'Durchschnittsalter', 'Jahre', 'Durchschnittsalter der Einwohner'),
]
X0, Y0, B = 4031000, 2689000, 32          # linke untere Ecke des Rasters in EPSG:3035, Blockgröße
COLS, ROWS = 21 * B, 27 * B               # 672 x 864 Zellen zu 1 km

def main():
    work = sys.argv[1] if len(sys.argv) > 1 else 'tools/gitter/quelle'
    out = 'public/data/gitter'
    os.makedirs(work, exist_ok=True); os.makedirs(out + '/b', exist_ok=True)
    grids, felder = [], []
    for fid, zname, col, fak, name, einheit, text in FELDER:
        zp = os.path.join(work, zname + '.zip')
        if not os.path.exists(zp):
            print('lade', zname); urllib.request.urlretrieve(BASIS + zname + '.zip', zp)
        z = zipfile.ZipFile(zp); member = next(n for n in z.namelist() if '1km' in n and n.endswith('.csv'))
        g = array('H', bytes(2 * COLS * ROWS)); n = kl = 0
        for row in csv.DictReader(io.TextIOWrapper(z.open(member), 'utf-8-sig'), delimiter=';'):
            cx, cy = (int(row['x_mp_1km']) - 500 - X0) // 1000, (int(row['y_mp_1km']) - 500 - Y0) // 1000
            assert 0 <= cx < COLS and 0 <= cy < ROWS, row
            raw = row[col].strip()
            v = 0.0 if raw in ('–', '-') else float(raw.replace(',', '.'))   # "–" = genau null oder auf null geändert
            code = round(v * fak) + 1; assert 0 < code < 32768, row
            if row.get('werterlaeuternde_Zeichen') == 'KLAMMERN': code |= 0x8000; kl += 1
            g[cy * COLS + cx] = code; n += 1
        if sys.byteorder != 'little': g.byteswap()
        with open(f'{out}/{fid}.u16.gz', 'wb') as f: f.write(gzip.compress(g.tobytes(), 9, mtime=0))
        grids.append(g.tobytes()); felder.append({'id': fid, 'name': name, 'einheit': einheit, 'text': text, 'faktor': fak, 'zellen': n, 'eingeschraenkt': kl, 'datei': zname + '.zip'})
        print(fid, n, 'Zellen,', kl, 'eingeschränkt')
    nb = 0
    for by in range(ROWS // B):
        for bx in range(COLS // B):
            parts = [b''.join(g[2 * ((by * B + r) * COLS + bx * B):2 * ((by * B + r) * COLS + bx * B + B)] for r in range(B)) for g in grids]
            blob = b''.join(parts)
            if any(blob):
                open(f'{out}/b/{bx}_{by}.bin', 'wb').write(blob); nb += 1
    json.dump({
        'quelle': 'Statistische Ämter des Bundes und der Länder, Zensus 2022, Gitterdaten 1 km', 'stand': 'Stichtag 15. Mai 2022', 'lizenz': 'Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0)',
        'herkunft': BASIS, 'hinweis': 'Werte je Gitterzelle von 1 km Seitenlänge (ETRS89-LAEA, EPSG:3035). Zellen ohne Einwohner oder Wohnungen fehlen, auch als Folge der Geheimhaltung; einzelne Werte sind durch das Geheimhaltungsverfahren leicht verändert. „eingeschränkt“: Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.',
        'raster': {'x0': X0, 'y0': Y0, 'zelle_m': 1000, 'spalten': COLS, 'zeilen': ROWS, 'block': B}, 'bloecke': nb, 'felder': felder,
    }, open(out + '/meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(nb, 'Blöcke')

if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
