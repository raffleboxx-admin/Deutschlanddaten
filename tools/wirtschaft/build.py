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
        python3 tools/wirtschaft/build.py --nur-karte   schreibt nur die Kartenebenen aus der vorhandenen Datei neu
Am Ende schreibt das Skript die Kartenebenen „insolvenzen“ und „arbeitslos“ (Gruppe Wirtschaft) nach
public/data/kreise.json und public/data/ebenen.json.
"""
import datetime, json, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.regionalstatistik import hole, zahl, tabellenstand  # noqa: E402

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
        stand[block] = {'zeit': stand[block], 'tabelle': tab, 'tabellenstand': tabellenstand(text)}
    out = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabellen ' + ', '.join(TABELLEN),
        'quelle_url': 'https://www.regionalstatistik.de', 'lizenz': 'dl-de/by-2-0', 'abruf': datetime.date.today().isoformat(),
        'stand': '; '.join('%s %s' % (b, s['zeit']) for b, s in stand.items()), 'staende': stand, 'deutschland': werte.pop('DG', None), 'kreise': dict(sorted(werte.items())),
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(werte), 'Kreise;', {b: s['zeit'] for b, s in stand.items()}, '; Köln', werte.get('05315'))
    kartenebenen(out)


def kartenebenen(out):
    """Zwei Kreisebenen für die Karte: beantragte Unternehmensinsolvenzen je 1.000 Niederlassungen und Arbeitslosenquote."""
    daten = WURZEL / 'public' / 'data'
    st, w, de = out['staende'], out['kreise'], out['deutschland']
    j_ins, j_nl, j_al = st['insolvenzen_unternehmen']['zeit'], st['niederlassungen']['zeit'], st['arbeitslose']['zeit']

    def je_tausend(v):
        if not v or v.get('unternehmen_beantragt') is None or not v.get('niederlassungen'):
            return None
        return round(v['unternehmen_beantragt'] / v['niederlassungen'] * 1000, 2)
    kreise = json.loads((daten / 'kreise.json').read_text(encoding='utf-8'))
    fehlt = []
    for k in kreise:
        v = w.get(k['ags'])
        ins = je_tausend(v)
        if ins is None:
            fehlt.append(k['ags'])
        k['v']['insolvenzen'] = [ins, v.get('unternehmen_beantragt') if v else None, None]
        k['v']['arbeitslos'] = [v.get('quote_alle_prozent') if v else None, None, None]
    lizenz = 'dl-de/by-2-0'
    ebenen = [
        {'id': 'insolvenzen', 'schluessel': '', 'name': 'Firmeninsolvenzen', 'text': 'Beantragte Unternehmensinsolvenzen %s je 1.000 Niederlassungen (Unternehmensregister %s)' % (j_ins, j_nl),
         'trend': False, 'gruppe': 'Wirtschaft', 'jahr': int(j_ins), 'wort': '', 'aq': False, 'art': 'wert', 'einheit': 'je 1.000 Niederlassungen', 'dez': 1,
         'bund': je_tausend(de), 'kuerzel': 'Regionalstatistik', 'lizenz': lizenz,
         'hinweis': 'Quelle: Regionalstatistik, Tabellen 52411-02-01-4 (beantragte Insolvenzverfahren von Unternehmen, Jahressumme %s) und 52111-02-01-4 (Niederlassungen %s). '
                    'Gezählt sind Anträge, nicht eröffnete Verfahren; maßgeblich ist der Sitz des Unternehmens, nicht der Ort seiner Betriebe. '
                    'In kleinen Kreisen beruht der Wert auf wenigen Fällen und schwankt von Jahr zu Jahr stark. '
                    'Einzelne Insolvenzen mit Namen und Anschrift zeigt die Seite nicht: Die amtlichen Bekanntmachungen (insolvenzbekanntmachungen.de) sind nicht zur Übernahme freigegeben. '
                    'Für %d Kreise liegt kein Wert vor (Sachsen-Anhalt meldet keine Kreiswerte).' % (j_ins, j_nl, len(fehlt))},
        {'id': 'arbeitslos', 'schluessel': '', 'name': 'Arbeitslosenquote', 'text': 'Arbeitslose in Prozent aller zivilen Erwerbspersonen, Jahresdurchschnitt %s' % j_al,
         'trend': False, 'gruppe': 'Wirtschaft', 'jahr': int(j_al), 'wort': '', 'aq': False, 'art': 'wert', 'einheit': '%', 'dez': 1,
         'bund': de.get('quote_alle_prozent'), 'kuerzel': 'Regionalstatistik', 'lizenz': lizenz,
         'hinweis': 'Quelle: Regionalstatistik, Tabelle 13211-02-05-4 (Arbeitsmarktstatistik der Bundesagentur für Arbeit), Jahresdurchschnitt %s. Gezählt wird am Wohnort.' % j_al},
    ]
    meta = json.loads((daten / 'ebenen.json').read_text(encoding='utf-8'))
    meta['ebenen'] = [e for e in meta['ebenen'] if e['id'] not in ('insolvenzen', 'arbeitslos')] + ebenen
    if 'Tabellen 52411-02-01-4' not in meta['quelle']:
        meta['quelle'] += '; Wirtschaft: Regionalstatistik, Tabellen 52411-02-01-4, 52111-02-01-4, 13211-02-05-4'
    (daten / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (daten / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Kartenebenen: Insolvenzen je 1.000 Niederlassungen, Bund', ebenen[0]['bund'], '; ohne Wert', len(fehlt))


if __name__ == '__main__':
    if '--nur-karte' in sys.argv:
        kartenebenen(json.loads(ZIEL.read_text(encoding='utf-8')))
    else:
        main()
