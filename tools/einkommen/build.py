#!/usr/bin/env python3
"""Verfügbares Einkommen der privaten Haushalte je Einwohner und Kreis.

Quelle: Arbeitskreis „Volkswirtschaftliche Gesamtrechnungen der Länder“, Reihe 2, Kreisergebnisse Band 3,
Tabelle 2.4 (Statistische Ämter des Bundes und der Länder). Vervielfältigung und Verbreitung mit
Quellenangabe gestattet. Die Arbeitsmappe erscheint jährlich; der Pfad trägt Monat und Berechnungsstand,
deshalb steht die Adresse hier fest und wird von Hand erneuert:
https://www.statistikportal.de/de/vgrdl/ergebnisse-kreisebene/einkommen-kreise

Aufruf: python3 tools/einkommen/build.py [vgrdl_r2b3_bsJJJJ.xlsx]
Schreibt je Kreis v['einkommen'] = [Wert des jüngsten Jahres, null, null] nach public/data/kreise.json
und die Ebene „einkommen“ mit Bundeswert nach public/data/ebenen.json.
"""
import json, pathlib, sys, urllib.request, warnings
import openpyxl

URL = 'https://www.statistikportal.de/sites/default/files/2026-11/vgrdl_r2b3_bs2025.xlsx'
STAND = 'Berechnungsstand August 2025, erschienen im November 2026'
DATEN = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data'


def main():
    if len(sys.argv) > 1:
        datei = sys.argv[1]
    else:
        datei = '/tmp/vgrdl_r2b3.xlsx'
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
            pathlib.Path(datei).write_bytes(r.read())
    warnings.simplefilter('ignore')
    zeilen = list(openpyxl.load_workbook(datei, read_only=True)['2.4'].iter_rows(values_only=True))
    assert 'je Einwohner' in str(zeilen[1][0]) and str(zeilen[2][0]).strip() == 'in EUR', zeilen[1][0]
    kopf = next(z for z in zeilen if z[0] == 'Lfd. Nr.')
    jahr = max(int(x) for x in kopf[8:] if x)
    sp = [i for i, x in enumerate(kopf) if x and str(x) == str(jahr)][0]
    je = {str(z[2]): int(z[sp]) for z in zeilen if str(z[6]) == '3' and z[sp] is not None}
    je.update({{'02': '02000', '11': '11000'}[str(z[2])]: int(z[sp]) for z in zeilen if str(z[2]) in ('02', '11') and str(z[4]) == '1'})
    bund = next(int(z[sp]) for z in zeilen if z[7] and str(z[7]).strip() == 'Deutschland')
    kreise = json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8'))
    fehlt = sorted({k['ags'] for k in kreise} - set(je))
    assert not fehlt, fehlt
    for k in kreise:
        k['v']['einkommen'] = [je[k['ags']], None, None]
    meta = json.loads((DATEN / 'ebenen.json').read_text(encoding='utf-8'))
    ebene = {'id': 'einkommen', 'schluessel': '', 'name': 'Einkommen', 'text': 'Verfügbares Einkommen der privaten Haushalte je Einwohner im Jahr',
             'trend': False, 'gruppe': 'Wohnen', 'jahr': jahr, 'wort': '', 'aq': False, 'art': 'wert', 'einheit': '€ je Einwohner', 'dez': 0, 'bund': bund, 'kuerzel': 'VGR der Länder', 'lizenz': 'Verbreitung mit Quellenangabe gestattet (Statistische Ämter des Bundes und der Länder)',
             'hinweis': 'Quelle: Volkswirtschaftliche Gesamtrechnungen der Länder, Kreisergebnisse Band 3, Tabelle 2.4, %s. Verfügbares Einkommen ist, was den Haushalten nach Steuern, Sozialbeiträgen und Sozialleistungen zum Ausgeben oder Sparen bleibt, geteilt durch alle Einwohner vom Säugling bis zur Rentnerin. Es ist ein Durchschnitt und kein Lohn: Wenige sehr hohe Einkommen heben den Wert eines Kreises deutlich. Die Ergebnisse des jüngsten Jahres sind vorläufig.' % STAND}
    meta['ebenen'] = [e for e in meta['ebenen'] if e['id'] != 'einkommen']
    pos = max(i for i, e in enumerate(meta['ebenen']) if e['gruppe'] == 'Wohnen') + 1
    meta['ebenen'].insert(pos, ebene)
    zusatz = '; Einkommen: Arbeitskreis Volkswirtschaftliche Gesamtrechnungen der Länder, Kreisergebnisse Band 3 (Verbreitung mit Quellenangabe gestattet)'
    if 'Volkswirtschaftliche Gesamtrechnungen' not in meta['quelle']:
        meta['quelle'] += zusatz
    (DATEN / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATEN / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    w = sorted(je[k['ags']] for k in kreise)
    print(len(kreise), 'Kreise, Jahr', jahr, 'Bund', bund, 'min', w[0], 'Median', w[200], 'max', w[-1])


if __name__ == '__main__':
    main()
