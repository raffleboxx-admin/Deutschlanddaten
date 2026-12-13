#!/usr/bin/env python3
"""Arbeit und Wirtschaft je Kreis: Arbeitslose, Beschäftigte, Betriebe, Gewerbeanzeigen und Insolvenzen.

Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Datenlizenz Deutschland – Namensnennung – Version 2.0.
  13211-02-05-4  Arbeitslose und Arbeitslosenquoten, Jahresdurchschnitt (Arbeitsmarktstatistik der Bundesagentur für Arbeit)
  13111-01-03-4  Sozialversicherungspflichtig Beschäftigte am Arbeitsort, Stichtag 30.06.
  13111-02-02-4  Sozialversicherungspflichtig Beschäftigte am Wohnort, Stichtag 30.06.
  52111-02-01-4  Niederlassungen nach Wirtschaftsabschnitten (Unternehmensregister)
  52311-01-04-4  Gewerbeanmeldungen und -abmeldungen, Jahressumme
  52411-02-01-4  Beantragte Unternehmensinsolvenzen, Jahressumme
  52411-01-01-4  Beantragte Insolvenzen insgesamt (mit Verbrauchern), Jahressumme
Abruf ohne Anmeldung als CSV; jede Tabelle liefert nur den jüngsten Stand.

Aufruf: python3 tools/wirtschaft/build.py   -> public/data/wirtschaft.json
"""
import datetime, json, pathlib, re, time, urllib.request

BASIS = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/%s_00.csv'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'wirtschaft.json'

# je Tabelle: Name des Blocks, Spalten (Index ab der vierten Spalte) -> Feldname
TABELLEN = {
    '13211-02-05-4': ('arbeitslose', {0: 'arbeitslose', 6: 'langzeitarbeitslose', 4: 'unter_25', 5: 'ab_55', 8: 'quote_alle_prozent', 7: 'quote_abhaengige_prozent'}),
    '13111-01-03-4': ('beschaeftigte_arbeitsort', {0: 'beschaeftigte_arbeitsort'}),
    '13111-02-02-4': ('beschaeftigte_wohnort', {0: 'beschaeftigte_wohnort'}),
    '52111-02-01-4': ('niederlassungen', {0: 'niederlassungen', 5: 'niederlassungen_bau'}),
    '52311-01-04-4': ('gewerbe', {0: 'anmeldungen', 1: 'neuerrichtungen', 5: 'abmeldungen', 6: 'aufgaben'}),
    '52411-02-01-4': ('insolvenzen_unternehmen', {0: 'unternehmen_beantragt', 1: 'unternehmen_eroeffnet', 2: 'unternehmen_mangels_masse', 3: 'betroffene_arbeitnehmer', 4: 'forderungen_tsd_eur'}),
    '52411-01-01-4': ('insolvenzen_alle', {0: 'alle_beantragt'}),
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


def zahl(s):
    s = s.strip().replace(',', '.')
    return (float(s) if '.' in s else int(s)) if re.fullmatch(r'\d+(\.\d+)?', s) else None


def main():
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    werte, stand = {}, {}
    for tab, (block, spalten) in TABELLEN.items():
        text, n = hole(tab), 0
        for z in text.splitlines():
            f = z.split(';')
            if len(f) < 4 or not re.fullmatch(r'(\d\d\.\d\d\.)?\d{4}', f[0]):
                continue
            k = {'02': '02000', '11': '11000'}.get(f[1], f[1])
            if k != 'DG' and k not in kreise:
                continue
            w = werte.setdefault(k, {})
            for i, feld in spalten.items():
                w[feld] = zahl(f[3 + i]) if 3 + i < len(f) else None
            n += 1
            stand[block] = f[0]
        if n < 350:
            raise SystemExit('Zu wenige Kreise in %s: %d' % (tab, n))
        stand[block] = {'zeit': stand[block], 'tabelle': tab, 'tabellenstand': (re.search(r'Stand: ([0-9.]+)', text) or [None, None])[1]}
    out = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabellen ' + ', '.join(TABELLEN),
        'quelle_url': 'https://www.regionalstatistik.de', 'lizenz': 'dl-de/by-2-0', 'abruf': datetime.date.today().isoformat(),
        'stand': '; '.join('%s %s' % (b, s['zeit']) for b, s in stand.items()), 'staende': stand, 'deutschland': werte.pop('DG', None), 'kreise': dict(sorted(werte.items())),
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(werte), 'Kreise;', {b: s['zeit'] for b, s in stand.items()}, '; Köln', werte.get('05315'))


if __name__ == '__main__':
    main()
