#!/usr/bin/env python3
"""Vorhaben des Bundesverkehrswegeplans 2030 (Straße und Schiene) als eine GeoJSON-Datei.

Quelle: WFS des Bundesministeriums für Verkehr, map.bvwp-projekte.de (PRINS), CC BY 4.0.
Aufruf: python3 tools/vorhaben/build.py   -> public/data/vorhaben.json und vorhaben_schiene.json (nur Schiene; ohne Abruf neu schreiben: --nur-schiene)
"""
import json, datetime, urllib.request, pathlib

WFS = ('https://map.bvwp-projekte.de/ows?service=WFS&version=2.0.0&request=GetFeature'
       '&typeNames=bvwp:%s&outputFormat=application/json')
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'vorhaben.json'


def lade(ebene):
    with urllib.request.urlopen(WFS % ebene, timeout=120) as r:
        return json.load(r)['features']


def linien(geom):
    out = []
    for teil in geom['coordinates']:
        pts = []
        for c in teil:
            p = [round(c[0], 5), round(c[1], 5)]
            if not pts or pts[-1] != p:
                pts.append(p)
        if len(pts) > 1:
            out.append(pts)
    return out


def main():
    feats, ohne = [], 0
    for f in lade('netz_strasse_line'):
        p = f['properties']
        if not f['geometry']:
            ohne += 1
            continue
        feats.append({'type': 'Feature', 'geometry': {'type': 'MultiLineString', 'coordinates': linien(f['geometry'])},
                      'properties': {'art': 'strasse', 'nr': p['projnr'], 'strasse': p['strnr_1_ku'], 'von': p['name_von'],
                                     'nach': p['name_nach'], 'dr': p['dringlichk'], 'ziel': p['bauziel'],
                                     'land': p['bundesland'], 'dossier': p['dossier']}})
    for f in lade('netz_schiene_line'):
        p = f['properties']
        if not f['geometry']:
            ohne += 1
            continue
        feats.append({'type': 'Feature', 'geometry': {'type': 'MultiLineString', 'coordinates': linien(f['geometry'])},
                      'properties': {'art': 'schiene', 'nr': p['project_number'], 'titel': p['title'],
                                     'dr': p['dringlichkeit'], 'land': p['state'], 'dossier': p['dossier']}})
    for f in feats:
        f['properties'] = {k: v for k, v in f['properties'].items() if v is not None}
    out = {
        'type': 'FeatureCollection',
        'meta': {
            'quelle': 'Bundesministerium für Verkehr, Projektinformationssystem PRINS zum Bundesverkehrswegeplan 2030 (WFS map.bvwp-projekte.de)',
            'lizenz': 'CC BY 4.0',
            'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/deed.de',
            'stand': 'Planungsstand des Bundesverkehrswegeplans 2030: Kabinettsbeschluss vom 3. August 2016 und Ausbaugesetze vom 2. Dezember 2016 (Angabe auf bvwp-projekte.de)',
            'abruf': datetime.date.today().isoformat(),
            'hinweis': 'Die Linien zeigen eine sehr frühe Planungsphase; die Trassierung kann sich in späteren Verfahren geändert haben. '
                       'Der Dienst enthält keine Angabe, ob ein Vorhaben inzwischen im Bau oder fertig ist.',
            'anzahl': {'strasse': sum(1 for f in feats if f['properties']['art'] == 'strasse'),
                       'schiene': sum(1 for f in feats if f['properties']['art'] == 'schiene'), 'ohne_geometrie': ohne},
        },
        'features': feats,
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    schiene(out)


def schiene(out):
    """Nur die Schienenvorhaben für die Kartenebene „Geplante Bahnstrecken“ (lädt beim Start, deshalb klein)."""
    s = {'type': 'FeatureCollection', 'meta': out['meta'], 'features': [f for f in out['features'] if f['properties'].get('art') == 'schiene']}
    (ZIEL.parent / 'vorhaben_schiene.json').write_text(json.dumps(s, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(ZIEL, ZIEL.stat().st_size, out['meta']['anzahl'])


if __name__ == '__main__':
    import sys
    if '--nur-schiene' in sys.argv:
        schiene(json.loads(ZIEL.read_text(encoding='utf-8')))
    else:
        main()
