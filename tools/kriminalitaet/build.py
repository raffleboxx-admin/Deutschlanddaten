#!/usr/bin/env python3
"""Kriminalität je Kreis direkt aus den Kreistabellen des Bundeskriminalamts.

Quelle: Polizeiliche Kriminalstatistik (PKS), Bundeskriminalamt, Tabelle 01 „Fälle – ausgewählte Straftaten“,
Bereich Kreise, Berichtsjahre 2025 und 2019 (Excel-Dateien von bka.de). Datenlizenz Deutschland – Namensnennung –
Version 2.0; verlangte Quellenangabe: PKS Bundeskriminalamt, Berichtsjahr, Version.

Aufruf: python3 tools/kriminalitaet/build.py [Ordner mit bereits geladenen Dateien]
Schreibt in public/data/kreise.json je Kriminalitätsebene [Fälle 2025, aufgeklärte Fälle 2025, Fälle 2019] sowie die
Einwohnerzahlen pop und pop19, mit denen das BKA seine Häufigkeitszahl bildet (zurückgerechnet aus Fällen und
Häufigkeitszahl der Zeile „Straftaten insgesamt“). Andere Ebenen der Datei bleiben unberührt.

Gebietsänderungen seit 2019:
- Eisenach (16056) gehört seit 1. Juli 2021 zum Wartburgkreis (16063): Fälle und Einwohner 2019 werden addiert.
- Eichsfeld (16061) und Unstrut-Hainich-Kreis (16064) haben Gemeinden getauscht: Die Werte 2019 gelten für das
  damalige Gebiet und werden als eingeschränkt vergleichbar gekennzeichnet (Liste geschaetzt_2019 in ebenen.json).
"""
import json, pathlib, sys, tempfile, time, urllib.request, zipfile

import openpyxl

BASIS = 'https://www.bka.de/SharedDocs/Downloads/DE/Publikationen/PolizeilicheKriminalstatistik/'
URL = {2025: BASIS + '2025/Kreis/Faelle/KR-F-01-T01-Kreise-Faelle-HZ_xls.xlsx?__blob=publicationFile&v=2',
       2019: BASIS + '2019/Kreis/Faelle/KR-F-01-T01-Kreise-Faelle-HZ_xls.xlsx?__blob=publicationFile&v=5'}
WURZEL = pathlib.Path(__file__).resolve().parents[2]
DATEN = WURZEL / 'public' / 'data'
ZUSAMMEN = {'16056': '16063'}          # 2019 eigener Kreis, heute Teil von
ANDERES_GEBIET = ['16061', '16064']    # 2019 anderes Gebiet, Vergleich nur Näherung
GESAMT = '------'                      # Zeile „Straftaten insgesamt“, daraus die Einwohnerzahl


def lade(jahr, ordner):
    """Der Server bricht große Antworten ab; deshalb mit Fortsetzen laden, bis die Datei ein gültiges Archiv ist."""
    ziel = ordner / f'kr{jahr}.xlsx'
    for versuch in range(8):
        if ziel.exists() and zipfile.is_zipfile(ziel):
            return ziel
        da = ziel.stat().st_size if ziel.exists() else 0
        req = urllib.request.Request(URL[jahr], headers={'User-Agent': 'Mozilla/5.0 (opendata-client)', **({'Range': f'bytes={da}-'} if da else {})})
        try:
            with urllib.request.urlopen(req, timeout=120) as r, open(ziel, 'ab' if da and r.status == 206 else 'wb') as f:
                while True:
                    teil = r.read(65536)
                    if not teil:
                        break
                    f.write(teil)
        except Exception as e:  # abgebrochene Verbindung: beim nächsten Durchlauf fortsetzen
            print(f'  {jahr}: {e}; weiter bei {ziel.stat().st_size if ziel.exists() else 0} Bytes', file=sys.stderr)
            time.sleep(2 + versuch)
    raise SystemExit(f'{jahr}: Datei nicht vollständig ladbar')


