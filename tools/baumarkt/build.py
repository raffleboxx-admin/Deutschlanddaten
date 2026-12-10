#!/usr/bin/env python3
"""Baumarkt je Kreis: Betriebe, tätige Personen und Umsatz im Bauhauptgewerbe sowie Kaufwerte für Bauland.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Datenlizenz Deutschland – Namensnennung – Version 2.0.
  44231-01-03-4  Ergänzungserhebung im Bauhauptgewerbe: Betriebe, tätige Personen (Stichtag 30.06.), baugewerblicher Umsatz des Vorjahres
  61511-01-03-4  Statistik der Kaufwerte für Bauland: Fälle, Fläche, Kaufsumme, Kaufwert je m² (insgesamt und baureifes Land), Jahressumme
Abruf ohne Anmeldung als CSV; beide Tabellen liefern nur das jüngste Jahr.

Aufruf: python3 tools/baumarkt/build.py   -> public/data/baumarkt.json
"""
import datetime, json, pathlib, re, time, urllib.request

BASIS = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/%s_00.csv'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'baumarkt.json'
MERKMAL = {'Veräußerungsfälle von Bauland': 0, 'Veräußerte Baulandfläche': 1, 'Kaufsumme': 2, 'Durchschnittlicher Kaufwert je qm': 3}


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


def zahl(s):
    s = s.strip().replace(',', '.')
    return (float(s) if '.' in s else int(s)) if re.fullmatch(r'\d+(\.\d+)?', s) else None


def schluessel(f, kreise):
    ags = {'02': '02000', '11': '11000'}.get(f, f)
    return 'DG' if f == 'DG' else ags if ags in kreise else None


def main():
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    tb, tl = hole('44231-01-03-4'), hole('61511-01-03-4')
    stand = lambda t: (re.search(r'Stand: ([0-9.]+)', t) or [None, None])[1]
    gewerbe, stichtag = {}, None
    for z in tb.splitlines():
        f = z.split(';')
        if len(f) < 6 or not re.fullmatch(r'\d\d\.\d\d\.\d{4}', f[0]):
            continue
        k = schluessel(f[1], kreise)
        if k:
            stichtag = f[0]
            gewerbe[k] = [zahl(f[3]), zahl(f[4]), zahl(f[5])]
    land, jahr = {}, None
    for z in tl.splitlines():
        f = z.split(';')
        if len(f) < 7 or not re.fullmatch(r'\d{4}', f[0]) or f[3] not in MERKMAL:
            continue
        k = schluessel(f[1], kreise)
        if k:
            jahr = int(f[0])
            w = land.setdefault(k, [None] * 8)
            w[MERKMAL[f[3]]], w[4 + MERKMAL[f[3]]] = zahl(f[5]), zahl(f[6])
    if len(gewerbe) < 350 or len(land) < 350:
        raise SystemExit('Zu wenige Kreise: %d, %d' % (len(gewerbe), len(land)))
    tag = '-'.join(reversed(stichtag.split('.')))
    out = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabellen 44231-01-03-4 und 61511-01-03-4', 'quelle_url': 'https://www.regionalstatistik.de', 'lizenz': 'dl-de/by-2-0',
        'stand': f'Bauhauptgewerbe {stichtag} (Tabelle vom {stand(tb)}), Bauland {jahr} (Tabelle vom {stand(tl)})', 'abruf': datetime.date.today().isoformat(),
        'bauhauptgewerbe': {'stichtag': tag, 'umsatzjahr': int(tag[:4]) - 1, 'felder': ['betriebe', 'taetige_personen', 'umsatz_tsd_eur'],
                            'hinweis': 'Ergänzungserhebung im Bauhauptgewerbe: alle Betriebe mit Schwerpunkt Hoch- und Tiefbau am Stichtag, zugeordnet nach dem Sitz des Betriebs. Ausbaugewerbe (Elektro, Sanitär, Maler und andere) fehlt. Umsatz des Vorjahres ohne Umsatzsteuer.',
                            'deutschland': gewerbe.pop('DG', None), 'kreise': dict(sorted(gewerbe.items()))},
        'bauland': {'jahr': jahr, 'felder': ['faelle', 'flaeche_1000_qm', 'kaufsumme_tsd_eur', 'kaufwert_eur_je_qm', 'baureif_faelle', 'baureif_flaeche_1000_qm', 'baureif_kaufsumme_tsd_eur', 'baureif_kaufwert_eur_je_qm'],
                    'hinweis': 'Durchschnitt aller im Jahr gemeldeten Verkäufe unbebauter Baugrundstücke im Kreis. Der Wert hängt davon ab, welche Grundstücke gerade verkauft wurden, und ist kein Bodenrichtwert; bei wenigen Fällen schwankt er stark. Fehlt ein Wert, ist er geheim zu halten oder es gab keinen Verkauf.',
                    'deutschland': land.pop('DG', None), 'kreise': dict(sorted(land.items()))},
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(gewerbe), 'Kreise Bauhauptgewerbe', stichtag, ';', len(land), 'Kreise Bauland', jahr, '; Köln', gewerbe.get('05315'), land.get('05315'), '; ohne Bauland-Kaufwert:', sum(1 for v in land.values() if v[3] is None))


if __name__ == '__main__':
    main()
