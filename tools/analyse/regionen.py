#!/usr/bin/env python3
"""Regionalanalyse: führt die Kreiswerte des Projekts zusammen und rechnet Energieanlagen und Ladepunkte auf die Kreise um.

Liest nur Dateien aus public/data (keine Abrufe). Schreibt docs/analyse/regionen.csv (eine Zeile je Kreis).
Die Zahlen und Tabellen in docs/analyse/regionen.md stammen aus diesem Lauf (Ausgabe auf stdout).

Aufruf: python3 tools/analyse/regionen.py
"""
import csv, json, math, pathlib, statistics as st, sys

from shapely.geometry import Point, shape
from shapely.strtree import STRtree

WURZEL = pathlib.Path(__file__).resolve().parents[2]
DATEN = WURZEL / 'public' / 'data'
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import lesen  # noqa: E402

LAND = {'01': 'SH', '02': 'HH', '03': 'NI', '04': 'HB', '05': 'NW', '06': 'HE', '07': 'RP', '08': 'BW', '09': 'BY', '10': 'SL',
        '11': 'BE', '12': 'BB', '13': 'MV', '14': 'SN', '15': 'ST', '16': 'TH'}


def j(p):
    return json.loads((DATEN / p).read_text(encoding='utf-8'))


def bloecke(ordner):
    """Alle Blockdateien eines gebündelten oder losen Ordners als (Name, Inhalt)."""
    d = DATEN / ordner
    for p in sorted(d.glob('pack-*.bin')):
        for name, inhalt in lesen(p).items():
            yield name, inhalt
    for p in sorted(d.glob('*_*.json')):
        yield p.name, p.read_bytes()


