"""Abruf von Tabellen der Regionalstatistik (www.regionalstatistik.de) ohne Anmeldung, gemeinsam für mehrere Skripte.

hole(tabelle)        CSV-Text der Tabelle (nur jüngster Stand, Zeichensatz cp1252); wiederholt bei 503 und Netzfehlern
zahl(s)              Zahl aus einem Feld ("1234", "12,5", "-3"); Platzhalter wie "-", ".", "x", "…" ergeben None
kreis(f, kreise)     Schlüssel einer Zeile als Kreisschlüssel; Hamburg und Berlin stehen dort zweistellig, Deutschland als "DG"
tabellenstand(text)  "Stand: TT.MM.JJJJ" aus dem Kopf der Tabelle
Lizenz der Tabellen: Datenlizenz Deutschland – Namensnennung – Version 2.0; hole() bricht ab, wenn der Vermerk fehlt.
"""
import re, sys, time, urllib.request

BASIS = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/%s_00.csv'


def hole(tabelle, versuche=6):
    fehler = None
    for versuch in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(BASIS % tabelle, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
                text = r.read().decode('cp1252')
            if text.startswith(('Tabelle', 'GENESIS-Tabelle')):  # sonst eine HTML-Fehlerseite des Dienstes
                if 'Datenlizenz Deutschland' not in text:
                    raise SystemExit('Lizenzvermerk fehlt in ' + tabelle)
                return text
            fehler = 'Antwort ist keine Tabelle'
        except OSError as e:  # der Dienst antwortet zeitweise mit 503
            fehler = e
        print('  %s: Abruf fehlgeschlagen (%s), neuer Versuch' % (tabelle, fehler), file=sys.stderr)
        time.sleep(10 * (versuch + 1))
    raise SystemExit('Tabelle %s nicht abrufbar: %s' % (tabelle, fehler))


def zahl(s):
    s = s.strip().replace(',', '.')
    return (float(s) if '.' in s else int(s)) if re.fullmatch(r'-?\d+(\.\d+)?', s) else None


def kreis(f, kreise):
    if f == 'DG':
        return 'DG'
    ags = {'02': '02000', '11': '11000'}.get(f, f)
    return ags if ags in kreise else None


def tabellenstand(text):
    return (re.search(r'Stand: ([0-9.]+)', text) or [None, None])[1]