def lies(datei):
    """{(Schlüssel, Kreis): (Fälle, Häufigkeitszahl, aufgeklärte Fälle)} und die Versionszeile der Tabelle."""
    blatt = openpyxl.load_workbook(datei, read_only=True).worksheets[0]
    aus, version, kopf = {}, None, None
    for z in blatt.iter_rows(values_only=True):
        if not z or z[0] is None:
            continue
        if isinstance(z[0], str) and 'erstellt am' in z[0]:
            version = z[0].strip()
        if z[0] == 'Schlüssel':
            kopf = [str(x or '') for x in z]
            assert 'Fälle' in kopf[5] and kopf[6].startswith('HZ') and kopf[11] == 'Aufklärung', kopf[:13]
        if kopf and isinstance(z[2], str) and z[2].isdigit() and len(z[2]) == 5:
            aus[(str(z[0]), z[2])] = (z[5], z[6], z[11])
    assert kopf and version, 'Tabellenkopf nicht erkannt'
    return aus, version


def einwohner(t, ags):
    f, hz, _ = t[(GESAMT, ags)]
    e = f / hz * 1e5
    assert abs(e - round(e)) < 0.01, (ags, e)
    return round(e)


def main():
    ordner = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(tempfile.mkdtemp())
    t25, v25 = lies(lade(2025, ordner))
    t19, v19 = lies(lade(2019, ordner))
    meta = json.loads((DATEN / 'ebenen.json').read_text(encoding='utf-8'))
    kreise = json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8'))
    ebenen = [e for e in meta['ebenen'] if e.get('schluessel')]
    assert {k for _, k in t25} == {k['ags'] for k in kreise}, 'Kreise der Tabelle 2025 und der Seite weichen ab'
    for k in kreise:
        a = k['ags']
        alt = [a] + [x for x, neu in ZUSAMMEN.items() if neu == a]
        k['pop'] = einwohner(t25, a)
        k['pop19'] = sum(einwohner(t19, x) for x in alt)
        for e in ebenen:
            s = e['schluessel']
            f, _, auf = t25[(s, a)]
            vor = [t19.get((s, x)) for x in alt]
            k['v'][e['id']] = [f, auf, None if any(x is None for x in vor) else sum(x[0] for x in vor)]
    meta['geschaetzt_2019'] = ANDERES_GEBIET
    meta['hinweis_geschaetzt_2019'] = 'In diesen Kreisen hat sich das Gebiet seit 2019 geändert; die Werte für 2019 gelten für das damalige Gebiet, der Vergleich ist nur eine Näherung.'
    meta['zusammengefasst_2019'] = {neu: [neu, alt] for alt, neu in ZUSAMMEN.items()}
    meta['quelle'] = meta['quelle'].replace('Polizeiliche Kriminalstatistik, Bundeskriminalamt; Kreistabellen aufbereitet mit pksR-data 2026.2; Bevölkerung: INKAR, BBSR Bonn 2026', 'PKS Bundeskriminalamt, Berichtsjahre 2025 (V1.1) und 2019 (V1.0), Tabelle 01 Kreise; Einwohner wie in der Häufigkeitszahl des BKA')
    meta['hinweis'] = 'Fallzahlen unverändert aus den Kreistabellen des BKA. Erfasst sind nur Taten, die der Polizei bekannt wurden. Werte gelten für den ganzen Kreis.'
    meta['pks'] = {'quelle': 'PKS Bundeskriminalamt, Tabelle 01 Kreise (Fälle, ausgewählte Straftaten)', 'berichtsjahr': 2025, 'version': v25, 'vergleichsjahr': 2019, 'version_vergleichsjahr': v19,
                   'quelle_url': 'https://www.bka.de/DE/AktuelleInformationen/StatistikenLagebilder/PolizeilicheKriminalstatistik/pks_node.html', 'lizenz': 'dl-de/by-2-0'}
    (DATEN / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATEN / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(kreise)} Kreise, {len(ebenen)} Ebenen; {v25}; {v19}; Straftaten 2025 (890000):', sum(k['v']['gesamt'][0] for k in kreise))


if __name__ == '__main__':
    main()