def main():
    kreise = {k['ags']: k for k in j('kreise.json')}
    geo = j('kreise_geo.json')['features']
    flaechen = [shape(f['geometry']) for f in geo]
    agss = [f['properties']['ags'] for f in geo]
    baum = STRtree(flaechen)

    def kreis_von(lon, lat):
        pt = Point(lon, lat)
        for i in baum.query(pt):
            if flaechen[i].contains(pt):
                return agss[i]
        return None

    # Einwohner und Fläche aus den Gemeindedateien (Stand 31.12.2025)
    ew, km2 = {}, {}
    for name, inhalt in bloecke('gemeinden'):
        g = json.loads(inhalt)
        for x in g['gemeinden']:
            w = x['werte']
            ew[g['kreis']] = ew.get(g['kreis'], 0) + (w.get('einwohner') or 0)
            km2[g['kreis']] = km2.get(g['kreis'], 0) + (w.get('flaeche') or 0)

    # Energieanlagen ab 100 kW (Marktstammdatenregister)
    em = j('energie/meta.json')
    tr = em['traeger']
    energie = {}
    ohne = 0
    for name, inhalt in bloecke('energie/t'):
        ix, iy = (int(v) for v in name.split('.')[0].split('_'))
        bx, by = em['x0'] + ix * em['kante_grad'], em['y0'] + iy * em['kante_grad']
        for a in json.loads(inhalt):
            k = kreis_von(bx + a[0] / 1e5, by + a[1] / 1e5)
            if not k:
                ohne += 1
                continue
            e = energie.setdefault(k, {})
            schl = '%s_%s' % (tr[a[3]], 'plan' if a[5] else 'betrieb')
            e[schl] = e.get(schl, 0) + a[4]
            if tr[a[3]] == 'Solar' and a[7] == 2:
                e['Freiflaeche_' + ('plan' if a[5] else 'betrieb')] = e.get('Freiflaeche_' + ('plan' if a[5] else 'betrieb'), 0) + a[4]

    # Ladepunkte (Ladesäulenregister)
    lm = j('laden/meta.json')
    laden, schnell = {}, {}
    for name, inhalt in bloecke('laden/b'):
        ix, iy = (int(v) for v in name.split('.')[0].split('_'))
        bx, by = lm['x0'] + ix * lm['kante_grad'], lm['y0'] + iy * lm['kante_grad']
        for a in json.loads(inhalt):
            k = kreis_von(bx + a[0] / 1e5, by + a[1] / 1e5)
            if k:
                laden[k] = laden.get(k, 0) + a[2]
                if a[4]:
                    schnell[k] = schnell.get(k, 0) + a[2]

    wi = j('wirtschaft.json')['kreise']
    bg = j('baugenehmigungen.json')
    bgj = bg['jahre']

    zeilen = []
    for a, k in sorted(kreise.items()):
        v, w, e, e_ew = k['v'], wi.get(a, {}), energie.get(a, {}), ew.get(a) or k['pop']
        r = lambda x, n=1: None if x is None else round(x, n)  # noqa: E731
        reihe = bg['kreise'].get(a)
        wohn = sum(x[1] for x in reihe[-3:]) / 3 if reihe and all(x for x in reihe[-3:]) else None
        z = {
            'ags': a, 'name': k['name'], 'art': k['bez'], 'land': LAND[a[:2]],
            'einwohner': e_ew, 'km2': r(km2.get(a), 0), 'ew_je_km2': r(e_ew / km2[a], 0) if km2.get(a) else None,
            'einkommen_eur': v['einkommen'][0], 'arbeitslos_pct': v['arbeitslos'][0], 'insolvenzen_je_1000': v['insolvenzen'][0],
            'pendlersaldo_je_1000': r((w['beschaeftigte_arbeitsort'] - w['beschaeftigte_wohnort']) / e_ew * 1000, 0) if w.get('beschaeftigte_arbeitsort') and w.get('beschaeftigte_wohnort') else None,
            'miete_eur_m2': v['miete'][0], 'leerstand_pct': v['leerstand'][0], 'alter': v['alter'][0],
            'straftaten_je_100k': r(v['gesamt'][0] / k['pop'] * 1e5, 0), 'unfaelle_personen_je_100k': r(v['unfall'][0] / k['pop'] * 1e5, 0),
            'fossil_pct': r(v['fossil'][0], 1), 'fernwaerme_pct': r(v['fernwaerme'][0], 1), 'waermepumpe_pct': r(v['waermepumpe'][0], 1),
            'wohnungen_genehmigt_je_1000_ew_jahr': r(wohn / e_ew * 1000, 2) if wohn else None,
            'ladepunkte_je_1000_ew': r(laden.get(a, 0) / e_ew * 1000, 2), 'schnellladepunkte': schnell.get(a, 0),
            'wind_mw_betrieb': r(e.get('Wind_betrieb', 0) / 1000, 0), 'wind_mw_plan': r(e.get('Wind_plan', 0) / 1000, 0),
            'wind_kw_je_km2': r(e.get('Wind_betrieb', 0) / km2[a], 0) if km2.get(a) else None,
            'solar_mw_betrieb': r(e.get('Solar_betrieb', 0) / 1000, 0), 'solar_mw_plan': r(e.get('Solar_plan', 0) / 1000, 0),
            'freiflaeche_mw_betrieb': r(e.get('Freiflaeche_betrieb', 0) / 1000, 0),
            'speicher_mw_plan': r(e.get('Speicher_plan', 0) / 1000, 0), 'speicher_mw_betrieb': r(e.get('Speicher_betrieb', 0) / 1000, 0),
            'erdgas_mw_betrieb': r(e.get('Erdgas_betrieb', 0) / 1000, 0), 'erdgas_mw_plan': r(e.get('Erdgas_plan', 0) / 1000, 0),
            'biomasse_mw_betrieb': r(e.get('Biomasse_betrieb', 0) / 1000, 0),
        }
        zeilen.append(z)

    ziel = WURZEL / 'docs' / 'analyse'
    ziel.mkdir(parents=True, exist_ok=True)
    with open(ziel / 'regionen.csv', 'w', newline='', encoding='utf-8') as f:
        wr = csv.DictWriter(f, fieldnames=list(zeilen[0]))
        wr.writeheader()
        wr.writerows(zeilen)
    print('Kreise', len(zeilen), '; Energieanlagen außerhalb der vereinfachten Kreisgrenzen', ohne, '; Baugenehmigungen Mittel', bgj[-3], 'bis', bgj[-1])
    json.dump(zeilen, open(ziel / '.regionen.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    main()
