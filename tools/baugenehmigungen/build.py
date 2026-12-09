#!/usr/bin/env python3
"""Baugenehmigungen für neue Wohngebäude je Kreis als Zeitreihe.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 31111-01-02-4
(Genehmigungen zur Errichtung neuer Wohngebäude und Wohnungen in Wohngebäuden, Jahressumme, Kreise),
Datenlizenz Deutschland – Namensnennung – Version 2.0. Abruf ohne Anmeldung als CSV.

Aufruf: python3 tools/baugenehmigungen/build.py   -> public/data/baugenehmigungen.json
Je Kreis und Jahr: [genehmigte Wohngebäude, Wohnungen darin]; null, wo die Tabelle keinen Wert nennt.
"""
import datetime, json, pathlib, re, urllib.request

URL = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/31111-01-02-4_00.csv'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'baugenehmigungen.json'
JAHRE = 10


def zahl(s):
    s = s.strip()
    return int(s) if re.fullmatch(r'\d+', s) else None


def main():
    with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
        text = r.read().decode('cp1252')
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    stand = (re.search(r'Stand: ([0-9.]+)', text) or [None, None])[1]
    werte, jahre = {}, set()
    for z in text.splitlines():
        f = z.split(';')
        if len(f) < 12 or not re.fullmatch(r'\d{4}', f[0]):
            continue
        ags = {'02': '02000', '11': '11000'}.get(f[1], f[1])
        if ags not in kreise and f[1] != 'DG':
            continue
        jahre.add(int(f[0]))
        werte.setdefault('DG' if f[1] == 'DG' else ags, {})[int(f[0])] = [zahl(f[3]), zahl(f[7])]
    reihe = sorted(jahre)[-JAHRE:]
    out = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 31111-01-02-4',
        'quelle_url': 'https://www.regionalstatistik.de', 'lizenz': 'dl-de/by-2-0', 'stand': f'Berichtsjahre {reihe[0]} bis {reihe[-1]}, Tabelle vom {stand}',
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Nur Genehmigungen für neue Wohngebäude; Nichtwohngebäude, Umbauten und Sanierungen fehlen. Genehmigt heißt nicht gebaut. '
                   'Bei Gebietsänderungen fehlen einzelne Jahre.',
        'felder': ['wohngebaeude', 'wohnungen'], 'jahre': reihe,
        'deutschland': [werte.get('DG', {}).get(j, [None, None]) for j in reihe],
        'kreise': {k: [v.get(j, [None, None]) for j in reihe] for k, v in sorted(werte.items()) if k != 'DG'},
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    fehlt = sorted(kreise - set(out['kreise']))
    print(len(out['kreise']), 'Kreise,', reihe[0], 'bis', reihe[-1], '; ohne Werte:', fehlt[:10], len(fehlt))


if __name__ == '__main__':
    main()
