#!/usr/bin/env python3
"""Vergleichswerte zu den Hebesätzen: Median der Gemeinden und nach Einwohnern gewichtetes Mittel, je Land und für Deutschland.

Liest die gebündelten Kreisdateien unter public/data/gemeinden/ und schreibt das Feld `vergleich` in meta.json. Selbst gerechnet aus den
Gemeindewerten der Regionalstatistik; der amtliche „gewogene Durchschnittshebesatz“ gewichtet mit dem Grundbetrag der Steuer, der hier nicht vorliegt.
Läuft am Ende von tools/gemeinden/build.py mit; einzeln: python3 tools/gemeinden/vergleich.py
"""
import json, pathlib, statistics, sys

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'gemeinden'
FELDER = ['hebesatz_gewerbesteuer', 'hebesatz_grundsteuer_b', 'hebesatz_grundsteuer_a']


def gemeinden():
    sys.path.insert(0, str(WURZEL / 'tools'))
    from gemeinsam.buendel import lesen
    aus = {}
    for p in sorted(ZIEL.glob('pack-*.bin')):
        for name, b in lesen(p).items():
            for g in json.loads(b)['gemeinden']: aus[g['ags']] = g['werte']
    for p in sorted(ZIEL.glob('[0-9]*.json')):  # lose Dateien ersetzen Paketeinträge
        for g in json.loads(p.read_text(encoding='utf-8'))['gemeinden']: aus[g['ags']] = g['werte']
    return aus


def kennwerte(paare):
    """paare: [(Hebesatz, Einwohner oder None)]"""
    w = [h for h, _ in paare]
    if len(w) < 3: return None
    gew = [(h, e) for h, e in paare if e]
    return {'median': round(statistics.median(w)), 'gemeinden': len(w),
            'einwohner_gewichtet': round(sum(h * e for h, e in gew) / sum(e for _, e in gew)) if gew else None}


def main():
    G = gemeinden(); v = {}
    for f in FELDER:
        je = {}
        for ags, w in G.items():
            if w.get(f) is None: continue
            je.setdefault(ags[:2], []).append((w[f], w.get('einwohner')))
        alle = [x for l in je.values() for x in l]
        v[f] = {'deutschland': kennwerte(alle), 'land': {k: kennwerte(l) for k, l in sorted(je.items()) if kennwerte(l)}}
    v['hinweis'] = 'Selbst gerechnet aus den Hebesätzen der Gemeinden: Median (die Hälfte der Gemeinden liegt darunter, die Hälfte darüber) und nach Einwohnern gewichtetes Mittel (so viel gilt für den durchschnittlichen Einwohner). Der amtliche gewogene Durchschnittshebesatz gewichtet mit dem Grundbetrag der Steuer und kann abweichen.'
    m = json.loads((ZIEL / 'meta.json').read_text(encoding='utf-8')); m['vergleich'] = v
    (ZIEL / 'meta.json').write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding='utf-8')
    for f in FELDER: print(f, v[f]['deutschland'], 'NW', v[f]['land'].get('05'))


if __name__ == '__main__':
    main()
