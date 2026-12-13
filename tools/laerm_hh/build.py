"""Straßenlärm Hamburg: Lärmkarte 2022 der Stadt (10-m-Raster als Flächen) zurück in ein Raster für die Abfrage am Punkt.

Aufruf:  python3 tools/laerm_hh/build.py [vorhandene.gml]
Quelle:  „Lärmkarten Hamburg (§47c BImSchG)“, Download „WFS Lärmkarten Hamburg 2022 (GML)“ im Transparenzportal Hamburg (147 MB)
         Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft
Lizenz:  Datenlizenz Deutschland – Namensnennung – Version 2.0
Braucht: lxml, numpy

Die Datei enthält zwei Ebenen mit je einer Fläche je Pegelklasse: strassenverkehr_tag_abend_nacht_2022 (LDEN, fünf Klassen ab 55 dB(A))
und strassenverkehr_nacht_2022 (LNight, fünf Klassen ab 50 dB(A)). In der Nachtebene stehen zusätzlich fünf Flächen, die Byte für Byte
den LDEN-Flächen gleichen (Klassen „55 - 60“ bis „>= 75“); sie werden übersprungen, das Skript prüft die Gleichheit.
Rund 80 Zellen liegen in zwei Flächen derselben Ebene; dort gilt die höhere Klasse.
Die Flächen folgen einem 10-m-Raster in ETRS89/UTM32, dessen Kanten auf …5 m liegen; die Zellmitten liegen also auf vollen 10 m.
Gefüllt wird nach Zellmittelpunkten, gerade-ungerade.

Schreibt nach public/data/laerm_hh/:
  b/<E>_<N>.bin   Block von 1 km, 100 × 100 Bytes, Zeilen von Süd nach Nord, je Zeile West nach Ost. Die Zelle (i, j) des Blocks hat ihre Mitte bei
                  Ost = E·1000 + i·10, Nord = N·1000 + j·10; zu einem Punkt (x, y) gehört also i = floor((x + 5) / 10) usw.;
                  je Zelle: untere vier Bits Klasse LDEN, obere vier Bits Klasse LNight, 0 = unter der Kartierschwelle. Leere Blöcke fehlen.
  meta.json       Quelle, Stand, Lizenz, Klassen, Blockliste
"""
import pathlib
import sys
sys.dont_write_bytecode = True
import os, json, shutil, hashlib, datetime, tempfile, urllib.request
import numpy as np
from lxml import etree

URL = 'https://archiv.transparenz.hamburg.de/hmbtgarchive/HMDK/hh_wfs_strassenverkehr_162852_snap_1.GML'
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'data', 'laerm_hh')
Z = 10                                             # Zellgröße in Metern
E0, N0, E1, N1 = 548000, 5918000, 586000, 5954000  # Rahmen in UTM32, auf volle Kilometer
NX, NY = (E1 - E0) // Z, (N1 - N0) // Z
LDEN = {'55 - 60 dB(A)': (1, 55, 59), '60 - 65 dB(A)': (2, 60, 64), '65 - 70 dB(A)': (3, 65, 69), '70 - 75 dB(A)': (4, 70, 74), '>= 75 dB(A)': (5, 75, None)}
LNIGHT = {'50 - 54 dB(A)': (1, 50, 54), '55 - 59 dB(A)': (2, 55, 59), '60 - 64 dB(A)': (3, 60, 64), '65 - 69 dB(A)': (4, 65, 69), '>= 70 dB(A)': (5, 70, None)}
GML = '{http://www.opengis.net/gml}'


def fuellen(ringe):
    """Gerade-ungerade-Füllung nach Zellmittelpunkten: je Kante und Rasterzeile ein Umschaltpunkt, danach zeilenweise aufsummiert."""
    d = np.zeros((NY, NX + 1), dtype=np.uint8)
    for p in ringe:
        x0, y0, x1, y1 = p[:-1, 0], p[:-1, 1], p[1:, 0], p[1:, 1]
        m = y0 != y1
        x0, y0, x1, y1 = x0[m], y0[m], x1[m], y1[m]
        lo, hi = np.minimum(y0, y1), np.maximum(y0, y1)
        r0 = np.ceil((lo - N0) / Z).astype(np.int64)          # erste Zeile, deren Mitte >= lo
        r1 = np.ceil((hi - N0) / Z).astype(np.int64)          # erste Zeile, deren Mitte >= hi (nicht mehr dabei)
        n = np.clip(r1 - r0, 0, None)
        if not n.sum():
            continue
        k = np.repeat(np.arange(len(n)), n)
        zeile = np.repeat(r0, n) + (np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n))
        ym = N0 + zeile * Z
        xs = x0[k] + (ym - y0[k]) * (x1[k] - x0[k]) / (y1[k] - y0[k])
        spalte = np.clip(np.ceil((xs - E0) / Z).astype(np.int64), 0, NX)   # erste Zelle, deren Mitte rechts der Kante liegt
        ok = (zeile >= 0) & (zeile < NY)
        np.add.at(d, (zeile[ok], spalte[ok]), 1)
    return (np.cumsum(d, axis=1, dtype=np.uint32)[:, :NX] & 1).astype(bool)


