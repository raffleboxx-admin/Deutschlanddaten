#!/usr/bin/env python3
"""Krankenhausstandorte mit Notfallstufe, Notfallmodulen, Betten und Fachabteilungen für v1/krankenhaus.

Quelle: Statistische Ämter des Bundes und der Länder, Verzeichnis der Krankenhäuser und Vorsorge- oder
Rehabilitationseinrichtungen (Stand 31.12.2025), Tabellenblatt KHV_2025; Download über
https://www.statistikportal.de/de/veroeffentlichungen/krankenhausverzeichnis.
Nutzung laut Impressum: „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet.“

Das Verzeichnis nennt Anschriften, keine Koordinaten. Lage: Zuerst wird ein Krankenhaus aus OpenStreetMap gesucht
(public/data/umfeld/weit.json, aus tools/umfeld/build.py, ODbL), das nahe dem Mittelpunkt der Postleitzahl liegt (Ausdehnung des
Postleitzahlgebiets plus 2 km, höchstens 8 km) und im Namen mit dem Standort- oder sonst dem Krankenhausnamen
übereinstimmt (gemeinsame kennzeichnende Wörter, Standortname zuerst); sonst gilt der
Mittelpunkt der Postleitzahl (GeoNames, CC BY 4.0). Feld lage: 'osm' oder 'plz'.
Vorsorge- und Rehabilitationseinrichtungen bleiben weg.

Aufruf: python3 tools/krankenhaus/build.py [Krankenhausverzeichnis.xlsx]   (braucht openpyxl; jährlich im Dezember)
"""
import io, json, math, pathlib, re, sys, unicodedata, urllib.request, zipfile
from datetime import date

import openpyxl

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'krankenhaeuser.json'
SEITE = 'https://www.statistikportal.de/de/veroeffentlichungen/krankenhausverzeichnis'
PLZ_URL = 'https://download.geonames.org/export/zip/DE.zip'
UA = {'User-Agent': 'opendata-client'}
TRAEGER = {'1': 'öffentlich', '2': 'freigemeinnützig', '3': 'privat'}
ZULASSUNG = {'1': 'Hochschulklinik', '2': 'Plankrankenhaus', '3': 'Versorgungsvertrag nach § 108 Nr. 3 SGB V', '4': 'ohne Versorgungsvertrag', '5': 'Bundeswehrkrankenhaus'}
MODULE = [('Notfallmodul_Schwerverletzte', 'schwerverletzte'), ('Notfallmodul_Kinder', 'kinder'), ('Notfallmodul_Spezial', 'spezial'),
          ('Notfallmodul_Schlaganfall', 'schlaganfall'), ('Notfallmodul_Durchblutung_Herz', 'herz')]
LEER = set('klinik kliniken klinikum krankenhaus krankenhauser hospital spital gmbh ggmbh mbh ag kg ev e v gem gemeinnutzige standort hauptstandort '
           'stationare behandlung teilstationare der die das des und fur am an im in zu zum zur von st sankt med medizin medizinische medizinisches '
           'zentrum fachklinik tagesklinik tageskliniken akademisches lehrkrankenhaus haus campus betriebsstatte'.split())


def hole(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        return r.read()


def woerter(s):
    s = unicodedata.normalize('NFKD', (s or '').lower().replace('ß', 'ss'))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return {w for w in re.split(r'[^a-z0-9]+', s) if len(w) > 2 and w not in LEER}


def km(a, b):
    kx = 111.32 * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 111.32)


