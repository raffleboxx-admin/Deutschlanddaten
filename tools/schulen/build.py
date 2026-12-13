#!/usr/bin/env python3
"""Schulen je Kreis und je Land: Zahl der Schulen und Schüler nach Schulart, Abschlüsse, Klassengröße und Schüler je Lehrkraft.

Quellen:
  Regionalstatistik (Statistische Ämter des Bundes und der Länder, Datenlizenz Deutschland – Namensnennung – Version 2.0):
    21111-01-03-4  Schulen, Schülerinnen und Schüler nach Schularten, Stichtag Schuljahresbeginn, Kreise
    21111-02-06-4  Absolvierende und Abgehende allgemeinbildender Schulen nach Abschlussart, Kreise
  KMK, Statistische Veröffentlichungen, Dokumentation 248 „Schüler/-innen, Klassen, Lehrkräfte und Absolvierende der Schulen
  2015 bis 2024“, Zusammenfassende Übersichten (SKL_Teil_Z_Zusammenfassung_2024.xlsx), Ländervergleich 2024:
    Z2.2 Klassen, Z3.2 Lehrkräfte (Vollzeitlehrer-Einheiten), Z5.2 Schüler/-innen je Klasse, Z6.2 Schüler/-innen je Lehrkraft.
    Bedingung laut Datei: „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet.“
Klassen und Lehrkräfte gibt es nur je Land; die Regionalstatistik führt sie für Kreise nicht.

Aufruf: python3 tools/schulen/build.py   -> public/data/schulen.json  (jährlich; die KMK-Datei trägt das Jahr im Namen)
"""
import datetime, io, json, pathlib, sys, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.regionalstatistik import hole, zahl, kreis as schluessel, tabellenstand  # noqa: E402

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'schulen.json'
KMK_JAHR = 2024
KMK_URL = 'https://www.kmk.org/fileadmin/Dateien/pdf/Statistik/Dokumentationen/SKL_Teil_Z_Zusammenfassung_%d.xlsx' % KMK_JAHR
KMK_SEITE = 'https://www.kmk.org/downloads-dokumente/statistik/schulstatistik/schueler/-innen-klassen-lehrkraefte-und-absolvierende.html'
LAND = {'SH': '01', 'HH': '02', 'NI': '03', 'HB': '04', 'NW': '05', 'HE': '06', 'RP': '07', 'BW': '08', 'BY': '09', 'SL': '10',
        'BE': '11', 'BB': '12', 'MV': '13', 'SN': '14', 'ST': '15', 'TH': '16', 'D': 'DG'}
SCHULARTEN = {'Vorschulbereich': 'vorschule', 'Grundschulen': 'grundschulen', 'Schulartunabhängige Orientierungsstufe': 'orientierungsstufe',
              'Hauptschulen': 'hauptschulen', 'Schularten mit mehreren Bildungsgängen': 'mehrere_bildungsgaenge', 'Realschulen': 'realschulen',
              'Gymnasien': 'gymnasien', 'Integrierte Gesamtschulen': 'gesamtschulen', 'Freie Waldorfschulen': 'waldorfschulen',
              'Sonderschulen/Förderschulen': 'foerderschulen', 'Abendschulen und Kollegs': 'abendschulen', 'Insgesamt': 'insgesamt'}
ABSCHLUSS = {0: 'insgesamt', 2: 'ohne_hauptschulabschluss', 4: 'hauptschulabschluss', 6: 'mittlerer_abschluss', 10: 'fachhochschulreife', 12: 'hochschulreife'}


def zeilen(text):
    for z in text.splitlines():
        f = z.split(';')
        if len(f) > 4 and f[0].strip().isdigit() and len(f[0].strip()) == 4:
            yield f


def kreisdaten(kreise):
    out, stand = {}, {}
    t = hole('21111-01-03-4'); stand['schulen'] = tabellenstand(t); jahr_s = None
    for f in zeilen(t):
        ags = schluessel(f[1].strip(), kreise); art = SCHULARTEN.get(f[3].strip())
        if not ags or not art: continue
        jahr_s = f[0].strip(); k = out.setdefault(ags, {'schulen': {}, 'schueler': {}})
        s, n, ausl = zahl(f[4]), zahl(f[5]), zahl(f[7])
        if art == 'insgesamt':
            k['schueler_insgesamt'] = n; k['schueler_auslaendisch'] = ausl
        else:
            if s is not None: k['schulen'][art] = s
            if n is not None: k['schueler'][art] = n
    t = hole('21111-02-06-4'); stand['abschluesse'] = tabellenstand(t); jahr_a = None
    for f in zeilen(t):
        ags = schluessel(f[1].strip(), kreise)
        if not ags: continue
        jahr_a = f[0].strip(); werte = f[3:]
        out.setdefault(ags, {'schulen': {}, 'schueler': {}})['abschluesse'] = {name: zahl(werte[i]) for i, name in ABSCHLUSS.items()}
    return out, int(jahr_s), int(jahr_a), stand


