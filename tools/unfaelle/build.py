#!/usr/bin/env python3
"""Unfallorte aus dem Unfallatlas der Statistischen Ämter als kleine Kacheldateien für die Abfrage je Adresse.

Quelle: Statistische Ämter des Bundes und der Länder, Unfallatlas (Unfälle mit Personenschaden, je Unfall ein Punkt),
Datenlizenz Deutschland – Namensnennung – Version 2.0. Dateien: opengeodata.nrw.de/produkte/transport_verkehr/unfallatlas/

Aufruf: python3 tools/unfaelle/build.py   -> public/data/unfaelle/meta.json und public/data/unfaelle/t/<ix>_<iy>.bin
Kachel: 0,2 Grad Kantenlänge ab 5 Grad Ost / 47 Grad Nord. Je Unfall 6 Bytes (little endian):
  uint16 x, uint16 y   Lage in der Kachel in 1/100000 Grad
  uint8  a             Bits 7-6 Jahr (Index in meta.jahre), Bits 5-4 Kategorie minus 1, Bits 3-0 Monat
  uint8  b             Beteiligung: Bit 0 Fahrrad, 1 Pkw, 2 zu Fuß, 3 Kraftrad, 4 Güterkraftfahrzeug, 5 Sonstige

Dazu die Kreissummen des Jahres KREIS_JAHR für die Ebenen unfall und unfall_schwer in public/data/kreise.json
(Kreisschlüssel aus ULAND, UREGBEZ, UKREIS; Hamburg und Berlin führen dort Bezirke und werden je Land zusammengefasst).
"""
import sys
import collections, csv, datetime, io, json, pathlib, shutil, struct, urllib.request, zipfile

BASIS = 'https://www.opengeodata.nrw.de/produkte/transport_verkehr/unfallatlas/'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'unfaelle'
X0, Y0, KANTE, JAHRE_ANZAHL = 5.0, 47.0, 0.2, 3
KREIS_JAHR = 2024  # Jahr der Kreisebenen; die amtliche Vergleichszahl im Hinweistext gilt für dieses Jahr
STADTSTAATEN = {'02': '02000', '11': '11000'}
BET = ['IstRad', 'IstPKW', 'IstFuss', 'IstKrad', 'IstGkfz', 'IstSonstige']


def main():
    with urllib.request.urlopen(BASIS + 'index.json', timeout=120) as r:
        index = json.load(r)
    saetze = sorted((d for d in index['datasets'] if d['name'].startswith('Unfallorte')), key=lambda d: d['name'])[-JAHRE_ANZAHL:]
    jahre, kacheln, je_jahr, kat = [], collections.defaultdict(bytearray), {}, collections.Counter()
    kreis_alle, kreis_schwer = collections.Counter(), collections.Counter()
    for ji, d in enumerate(saetze):
        jahr = int(d['name'][-4:]); jahre.append(jahr)
        name = next(f['name'] for f in d['files'] if f['name'].endswith('_CSV.zip'))
        with urllib.request.urlopen(BASIS + name, timeout=600) as r:
            z = zipfile.ZipFile(io.BytesIO(r.read()))
        datei = next(n for n in z.namelist() if n.lower().endswith('.csv'))
        n = 0
        for row in csv.DictReader(io.TextIOWrapper(z.open(datei), encoding='utf-8-sig'), delimiter=';'):
            lon, lat = float(row['XGCSWGS84'].replace(',', '.')), float(row['YGCSWGS84'].replace(',', '.'))
            k, monat = int(row['UKATEGORIE']), int(row['UMONAT'])
            assert int(row['UJAHR']) == jahr and 1 <= k <= 3 and 1 <= monat <= 12, row
            ix, iy = int((lon - X0) / KANTE), int((lat - Y0) / KANTE)
            x, y = round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5)
            b = sum(1 << i for i, f in enumerate(BET) if row[f] == '1')
            kacheln[(ix, iy)] += struct.pack('<HHBB', min(x, 65535), min(y, 65535), ji << 6 | (k - 1) << 4 | monat, b)
            n += 1; kat[k] += 1
            if jahr == KREIS_JAHR:
                land = row['ULAND'].zfill(2)
                ags = STADTSTAATEN.get(land) or land + row['UREGBEZ'] + row['UKREIS'].zfill(2)
                kreis_alle[ags] += 1; kreis_schwer[ags] += k <= 2
        je_jahr[jahr] = n
    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 't').mkdir(parents=True)
    for (ix, iy), buf in kacheln.items():
        (ZIEL / 't' / f'{ix}_{iy}.bin').write_bytes(buf)
    meta = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Unfallatlas (Unfallorte ' + ', '.join(map(str, jahre)) + ')',
        'lizenz': 'dl-de/by-2-0', 'lizenz_url': 'https://www.govdata.de/dl-de/by-2-0',
        'stand': 'Unfalljahre ' + str(jahre[0]) + ' bis ' + str(jahre[-1]), 'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Unfälle mit Personenschaden, die die Polizei aufgenommen und mit Koordinate erfasst hat; je Unfall ein Punkt. Unfälle nur mit '
                   'Sachschaden fehlen. Der Unfallatlas enthält nicht alle Unfälle der amtlichen Statistik (2024: 268.519 gegen 290.701, rund 92 %). '
                   'Die Zahl sagt nichts über die Ursache und nichts über die Verkehrsmenge an dieser Stelle.',
        'jahre': jahre, 'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'satz_bytes': 6,
        'kategorien': {'1': 'Unfall mit Getöteten', '2': 'Unfall mit Schwerverletzten', '3': 'Unfall mit Leichtverletzten'},
        'beteiligung': ['Fahrrad', 'Pkw', 'zu Fuß', 'Kraftrad', 'Güterkraftfahrzeug', 'Sonstige'],
        'anzahl': sum(je_jahr.values()), 'je_jahr': je_jahr, 'je_kategorie': {str(k): v for k, v in sorted(kat.items())},
        'kacheln': sorted(f'{ix}_{iy}' for ix, iy in kacheln),
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    if kreis_alle:
        kdatei = ZIEL.parent / 'kreise.json'
        kreise = json.loads(kdatei.read_text(encoding='utf-8'))
        assert set(kreis_alle) == {k['ags'] for k in kreise}, 'Kreisschlüssel des Unfallatlas und der Seite weichen ab'
        for k in kreise:
            k['v']['unfall'] = [kreis_alle[k['ags']], None, None]
            k['v']['unfall_schwer'] = [kreis_schwer[k['ags']], None, None]
        kdatei.write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('Kreissummen', KREIS_JAHR, sum(kreis_alle.values()), 'Unfälle, davon schwer', sum(kreis_schwer.values()))
    print(ZIEL, len(kacheln), 'Kacheln', sum(len(b) for b in kacheln.values()), 'Bytes', je_jahr, max(len(b) for b in kacheln.values()))


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
