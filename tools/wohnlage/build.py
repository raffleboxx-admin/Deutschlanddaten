#!/usr/bin/env python3
"""Wohnlagen und Mietspiegeldaten weiterer Städte als Dateien für lib/wohnlage.js.

Wuppertal: Wohnlagenkarte des Gutachterausschusses (Stichtag 1.1.2026), Flächen, dl-de/by-2-0
           https://daten.wuppertal.de/Infrastruktur_Bauen_Wohnen/Wohnlagen_EPSG4326_JSON.json
Bielefeld: Wohnlagenkarte 2025 des Gutachterausschusses, Flächen, CC BY 4.0 („© Stadt Bielefeld, Amt für Geoinformation und Kataster“);
           die Karte 2026 gibt es nur als Bild-Dienst ohne Sachdaten, deshalb 2025 (WFS-Download als CSV mit WKT)
Dortmund:  Mietspiegel 2025–2026 (Fortschreibung), Datensatz der Stadt mit den erhobenen Nettokaltmieten der Befragung (Stichtag 1.5.2024),
           dl-de/zero-2-0, dazu die Stadtbezirke (dl-de/zero-2-0); je Stadtbezirk Median und Quartile

Aufruf: python3 tools/wohnlage/build.py   -> public/data/wohnlagen/{wuppertal,bielefeld,dortmund}.json (jährlich neu)
"""
import csv, datetime, io, json, pathlib, re, statistics, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'wohnlagen'
UA = {'User-Agent': 'opendata-client'}
WUP = 'https://daten.wuppertal.de/Infrastruktur_Bauen_Wohnen/Wohnlagen_EPSG4326_JSON.json'
BIE = ('https://www.bielefeld01.de/md/WFS/wohnlagenkarte_2025/01?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature'
       '&TYPENAME=wohnlagenkarte_2025_pl&SRSNAME=EPSG:4326&OUTPUTFORMAT=text/csv')
DO_MS = 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb64-mietspiegel-2025-2026/exports/csv?use_labels=true'
DO_SB = 'https://open-data.dortmund.de/api/v2/catalog/datasets/fb62-stadtbezirke/exports/geojson'
BIE_LAGE = {'1': 'einfach', '2': 'normal', '3': 'gut', '4': 'sehr gut'}


def hole(url):
    for versuch in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read().decode('utf-8')
        except OSError as e:
            fehler = e
    raise SystemExit('Abruf fehlgeschlagen: %s (%s)' % (url, fehler))


def ring(pts):
    out = []
    for x, y in pts:
        p = [round(x, 5), round(y, 5)]
        if not out or out[-1] != p:
            out.append(p)
    return out


def polygone(g):
    ps = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
    return [[ring(r) for r in p] for p in ps]


def kasten(ps):
    xs = [x for p in ps for x, _ in p[0]]; ys = [y for p in ps for _, y in p[0]]
    return [min(xs), min(ys), max(xs), max(ys)]


def wkt(s):
    # POLYGON ((x y,x y),(…)) oder MULTIPOLYGON (((…)),((…)))
    teile = re.findall(r'\(\(([^()]*(?:\),\s*\([^()]*)*)\)\)', s)
    ps = []
    for t in teile:
        ps.append([ring([tuple(map(float, xy.split())) for xy in r.split(',')]) for r in re.split(r'\),\s*\(', t)])
    return ps


def schreibe(name, d):
    ZIEL.mkdir(parents=True, exist_ok=True)
    p = ZIEL / (name + '.json')
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('  %s: %d Bytes' % (p.relative_to(WURZEL), p.stat().st_size))


def wuppertal():
    d = json.loads(hole(WUP))
    fl = []
    for f in d['features']:
        ps = polygone(f['geometry'])
        if ps:
            fl.append({'w': f['properties']['WOHNLAGE'], 'b': kasten(ps), 'p': ps})
    schreibe('wuppertal', {'stadt': 'Wuppertal', 'ags': '05124', 'stand': 'Wohnlagenkarte zum Stichtag 1. Januar 2026, beschlossen am 10. März 2026',
                           'quelle': 'Gutachterausschuss für Grundstückswerte in der Stadt Wuppertal, Wohnlagenkarte (Stadt Wuppertal, Offene Daten)',
                           'quelle_url': WUP, 'lizenz': 'dl-de/by-2-0', 'stufen': ['einfach', 'mittel', 'gut', 'exklusiv'], 'flaechen': fl})


