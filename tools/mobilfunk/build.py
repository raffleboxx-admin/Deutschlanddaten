#!/usr/bin/env python3
"""Mobilfunk-Monitoring der Bundesnetzagentur im 100-m-Gitter -> public/data/mobilfunk/

Quelle: Bundesnetzagentur, Mobilfunk-Monitoring im Gigabit-Grundbuch (© Bundesnetzagentur, dl-de/by-2-0).
Je Gitterzelle die Zahl der Netzbetreiber (Deutsche Telekom, Vodafone, Telefónica, 1&1), die dort nach
eigener Meldung 2G, 4G, 5G oder 5G SA anbieten. Die Datei erscheint vierteljährlich.

Aufruf:  python3 tools/mobilfunk/build.py [Pfad zur .csv] [--stand 202607]
Ohne Pfad lädt das Skript das Archiv (rund 105 MB, entpackt 900 MB) in ein temporäres Verzeichnis.

Ablage: je 20-km-Block (ETRS89/UTM32, EPSG:25832) eine Datei b/<Ost/20km>_<Nord/20km>.bin, lauflängenkodiert:
Paare aus Lauflänge (uint16) und Wert (uint16), zeilenweise von Süd nach Nord, je Zeile von West nach Ost.
Wert = 2G | 4G << 3 | 5G SA << 6 | 5G << 9 (je 0 bis 7 Netzbetreiber); 65535 = Zelle nicht in den Daten.
"""
import pathlib
import array, datetime, io, json, os, re, struct, sys, tempfile, urllib.request, zipfile

STAND = '202607'
if '--stand' in sys.argv:
    STAND = sys.argv.pop(sys.argv.index('--stand') + 1); sys.argv.remove('--stand')
URL = f'https://data.bundesnetzagentur.de/Bundesnetzagentur/GIGA/DE/MobilfunkMonitoring/{STAND[2:4]}{int(STAND[4:]) - 1:02d}/{STAND}_MobilfunkMonitoring.zip'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'mobilfunk')
BLOCK, ZELLE, LEER = 200, 100, 0xFFFF


def zeilen():
    if len(sys.argv) > 1:
        return open(sys.argv[1], encoding='cp1252')
    tmp = tempfile.mkdtemp(prefix='mobilfunk_')
    z = os.path.join(tmp, 'a.zip')
    print('lade', URL)
    urllib.request.urlretrieve(URL, z)
    a = zipfile.ZipFile(z)
    name = [n for n in a.namelist() if n.endswith('.csv')][0]
    return io.TextIOWrapper(a.open(name), encoding='cp1252')


def main():
    f = zeilen()
    kopf = f.readline().strip().lstrip('﻿').split(',')
    assert kopf == ['id', 'gsm_out', 'lte', 'nr_sa', 'nr_gesamt'], kopf
    muster = re.compile(r'100mN(\d+)E(\d+),(\d),(\d),(\d),(\d)\s*$')
    bloecke, n = {}, 0
    zahl = {k: [0] * 8 for k in ('2g', '4g', '5g_sa', '5g')}
    for z in f:
        m = muster.match(z)
        assert m, z
        ny, ex, g2, g4, sa, g5 = map(int, m.groups())
        b = bloecke.get((ex // BLOCK, ny // BLOCK))
        if b is None:
            b = bloecke[(ex // BLOCK, ny // BLOCK)] = array.array('H', [LEER]) * (BLOCK * BLOCK)
        b[(ny % BLOCK) * BLOCK + ex % BLOCK] = g2 | g4 << 3 | sa << 6 | g5 << 9
        zahl['2g'][g2] += 1; zahl['4g'][g4] += 1; zahl['5g_sa'][sa] += 1; zahl['5g'][g5] += 1
        n += 1
    os.makedirs(os.path.join(ZIEL, 'b'), exist_ok=True)
    for alt in os.listdir(os.path.join(ZIEL, 'b')):
        os.remove(os.path.join(ZIEL, 'b', alt))
    gross = 0
    for (bx, by), b in bloecke.items():
        aus, wert, lauf = [], b[0], 0
        for v in b:
            if v == wert:
                lauf += 1
            else:
                aus.append((lauf, wert)); wert, lauf = v, 1
        aus.append((lauf, wert))
        assert sum(l for l, _ in aus) == BLOCK * BLOCK
        daten = b''.join(struct.pack('<HH', l, w) for l, w in aus)
        gross += len(daten)
        with open(os.path.join(ZIEL, 'b', f'{bx}_{by}.bin'), 'wb') as o:
            o.write(daten)
    anteil = lambda k, ab: round(100 * sum(zahl[k][ab:]) / n, 1)
    meta = {
        'quelle': '© Bundesnetzagentur, Mobilfunk-Monitoring im Gigabit-Grundbuch (https://gigabitgrundbuch.bund.de)',
        'quelle_url': 'https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/Downloads/start.html',
        'lizenz': 'dl-de/by-2-0',
        'stand': f'{STAND[:4]}-{int(STAND[4:]) - 1:02d}-30',
        'abruf': datetime.date.today().isoformat(),
        'netzbetreiber': ['Deutsche Telekom', 'Vodafone', 'Telefónica', '1&1'],
        'hinweis': 'Zahl der Netzbetreiber, die in der 100-m-Zelle nach eigener Meldung im Freien versorgen. Berechnete Angabe der Betreiber, keine Messung; in Gebäuden, Kellern und Baugruben ist der Empfang schwächer. Welcher Betreiber versorgt, nennt der Datensatz nicht.',
        'raster': {'epsg': 25832, 'zelle_m': ZELLE, 'block': BLOCK, 'gitter': 'Geographisches Gitter für Deutschland in UTM-Projektion, © GeoBasis-DE / BKG'},
        'felder': [{'id': '2g', 'bits': 0, 'name': '2G (GSM)'}, {'id': '4g', 'bits': 3, 'name': '4G (LTE)'}, {'id': '5g_sa', 'bits': 6, 'name': '5G eigenständig (5G SA)'}, {'id': '5g', 'bits': 9, 'name': '5G (jede Ausprägung)'}],
        'zellen': n, 'bloecke': len(bloecke),
        'flaechenanteil_prozent': {k: {'mindestens_ein_netz': anteil(k, 1), 'mindestens_drei_netze': anteil(k, 3)} for k in zahl},
    }
    with open(os.path.join(ZIEL, 'meta.json'), 'w', encoding='utf-8') as o:
        json.dump(meta, o, ensure_ascii=False, indent=1)
    print(n, 'Zellen,', len(bloecke), 'Blöcke,', round(gross / 1e6, 1), 'MB')
    print(json.dumps(meta['flaechenanteil_prozent']), zahl)


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
