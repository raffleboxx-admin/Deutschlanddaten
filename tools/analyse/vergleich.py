#!/usr/bin/env python3
"""Vergleichswerte je Kreis und für Deutschland, damit die Ortsauskunft einen Wert am Ort neben Kreis und Bund stellen kann.

Liest nur Dateien, die schon im Repo liegen:
- public/data/lebensqualitaet.csv (tools/analyse/lebensqualitaet.py): Gigabit-Anteil (Breitbandatlas), Anteil der Einwohner mit
  Supermarkt, Apotheke, Arztpraxis, Kita, Schule im eigenen oder angrenzenden Quadratkilometer (OSM), Anteil der Einwohner in
  Quadratkilometern mit mindestens 100 Abfahrten am Werktag (Soll-Fahrplan). Deutschland: nach Einwohnern gewichtetes Mittel der Kreise.
- public/data/kreise.json: Verkehrsunfälle mit Personenschaden je Kreis (amtlich, 2025).
- public/data/inkar/k (gebündelt) und inkar/laender.json: Katasterfläche je Kreis und für Deutschland (BBSR INKAR).

Schreibt public/data/vergleich.json. Neu laufen lassen nach lebensqualitaet.py, nach tools/unfaelle/kreise.py und nach dem INKAR-Neubau.
"""
import csv
import json
import pathlib
import sys

WURZEL = pathlib.Path(__file__).resolve().parents[2]
DATEN = WURZEL / 'public' / 'data'
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import lesen  # noqa: E402

SPALTEN = {'gigabit_pct': 'gigabit', 'oepnv_pct': 'oepnv', 'nah_supermarkt_pct': 'supermarkt', 'nah_apotheke_pct': 'apotheke',
           'nah_arzt_pct': 'arzt', 'nah_kita_pct': 'kita', 'nah_schule_pct': 'schule'}
FLAECHE = 'TN23-kataster_qkm'


def letzter(reihe):
    for w in reversed(reihe or []):
        if w is not None:
            return w
    return None


def main():
    kreise, summe, gewicht = {}, {k: 0.0 for k in SPALTEN.values()}, {k: 0.0 for k in SPALTEN.values()}
    with open(DATEN / 'lebensqualitaet.csv', encoding='utf-8') as f:
        for z in csv.DictReader(f):
            e = float(z['einwohner'] or 0); w = kreise.setdefault(z['ags'], {})
            for s, k in SPALTEN.items():
                if z.get(s) not in (None, ''):
                    w[k] = round(float(z[s]), 1); summe[k] += float(z[s]) * e; gewicht[k] += e
    unf = 0
    for k in json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8')):
        u = (k['v'].get('unfall') or [None])[0]
        if u is not None:
            kreise.setdefault(k['ags'], {})['unfaelle'] = u; unf += u
    for p in sorted((DATEN / 'inkar' / 'k').glob('pack-*.bin')):
        for name, b in lesen(p).items():
            fl = letzter(json.loads(b).get(FLAECHE)); ags = name.split('.')[0]
            if fl and ags in kreise:
                kreise[ags]['flaeche_km2'] = round(fl, 2)
    for f in sorted((DATEN / 'inkar' / 'k').glob('[0-9]*.json')):  # lose Dateien, falls ausgepackt
        fl = letzter(json.loads(f.read_text(encoding='utf-8')).get(FLAECHE))
        if fl and f.stem in kreise:
            kreise[f.stem]['flaeche_km2'] = round(fl, 2)
    bund_fl = letzter(json.loads((DATEN / 'inkar' / 'laender.json').read_text(encoding='utf-8'))['DG'].get(FLAECHE))
    bund = {k: round(summe[k] / gewicht[k], 1) for k in summe if gewicht[k]}
    bund['unfaelle'] = unf; bund['flaeche_km2'] = round(bund_fl, 2)
    aus = {
        'hinweis': 'Vergleichswerte für die Ortsauskunft (v1/ort, Feld vergleich). Deutschland: nach Einwohnern gewichtetes Mittel der Kreise, Unfälle als Summe.',
        'felder': {
            'gigabit': 'Haushalte mit mindestens 1.000 Mbit/s im Festnetz, % (Breitbandatlas der Bundesnetzagentur, Juni 2026, nach Einwohnern gewichtet)',
            'oepnv': 'Einwohneranteil in Quadratkilometern mit mindestens 100 Abfahrten am Werktag, % (Soll-Fahrplan Dezember 2026)',
            'supermarkt': 'Einwohneranteil mit Supermarkt im eigenen oder angrenzenden Quadratkilometer, % (OpenStreetMap)',
            'apotheke': 'dasselbe für Apotheken', 'arzt': 'dasselbe für Arztpraxen', 'kita': 'dasselbe für Kitas', 'schule': 'dasselbe für Schulen',
            'unfaelle': 'Verkehrsunfälle mit Personenschaden 2025 (Statistische Ämter)',
            'flaeche_km2': 'Katasterfläche (BBSR INKAR)',
        },
        'kreise': kreise, 'bund': bund,
    }
    (DATEN / 'vergleich.json').write_text(json.dumps(aus, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(kreise), 'Kreise; Deutschland', bund)


if __name__ == '__main__':
    main()