def main():
    if len(sys.argv) > 1:
        roh = pathlib.Path(sys.argv[1]).read_bytes()
    else:
        html = hole(SEITE).decode('utf-8', 'replace')
        pfad = re.search(r'href="([^"]*Krankenhausverzeichnis[^"]*\.xlsx)"', html).group(1)
        roh = hole(pfad if pfad.startswith('http') else 'https://www.statistikportal.de' + pfad)
    wb = openpyxl.load_workbook(io.BytesIO(roh), read_only=True)
    blatt = next(n for n in wb.sheetnames if n.startswith('KHV_'))
    zeilen = list(wb[blatt].iter_rows(values_only=True))
    kopf = list(zeilen[2])
    i = {k: n for n, k in enumerate(kopf)}
    fa_namen = {}
    for r in wb['DSB_' + blatt].iter_rows(values_only=True):
        if r[0] and str(r[0]).startswith('FA_'):
            fa_namen[r[0]] = str(r[1]).split(' — ')[0].strip()
    stand = '31.12.' + blatt.split('_')[1]

    orte = {}
    with zipfile.ZipFile(io.BytesIO(hole(PLZ_URL))) as zp:
        for z in zp.read('DE.txt').decode('utf-8').splitlines():
            f = z.split('\t')
            orte.setdefault(f[1], []).append((float(f[10]), float(f[9])))
    plz, weite = {}, {}
    for k, v in orte.items():
        m = (sum(x[0] for x in v) / len(v), sum(x[1] for x in v) / len(v))
        plz[k] = m
        weite[k] = min(8.0, 2.0 + max(km(m, x) for x in v))  # Suchradius: Ausdehnung des Postleitzahlgebiets plus 2 km
    umf = json.loads((WURZEL / 'public' / 'data' / 'umfeld' / 'meta.json').read_text(encoding='utf-8'))
    art = [a['id'] for a in umf['arten']].index('krankenhaus')
    osm = [(x[0], x[1], x[3], woerter(x[3])) for x in json.loads((WURZEL / 'public' / 'data' / 'umfeld' / 'weit.json').read_text(encoding='utf-8')) if x[2] == art and x[3]]

    aus, n_osm, n_plz, ohne = [], 0, 0, 0
    for r in zeilen[3:]:
        if not r[i['KH_Name']]:
            continue
        p = str(r[i['PLZ']] or '').zfill(5)
        mp = plz.get(p)
        name, standort, ort = str(r[i['KH_Name']]).strip(), str(r[i['Standortname']] or '').strip(), str(r[i['Ort']] or '').strip()
        lage, pt = None, None
        if mp:
            best = None
            # zuerst der Standortname (bei Häusern mit mehreren Standorten kennzeichnend), dann der Name des Krankenhauses
            for kenn in [w for w in [woerter(standort) - woerter(ort), woerter(name) - woerter(ort)] if w]:
                for o in osm:
                    d = km(mp, o)
                    if d > weite[p]:
                        continue
                    gemein = kenn & (o[3] - woerter(ort))
                    if not gemein:
                        continue
                    score = len(gemein) / max(1, min(len(kenn), len(o[3])))
                    if score >= 0.5 and (best is None or (score, -d) > best[0]):
                        best = ((score, -d), o)
                if best:
                    break
            if best:
                pt, lage = (best[1][0], best[1][1]), 'osm'
                n_osm += 1
            else:
                pt, lage = mp, 'plz'
                n_plz += 1
        else:
            ohne += 1
            continue
        fa = sorted(((int(r[n] or 0), fa_namen.get(k, k)) for k, n in i.items() if k.startswith('FA_') and (r[n] or 0)), reverse=True)
        st = r[i['Stufe_Notfall']]
        aus.append({
            'lon': round(pt[0], 5), 'lat': round(pt[1], 5), 'lage': lage,
            'name': name, 'standort': standort if standort and standort != name else None,
            'anschrift': f"{r[i['Straße']] or ''} {r[i['Hausnummer']] or ''}".strip() + f', {p} {ort}',
            'kreis': f"{r[i['Land']]}{r[i['Kreis']]}", 'internet': (r[i['Internet']] or None), 'telefon': (r[i['Telefon']] or None),
            'traeger': TRAEGER.get(str(r[i['Trägerart']])), 'zulassung': ZULASSUNG.get(str(r[i['Einrichtungstyp']])),
            'notfallstufe': int(st) if str(st).isdigit() else None,
            'module': [m for k, m in MODULE if str(r[i[k]]) == '1'],
            'betten': int(r[i['Betten']] or 0),
            'fachabteilungen': [[n, b] for b, n in fa][:12],
        })
    ZIEL.write_text(json.dumps({
        'quelle': 'Statistische Ämter des Bundes und der Länder: Verzeichnis der Krankenhäuser und Vorsorge- oder Rehabilitationseinrichtungen; Lage: © OpenStreetMap-Mitwirkende (ODbL) bzw. GeoNames (CC BY 4.0)',
        'quelle_url': SEITE,
        'lizenz': 'Vervielfältigung und Verbreitung mit Quellenangabe gestattet; Lage ODbL bzw. CC BY 4.0',
        'stand': stand, 'abruf': date.today().isoformat(), 'anzahl': len(aus), 'standorte': aus,
    }, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(aus)} Standorte: Lage aus OSM {n_osm}, aus Postleitzahl {n_plz}, ohne Lage {ohne}', file=sys.stderr)


if __name__ == '__main__':
    main()
