#!/usr/bin/env python3
"""Baustoffpreise: Erzeugerpreisindizes gewerblicher Produkte (Inlandsabsatz, 2021 = 100, monatlich, ohne Umsatzsteuer)
für ausgewählte Baustoffe aus dem Statistischen Bericht des Statistischen Bundesamts.

Quelle: Statistischer Bericht „Indizes der Erzeugerpreise gewerblicher Produkte (Inlandsabsatz)“, EVAS 61241, monatlich als XLSX (14 MB).
Die Adresse trägt Jahr und Monat in der Artikelnummer; das Skript liest die jüngste von der Themenseite.
Lizenz laut Impressum des Berichts: „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet.“

Aufruf: python3 tools/baustoffpreise/build.py [Bericht.xlsx]     (braucht openpyxl; ohne Datei lädt es den jüngsten Bericht)
Schreibt public/data/baustoffpreise.json: meta, monate (JJJJ-MM ab 2015), reihen[{id, name, gruppe, gp, bezeichnung, werte}].
"""
import datetime, json, pathlib, re, sys, tempfile, urllib.request
import openpyxl

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'baustoffpreise.json'
SEITE = 'https://www.destatis.de/DE/Themen/Wirtschaft/Preise/Erzeugerpreisindex-gewerbliche-Produkte/_inhalt.html'
AB = 2015
MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
# Kennung, Kurzname, Gruppe, GP-Nummer im Bericht (Güterverzeichnis für Produktionsstatistiken)
REIHEN = [
    ('zement', 'Zement', 'Beton und Mauerwerk', '2351'), ('transportbeton', 'Transportbeton', 'Beton und Mauerwerk', '2363'),
    ('betonwaren', 'Betonerzeugnisse für den Bau (auch Kalksandstein, Porenbeton)', 'Beton und Mauerwerk', '2361'), ('moertel', 'Mörtel', 'Beton und Mauerwerk', '2364'),
    ('ziegel', 'Ziegel und Baukeramik', 'Beton und Mauerwerk', '2332'), ('kalk', 'Kalk', 'Beton und Mauerwerk', '2352 1'),
    ('kies_sand', 'Baukies und natürliche Sande', 'Gestein und Asphalt', '0812 11/0812 12 103'), ('asphalt', 'Asphaltmischgut', 'Gestein und Asphalt', '2399 13 200'), ('bitumen', 'Bitumen', 'Gestein und Asphalt', '1920 42 005'),
    ('betonstahl', 'Betonstahl in Stäben', 'Stahl und Metall', '2410 62 100'), ('stahlprofile', 'Stahlprofile, warm bearbeitet', 'Stahl und Metall', '2410 7'), ('stahlrohre', 'Stahlrohre und Rohrverbindungen', 'Stahl und Metall', '242'),
    ('stahlbau', 'Stahl- und Leichtmetallbauerzeugnisse', 'Stahl und Metall', '251'), ('aluminium', 'Halbzeug aus Aluminium', 'Stahl und Metall', '2442 2'), ('kupfer', 'Halbzeug aus Kupfer', 'Stahl und Metall', '2444 2'),
    ('nadelschnittholz', 'Nadelschnittholz', 'Holz', '1610 11 341'), ('spanplatten', 'Spanplatten', 'Holz', '1621 12'), ('holzbauteile', 'Konstruktions- und Fertigbauteile aus Holz', 'Holz', '1623 1'),
    ('flachglas', 'Flachglas', 'Ausbau', '2311'), ('gipsbau', 'Gipserzeugnisse für den Bau (Gipsplatten)', 'Ausbau', '2362'), ('fliesen', 'Keramische Fliesen und Platten', 'Ausbau', '2331'),
    ('kunststoffbau', 'Baubedarf aus Kunststoff', 'Ausbau', '2223'), ('fenster_metall', 'Tore, Türen, Fenster aus Metall', 'Ausbau', '2512'), ('fenster_holz', 'Fenster und Türen aus Holz', 'Ausbau', '1623 11'),
    ('anstrich', 'Anstrichmittel und Kitte', 'Ausbau', '203'), ('kabel', 'Elektrische Kabel', 'Ausbau', '2732'), ('sanitaerarmaturen', 'Sanitärarmaturen', 'Ausbau', '2814 12 3'),
    ('diesel', 'Dieselkraftstoff', 'Betrieb', '1920 26 005'),
]


