#!/usr/bin/env python3
"""Baumarkt je Kreis: Betriebe, tätige Personen und Umsatz im Bauhauptgewerbe sowie Kaufwerte für Bauland.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Datenlizenz Deutschland – Namensnennung – Version 2.0.
  44231-01-03-4  Ergänzungserhebung im Bauhauptgewerbe: Betriebe, tätige Personen (Stichtag 30.06.), baugewerblicher Umsatz des Vorjahres
  61511-01-03-4  Statistik der Kaufwerte für Bauland: Fälle, Fläche, Kaufsumme, Kaufwert je m² (insgesamt und baureifes Land), Jahressumme
Abruf ohne Anmeldung als CSV; beide Tabellen liefern nur das jüngste Jahr.

Aufruf: python3 tools/baumarkt/build.py   -> public/data/baumarkt.json
"""
import datetime, json, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.regionalstatistik import hole, zahl, kreis as schluessel, tabellenstand  # noqa: E402

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'baumarkt.json'
MERKMAL = {'Veräußerungsfälle von Bauland': 0, 'Veräußerte Baulandfläche': 1, 'Kaufsumme': 2, 'Durchschnittlicher Kaufwert je qm': 3}


def main():
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    tb, tl = hole('44231-01-03-4'), hole('61511-01-03-4')
    stand = tabellenstand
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