def laenderdaten():
    import openpyxl  # nur hier gebraucht
    with urllib.request.urlopen(urllib.request.Request(KMK_URL, headers={'User-Agent': 'opendata-client'}), timeout=120) as r:
        wb = openpyxl.load_workbook(io.BytesIO(r.read()), read_only=True, data_only=True)
    blaetter = {'Z2.2': 'klassen', 'Z3.2': 'lehrkraefte_vzle', 'Z5.2': 'schueler_je_klasse', 'Z6.2': 'schueler_je_lehrkraft'}
    zeilenwahl = {'Allgemeinbildende Schulen': 'allgemeinbildend', 'Grundschulen': 'grundschulen', 'Sekundarstufe I': 'sekundarstufe_1', 'Gymnasien': 'gymnasien_sek1'}
    out = {}
    for blatt, feld in blaetter.items():
        ws = wb[[n for n in wb.sheetnames if n.strip() == blatt][0]]
        kopf, abschnitt, gesehen = None, None, set()
        for r in ws.iter_rows(values_only=True):
            r = list(r)
            if 'Schulstufe/Schulart' in r:
                kopf = {i: LAND[c] for i, c in enumerate(r) if c in LAND}; continue
            if not kopf: continue
            name = next((c for c in r[:5] if isinstance(c, str) and c.strip()), None)
            if not name: continue
            name = name.strip()
            if name in ('Sekundarstufe I', 'Primarstufe', 'Sekundarstufe II'): abschnitt = name
            schl = zeilenwahl.get(name)
            if not schl or schl in gesehen: continue
            if schl == 'grundschulen' and abschnitt != 'Primarstufe': continue
            if schl == 'gymnasien_sek1' and abschnitt != 'Sekundarstufe I': continue
            gesehen.add(schl)
            for i, land in kopf.items():
                v = r[i]
                v = None if not isinstance(v, (int, float)) or v == 0 else round(v, 1)
                out.setdefault(land, {}).setdefault(feld, {})[schl] = v
        if gesehen != set(zeilenwahl.values()): raise SystemExit('KMK-Blatt %s: Zeilen fehlen: %s' % (blatt, set(zeilenwahl.values()) - gesehen))
    return out


def main():
    kreise = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}
    kd, jahr_s, jahr_a, stand = kreisdaten(kreise)
    fehlend = kreise - set(kd)
    if len(fehlend) > 5: raise SystemExit('Zu viele Kreise ohne Schuldaten: %d' % len(fehlend))
    ld = laenderdaten()
    if len(ld) != 17: raise SystemExit('KMK: nicht alle Länder gefunden')
    d = {
        'kreise': kd, 'laender': ld,
        'kreis_quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabellen 21111-01-03-4 und 21111-02-06-4',
        'kreis_quelle_url': 'https://www.regionalstatistik.de', 'kreis_lizenz': 'dl-de/by-2-0',
        'schuljahr_kreis': '%d/%02d' % (jahr_s, (jahr_s + 1) % 100), 'abschluesse_jahr': jahr_a, 'tabellenstand': stand,
        'land_quelle': 'Sekretariat der Kultusministerkonferenz, Statistische Veröffentlichungen, Dokumentation 248 „Schüler/-innen, Klassen, Lehrkräfte und Absolvierende der Schulen 2015 bis 2024“, Ländervergleich %d' % KMK_JAHR,
        'land_quelle_url': KMK_SEITE, 'land_lizenz': 'Vervielfältigung und Verbreitung mit Quellenangabe gestattet (KMK)',
        'schuljahr_land': '%d/%02d' % (KMK_JAHR, (KMK_JAHR + 1) % 100),
        'abruf': datetime.date.today().isoformat(),
        'stand': 'Kreise Schuljahr %d/%02d, Abschlüsse %d; Länder Schuljahr %d/%02d' % (jahr_s, (jahr_s + 1) % 100, jahr_a, KMK_JAHR, (KMK_JAHR + 1) % 100),
        'lizenz': 'dl-de/by-2-0 (Kreise); Länder: Verbreitung mit Quellenangabe gestattet (KMK)',
    }
    ZIEL.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Schulen: %d Kreise, Schuljahr %s, Abschlüsse %d, %d Länder; %d Kreise ohne Daten' % (len(kd), d['schuljahr_kreis'], jahr_a, len(ld) - 1, len(fehlend)))


if __name__ == '__main__':
    main()
