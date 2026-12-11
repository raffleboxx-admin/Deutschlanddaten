#!/usr/bin/env python3
"""Baustellen der Stadt Ingolstadt als eine JSON-Datei für /api/live/baustellen.

Quelle: Stadt Ingolstadt, Datensatz „Baustellen Stadt Ingolstadt“ (Baustellen der nächsten 14 Tage, täglich neu), CC BY 4.0.
Die Datei liegt in ETRS89/UTM 32N vor; umgerechnet wird hier, damit die Schnittstelle nichts rechnen muss. Übernommen werden
nur Vorgänge „Baustellen“ (nicht „Sondernutzung allgemein“). E-Mail-Adressen der Auftraggeber werden nicht übernommen.

Aufruf: python3 tools/baustellen_in/build.py [Datei.geojson]   -> public/data/baustellen_in.json   (nur Standardbibliothek)
"""
import datetime, json, math, pathlib, re, sys, urllib.request

URL = 'https://www.ingolstadt.de/openbydata/VMS/Baustellen_14_Tage_Ingolstadt.geojson'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'baustellen_in.json'


def utm32(e, n):
    """ETRS89 / UTM Zone 32N nach Länge, Breite (Grad); Reihenentwicklung nach Krüger wie in tools/sperrungen_sn/build.py."""
    a, f, k0, lon0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(9)
    n3 = f / (2 - f)
    A = a / (1 + n3) * (1 + n3 ** 2 / 4 + n3 ** 4 / 64)
    b1, b2, b3 = n3 / 2 - 2 * n3 ** 2 / 3 + 37 * n3 ** 3 / 96, n3 ** 2 / 48 + n3 ** 3 / 15, 17 * n3 ** 3 / 480
    d1, d2, d3 = 2 * n3 - 2 * n3 ** 2 / 3 - 2 * n3 ** 3, 7 * n3 ** 2 / 3 - 8 * n3 ** 3 / 5, 56 * n3 ** 3 / 15
    xi, eta = n / (k0 * A), (e - 500000) / (k0 * A)
    xi2 = xi - sum(b * math.sin(2 * j * xi) * math.cosh(2 * j * eta) for j, b in ((1, b1), (2, b2), (3, b3)))
    eta2 = eta - sum(b * math.cos(2 * j * xi) * math.sinh(2 * j * eta) for j, b in ((1, b1), (2, b2), (3, b3)))
    chi = math.asin(math.sin(xi2) / math.cosh(eta2))
    lat = chi + sum(d * math.sin(2 * j * chi) for j, d in ((1, d1), (2, d2), (3, d3)))
    lon = lon0 + math.atan2(math.sinh(eta2), math.cos(xi2))
    return round(math.degrees(lon), 5), round(math.degrees(lat), 5)


def kurz(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return (s[:n - 1] + '…' if len(s) > n else s) or None


def tag(s):
    m = re.match(r'(\d\d)\.(\d\d)\.(\d{4})', s or '')
    return '%s-%s-%s' % (m.group(3), m.group(2), m.group(1)) if m else None


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-build'}), timeout=120).read()
    d = json.loads(roh.decode('utf-8'))
    assert '25832' in json.dumps(d.get('crs')), d.get('crs')
    aus, heute, alle = [], datetime.date.today().isoformat(), 0
    for f in d['features']:
        p, g = f.get('properties') or {}, f.get('geometry')
        if p.get('VORGNAME') != 'Baustellen' or not g or g.get('type') != 'Point':
            continue
        alle += 1
        c = utm32(*g['coordinates'][:2])
        assert 11.2 < c[0] < 11.6 and 48.6 < c[1] < 48.9, c  # muss in Ingolstadt liegen
        von, bis = tag(p.get('BEGINN')), tag(p.get('ENDE'))
        if bis and bis < heute:
            continue
        hnr = ' '.join(x for x in (p.get('SBOD_HNR_1'), p.get('SBOD_HNR_2')) if x)
        quer = ' bis '.join(x for x in (p.get('SBOD_QSTR_1'), p.get('SBOD_QSTR_2')) if x)
        titel = (p.get('STRASSE') or '') + (' ' + hnr if hnr else '') + (', ' + ('zwischen ' if ' bis ' in quer else 'an ') + quer.replace(' bis ', ' und ') if quer else '')
        vb = (p.get('ART_VB') or '').lower()
        sperr = 'Vollsperrung' if 'gesamtsperrung' in vb or 'vollsperrung' in vb else 'halbseitige Sperrung' if 'halbseitig' in vb else None
        teile = [re.sub(r'\s*\n\s*', ', ', p.get('ART_ARB') or ''), (p.get('ART_VB') or '').strip().rstrip(';').replace(';', ',')]
        aus.append({'titel': kurz(titel, 160), 'art': 'Baustelle', 'sperrung': sperr, 'von': von, 'bis': bis,
                    'text': kurz('. '.join(x.strip().rstrip('.') for x in teile if x and x.strip()), 600), 'traeger': None,
                    'punkt': list(c), 'linie': None})
    assert len(aus) > 10, len(aus)
    meta = {'stand': heute, 'abruf': heute, 'quelle': 'Stadt Ingolstadt (Baustellen der nächsten 14 Tage)', 'lizenz': 'CC BY 4.0', 'url': URL, 'in_quelle': alle}
    ZIEL.write_text(json.dumps({'meta': meta, 'baustellen': aus}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(aus), 'Baustellen aus', alle, 'Vorgängen ·', ZIEL.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
