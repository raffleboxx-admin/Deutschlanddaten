#!/usr/bin/env python3
"""Zensus 2022: durchschnittliche Nettokaltmiete und Leerstandsquote je Gemeinde in die Gemeindedaten.

Quelle: Statistische Ämter des Bundes und der Länder, Zensus 2022 (Stichtag 15. Mai 2022), Regionaltabelle
Gebäude und Wohnungen, Blatt „CSV-Wohnungen“ (dieselbe Datei wie tools/zensus_kreise/build.py), dl-de/by-2-0.
Ergänzt in public/data/gemeinden/<Kreis>.json die Werte miete_zensus (QMMIETE, € je m²) und leerstand_zensus (LEQ, %)
und in meta.json die Felder dazu. Läuft am Ende von tools/gemeinden/build.py mit; einzeln:
  python3 tools/gemeinden/zensus.py [Regionaltabelle_Gebaeude_Wohnungen.xlsx]
"""
import json, pathlib, sys

import openpyxl

HIER = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HIER.parents[1]))
from gemeinsam.buendel import buendeln, lesen  # noqa: E402
from zensus_kreise.build import lade  # noqa: E402

ZIEL = HIER.parents[2] / 'public' / 'data' / 'gemeinden'
FELDER = [
    {'id': 'miete_zensus', 'name': 'Nettokaltmiete (Zensus 2022)', 'einheit': '€ je m²', 'zeit': '15.05.2022', 'tabelle': 'Zensus 2022, Regionaltabelle Gebäude und Wohnungen (QMMIETE)', 'spalte': 'QMMIETE'},
    {'id': 'leerstand_zensus', 'name': 'Leerstandsquote (Zensus 2022)', 'einheit': '%', 'zeit': '15.05.2022', 'tabelle': 'Zensus 2022, Regionaltabelle Gebäude und Wohnungen (LEQ)', 'spalte': 'LEQ'},
]


def zahl(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None  # Strich oder Punkt: kein Wert veröffentlicht


def werte_je_gemeinde(datei):
    blatt = openpyxl.load_workbook(datei, read_only=True)['CSV-Wohnungen']
    zeilen = blatt.iter_rows(values_only=True)
    kopf = [str(x) for x in next(zeilen)]
    sp = {n: kopf.index(n) for n in ['_RS', 'Regionalebene', 'QMMIETE', 'LEQ']}
    je = {}
    for z in zeilen:
        if z[sp['Regionalebene']] != 'Gemeinde':
            continue
        rs = str(z[sp['_RS']]).zfill(12)
        je[rs[:5] + rs[9:]] = {f['id']: zahl(z[sp[f['spalte']]]) for f in FELDER}  # Regionalschlüssel → Gemeindeschlüssel
    return je


def ergaenzen(datei=None):
    je = werte_je_gemeinde(datei or lade())
    print(len(je), 'Gemeinden in der Regionaltabelle')
    dateien = {}
    for p in ZIEL.glob('pack-*.bin'):
        dateien.update(lesen(p))
    for p in ZIEL.glob('*.json'):
        if p.name != 'meta.json':
            dateien[p.name] = p.read_bytes()
    n = {f['id']: 0 for f in FELDER}
    for name, b in dateien.items():
        d = json.loads(b)
        for g in d['gemeinden']:
            # Berlin und Hamburg stehen als Land in der Tabelle, kreisfreie Städte mit dem Kreisschlüssel + 000
            w = je.get(g['ags']) or {}
            for f in FELDER:
                v = w.get(f['id'])
                g['werte'][f['id']] = v
                n[f['id']] += v is not None
        (ZIEL / name).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = json.loads((ZIEL / 'meta.json').read_text(encoding='utf-8'))
    meta['felder'] = [f for f in meta['felder'] if f['id'] not in n] + [{k: v for k, v in f.items() if k != 'spalte'} | {'gemeinden_mit_wert': n[f['id']], 'quelle': 'Statistische Ämter des Bundes und der Länder, Zensus 2022', 'hinweis': 'Bestandsmieten am 15. Mai 2022, keine Angebotsmieten.'} for f in FELDER]
    if 'Zensus 2022' not in meta['quelle']:
        meta['quelle'] += '; Miete und Leerstand: Zensus 2022, Regionaltabelle Gebäude und Wohnungen'
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print(n)
    buendeln()


if __name__ == '__main__':
    ergaenzen(pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None)