def laden():
    with urllib.request.urlopen(urllib.request.Request(SEITE, headers={'User-Agent': 'opendata-client'}), timeout=60) as r:
        s = r.read().decode('utf-8', 'replace')
    links = sorted(set(re.findall(r'href="(https://www\.destatis\.de/[^"]*statistischer-bericht-erzeugerpreise-(\d+)\.xlsx[^"]*)"', s)), key=lambda x: x[1])
    if not links:
        sys.exit('Auf der Themenseite steht kein Bericht.')
    url = links[-1][0].replace('&amp;', '&')
    ziel = pathlib.Path(tempfile.mkdtemp()) / 'bericht.xlsx'
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
        ziel.write_bytes(r.read())
    return ziel, url


def main():
    datei, url = (pathlib.Path(sys.argv[1]), None) if len(sys.argv) > 1 else laden()
    wb = openpyxl.load_workbook(datei, read_only=True, data_only=True)
    titel = [str(r[0]) for r in wb['Titel'].iter_rows(values_only=True) if r[0]]
    impressum = ' '.join(str(c) for r in wb['Impressum'].iter_rows(values_only=True) for c in r if c)
    if 'mit Quellenangabe gestattet' not in impressum:
        sys.exit('Der Lizenzvermerk im Impressum hat sich geändert: ' + impressum[-300:])
    artikel = (re.search(r'Artikelnummer: (\d+)', impressum) or [None, ''])[1]
    gp = {r[3]: r for r in REIHEN}
    werte, bez = {r[0]: {} for r in REIHEN}, {}
    zeilen = wb['csv-61242-02'].iter_rows(values_only=True)
    kopf = [str(c) for c in next(zeilen)]
    if kopf[:10] != ['Statistik', 'Gebiet', 'Lfd_Nr', 'GP_Nr', 'Erzeugnis', 'Waegungsanteil', 'Masseinheit', 'Monat', 'Jahr', 'Indexwert']:
        sys.exit('Unerwarteter Tabellenkopf: ' + repr(kopf))
    for z in zeilen:
        r = gp.get(str(z[3] or '').strip())
        if not r or str(z[6]) != '2021=100' or int(z[8]) < AB:
            continue
        try:
            v = float(z[9])
        except (TypeError, ValueError):
            continue
        werte[r[0]]['%s-%02d' % (z[8], MONATE.index(str(z[7])) + 1)] = v
        bez[r[0]] = str(z[4]).strip()
    fehlt = [r[0] for r in REIHEN if len(werte[r[0]]) < 12]
    if fehlt:
        sys.exit('Reihen nicht gefunden: ' + ', '.join(fehlt))
    monate = sorted(set().union(*[set(w) for w in werte.values()]))
    for r in REIHEN:  # Probe: Jahresmittel 2021 muss 100 sein
        m21 = [werte[r[0]][m] for m in monate if m.startswith('2021') and m in werte[r[0]]]
        if len(m21) == 12 and abs(sum(m21) / 12 - 100) > 0.15:
            sys.exit('Jahresmittel 2021 von %s ist %.2f statt 100' % (r[0], sum(m21) / 12))
    letzter = monate[-1]
    out = {
        'meta': {'stand': letzter, 'bericht': titel[2] if len(titel) > 2 else None, 'artikelnummer': artikel, 'abruf': datetime.date.today().isoformat(),
                 'quelle': 'Statistisches Bundesamt (Destatis), Statistischer Bericht „Indizes der Erzeugerpreise gewerblicher Produkte (Inlandsabsatz)“', 'lizenz': 'Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet (© Statistisches Bundesamt)',
                 'url': SEITE, 'datei': url},
        'basis': '2021 = 100', 'monate': monate,
        'reihen': [{'id': r[0], 'name': r[1], 'gruppe': r[2], 'gp': r[3], 'bezeichnung': bez[r[0]], 'werte': [werte[r[0]].get(m) for m in monate]} for r in REIHEN],
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(REIHEN), 'Reihen,', len(monate), 'Monate bis', letzter, '; Zement', werte['zement'][letzter], 'Betonstahl', werte['betonstahl'][letzter], 'Diesel', werte['diesel'][letzter])


if __name__ == '__main__':
    main()
