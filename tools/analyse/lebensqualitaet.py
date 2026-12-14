#!/usr/bin/env python3
"""Lebensqualitäts-Index je Kreis: eigene Bewertung des Projekts aus den Daten, die es schon führt (Wunsch des Nutzers, 13. Dezember 2026).

Sechs Bereiche mit je ein bis fünf Kennzahlen. Jede Kennzahl wird in einen Perzentilrang 0–100 unter den 400 Kreisen
umgerechnet (100 = günstigster Wert), ein Bereich ist der Mittelwert seiner Kennzahlen, der Index der Mittelwert der Bereiche
(alle gleich gewichtet). Der Index beschreibt Lagen von Kreisen im Vergleich zueinander, nicht einzelne Adressen und nicht Menschen.

Liest nur Dateien aus public/data und docs/analyse/regionen.csv (keine Abrufe). Schreibt docs/analyse/lebensqualitaet.csv;
die Tabellen für docs/analyse/lebensqualitaet.md stehen auf stdout.

Aufruf: python3 tools/analyse/lebensqualitaet.py   (vorher bei neuen Kreisdaten: python3 tools/analyse/regionen.py)
"""
import csv, gzip, json, pathlib, shutil, sys
from collections import defaultdict

import numpy as np
from pyproj import Transformer
from shapely import points
from shapely.geometry import shape
from shapely.strtree import STRtree

WURZEL = pathlib.Path(__file__).resolve().parents[2]
DATEN = WURZEL / 'public' / 'data'
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import lesen  # noqa: E402

# Bereich -> [(Spalte, Richtung, Text)]; Richtung +1: mehr ist günstiger, -1: weniger ist günstiger
BEREICHE = {
    'Einkommen und Arbeit': [('einkommen_eur', 1, 'Verfügbares Einkommen je Einwohner (2024)'), ('arbeitslos_pct', -1, 'Arbeitslosenquote (2025)')],
    'Wohnkosten': [('mietlast_pct', -1, 'Kaltmiete für 40 m² im Jahr in % des verfügbaren Einkommens je Einwohner (Miete Zensus 2022)')],
    'Sicherheit': [('straftaten_je_100k', -1, 'Straftaten je 100.000 Einwohner (PKS 2025, Tatort)'), ('unfaelle_personen_je_100k', -1, 'Verkehrsunfälle mit Personenschaden je 100.000 Einwohner (2025)')],
    'Nahversorgung': [(f'nah_{a}_pct', 1, f'Einwohneranteil mit {n} im eigenen oder angrenzenden Quadratkilometer (OSM)') for a, n in
                      [('supermarkt', 'Supermarkt'), ('apotheke', 'Apotheke'), ('arzt', 'Arztpraxis'), ('kita', 'Kita'), ('schule', 'Schule')]],
    'Nahverkehr': [('oepnv_pct', 1, 'Einwohneranteil in Quadratkilometern mit mindestens 100 Abfahrten am Werktag (Soll-Fahrplan Dezember 2026)')],
    'Internet': [('gigabit_pct', 1, 'Haushalte mit mindestens 1.000 Mbit/s im Festnetz, nach Einwohnern gewichtet (Breitbandatlas Juni 2026)')],
}
OEPNV_MIN = 100


def j(p):
    return json.loads((DATEN / p).read_text(encoding='utf-8'))


def packs(ordner):
    for p in sorted((DATEN / ordner).glob('pack-*.bin')):
        yield from lesen(p).items()


