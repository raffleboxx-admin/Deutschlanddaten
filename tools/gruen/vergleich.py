#!/usr/bin/env python3
"""Deutschlandwerte für v1/gruen, nach Einwohnern gewichtet: public/data/gruen/vergleich.json.

Aufruf: python3 tools/gruen/vergleich.py   (nach tools/gruen/build.py; liest die gebündelten Blöcke von
gruen, gitter100, gitter und klima und braucht rund 2 GB Arbeitsspeicher)

- Anteil der Einwohner (Zensus 2022, 100-m-Gitter) mit Grünfläche oder Wald ab 1 ha in höchstens 300 m
  (wie in lib/gruen.js: Abstand Zellmitte minus 50 m, also Zellmitten bis 350 m)
- heiße Tage und Sommertage 1991–2020 (DWD, 1-km-Raster), gewichtet mit den Einwohnern der 1-km-Zelle
"""
import datetime, json, math, pathlib, struct, sys

import numpy as np

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import lesen  # noqa: E402

D = WURZEL / 'public' / 'data'


def bloecke(ordner):
    aus = {}
    for p in sorted((D / ordner).glob('pack-*.bin')):
        aus.update(lesen(p))
    for p in (D / ordner).glob('[0-9]*_*.bin'):
        aus[p.name] = p.read_bytes()
    return aus


def main():
    gm = json.loads((D / 'gruen' / 'meta.json').read_text()); R = gm['raster']; B = R['block']
    G = np.zeros((R['zeilen'], R['spalten']), dtype=bool)
    for name, b in bloecke('gruen/b').items():
        bx, by = map(int, name[:-4].split('_'))
        a = np.unpackbits(np.frombuffer(b, dtype=np.uint8), bitorder='little').reshape(2, B, B)
        G[by * B:(by + 1) * B, bx * B:(bx + 1) * B] = (a[0] | a[1]).astype(bool)
    E = np.zeros(G.shape, dtype=np.uint32)
    k = len(json.loads((D / 'gitter100' / 'meta.json').read_text())['felder'])
    for name, b in bloecke('gitter100/b').items():
        bx, by = map(int, name[:-4].split('_'))
        n = len(b) // (2 * (k + 1)); v = np.frombuffer(b, dtype='<u2')
        pos, ew = v[:n].astype(np.int64), v[n:2 * n]
        wert = np.where(ew == 0, 0, (ew & 0x7fff).astype(np.int64) - 1)
        E[by * B + pos // B, bx * B + pos % B] = wert
    # Zellen mit Grün in höchstens 350 m Abstand der Zellmitten
    N = np.zeros(G.shape, dtype=bool)
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            if math.hypot(dx, dy) * 100 > 350:
                continue
            ys, yd = (slice(dy, None), slice(None, -dy or None)) if dy >= 0 else (slice(None, dy), slice(-dy, None))
            xs, xd = (slice(dx, None), slice(None, -dx or None)) if dx >= 0 else (slice(None, dx), slice(-dx, None))
            N[yd, xd] |= G[ys, xs]
    ew_gesamt = int(E.sum()); ew_gruen = int(E[N].sum())

    # 1 km: Einwohner (gitter) und Klima
    gk = json.loads((D / 'gitter' / 'meta.json').read_text()); km = json.loads((D / 'klima' / 'meta.json').read_text())
    n1 = gk['raster']['block'] ** 2; ids = [f['id'] for f in km['felder']]; n2 = km['raster']['block'] ** 2
    E1 = {}
    for name, b in bloecke('gitter/b').items():
        v = np.frombuffer(b, dtype='<u2')[:n1]; E1[name] = np.where(v == 0, 0, (v & 0x7fff).astype(np.int64) - 1)
    summe = {'heisse_tage': [0.0, 0], 'sommertage': [0.0, 0]}
    assert gk['raster']['block'] == km['raster']['block'] and gk['raster']['x0'] == km['raster']['x0']
    for name, b in bloecke('klima/b').items():
        if name not in E1:
            continue
        v = np.frombuffer(b, dtype='<i2')
        for f in summe:
            i = ids.index(f); w = v[i * n2:(i + 1) * n2].astype(np.float64); ok = w != km['leer']
            fa = km['felder'][i]['faktor']
            summe[f][0] += float((w[ok] / fa * E1[name][ok]).sum()); summe[f][1] += int(E1[name][ok].sum())
    aus = {
        'deutschland': {
            'einwohner_mit_gruen_300m_prozent': round(100 * ew_gruen / ew_gesamt, 1),
            'heisse_tage': round(summe['heisse_tage'][0] / summe['heisse_tage'][1], 1),
            'sommertage': round(summe['sommertage'][0] / summe['sommertage'][1], 1),
        },
        'hinweis': 'Nach Einwohnern gewichtet (Zensus 2022): Anteil der Einwohner im 100-m-Gitter mit Grünfläche oder Wald ab 1 ha in 300 m (OpenStreetMap); '
                   'heiße Tage und Sommertage 1991–2020 (DWD) als Mittel über die Einwohner der 1-km-Zellen.',
        'erzeugt': datetime.date.today().isoformat(), 'einwohner_100m': ew_gesamt,
    }
    (D / 'gruen' / 'vergleich.json').write_text(json.dumps(aus, ensure_ascii=False, indent=1), encoding='utf-8')
    print(aus)


if __name__ == '__main__':
    main()
