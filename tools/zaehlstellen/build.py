#!/usr/bin/env python3
"""Verkehrsstärken an den automatischen Dauerzählstellen auf Autobahnen und Bundesstraßen.

Quelle: Bundesanstalt für Straßenwesen (BASt), Automatische Zählstellen, Jahresauswertung; CC BY 4.0
(https://www.bast.de/DE/Themen/Digitales/HF_1/Massnahmen/verkehrszaehlung/Nutzungsbedingungen.html).
Je Zählstelle: durchschnittlicher täglicher Verkehr (DTV, Montag bis Sonntag) aller Kfz und des Schwerverkehrs,
Werktagswert, Spitzenstunde je Richtung (50. Stunde), Veränderung zum Vorjahr, Anmerkungen der BASt.

Aufruf: python3 tools/zaehlstellen/build.py [Jawe.csv] [--jahr 2025]   -> public/data/zaehlstellen.json
Die BASt legt jedes Jahr einen neuen Pfad an (…/Daten/JJJJ_1/JaweJJJJ.csv); jährlich von Hand erneuern.
"""
import csv, datetime, io, json, pathlib, sys, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'zaehlstellen.json'
URL = 'https://www.bast.de/DE/Themen/Digitales/HF_1/Massnahmen/verkehrszaehlung/Daten/%d_1/Jawe%d.csv?view=renderTcDataExportCSV&cms_strTyp=A'


def zahl(s, komma=False):
    s = (s or '').strip()
    if not s:
        return None
    try:
        return float(s.replace('.', '').replace(',', '.')) if komma else int(s.replace('.', ''))
    except ValueError:
        return None


def main():
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    jahr = int(sys.argv[sys.argv.index('--jahr') + 1]) if '--jahr' in sys.argv else 2025
    if arg:
        roh = pathlib.Path(arg[0]).read_bytes()
    else:
        with urllib.request.urlopen(urllib.request.Request(URL % (jahr, jahr), headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
            roh = r.read()
    zeilen = list(csv.reader(io.StringIO(roh.decode('iso-8859-15')), delimiter=';'))
    kopf = {k: n for n, k in enumerate(zeilen[0])}
    for k in ('DZ_Nr', 'DZ_Name', 'Str_Kl', 'Str_Nr', 'DTV_Kfz_MobisSo_Q', 'DTV_SV_MobisSo_Q', 'Koor_WGS84_N', 'Koor_WGS84_E'):
        if k not in kopf:
            raise SystemExit('Spalte fehlt: ' + k)
    aus, ohne = [], 0
    for z in zeilen[1:]:
        if len(z) < len(kopf) - 1:
            continue
        g = lambda k: z[kopf[k]].strip()
        lat, lon, dtv = zahl(g('Koor_WGS84_N'), True), zahl(g('Koor_WGS84_E'), True), zahl(g('DTV_Kfz_MobisSo_Q'))
        if lat is None or lon is None or not (47 < lat < 56 and 5 < lon < 16):
            continue
        if not dtv:
            ohne += 1
            continue
        ri = lambda n: [g('Fernziel_Ri%d' % n) or None, zahl(g('DTV_Kfz_MobisSo_Ri%d' % n)), zahl(g('MSV50_Kfz_MobisSo_Ri%d' % n))]
        aus.append([round(lat, 5), round(lon, 5), int(g('DZ_Nr')), g('DZ_Name'), g('Land_Code'), (g('Str_Kl') + ' ' + g('Str_Nr') + g('Str_Zus')).strip(), dtv, zahl(g('DTV_SV_MobisSo_Q')), zahl(g('pSV_MobisSo_Q'), True),
                    zahl(g('DTV_Kfz_W_Q')), zahl(g('Entw_Kfz_MobisSo_Q'), True), ri(1), ri(2), g('Anmerkungen') or None])
    if len(aus) < 1000:
        raise SystemExit('nur %d Zählstellen mit Wert, Aufbau der Datei geändert?' % len(aus))
    aus.sort(key=lambda a: a[2])
    ZIEL.write_text(json.dumps({
        'quelle': 'Bundesanstalt für Straßenwesen (BASt), Automatische Zählstellen %d' % jahr, 'lizenz': 'CC BY 4.0', 'jahr': jahr, 'stand': str(jahr), 'abruf': datetime.date.today().isoformat(),
        'felder': ['lat', 'lon', 'nr', 'name', 'land', 'strasse', 'dtv_kfz', 'dtv_schwerverkehr', 'anteil_schwerverkehr_prozent', 'dtv_kfz_werktag', 'veraenderung_vorjahr_prozent', 'richtung_1', 'richtung_2', 'anmerkung'],
        'richtung': ['fernziel', 'dtv_kfz', 'spitzenstunde_kfz'], 'ohne_jahreswert': ohne, 'zaehlstellen': aus}, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print('%d Zählstellen mit Jahreswert, %d ohne; %d kB' % (len(aus), ohne, ZIEL.stat().st_size // 1024))


if __name__ == '__main__':
    main()
