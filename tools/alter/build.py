#!/usr/bin/env python3
"""Durchschnittsalter der Bevölkerung je Kreis.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 12411-07-01-4
(Durchschnittsalter der Bevölkerung, Stichtag 31.12., Kreise und kreisfreie Städte; Fortschreibung des
Bevölkerungsstandes), Datenlizenz Deutschland – Namensnennung – Version 2.0. Abruf ohne Anmeldung als CSV.

Aufruf: python3 tools/alter/build.py [Datei.csv]
Schreibt die Ebene „alter“ in public/data/kreise.json und ihre Beschreibung in public/data/ebenen.json.
Die Werte stehen unverändert da (eine Nachkommastelle). Bis 10. Dezember 2026 war die Ebene aus dem
1-km-Gitter des Zensus 2022 hochgerechnet.
"""
import json, pathlib, re, sys, time, urllib.request

URL = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/12411-07-01-4_00.csv'
DATEN = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data'


def lade():
    for versuch in range(6):  # der Dienst antwortet zeitweise mit 503 oder einer HTML-Seite
        try:
            with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
                text = r.read().decode('cp1252')
            if text.startswith('Tabelle: 12411-07-01-4'):
                return text
        except Exception as e:
            print('  Abruf fehlgeschlagen, neuer Versuch:', e, file=sys.stderr)
        time.sleep(5 + 5 * versuch)
    raise SystemExit('Tabelle nicht ladbar')


def main():
    text = pathlib.Path(sys.argv[1]).read_text(encoding='cp1252') if len(sys.argv) > 1 else lade()
    assert 'Durchschnittsalter der Bevölkerung' in text and 'Datenlizenz Deutschland' in text
    tabelle_vom = re.search(r'Stand: ([0-9.]+)', text)[1]
    je, tage = {}, set()
    for z in text.splitlines():
        f = z.split(';')
        if len(f) >= 6 and re.fullmatch(r'\d\d\.\d\d\.\d{4}', f[0]) and re.fullmatch(r'\d+,\d', f[3]):
            tage.add(f[0])
            je[{'02': '02000', '11': '11000'}.get(f[1], f[1])] = float(f[3].replace(',', '.'))
    assert len(tage) == 1, tage
    tag = tage.pop()
    jahr = int(tag[-4:])
    kreise = json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8'))
    fehlt = sorted({k['ags'] for k in kreise} - set(je))
    assert not fehlt, fehlt
    alt = [k['v']['alter'][0] for k in kreise]
    for k in kreise:
        k['v']['alter'] = [je[k['ags']], None, None]
    meta = json.loads((DATEN / 'ebenen.json').read_text(encoding='utf-8'))
    e = next(x for x in meta['ebenen'] if x['id'] == 'alter')
    e.update({'jahr': jahr, 'bund': je['DG'], 'kuerzel': 'Regionalstatistik', 'lizenz': 'dl-de/by-2-0',
              'hinweis': 'Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 12411-07-01-4, Stichtag %s (Tabelle vom %s). '
                         'Grundlage ist die Fortschreibung des Bevölkerungsstandes auf Basis des Zensus 2022. Der Wert gilt für den ganzen Kreis.' % (tag, tabelle_vom)})
    meta['quelle'] = meta['quelle'].replace(' (Durchschnittsalter: 1-km-Gitter)', '')
    if '12411-07-01-4' not in meta['quelle']:
        meta['quelle'] += '; Durchschnittsalter: Regionalstatistik, Tabelle 12411-07-01-4'
    (DATEN / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATEN / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    neu = sorted(je[k['ags']] for k in kreise)
    d = sorted(abs(je[k['ags']] - a) for k, a in zip(kreise, alt) if a is not None)
    print(len(kreise), 'Kreise, Stichtag', tag, 'Bund', je['DG'], 'min', neu[0], 'Median', neu[200], 'max', neu[-1])
    print('Abweichung zum bisherigen Wert: Median %.2f, größte %.2f Jahre' % (d[len(d) // 2], d[-1]))


if __name__ == '__main__':
    main()
