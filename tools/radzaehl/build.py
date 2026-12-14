#!/usr/bin/env python3
"""Fahrradzählstellen Baden-Württemberg (Eco-Counter, über MobiData BW) für v1/radzaehlung.

Quelle: MobiData BW, Datensatz „Eco-Counter Fahrradzähler“, Stundenwerte je Monat unter
https://mobidata-bw.de/daten/eco-counter/v2/fahrradzaehler_stundenwerten_JJJJMM.csv.gz, Lizenz dl-de/by-2-0.
Gerechnet wird je Zählstelle über die letzten zwölf vollen Monate: Tagessummen (Spalte channels_all) nur aus Tagen mit
24 gültigen Stunden, daraus Mittel je Tag, je Werktag (Mo–Fr) und Wochenendtag, Mittel je Monat und der stärkste Tag.
Ausgabe: public/data/radzaehl.json. Aufruf: python3 tools/radzaehl/build.py [Ordner mit den .csv.gz] (monatlich).
"""
import csv, gzip, io, json, pathlib, sys, urllib.request
from collections import defaultdict
from datetime import date

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'radzaehl.json'
URL = 'https://mobidata-bw.de/daten/eco-counter/v2/fahrradzaehler_stundenwerten_{m}.csv.gz'


def monate():
    h = date.today().replace(day=1)
    j, m = h.year, h.month
    aus = []
    for _ in range(12):
        m -= 1
        if m == 0:
            j, m = j - 1, 12
        aus.append(f'{j}{m:02d}')
    return sorted(aus)


def lies(m, ordner):
    if ordner:
        return (ordner / f'h_{m}.csv.gz').read_bytes()
    return urllib.request.urlopen(urllib.request.Request(URL.format(m=m), headers={'User-Agent': 'opendata-client'}), timeout=300).read()


def main():
    ordner = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    ms = monate()
    stellen, tage = {}, defaultdict(lambda: defaultdict(lambda: [0, 0]))  # id -> tag -> [summe, stunden]
    for m in ms:
        for r in csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(lies(m, ordner))), 'utf-8')):
            i = r['counter_site_id']
            try:
                n = int(float(r['channels_all']))
            except ValueError:
                continue
            stellen[i] = (r['counter_site'].strip(), r['domain_name'].strip(), float(r['longitude']), float(r['latitude']))
            t = tage[i][r['iso_timestamp'][:10]]
            t[0] += n
            t[1] += 1
    aus = []
    for i, (name, betr, lon, lat) in stellen.items():
        voll = {d: v[0] for d, v in tage[i].items() if v[1] >= 24}
        if len(voll) < 30 or not (5.5 < lon < 15.5 and 47 < lat < 55.2):
            continue
        wt = [v for d, v in voll.items() if date.fromisoformat(d).weekday() < 5]
        we = [v for d, v in voll.items() if date.fromisoformat(d).weekday() >= 5]
        jm = defaultdict(list)
        for d, v in voll.items():
            jm[d[:7]].append(v)
        sp = max(voll.items(), key=lambda x: x[1])
        aus.append({'id': i, 'name': name, 'betreiber': betr, 'lon': round(lon, 5), 'lat': round(lat, 5), 'tage': len(voll),
                    'mittel_tag': round(sum(voll.values()) / len(voll)), 'mittel_werktag': round(sum(wt) / len(wt)) if wt else None,
                    'mittel_wochenende': round(sum(we) / len(we)) if we else None,
                    'je_monat': {k: round(sum(v) / len(v)) for k, v in sorted(jm.items())}, 'staerkster_tag': {'datum': sp[0], 'anzahl': sp[1]},
                    'letzter_tag': max(voll)})
    aus.sort(key=lambda x: x['id'])
    ZIEL.write_text(json.dumps({'stand': date.today().isoformat(), 'zeitraum': [ms[0][:4] + '-' + ms[0][4:], ms[-1][:4] + '-' + ms[-1][4:]],
                                'quelle': 'MobiData BW, Eco-Counter Fahrradzähler (Kommunen und Landkreise in Baden-Württemberg)', 'lizenz': 'dl-de/by-2-0',
                                'stellen': aus}, ensure_ascii=False, separators=(',', ':')))
    print(len(aus), 'Zählstellen', ms[0], 'bis', ms[-1])


if __name__ == '__main__':
    main()
