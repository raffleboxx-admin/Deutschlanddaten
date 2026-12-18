"""Regionalstatistik mit Benutzerkonto (GENESIS-REST 2020, www.regionalstatistik.de), Stufe 1: Katalog und Proben.

Der Gastzugang wird abgelehnt (Code 15). Mit Konto liest dieses Skript die Tabellenliste der Bereiche Bautätigkeit und
Wohnungen und je gesuchter Tabelle die ersten Zeilen der Datei (ffcsv), damit die Aufbereitung danach gezielt gebaut werden kann.
Zugangsdaten nur aus der Umgebung: REGIO_USER und REGIO_PASS (GitHub-Secrets, legt der Nutzer an). Ohne sie endet es ohne Fehler.
Ausgabe: public/data/regionalstatistik/katalog.json. Lizenz der Daten: dl-de/by-2-0, „© Statistische Ämter des Bundes und der Länder“.
"""
import json, os, sys, time, urllib.parse, urllib.request, io, zipfile, datetime

BASIS = 'https://www.regionalstatistik.de/genesisws/rest/2020/'
AUSWAHL = ['311*', '312*', '3123*']           # Baugenehmigungen, Baufertigstellungen, Wohnungsbestand
PROBEN = ['31111-01-02-5', '31121-01-02-5', '31231-02-01-5', '31111-01-02-4', '31121-01-02-4', '31231-02-01-4']
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'regionalstatistik')


def frage(pfad, felder, nutzer, passwort):
    daten = urllib.parse.urlencode({**felder, 'language': 'de'}).encode()
    q = urllib.request.Request(BASIS + pfad, data=daten, method='POST', headers={'username': nutzer, 'password': passwort, 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'opendata-client'})
    with urllib.request.urlopen(q, timeout=180) as r:
        return r.read(), r.headers.get('content-type', '')


def text(roh):
    if roh[:2] == b'PK':
        with zipfile.ZipFile(io.BytesIO(roh)) as z:
            roh = z.read(z.namelist()[0])
    for k in ('utf-8-sig', 'latin-1'):
        try:
            return roh.decode(k)
        except UnicodeDecodeError:
            pass


def main():
    nutzer, passwort = os.environ.get('REGIO_USER', ''), os.environ.get('REGIO_PASS', '')
    if not nutzer:
        print('REGIO_USER fehlt: Regionalstatistik übersprungen')
        return
    erg = {'stand': datetime.date.today().isoformat(), 'quelle': 'Regionaldatenbank Deutschland (www.regionalstatistik.de)', 'lizenz': 'dl-de/by-2-0', 'tabellen': [], 'proben': {}}
    for a in AUSWAHL:
        roh, _ = frage('catalogue/tables', {'selection': a, 'area': 'all', 'pagelength': '500'}, nutzer, passwort)
        j = json.loads(roh)
        if j.get('Type') == 'ERROR' or j.get('Status', {}).get('Type') == 'ERROR':
            print('Fehler im Katalog:', str(j)[:300]); sys.exit(1)
        for t in (j.get('List') or []):
            erg['tabellen'].append({'code': t.get('Code'), 'inhalt': t.get('Content'), 'zeit': t.get('Time')})
        time.sleep(1)
    for code in PROBEN:
        try:
            roh, typ = frage('data/tablefile', {'name': code, 'area': 'all', 'format': 'ffcsv', 'compress': 'false', 'startyear': str(datetime.date.today().year - 3)}, nutzer, passwort)
            t = text(roh) or ''
            erg['proben'][code] = {'typ': typ, 'zeilen': t.count('\n'), 'kopf': t.splitlines()[:6]}
        except Exception as e:
            erg['proben'][code] = {'fehler': str(e)[:200]}
        time.sleep(1)
    os.makedirs(ZIEL, exist_ok=True)
    with open(os.path.join(ZIEL, 'katalog.json'), 'w', encoding='utf-8') as f:
        json.dump(erg, f, ensure_ascii=False, indent=1)
    print(len(erg['tabellen']), 'Tabellen,', len(erg['proben']), 'Proben')


if __name__ == '__main__':
    main()
