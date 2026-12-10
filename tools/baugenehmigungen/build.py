#!/usr/bin/env python3
"""Baugenehmigungen für neue Wohngebäude je Kreis als Zeitreihe.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 31111-01-02-4; für das jüngste Jahr dazu
31111-02-02-4 (genehmigte Nichtwohngebäude), 31121-01-02-4 und 31121-02-02-4 (fertiggestellte Wohn- und Nichtwohngebäude)
(Genehmigungen zur Errichtung neuer Wohngebäude und Wohnungen in Wohngebäuden, Jahressumme, Kreise),
Datenlizenz Deutschland – Namensnennung – Version 2.0. Abruf ohne Anmeldung als CSV.

Aufruf: python3 tools/baugenehmigungen/build.py   -> public/data/baugenehmigungen.json
Je Kreis und Jahr: [genehmigte Wohngebäude, Wohnungen darin]; null, wo die Tabelle keinen Wert nennt.
"""
import datetime, json, pathlib, re, time, urllib.request

URL = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/31111-01-02-4_00.csv'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'baugenehmigungen.json'
JAHRE = 10
BASIS = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/%s_00.csv'
# Ergänzung für das jüngste Jahr: Tabelle -> (Feldnamen, Spalten)
WEITERE = {
    '31111-02-02-4': (['nichtwohngebaeude_genehmigt', 'nichtwohngebaeude_genehmigt_nutzflaeche_tsd_qm'], [3, 4]),
    '31121-01-02-4': (['wohngebaeude_fertig', 'wohnungen_fertig'], [3, 7]),
    '31121-02-02-4': (['nichtwohngebaeude_fertig', 'nichtwohngebaeude_fertig_nutzflaeche_tsd_qm'], [3, 4]),
}


def hole(tabelle):
    for versuch in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(BASIS % tabelle, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
                text = r.read().decode('cp1252')
            if 'Datenlizenz Deutschland' not in text:
                raise SystemExit('Lizenzvermerk fehlt in ' + tabelle)
            return text
        except OSError:
            time.sleep(20 * (versuch + 1))
    raise SystemExit('Tabelle %s nicht abrufbar' % tabelle)


def wert(s):
    s = s.strip()
    if re.fullmatch(r'\d+', s):
        return int(s)
    return float(s.replace(',', '.')) if re.fullmatch(r'\d+,\d+', s) else None


def ergaenzung(kreise):
    felder, daten, jahr = [], {}, None
    for tabelle, (namen, spalten) in WEITERE.items():
        zeilen = [z.split(';') for z in hole(tabelle).splitlines()]
        zeilen = [f for f in zeilen if len(f) > max(spalten) and re.fullmatch(r'\d{4}', f[0])]
        j = max(int(f[0]) for f in zeilen)
        if jahr not in (None, j):
            raise SystemExit('Die Ergänzungstabellen enden in verschiedenen Jahren')
        jahr = j
        for f in zeilen:
            if int(f[0]) != j:
                continue
            ags = 'DG' if f[1] == 'DG' else {'02': '02000', '11': '11000'}.get(f[1], f[1])
            if ags != 'DG' and ags not in kreise:
                continue
            daten.setdefault(ags, [None] * len(felder))
            daten[ags] = daten[ags] + [None] * (len(felder) - len(daten[ags])) + [wert(f[s]) for s in spalten]
        felder += namen
    for k in daten:
        daten[k] += [None] * (len(felder) - len(daten[k]))
    return {'jahr': jahr, 'tabellen': list(WEITERE), 'felder': felder, 'deutschland': daten.pop('DG', None), 'kreise': dict(sorted(daten.items())),
            'hinweis': 'Nur Neubauten; Umbauten und Sanierungen fehlen. Nichtwohngebäude sind etwa Büro-, Fabrik-, Handels- und Lagergebäude.'}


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
        'hinweis': 'Die Zeitreihe zählt nur Genehmigungen für neue Wohngebäude; Umbauten und Sanierungen fehlen. Genehmigt heißt nicht gebaut. '
                   'Bei Gebietsänderungen fehlen einzelne Jahre.',
        'felder': ['wohngebaeude', 'wohnungen'], 'jahre': reihe,
        'deutschland': [werte.get('DG', {}).get(j, [None, None]) for j in reihe],
        'kreise': {k: [v.get(j, [None, None]) for j in reihe] for k, v in sorted(werte.items()) if k != 'DG'},
        'ergaenzung': ergaenzung(kreise),
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    fehlt = sorted(kreise - set(out['kreise']))
    print(len(out['kreise']), 'Kreise,', reihe[0], 'bis', reihe[-1], '; ohne Werte:', fehlt[:10], len(fehlt))


if __name__ == '__main__':
    main()
