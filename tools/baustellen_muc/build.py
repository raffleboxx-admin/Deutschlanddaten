#!/usr/bin/env python3
"""Baustellen der Landeshauptstadt München als eine JSON-Datei für /api/live/baustellen.

Quelle: Landeshauptstadt München, Mobilitätsreferat, Datensatz „Baustellen - Temporäre Einschränkungen beim Gehen, Fahren und
Parken (Opendata)“, WFS des Geoportals München, dl-de/by-2-0. Der Dienst liefert rund 5.000 Flächen mit 5 MB; deshalb dieser
Abzug statt einer Abfrage bei jedem Aufruf. Übernommen werden nur Einträge der Art „Baumaßnahme“; „Vorübergehendes Haltverbot“
(Umzüge, Veranstaltungen und Ähnliches) bleibt weg. Kontaktangaben werden nicht übernommen.

Aufruf: python3 tools/baustellen_muc/build.py [Datei.json]   -> public/data/baustellen_muc.json   (nur Standardbibliothek)
"""
import datetime, json, pathlib, re, sys, urllib.request

URL = ('https://geoportal.muenchen.de/geoserver/mor_wfs/ows?service=WFS&version=1.1.0&request=GetFeature'
       '&typeName=mor_wfs:baustellen_opendata&outputFormat=application/json&srsName=EPSG:4326')
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'baustellen_muc.json'


def kurz(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return (s[:n - 1] + '…' if len(s) > n else s) or None


def tag(s):
    m = re.match(r'(\d\d)\.(\d\d)\.(\d{4})', s or '')
    return '%s-%s-%s' % (m.group(3), m.group(2), m.group(1)) if m else None


def mitte(g):
    """Schwerpunkt der Eckpunkte des größten äußeren Rings (genügt für einen Kartenpunkt)."""
    ringe = [g['coordinates'][0]] if g['type'] == 'Polygon' else [p[0] for p in g['coordinates']] if g['type'] == 'MultiPolygon' else []
    if not ringe:
        return None
    r = max(ringe, key=len)
    r = r[:-1] if len(r) > 1 and r[0] == r[-1] else r
    return [sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)]


def trenne(t):
    """Der Dienst hängt Listenteile teils ohne Trenner aneinander („GehwegFahrbahn“, „Halbseitige SperreGehweg gesperrt“)."""
    return re.sub(r'\s*,\s*', ', ', re.sub(r'([a-zäöüß])([A-ZÄÖÜ])', r'\1, \2', t or ''))


def sperrung(t):
    t = (t or '').lower()
    return 'Vollsperrung' if 'vollsperr' in t else 'halbseitige Sperrung' if 'halbseitig' in t else None


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-build'}), timeout=300).read()
    d = json.loads(roh.decode('utf-8'))
    aus, heute, alle = [], datetime.date.today().isoformat(), 0
    for f in d['features']:
        p, g = f.get('properties') or {}, f.get('geometry')
        if p.get('art') != 'Baumaßnahme' or not g:
            continue
        alle += 1
        c = mitte(g)
        if not c:
            continue
        assert 11.3 < c[0] < 11.8 and 48.0 < c[1] < 48.3, c  # muss in München liegen
        von, bis = tag(p.get('beginn_datum_kombiniert')), tag(p.get('ende_datum_kombiniert'))
        if bis and bis < heute:
            continue
        bereiche = trenne(p.get('betroffene_bereiche'))
        teile = [p.get('beschreibung'), 'Betroffen: ' + bereiche if bereiche else None, trenne(p.get('beeintraechtigung'))]
        aus.append({'titel': kurz(p.get('strasse_hausnr'), 160), 'art': 'Baustelle', 'sperrung': sperrung(p.get('beeintraechtigung')), 'von': von, 'bis': bis,
                    'text': kurz('. '.join(x.strip().rstrip('.') for x in teile if x and x.strip()), 600), 'traeger': None,
                    'punkt': [round(c[0], 5), round(c[1], 5)], 'linie': None})
    assert len(aus) > 300, len(aus)
    meta = {'stand': heute, 'abruf': heute, 'quelle': 'Landeshauptstadt München, Mobilitätsreferat (Baustellen, Opendata)', 'lizenz': 'dl-de/by-2-0', 'url': URL, 'in_quelle': alle}
    ZIEL.write_text(json.dumps({'meta': meta, 'baustellen': aus}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(aus), 'Baustellen aus', alle, 'Baumaßnahmen ·', ZIEL.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