def main():
    pfad = sys.argv[1] if len(sys.argv) > 1 else None
    if not pfad:
        pfad = os.path.join(tempfile.mkdtemp(), 'laerm.gml')
        urllib.request.urlretrieve(URL, pfad)
    raster = {'lden': np.zeros((NY, NX), dtype=np.uint8), 'lnight': np.zeros((NY, NX), dtype=np.uint8)}
    summen, zeit, doppelt, ueberlappt = {}, None, 0, 0
    kopf = open(pfad, 'rb').read(2000).decode('utf-8', 'replace')
    if 'timeStamp="' in kopf:
        zeit = kopf.split('timeStamp="')[1][:10]
    for _, el in etree.iterparse(pfad, tag=GML + 'featureMember'):
        f = el[0]
        ebene, klasse = etree.QName(f).localname, f.findtext('{*}klasse')
        ringe, h = [], hashlib.md5()
        for pl in f.iter(GML + 'posList'):
            h.update(pl.text.encode())
            ringe.append(np.array(pl.text.split(), dtype=np.float64).reshape(-1, 2))
        el.clear()
        if ebene.endswith('tag_abend_nacht_2022'):
            feld, k = 'lden', LDEN[klasse]
            summen[h.hexdigest()] = klasse
        elif klasse in LNIGHT:
            feld, k = 'lnight', LNIGHT[klasse]
        else:
            assert klasse in LDEN, 'unbekannte Klasse ' + klasse
            summen.setdefault('nacht:' + klasse, h.hexdigest())
            doppelt += 1
            continue
        m = fuellen(ringe)
        ueberlappt += int((raster[feld][m] != 0).sum())
        raster[feld][m] = np.maximum(raster[feld][m], k[0])
        print(ebene, klasse, int(m.sum()), 'Zellen', flush=True)
    for kl in LDEN:                                # die übersprungenen Nachtflächen müssen den LDEN-Flächen gleichen
        if 'nacht:' + kl in summen:
            assert summen.get(summen['nacht:' + kl]) == kl, 'Nachtebene: Fläche ' + kl + ' gleicht nicht der LDEN-Fläche'
    assert ueberlappt < 1000, f'{ueberlappt} Zellen in zwei Klassen'       # einzelne Zellen an Flächenrändern; dort gilt die höhere Klasse (Flächen kommen aufsteigend)
    beide = (raster['lden'] | (raster['lnight'] << 4)).astype(np.uint8)
    shutil.rmtree(ZIEL, ignore_errors=True)
    os.makedirs(os.path.join(ZIEL, 'b'))
    bloecke, B = [], 1000 // Z
    for by in range(NY // B):
        for bx in range(NX // B):
            t = beide[by * B:(by + 1) * B, bx * B:(bx + 1) * B]
            if t.any():
                name = f'{E0 // 1000 + bx}_{N0 // 1000 + by}'
                bloecke.append(name)
                with open(os.path.join(ZIEL, 'b', name + '.bin'), 'wb') as f:
                    f.write(t.tobytes())
    kl = lambda d: [None] + [{'von_db': v[1], 'bis_db': v[2]} for v in sorted(d.values())]
    meta = {'quelle': 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Lärmkarten Hamburg 2022 (§ 47c BImSchG), Straßenverkehr',
            'quelle_url': 'https://suche.transparenz.hamburg.de/?q=L%C3%A4rmkarten+Hamburg', 'lizenz': 'dl-de/by-2-0', 'stand': 'Lärmkartierung 2022' + (f', Datei vom {zeit}' if zeit else ''),
            'abruf': datetime.date.today().isoformat(), 'gebiet': 'Hamburg',
            'raster': {'crs': 'EPSG:25832', 'zelle_m': Z, 'block_m': 1000, 'zellen_je_block': B, 'versatz_m': -Z / 2},
            'klassen': {'lden': kl(LDEN), 'lnight': kl(LNIGHT)},
            'zellen': {'lden': int((raster['lden'] > 0).sum()), 'lnight': int((raster['lnight'] > 0).sum()), 'in_zwei_klassen': ueberlappt},
            'hinweis': 'Berechnete Pegel der Lärmkartierung 2022 nach der EU-Umgebungslärmrichtlinie im 10-m-Raster, keine Messung am Haus. Kartiert ist LDEN ab 55 dB(A) und LNight ab 50 dB(A); '
                       'darunter steht kein Wert. Nur Straßenverkehr; Lärm von Schiene, Flugzeugen, Gewerbe und Nachbarn ist nicht enthalten.',
            'bloecke': bloecke}
    with open(os.path.join(ZIEL, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(bloecke)} Blöcke, {doppelt} doppelte Flächen übersprungen, LDEN {meta["zellen"]["lden"]} Zellen, LNight {meta["zellen"]["lnight"]} Zellen')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
