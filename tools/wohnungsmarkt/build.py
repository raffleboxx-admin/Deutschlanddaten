#!/usr/bin/env python3
"""Wohnungsmarkt aktuell: amtliche Reihen für Deutschland und der Wohnungsbestand je Kreis.

Deutschland (Eurostat, Daten des Statistischen Bundesamts, Lizenz CC BY 4.0, Abruf ohne Anmeldung über die Dissemination-API):
  prc_hpi_q    Häuserpreisindex, vierteljährlich, 2015 = 100: insgesamt, Neubau, Bestand
  prc_hicp_minr Harmonisierter Verbraucherpreisindex (ECOICOP 2), monatlich, 2015 = 100: tatsächlich gezahlte Wohnungsmieten (CP041)
               und alle Waren und Dienstleistungen (CP00) zum Vergleich
  sts_cobp_m   Baugenehmigungen, Anzahl der Wohnungen in Wohngebäuden, monatlich, Index 2021 = 100
Kreise (Regionalstatistik, Tabelle 31231-02-01-4, dl-de/by-2-0): Wohngebäude, Wohnungen und Wohnfläche am 31.12.

Die Destatis-Datenbank GENESIS wäre die erste Wahl, lehnt den öffentlichen Gastzugang aber ab (Code 15, Stand Dezember 2026).

Aufruf: python3 tools/wohnungsmarkt/build.py   -> public/data/wohnungsmarkt.json (vierteljährlich neu laufen lassen)
"""
import datetime, json, pathlib, re, sys, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.regionalstatistik import hole, zahl, tabellenstand  # noqa: E402

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'wohnungsmarkt.json'
EUROSTAT = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
BESTAND = '31231-02-01-4'


def eurostat(abfrage):
    with urllib.request.urlopen(urllib.request.Request(EUROSTAT + abfrage + '&lang=de', headers={'User-Agent': 'opendata-client'}), timeout=120) as r:
        d = json.loads(r.read().decode('utf-8'))
    if 'error' in d:
        raise SystemExit('Eurostat: %s (%s)' % (d['error'], abfrage))
    zeit = {i: t for t, i in d['dimension']['time']['category']['index'].items()}
    if any(s != 1 for k, s in zip(d['id'], d['size']) if k != 'time'):
        raise SystemExit('Abfrage nicht eindeutig: ' + abfrage)
    werte = {zeit[int(k)]: v for k, v in d['value'].items()}
    return sorted(werte.items()), d.get('updated', '')[:10]


def reihe(abfrage, name, einheit):
    paare, stand = eurostat(abfrage)
    return {'name': name, 'einheit': einheit, 'zeit': [p[0] for p in paare], 'werte': [p[1] for p in paare], 'aktualisiert': stand,
            'tabelle': abfrage.split('?')[0]}


def bestand(kreise):
    text = hole(BESTAND)
    daten, jahr, de = {}, None, None
    for z in text.splitlines():
        f = z.split(';')
        if len(f) < 11 or not re.fullmatch(r'\d\d\.\d\d\.\d{4}', f[0]):
            continue
        werte = [zahl(f[3]), zahl(f[9]), zahl(f[8])]  # Wohngebäude, Wohnungen, Wohnfläche in 1000 m²
        j = int(f[0][-4:])
        if jahr is None or j > jahr:
            jahr, daten, de = j, {}, None
        if j != jahr:
            continue
        if f[1] == 'DG':
            de = werte
            continue
        ags = {'02': '02000', '11': '11000'}.get(f[1], f[1])
        if ags in kreise:
            daten[ags] = werte
    return {'tabelle': BESTAND, 'stichtag': '%d-12-31' % jahr, 'stand': tabellenstand(text), 'felder': ['wohngebaeude', 'wohnungen', 'wohnflaeche_1000_qm'],
            'deutschland': de, 'kreise': dict(sorted(daten.items())),
            'hinweis': 'Fortschreibung des Gebäude- und Wohnungsbestands auf Grundlage des Zensus 2022; Wohnungen in Wohn- und Nichtwohngebäuden, Wohnfläche nur in Wohngebäuden.'}


def main():
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    hpi = 'prc_hpi_q?geo=DE&unit=I15_Q&sinceTimePeriod=2015-Q1&purchase='
    hicp = 'prc_hicp_minr?geo=DE&unit=I15&sinceTimePeriod=2015-01&coicop18='
    reihen = {
        'kaufpreise': reihe(hpi + 'TOTAL', 'Häuserpreisindex, Wohnimmobilien insgesamt', 'Index 2015 = 100'),
        'kaufpreise_neubau': reihe(hpi + 'DW_NEW', 'Häuserpreisindex, neu gebaute Wohnimmobilien', 'Index 2015 = 100'),
        'kaufpreise_bestand': reihe(hpi + 'DW_EXST', 'Häuserpreisindex, bestehende Wohnimmobilien', 'Index 2015 = 100'),
        'mieten': reihe(hicp + 'CP041', 'Verbraucherpreise: tatsächlich gezahlte Wohnungsmieten', 'Index 2015 = 100'),
        'verbraucherpreise': reihe(hicp + 'TOTAL', 'Verbraucherpreise insgesamt (HVPI)', 'Index 2015 = 100'),
        'baugenehmigungen': reihe('sts_cobp_m?geo=DE&indic_bt=BPRM_DW&cpa2_1=CPA_F41001_X_410014&s_adj=NSA&unit=I21&sinceTimePeriod=2019-01',
                                  'Baugenehmigungen: Wohnungen in Wohngebäuden (ohne Wohnheime)', 'Index 2021 = 100'),
    }
    for k, r in reihen.items():
        if len(r['werte']) < 12:
            raise SystemExit('Reihe %s zu kurz' % k)
        print('  %s: %s bis %s, %d Werte' % (k, r['zeit'][0], r['zeit'][-1], len(r['werte'])))
    b = bestand(kreise)
    print('  Bestand %s: %d Kreise' % (b['stichtag'], len(b['kreise'])))
    out = {
        'quelle': 'Eurostat (Daten des Statistischen Bundesamts): Häuserpreisindex, HVPI, Baugenehmigungen; Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle ' + BESTAND,
        'quelle_url': 'https://ec.europa.eu/eurostat/data/database',
        'lizenz': 'Eurostat-Reihen: CC BY 4.0; Kreisbestand: dl-de/by-2-0',
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Die Preisreihen gelten für ganz Deutschland und nicht für einzelne Orte. Der Häuserpreisindex misst Kaufpreise von Wohnimmobilien (Basis: Kaufverträge, Gutachterausschüsse); '
                   'der Mietindex misst die Mieten aller bestehenden Mietverhältnisse, nicht nur die Angebotsmieten bei Neuvermietung.',
        'deutschland': reihen,
        'bestand': b,
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('geschrieben:', ZIEL, ZIEL.stat().st_size, 'Bytes')


if __name__ == '__main__':
    main()
