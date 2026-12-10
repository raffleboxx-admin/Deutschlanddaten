#!/usr/bin/env python3
"""Wohnen je Kreis direkt aus der Regionaltabelle „Gebäude und Wohnungen“ des Zensus 2022.

Quelle: Statistische Ämter des Bundes und der Länder, Zensus 2022 (Stichtag 15. Mai 2022), Regionaltabelle
Gebäude und Wohnungen, Blatt „CSV-Wohnungen“ (destatis.de), Datenlizenz Deutschland – Namensnennung – Version 2.0.

Aufruf: python3 tools/zensus_kreise/build.py [Regionaltabelle_Gebaeude_Wohnungen.xlsx]
Schreibt in public/data/kreise.json die Ebenen
  miete        QMMIETE, durchschnittliche Nettokaltmiete in Euro je m², unverändert
  leerstand    LEQ, Leerstandsquote in Prozent, unverändert
  fossil       Wohnungen mit Energieträger Gas oder Heizöl, Anteil an allen Wohnungen in Gebäuden mit Wohnraum
  fernwaerme   Wohnungen mit Energieträger Fernwärme, Anteil
  waermepumpe  Wohnungen mit Energieträger Solar-/Geothermie, Wärmepumpen, Anteil
und die Bundeswerte derselben Tabelle nach public/data/ebenen.json. Das Durchschnittsalter steht nicht in den
Regionaltabellen und bleibt aus dem 1-km-Gitter hochgerechnet (tools/gitter).
"""
import json, pathlib, sys, tempfile, time, urllib.request, zipfile

import openpyxl

URL = 'https://www.destatis.de/static/DE/zensus/gitterdaten/Regionaltabelle_Gebaeude_Wohnungen.xlsx'
DATEN = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data'
KREIS = 'Stadtkreis/kreisfreie Stadt/Landkreis'
HINWEIS = ('Quelle: Zensus 2022 (Stichtag 15. Mai 2022), Regionaltabelle Gebäude und Wohnungen der Statistischen Ämter. '
           'Der Wert gilt für den ganzen Kreis; innerhalb eines Kreises sind die Unterschiede oft größer als zwischen Kreisen.')


def lade():
    ziel = pathlib.Path(tempfile.mkdtemp()) / 'gwz.xlsx'
    for versuch in range(8):
        if ziel.exists() and zipfile.is_zipfile(ziel):
            return ziel
        da = ziel.stat().st_size if ziel.exists() else 0
        req = urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0 (opendata-client)', **({'Range': f'bytes={da}-'} if da else {})})
        try:
            with urllib.request.urlopen(req, timeout=300) as r, open(ziel, 'ab' if da and r.status == 206 else 'wb') as f:
                while True:
                    teil = r.read(1 << 16)
                    if not teil:
                        break
                    f.write(teil)
        except Exception as e:
            print('  Abbruch, setze fort:', e, file=sys.stderr)
            time.sleep(2 + versuch)
    raise SystemExit('Datei nicht vollständig ladbar')


def zahl(x):
    """Zellen ohne Fälle tragen einen Strich; das ist null, kein fehlender Wert."""
    return 0 if x in ('–', '-', None) else float(x)


def main():
    datei = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else lade()
    blatt = openpyxl.load_workbook(datei, read_only=True)['CSV-Wohnungen']
    zeilen = blatt.iter_rows(values_only=True)
    kopf = [str(x) for x in next(zeilen)]
    sp = {n: kopf.index(n) for n in ['_RS', 'Regionalebene', 'GEBAEUDEART_SYS_1', 'ENERGIETRAEGER__1', 'ENERGIETRAEGER__2', 'ENERGIETRAEGER__5', 'QMMIETE', 'LEQ']}
    sp['fern'] = kopf.index('ENERGIETRAEGER__9') - 1  # die Spalte für Fernwärme heißt in der Datei „NERGIETRAEGER__8“ (Tippfehler der Quelle)
    assert kopf[sp['fern']].endswith('ERGIETRAEGER__8'), kopf[sp['fern']]

    def werte(z):
        alle = zahl(z[sp['GEBAEUDEART_SYS_1']])
        ant = lambda n: round(n / alle * 100, 3)
        return {'miete': float(z[sp['QMMIETE']]), 'leerstand': float(z[sp['LEQ']]),
                'fossil': ant(zahl(z[sp['ENERGIETRAEGER__1']]) + zahl(z[sp['ENERGIETRAEGER__2']])),
                'fernwaerme': ant(zahl(z[sp['fern']])), 'waermepumpe': ant(zahl(z[sp['ENERGIETRAEGER__5']]))}

    je, bund = {}, None
    for z in zeilen:
        if z[sp['Regionalebene']] == KREIS:
            je[str(z[sp['_RS']])] = werte(z)
        elif z[sp['Regionalebene']] == 'Bund':
            bund = werte(z)
    kreise = json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8'))
    assert set(je) == {k['ags'] for k in kreise}, sorted(set(je) ^ {k['ags'] for k in kreise})
    for k in kreise:
        for e, v in je[k['ags']].items():
            k['v'][e] = [v, None, None]
    meta = json.loads((DATEN / 'ebenen.json').read_text(encoding='utf-8'))
    for e in meta['ebenen']:
        if e['id'] in bund:
            e['bund'] = bund[e['id']]
            e['hinweis'] = HINWEIS
    meta['quelle'] = meta['quelle'].replace('Zensus 2022, Statistische Ämter des Bundes und der Länder, 1-km-Gitter über z22data (J. Lieth)',
                                            'Zensus 2022, Statistische Ämter des Bundes und der Länder, Regionaltabelle Gebäude und Wohnungen (Durchschnittsalter: 1-km-Gitter)')
    (DATEN / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATEN / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(je), 'Kreise; Bund:', bund)


if __name__ == '__main__':
    main()
