#!/usr/bin/env python3
"""INKAR (Indikatoren und Karten zur Raum- und Stadtentwicklung) des BBSR: rund 500 Kennzahlen je Kreis mit Zeitreihen
und je Gemeinde mit dem jüngsten Wert.

Quelle: Bundesinstitut für Bau-, Stadt- und Raumforschung (BBSR) im BBR, INKAR, Gesamtdownload
https://www.bbr-server.de/imagemap/inkar/download/inkar_<Jahr>.zip (CSV im Langformat, Indikatorenübersicht als Excel).
Lizenz laut https://www.bbsr.bund.de/BBSR/DE/service/nutzungshinweise/_node.html: Datenlizenz Deutschland – Namensnennung –
Version 2.0, Quellvermerk „BBSR Bonn <Jahr>“, auf Websites mit Verweis auf www.bbsr.bund.de; Veränderungen kenntlich machen.
inkar.de schickt sein Zertifikat ohne Zwischenzertifikat; der Download liegt auf bbr-server.de und braucht das nicht.

Nicht übernommen werden Kennzahlen, deren Datengrundlage ein Unternehmen oder Verband ist (FREMD): Für deren Weitergabe
ist nicht belegt, dass die Lizenz des BBSR gilt („sofern nicht anders gekennzeichnet“).

Aufruf: python3 tools/inkar/build.py [inkar_<Jahr>.zip]
        python3 tools/inkar/build.py --ordner DIR   (DIR mit kreise.csv, gemeinden.csv, laender.csv und der Excel-Übersicht;
                                                     die CSV-Dateien sind Auszüge der Gesamtdatei mit Raumbezug Kreise,
                                                     Gemeinden sowie Bundesländer und Bund, ohne Kopfzeile oder mit)
Schreibt public/data/inkar/meta.json (Kennzahlen mit Beschreibung, Grundlage, Jahren), laender.json (Bund und Länder),
k/<Kreis>.json (je Kennzahl die Werte aller Jahre, ausgerichtet an meta.kennzahlen[].jahre) und g/<Kreis>.json
(je Gemeinde des Kreises der jüngste Wert je Kennzahl, Jahr in meta.kennzahlen[].jahr_gemeinde). Danach buendeln().
"""
import collections, csv, datetime, glob, io, json, pathlib, re, shutil, sys, tempfile, urllib.request, zipfile

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'inkar'
JAHR = 2025
URL = 'https://www.bbr-server.de/imagemap/inkar/download/inkar_%d.zip' % JAHR
BEREICHE = {'LRB', 'SDG', 'ZOM'}
FREMD = re.compile(r'Nexiga|infas ?360|IDN ImmoDaten|Hacon|creditreform|Kassenärztliche|Institut für Ressourcenmanagement', re.I)


def zahl(s):
    s = s.strip().replace(',', '.')
    if not s:
        return None
    v = float(s)
    return int(v) if v.is_integer() and abs(v) < 1e15 else round(v, 3)


def uebersicht(datei):
    import openpyxl
    wb = openpyxl.load_workbook(datei, read_only=True)
    aus = {}
    for blatt in ('Raumbeobachtung DE', 'SDG', 'ZOM'):
        thema = None
        for z in wb[blatt].iter_rows(min_row=3, values_only=True):
            if z[0] and not any(z[1:]):
                thema = str(z[0]).strip(); continue
            if not z[4]:
                continue
            t = lambda x: re.sub(r'\s+', ' ', str(x)).strip() if x is not None else None
            aus[t(z[4])] = {'kuerzel': t(z[4]), 'name': t(z[0]), 'beschreibung': t(z[1]), 'berechnung': t(z[2]), 'anmerkung': t(z[5]),
                             'grundlage': re.sub(r'^Laufende Raumbeobachtung des BBSR;\s*', '', t(z[6]) or '') or None,
                             'thema': ('SDG-Indikatoren für Kommunen' if blatt == 'SDG' else 'Zentrale Orte: ' + thema if blatt == 'ZOM' else thema)}
    return aus


def zeilen(quelle):
    """(Raumbezug, Kennziffer, Kürzel, Jahr, Wert) aus der Gesamtdatei (ZIP) oder aus Auszügen in einem Ordner."""
    if isinstance(quelle, zipfile.ZipFile):
        name = next(n for n in quelle.namelist() if n.lower().endswith('.csv'))
        dateien = [io.TextIOWrapper(quelle.open(name), encoding='utf-8')]
    else:
        dateien = [open(quelle / n, encoding='utf-8') for n in ('kreise.csv', 'gemeinden.csv', 'laender.csv')]
    for f in dateien:
        for z in csv.reader(f, delimiter=';'):
            if len(z) == 9 and z[0] in BEREICHE and z[4] in ('Kreise', 'Gemeinden', 'Bundesländer', 'Bund'):
                yield z[4], z[5], z[2], z[7], z[8]