def main():
    # Kreise und Grundwerte aus der Regionalanalyse
    zeilen = {r['ags']: r for r in csv.DictReader(open(WURZEL / 'docs/analyse/regionen.csv', encoding='utf-8'))}
    geo = j('kreise_geo.json')['features']
    flaechen = [shape(f['geometry']) for f in geo]
    agss = [f['properties']['ags'] for f in geo]
    baum = STRtree(flaechen)

    def kreise_von(lon, lat):
        """Kreisschlüssel je Punkt (Array), '' außerhalb."""
        pt = points(np.asarray(lon), np.asarray(lat))
        aus = np.full(len(pt), '', dtype=object)
        pi, fi = baum.query(pt, predicate='within')
        aus[pi] = np.asarray(agss, dtype=object)[fi]
        return aus

    # Zensus-Gitter 1 km (EPSG:3035, Zeile 0 im Süden): Einwohner je Zelle, Zelle -> Kreis über den Mittelpunkt
    R = j('gitter/meta.json')['raster']
    C, Z, X0, Y0 = R['spalten'], R['zeilen'], R['x0'], R['y0']
    roh = np.frombuffer(gzip.decompress((DATEN / 'gitter/einwohner.u16.gz').read_bytes()), dtype='<u2').reshape(Z, C)
    code = roh & 0x7FFF
    ew = np.where(code > 0, code.astype(np.int64) - 1, 0)
    zy, zx = np.nonzero(ew)
    laea_wgs = Transformer.from_crs(3035, 4326, always_xy=True)
    lon, lat = laea_wgs.transform(X0 + zx * 1000 + 500, Y0 + zy * 1000 + 500)
    zk = kreise_von(lon, lat)
    zelle_kreis = {(int(x), int(y)): k for x, y, k in zip(zx, zy, zk) if k}
    ew_zelle = {(int(x), int(y)): int(ew[y, x]) for x, y in zip(zx, zy)}
    ew_kreis = defaultdict(int)
    for c, k in zelle_kreis.items():
        ew_kreis[k] += ew_zelle[c]
    wgs_laea = Transformer.from_crs(4326, 3035, always_xy=True)

    def zelle(lon, lat):
        x, y = wgs_laea.transform(np.asarray(lon), np.asarray(lat))
        return ((x - X0) // 1000).astype(int), ((y - Y0) // 1000).astype(int)

    def anteil(flag):
        """Einwohneranteil je Kreis (%) der Zellen, für die flag(c) wahr ist."""
        s = defaultdict(int)
        for c, k in zelle_kreis.items():
            if flag(c):
                s[k] += ew_zelle[c]
        return {k: 100 * s[k] / ew_kreis[k] for k in ew_kreis if ew_kreis[k]}

    # Nahversorgung aus den OSM-Kacheln (Eintrag [dx, dy, Art, Name], Lage x0 + Kachel * 0,2° + d * 1e-5)
    um = j('umfeld/meta.json')
    arten = [a['id'] for a in um['arten']]
    da = defaultdict(set)
    for name, inhalt in packs('umfeld/t'):
        tx, ty = map(int, name[:-5].split('_'))
        e = json.loads(inhalt)
        if not e:
            continue
        a = np.array([[x[0], x[1], x[2]] for x in e])
        cx, cy = zelle(um['x0'] + tx * um['kante_grad'] + a[:, 0] * 1e-5, um['y0'] + ty * um['kante_grad'] + a[:, 1] * 1e-5)
        for x, y, art in zip(cx, cy, a[:, 2]):
            da[arten[int(art)]].add((int(x), int(y)))
    nah = {}
    for art in ['supermarkt', 'apotheke', 'arzt', 'kita', 'schule']:
        z = da[art]
        nah[art] = anteil(lambda c, z=z: any((c[0] + i, c[1] + k) in z for i in (-1, 0, 1) for k in (-1, 0, 1)))

    # Nahverkehr: Abfahrten am Werktag je Quadratkilometer
    hm = j('haltestellen/meta.json')
    ab = defaultdict(int)
    for name, inhalt in packs('haltestellen/t'):
        tx, ty = map(int, name[:-5].split('_'))
        e = json.loads(inhalt)
        if not e:
            continue
        a = np.array([[x[0], x[1], x[3] or 0] for x in e], dtype=float)
        cx, cy = zelle(hm['x0'] + tx * hm['kante_grad'] + a[:, 0] * 1e-5, hm['y0'] + ty * hm['kante_grad'] + a[:, 1] * 1e-5)
        for x, y, n in zip(cx, cy, a[:, 2]):
            ab[(int(x), int(y))] += int(n)
    oepnv = anteil(lambda c: ab.get(c, 0) >= OEPNV_MIN)

    # Breitband: Mittel der 100-m-Zellen je Quadratkilometer, dann nach Einwohnern des Quadratkilometers gewichtet
    bm = j('breitband/meta.json')
    k = len(bm['felder'])
    fi = [f['id'] for f in bm['felder']].index('hh_1000')
    BR = bm['raster']
    utm_laea = Transformer.from_crs(BR['epsg'], 3035, always_xy=True)
    summe, zahl = defaultdict(float), defaultdict(int)
    for name, inhalt in packs('breitband/b'):
        bx, by = map(int, name[:-4].split('_'))
        n = len(inhalt) // (2 + k)
        if not n:
            continue
        idx = np.frombuffer(inhalt[:2 * n], dtype='<u2').astype(np.int64)
        w = np.frombuffer(inhalt[2 * n:], dtype=np.uint8).reshape(n, k)[:, fi].astype(float)
        ok = w != 255
        ex = bx * BR['block'] + idx % BR['block']
        ny = by * BR['block'] + idx // BR['block']
        x, y = utm_laea.transform((ex + 0.5) * BR['zelle_m'], (ny + 0.5) * BR['zelle_m'])
        cx, cy = ((x - X0) // 1000).astype(int), ((y - Y0) // 1000).astype(int)
        for a, b, v in zip(cx[ok], cy[ok], w[ok]):
            summe[(int(a), int(b))] += v
            zahl[(int(a), int(b))] += 1
    gs, gw = defaultdict(float), defaultdict(int)
    for c, kr in zelle_kreis.items():
        if zahl.get(c):
            gs[kr] += ew_zelle[c] * summe[c] / zahl[c]
            gw[kr] += ew_zelle[c]
    gigabit = {kr: gs[kr] / gw[kr] for kr in gw if gw[kr]}

    # Tabelle der Kennzahlen
    werte = {}
    for ags, r in zeilen.items():
        f = lambda s: float(r[s]) if r.get(s) not in (None, '') else None  # noqa: E731
        miete, ek = f('miete_eur_m2'), f('einkommen_eur')
        werte[ags] = {
            'einkommen_eur': ek, 'arbeitslos_pct': f('arbeitslos_pct'),
            'mietlast_pct': round(100 * miete * 40 * 12 / ek, 1) if miete and ek else None,
            'straftaten_je_100k': f('straftaten_je_100k'), 'unfaelle_personen_je_100k': f('unfaelle_personen_je_100k'),
            **{f'nah_{a}_pct': (round(nah[a][ags], 1) if ags in nah[a] else None) for a in nah},
            'oepnv_pct': round(oepnv[ags], 1) if ags in oepnv else None,
            'gigabit_pct': round(gigabit[ags], 1) if ags in gigabit else None,
        }

    def rang(spalte, richtung):
        """Perzentilrang 0–100 (100 = günstigster Wert), Gleichstand gemittelt."""
        v = {a: w[spalte] for a, w in werte.items() if w[spalte] is not None}
        s = sorted(v.values(), key=lambda x: richtung * x)
        n = len(s)
        pos = defaultdict(list)
        for i, x in enumerate(s):
            pos[x].append(i)
        return {a: 100 * (sum(pos[x]) / len(pos[x])) / (n - 1) for a, x in v.items()}

    raenge = {sp: rang(sp, ri) for ks in BEREICHE.values() for sp, ri, _ in ks}
    aus = []
    for ags, r in zeilen.items():
        b = {}
        for name, ks in BEREICHE.items():
            vs = [raenge[sp][ags] for sp, _, _ in ks if ags in raenge[sp]]
            b[name] = round(sum(vs) / len(vs), 1) if vs else None
        da_ = [v for v in b.values() if v is not None]
        aus.append({'ags': ags, 'name': r['name'], 'art': r['art'], 'land': r['land'], 'einwohner': r['einwohner'],
                    'index': round(sum(da_) / len(da_), 1), 'bereiche_mit_daten': len(da_), **b, **werte[ags]})
    aus.sort(key=lambda x: -x['index'])
    for i, x in enumerate(aus, 1):
        x['rang'] = i
    spalten = ['rang', 'ags', 'name', 'art', 'land', 'einwohner', 'index', 'bereiche_mit_daten', *BEREICHE, *werte[aus[0]['ags']]]
    with open(WURZEL / 'docs/analyse/lebensqualitaet.csv', 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, spalten)
        w.writeheader()
        w.writerows({s: x[s] for s in spalten} for x in aus)

    shutil.copyfile(WURZEL / 'docs/analyse/lebensqualitaet.csv', WURZEL / 'public/data/lebensqualitaet.csv')  # für die Seite (Blog, Quellen)
    kartenebenen(aus)
    # Ausgabe für die Markdown-Datei
    kurz = {'Einkommen und Arbeit': 'Eink.', 'Wohnkosten': 'Wohnk.', 'Sicherheit': 'Sich.', 'Nahversorgung': 'Nahv.', 'Nahverkehr': 'ÖPNV', 'Internet': 'Netz'}
    z = lambda v: '–' if v is None else f'{v:.0f}'  # noqa: E731
    kopf = '| Rang | Kreis | Land | Index | ' + ' | '.join(kurz.values()) + ' |\n|---|---|---|---|' + '---|' * len(kurz)
    zeile = lambda x: f"| {x['rang']} | {x['name']} ({x['art'].replace('Kreisfreie Stadt', 'Stadt').replace('Landkreis', 'Lkr.').replace('Kreis', 'Kr.')}) | {x['land']} | **{x['index']:.0f}** | " + ' | '.join(z(x[b]) for b in BEREICHE) + ' |'  # noqa: E731
    print('## Spitze (Rang 1–25)\n\n' + kopf + '\n' + '\n'.join(zeile(x) for x in aus[:25]))
    print('\n## Schluss (Rang 376–400)\n\n' + kopf + '\n' + '\n'.join(zeile(x) for x in aus[-25:]))
    gross = sorted([x for x in aus if int(x['einwohner']) >= 500000], key=lambda x: x['rang'])
    print('\n## Kreise und Städte ab 500.000 Einwohnern\n\n' + kopf + '\n' + '\n'.join(zeile(x) for x in gross))
    print('\n## Länder (Mittel der Kreise, nach Einwohnern gewichtet)\n\n| Land | Index | ' + ' | '.join(kurz.values()) + ' |\n|---|---|' + '---|' * len(kurz))
    land = defaultdict(list)
    for x in aus:
        land[x['land']].append(x)
    lz = []
    for l, xs in land.items():
        g = sum(int(x['einwohner']) for x in xs)
        m = lambda s: sum(int(x['einwohner']) * x[s] for x in xs if x[s] is not None) / sum(int(x['einwohner']) for x in xs if x[s] is not None)  # noqa: E731
        lz.append((m('index'), l, [m(b) for b in BEREICHE]))
    for v, l, bs in sorted(lz, reverse=True):
        print(f'| {l} | **{v:.0f}** | ' + ' | '.join(f'{b:.0f}' for b in bs) + ' |')
    st = [x for x in aus if x['art'] == 'Kreisfreie Stadt']
    lk = [x for x in aus if x['art'] != 'Kreisfreie Stadt']
    print('\nStädte gegen Landkreise (Mittel):', {b: (round(sum(x[b] for x in st if x[b] is not None) / len(st)), round(sum(x[b] for x in lk if x[b] is not None) / len(lk))) for b in ['index', *BEREICHE]})
    print('Kreise mit fehlenden Bereichen:', [(x['name'], x['bereiche_mit_daten']) for x in aus if x['bereiche_mit_daten'] < len(BEREICHE)])
    print('Deutschland gesamt (Einwohner gewichtet):', {s: round(sum(int(x['einwohner']) * x[s] for x in aus if x[s] is not None) / sum(int(x['einwohner']) for x in aus if x[s] is not None), 1) for s in ['oepnv_pct', 'gigabit_pct', 'nah_supermarkt_pct', 'nah_arzt_pct', 'mietlast_pct']})


LQ_IDS = {'index': 'lq', 'Einkommen und Arbeit': 'lq_arbeit', 'Wohnkosten': 'lq_wohnkosten', 'Sicherheit': 'lq_sicherheit',
          'Nahversorgung': 'lq_nahversorgung', 'Nahverkehr': 'lq_nahverkehr', 'Internet': 'lq_internet'}


def kartenebenen(aus):
    """Index und die sechs Bereiche als Kreisebenen der Karte (Gruppe Lebensqualität) in public/data/kreise.json und ebenen.json."""
    daten = WURZEL / 'public' / 'data'
    kreise = json.loads((daten / 'kreise.json').read_text(encoding='utf-8'))
    je = {x['ags']: x for x in aus}
    for k in kreise:
        x = je.get(k['ags'])
        for sp, i in LQ_IDS.items():
            k['v'][i] = [x.get(sp) if x else None, None, None]
    def mittel(sp):
        z = [(x[sp], int(x['einwohner'])) for x in aus if x.get(sp) is not None]
        return round(sum(v * e for v, e in z) / sum(e for _, e in z), 1)
    grund = ('Setzung dieser Seite, keine amtliche Kennzahl: je Kennzahl der Perzentilrang des Kreises unter allen Kreisen (0 bis 100, 100 = günstigster Wert), '
             'je Bereich der Mittelwert seiner Kennzahlen, der Index als Mittel der sechs gleich gewichteten Bereiche. Ein hoher Wert heißt nur: Der Kreis liegt bei diesen Kennzahlen '
             'weiter vorn als andere. Was jemandem wichtig ist, gewichtet jeder anders; einzelne Adressen bewertet die Seite nicht. Herleitung im Blogbeitrag „Lebensqualität je Kreis“, '
             'alle Werte in data/lebensqualitaet.csv. ')
    ebenen = []
    for sp, i in LQ_IDS.items():
        if sp == 'index':
            name, text, extra = 'Lebensqualitäts-Index', 'Mittel der sechs Bereiche Einkommen und Arbeit, Wohnkosten, Sicherheit, Nahversorgung, Nahverkehr und Internet', ''
        else:
            name, text = sp, 'Bereich des Lebensqualitäts-Index: ' + '; '.join(t for _, _, t in BEREICHE[sp])
            extra = 'Kennzahlen: ' + '; '.join(t for _, _, t in BEREICHE[sp]) + '. '
        ebenen.append({'id': i, 'schluessel': '', 'name': name, 'text': text, 'trend': False, 'gruppe': 'Lebensqualität', 'jahr': 2026, 'wort': '', 'aq': False,
                       'art': 'wert', 'einheit': 'Punkte von 100', 'dez': 0, 'bund': mittel(sp), 'kuerzel': 'Setzung dieser Seite',
                       'lizenz': 'aus den Quellen der Kennzahlen (dl-de/by-2-0, CC BY 4.0, ODbL)',
                       'hinweis': grund + extra + 'Bundesweit steht der nach Einwohnern gewichtete Mittelwert der Kreise.'})
    meta = json.loads((daten / 'ebenen.json').read_text(encoding='utf-8'))
    meta['ebenen'] = [e for e in meta['ebenen'] if e['id'] not in LQ_IDS.values()] + ebenen
    (daten / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (daten / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Kartenebenen Lebensqualität:', len(ebenen))


if __name__ == '__main__':
    main()
