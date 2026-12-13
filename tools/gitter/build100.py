#!/usr/bin/env python3
"""Zensus-2022-Gitter (100 m) aus den Originaldateien der Statistischen Ämter für die Abfrage je Adresse.

Aufruf:  python3 tools/gitter/build100.py [Arbeitsverzeichnis]
Nutzt dieselben ZIP-Dateien von destatis.de wie tools/gitter/build.py (lädt sie, falls sie fehlen) und schreibt
  public/data/gitter100/meta.json
  public/data/gitter100/b/<bx>_<by>.bin   Blöcke von 100 x 100 Zellen (10 km), nur Zellen mit mindestens einem Wert:
      n mal uint16 Zellnummer im Block (Zeile * 100 + Spalte, aufsteigend), danach je Feld n mal uint16.
Kodierung je Wert wie im 1-km-Gitter: 0 = kein Wert veröffentlicht; sonst (Wert * faktor + 1), Bit 15 = Aussagewert
eingeschränkt (KLAMMERN). Alle Zahlen Little Endian. Das Raster ist ETRS89-LAEA (EPSG:3035).
"""
import pathlib
import collections, csv, io, json, os, shutil, struct, sys, urllib.request, zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import BASIS, FELDER, X0, Y0  # dieselben Felder und derselbe Ursprung wie das 1-km-Gitter

B, Z = 100, 100  # Zellen je Blockseite, Zellgröße in Metern
TEXT100 = {'einwohner': 'Einwohnerzahl der Gitterzelle von 100 m Seitenlänge'}


def main():
    work = sys.argv[1] if len(sys.argv) > 1 else 'tools/gitter/quelle'
    out = 'public/data/gitter100'
    os.makedirs(work, exist_ok=True)
    bloecke = collections.defaultdict(dict)  # (bx, by) -> {Zellnummer: [Wert je Feld]}
    felder = []
    for fi, (fid, zname, col, fak, name, einheit, text) in enumerate(FELDER):
        zp = os.path.join(work, zname + '.zip')
        if not os.path.exists(zp):
            print('lade', zname); urllib.request.urlretrieve(BASIS + zname + '.zip', zp)
        z = zipfile.ZipFile(zp); member = next(n for n in z.namelist() if '100m' in n and n.endswith('.csv'))
        n = kl = 0
        for row in csv.reader(io.TextIOWrapper(z.open(member), 'utf-8-sig'), delimiter=';'):
            if n == 0 and not row[1].isdigit():
                assert row[3] == col, row; continue
            cx, cy = (int(row[1]) - 50 - X0) // Z, (int(row[2]) - 50 - Y0) // Z
            raw = row[3].strip()
            v = 0.0 if raw in ('–', '-') else float(raw.replace(',', '.'))
            code = round(v * fak) + 1; assert 0 < code < 32768 and cx >= 0 and cy >= 0, row
            if len(row) > 4 and row[4] == 'KLAMMERN': code |= 0x8000; kl += 1
            zelle = bloecke[(cx // B, cy // B)].setdefault((cy % B) * B + cx % B, [0] * len(FELDER))
            zelle[fi] = code; n += 1
        felder.append({'id': fid, 'name': name, 'einheit': 'je Zelle' if fid == 'einwohner' else einheit, 'text': TEXT100.get(fid, text), 'faktor': fak, 'zellen': n, 'eingeschraenkt': kl, 'datei': zname + '.zip'})
        print(fid, n, 'Zellen,', kl, 'eingeschränkt', flush=True)
    if os.path.exists(out): shutil.rmtree(out)
    os.makedirs(out + '/b')
    zellen = groesse = 0
    for (bx, by), zs in bloecke.items():
        ids = sorted(zs); n = len(ids)
        blob = struct.pack(f'<{n}H', *ids) + b''.join(struct.pack(f'<{n}H', *(zs[i][f] for i in ids)) for f in range(len(FELDER)))
        open(f'{out}/b/{bx}_{by}.bin', 'wb').write(blob); zellen += n; groesse += len(blob)
    json.dump({
        'quelle': 'Statistische Ämter des Bundes und der Länder, Zensus 2022, Gitterdaten 100 m', 'stand': 'Stichtag 15. Mai 2022', 'lizenz': 'Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0)',
        'herkunft': BASIS, 'hinweis': 'Werte je Gitterzelle von 100 m Seitenlänge (ETRS89-LAEA, EPSG:3035). Zellen ohne Einwohner oder Wohnungen fehlen, auch als Folge der Geheimhaltung; kleine Werte sind durch das Geheimhaltungsverfahren verändert, und in einer so kleinen Zelle stehen oft nur wenige Gebäude. Die Zahl beschreibt die Zelle, nicht ein einzelnes Haus und nicht seine Bewohner. „eingeschränkt“: Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.',
        'raster': {'x0': X0, 'y0': Y0, 'zelle_m': Z, 'block': B}, 'bloecke': len(bloecke), 'zellen': zellen, 'felder': felder,
    }, open(out + '/meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(bloecke), 'Blöcke,', zellen, 'Zellen,', groesse, 'Bytes')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