def main():
    tmp = None
    if '--ordner' in sys.argv:
        ordner = pathlib.Path(sys.argv[sys.argv.index('--ordner') + 1])
        quelle, xlsx = ordner, glob.glob(str(ordner / '**' / 'Indikator*.xlsx'), recursive=True)[0]
    else:
        if len(sys.argv) > 1:
            zp = pathlib.Path(sys.argv[1])
        else:
            tmp = pathlib.Path(tempfile.mkdtemp()); zp = tmp / 'inkar.zip'
            with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=1800) as r, open(zp, 'wb') as f:
                shutil.copyfileobj(r, f)
        quelle = zipfile.ZipFile(zp)
        n = next(n for n in quelle.namelist() if re.search(r'Indikator.*\.xlsx$', n))
        xlsx = io.BytesIO(quelle.read(n))
    ueb = uebersicht(xlsx)
    kreise_seite = {k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))}

    kreis = collections.defaultdict(lambda: collections.defaultdict(dict))      # ags -> kürzel -> jahr -> wert
    gem = collections.defaultdict(dict)                                         # ags8 -> kürzel -> (jahr, wert)
    land = collections.defaultdict(lambda: collections.defaultdict(dict))       # '01'..'16', 'DG' -> ...
    for raum, kz, k, jahr, w in zeilen(quelle):
        if k not in ueb or FREMD.search(ueb[k]['grundlage'] or ''):
            continue
        v = zahl(w)
        if v is None or not jahr.isdigit():
            continue
        if raum == 'Gemeinden':          # je Gemeinde nur der jüngste Wert, das hält den Speicher klein (33 Mio. Zeilen)
            alt = gem[kz[:8]].get(k)
            if alt is None or int(jahr) > alt[0]:
                gem[kz[:8]][k] = (int(jahr), v)
            continue
        ziel = kreis[kz[:5]] if raum == 'Kreise' else land['DG' if raum == 'Bund' else kz[:2]]
        ziel[k].setdefault(int(jahr), v)
    assert set(kreis) == kreise_seite, sorted(set(kreis) ^ kreise_seite)[:10]

    kennzahlen = []
    for k in sorted(set(ueb) & ({x for d in kreis.values() for x in d} | {x for d in gem.values() for x in d})):
        jk = sorted({j for d in kreis.values() for j in d.get(k, {})})
        jg = max((d[k][0] for d in gem.values() if k in d), default=None)
        e = dict(ueb[k]); e.update({'jahre': jk, 'jahr_gemeinde': jg})
        kennzahlen.append(e)
    index = {e['kuerzel']: e for e in kennzahlen}

    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 'k').mkdir(parents=True); (ZIEL / 'g').mkdir()
    reihe = lambda d, k: [d[k].get(j) for j in index[k]['jahre']] if k in d else None
    for ags, d in kreis.items():
        (ZIEL / 'k' / f'{ags}.json').write_text(json.dumps({k: reihe(d, k) for k in index if k in d and index[k]['jahre']}, separators=(',', ':')), encoding='utf-8')
    je_kreis = collections.defaultdict(dict)
    for g, d in gem.items():
        werte = {k: d[k][1] for k in d if k in index and d[k][0] == index[k]['jahr_gemeinde']}
        if werte:
            je_kreis[g[:5]][g] = werte
    for k, d in je_kreis.items():
        (ZIEL / 'g' / f'{k}.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (ZIEL / 'laender.json').write_text(json.dumps({l: {k: reihe(d, k) for k in index if k in d and index[k]['jahre']} for l, d in land.items()}, separators=(',', ':')), encoding='utf-8')

    weg = sorted({k for k, e in ueb.items() if FREMD.search(e['grundlage'] or '')})
    meta = {
        'quelle': 'BBSR Bonn %d: INKAR – Indikatoren und Karten zur Raum- und Stadtentwicklung, Bundesinstitut für Bau-, Stadt- und Raumforschung im BBR' % JAHR,
        'quelle_url': 'https://www.bbsr.bund.de', 'daten_url': 'https://www.inkar.de', 'lizenz': 'dl-de/by-2-0', 'lizenz_url': 'https://www.govdata.de/dl-de/by-2-0',
        'stand': 'INKAR %d, veröffentlicht am 15.08.2025; zeitreihenbereinigt auf den Gebietsstand 31.12.2023; Jahre je Kennzahl in jahre' % JAHR,
        'abruf': datetime.date.today().isoformat(),
        'veraenderung': 'Verändert durch dieses Projekt: aus dem Gesamtdownload je Kreis und Gemeinde ausgezogen, ohne Kennzahlen mit Unternehmens- oder Verbandsdaten als Grundlage; Werte unverändert.',
        'hinweis': 'Die Werte gelten für den ganzen Kreis oder die ganze Gemeinde. INKAR rechnet ältere Jahre auf den Gebietsstand 31.12.2023 um; Gemeinden, die seither fusioniert sind, fehlen. '
                   'Jede Kennzahl nennt ihre amtliche Grundlage (grundlage); die Zahlen stammen aus der Laufenden Raumbeobachtung des BBSR.',
        'ausgelassen': {'grund': 'Grundlage ist ein Unternehmen oder Verband; Weitergabe unter der Lizenz des BBSR nicht belegt.', 'kuerzel': weg},
        'themen': list(dict.fromkeys(e['thema'] for e in kennzahlen)),
        'kennzahlen': kennzahlen,
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    groesse = sum(p.stat().st_size for p in ZIEL.rglob('*.json'))
    print(len(kennzahlen), 'Kennzahlen,', sum(1 for e in kennzahlen if e['jahre']), 'mit Kreiswerten,', sum(1 for e in kennzahlen if e['jahr_gemeinde']), 'mit Gemeindewerten;',
          len(kreis), 'Kreise,', sum(len(d) for d in je_kreis.values()), 'Gemeinden;', len(weg), 'ausgelassen;', groesse // 1024, 'KB')
    if tmp:
        shutil.rmtree(tmp)
    sys.path.insert(0, str(WURZEL / 'tools'))
    from gemeinsam.buendel import buendeln  # noqa: E402
    buendeln()


if __name__ == '__main__':
    main()