def bielefeld():
    text = hole(BIE)
    csv.field_size_limit(10 ** 9)
    fl = []
    for z in csv.DictReader(io.StringIO(text), delimiter=';'):
        ps = wkt(z['WKT'])
        if ps and z['lagequalit'] in BIE_LAGE:
            fl.append({'w': BIE_LAGE[z['lagequalit']], 'b': kasten(ps), 'p': ps})
    if len(fl) < 500:
        raise SystemExit('Bielefeld: zu wenige Flächen (%d)' % len(fl))
    schreibe('bielefeld', {'stadt': 'Bielefeld', 'ags': '05711', 'stand': 'Wohnlagenkarte 2025 (die Karte 2026 ist nur als Bild veröffentlicht)',
                           'quelle': 'Gutachterausschuss für Grundstückswerte in der Stadt Bielefeld, Wohnlagenkarte 2025; © Stadt Bielefeld, Amt für Geoinformation und Kataster, Koordinaten gerundet',
                           'quelle_url': 'https://open-data.bielefeld.de/dataset/wohnlagenkarte-2025', 'lizenz': 'CC BY 4.0',
                           'stufen': ['einfach', 'normal', 'gut', 'sehr gut'], 'flaechen': fl})


def kennzahlen(werte):
    w = sorted(werte)
    if len(w) < 5:
        return {'anzahl': len(w)}
    q = statistics.quantiles(w, n=4)
    return {'anzahl': len(w), 'median': round(statistics.median(w), 2), 'unteres_viertel': round(q[0], 2), 'oberes_viertel': round(q[2], 2)}


def dortmund():
    zeilen = list(csv.DictReader(io.StringIO(hole(DO_MS)), delimiter=';'))
    sb = json.loads(hole(DO_SB))
    miete = lambda z: float(z['Nettokaltmiete (€/m²)'].replace(',', '.'))
    neu = lambda z: z['Änderungskonstellationen'].startswith('Neuvertragsmiete')
    bezirke = []
    for f in sb['features']:
        n = f['properties']['stadtbezirk_bezeichnung']
        zs = [z for z in zeilen if z['Stadtbezirk'] == n]
        if not zs:
            raise SystemExit('Dortmund: keine Mieten für ' + n)
        fl = {}
        for z in zs:
            fl.setdefault(z['Wohnflächenklasse'], []).append(miete(z))
        bezirke.append({'name': n, 'b': kasten(polygone(f['geometry'])), 'p': polygone(f['geometry']), 'alle': kennzahlen([miete(z) for z in zs]),
                        'neuvertrag': kennzahlen([miete(z) for z in zs if neu(z)]),
                        'nach_wohnflaeche': {k: kennzahlen(v) for k, v in sorted(fl.items(), key=lambda kv: float(re.match(r'[\d,]+', kv[0]).group().replace(',', '.')))}})
    schreibe('dortmund', {'stadt': 'Dortmund', 'ags': '05913', 'stand': 'Mietspiegel 2025–2026 (Fortschreibung), Stichtag der Erhebung 1. Mai 2024',
                          'quelle': 'Stadt Dortmund, Amt für Wohnen: Mietspiegel 2025–2026, Fortschreibung (Offene Daten Dortmund); Stadtbezirke: Stadt Dortmund',
                          'quelle_url': 'https://open-data.dortmund.de/explore/dataset/fb64-mietspiegel-2025-2026/', 'lizenz': 'dl-de/zero-2-0',
                          'stadt_gesamt': {'alle': kennzahlen([miete(z) for z in zeilen]), 'neuvertrag': kennzahlen([miete(z) for z in zeilen if neu(z)])},
                          'bezirke': bezirke})


if __name__ == '__main__':
    print('Abruf', datetime.date.today())
    wuppertal(); bielefeld(); dortmund()
