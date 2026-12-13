#!/usr/bin/env python3
"""Breitbandatlas, Festnetz-Versorgung im 100-m-Gitter -> public/data/breitband/

Quelle: Bundesnetzagentur, Breitbandatlas im Gigabit-Grundbuch (dl-de/by-2-0, Quellenangabe
"Breitbandatlas | Gigabit-Grundbuch (https://gigabitgrundbuch.bund.de)"). Die Datei erscheint halbjährlich.

Aufruf:  python3 tools/breitband/build.py [Pfad zur .gpkg] [--stand 20260630]
Ohne Pfad lädt das Skript das Archiv (rund 310 MB, entpackt 1,8 GB) in ein temporäres Verzeichnis.

Ablage: je 20-km-Block (ETRS89/UTM32, EPSG:25832) eine Datei b/<Ost/20km>_<Nord/20km>.bin.
Aufbau: n Zellen; zuerst n aufsteigende Zellnummern (uint16, little endian, Zeile*200+Spalte im Block),
dann je Zelle len(FELDER) Bytes: Anteil in Prozent, gerundet, 255 = keine Angabe.
"""
import pathlib
import datetime, io, json, os, re, sqlite3, struct, sys, tempfile, urllib.request, zipfile
from collections import defaultdict

STAND = '20260630'
if '--stand' in sys.argv:
    STAND = sys.argv.pop(sys.argv.index('--stand') + 1); sys.argv.remove('--stand')
URL = f'https://data.bundesnetzagentur.de/Bundesnetzagentur/GIGA/DE/Breitbandatlas/Downloads/Versorgungsdaten_Gitterzellen_Stand_{STAND}_gpkg.zip'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'breitband')
BLOCK, ZELLE = 200, 100  # 200 x 200 Zellen von 100 m
FELDER = [
    ('hh_50', 'down_fn_hh_alle_50', 'Haushalte mit mindestens 50 Mbit/s'),
    ('hh_100', 'down_fn_hh_alle_100', 'Haushalte mit mindestens 100 Mbit/s'),
    ('hh_1000', 'down_fn_hh_alle_1000', 'Haushalte mit mindestens 1.000 Mbit/s'),
    ('hh_glasfaser_1000', 'down_fn_hh_ftthb_1000', 'Haushalte mit Glasfaser bis ins Haus oder in die Wohnung (FTTB/H), mindestens 1.000 Mbit/s'),
    ('gew_1000', 'down_fn_gew_alle_1000', 'Gewerbestandorte mit mindestens 1.000 Mbit/s'),
    ('gew_glasfaser_1000', 'down_fn_gew_ftthb_1000', 'Gewerbestandorte mit Glasfaser (FTTB/H), mindestens 1.000 Mbit/s'),
]


def gpkg_pfad():
    if len(sys.argv) > 1:
        return sys.argv[1]
    tmp = tempfile.mkdtemp(prefix='breitband_')
    z = os.path.join(tmp, 'a.zip')
    print('lade', URL)
    urllib.request.urlretrieve(URL, z)
    with zipfile.ZipFile(z) as a:
        innen = [n for n in a.namelist() if n.endswith('.zip')]
        if innen:  # das Archiv enthält ein zweites Archiv
            a = zipfile.ZipFile(io.BytesIO(a.read(innen[0])))
        name = [n for n in a.namelist() if n.endswith('.gpkg')][0]
        a.extract(name, tmp)
    os.remove(z)
    return os.path.join(tmp, name)


def main():
    c = sqlite3.connect(gpkg_pfad())
    tab = c.execute("select table_name from gpkg_contents where data_type='features'").fetchone()[0]
    assert re.fullmatch(r'\w+', tab), tab
    srs = c.execute('select srs_id from gpkg_contents where table_name=?', (tab,)).fetchone()[0]
    assert srs == 25832, srs
    spalten = {r[1] for r in c.execute(f"pragma table_info('{tab}')")}
    fehlen = [s for _, s, _ in FELDER if s not in spalten]
    assert not fehlen, fehlen
    bloecke, n, ohne, summe = defaultdict(list), 0, 0, [[0, 0] for _ in FELDER]
    for row in c.execute(f"select raster_id,{','.join(s for _, s, _ in FELDER)} from '{tab}'"):
        m = re.fullmatch(r'100mN(\d+)E(\d+)', row[0] or '')
        if not m:
            ohne += 1; continue
        ny, ex = int(m.group(1)), int(m.group(2))
        w = bytes(255 if v is None else max(0, min(100, round(v))) for v in row[1:])
        for i, v in enumerate(row[1:]):
            if v is not None:
                summe[i][0] += 1; summe[i][1] += v >= 99.995
        bloecke[(ex // BLOCK, ny // BLOCK)].append(((ny % BLOCK) * BLOCK + ex % BLOCK, w))
        n += 1
    os.makedirs(os.path.join(ZIEL, 'b'), exist_ok=True)
    for f in os.listdir(os.path.join(ZIEL, 'b')):
        os.remove(os.path.join(ZIEL, 'b', f))
    gross = 0
    for (bx, by), z in bloecke.items():
        z.sort()
        assert len({i for i, _ in z}) == len(z), ('doppelte Zelle', bx, by)
        daten = b''.join(struct.pack('<H', i) for i, _ in z) + b''.join(w for _, w in z)
        gross += len(daten)
        with open(os.path.join(ZIEL, 'b', f'{bx}_{by}.bin'), 'wb') as f:
            f.write(daten)
    meta = {
        'quelle': 'Breitbandatlas | Gigabit-Grundbuch (https://gigabitgrundbuch.bund.de), Bundesnetzagentur',
        'quelle_url': 'https://gigabitgrundbuch.bund.de/GIGA/DE/Breitbandatlas/Downloads/start.html',
        'lizenz': 'dl-de/by-2-0',
        'stand': f'{STAND[:4]}-{STAND[4:6]}-{STAND[6:]}',
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Anteil der Haushalte oder Gewerbestandorte in der 100-m-Zelle, für die nach Meldung der Netzbetreiber ein Festnetzanschluss mit mindestens dieser Geschwindigkeit im Download verfügbar ist. Angabe der Anbieter, keine Messung; verfügbar heißt nicht gebucht. Für eine einzelne Adresse gilt die Auskunft des Anbieters. Zellen ohne Haushalte und Gewerbe fehlen.',
        'raster': {'epsg': 25832, 'zelle_m': ZELLE, 'block': BLOCK, 'gitter': 'Geographisches Gitter für Deutschland in UTM-Projektion, © GeoBasis-DE / BKG'},
        'felder': [{'id': i, 'name': t, 'einheit': '%', 'zellen_mit_angabe': s[0], 'davon_voll_versorgt': s[1]} for (i, _, t), s in zip(FELDER, summe)],
        'zellen': n, 'bloecke': len(bloecke),
    }
    with open(os.path.join(ZIEL, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(n, 'Zellen,', len(bloecke), 'Blöcke,', round(gross / 1e6, 1), 'MB;', ohne, 'ohne Rasterkennung')
    for x in meta['felder']:
        print(' ', x['id'], x['zellen_mit_angabe'], x['davon_voll_versorgt'])


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
