#!/usr/bin/env python3
"""Kommunale Wärmeplanung Wuppertal: Eignungsgebiete für Wärmenetze und Gebiet für dezentrale Versorgung.

Quelle: Stadt Wuppertal, Offene Daten (daten.wuppertal.de), CC BY 4.0 laut ATOM-Feed des Landes NRW
(gis-rest.nrw.de, Kennungen be17f1ec-… und 6cfeda4d-…). Schreibt public/data/waerme/wuppertal.json
mit auf fünf Nachkommastellen (rund 1 m) gerundeten Koordinaten.

Aufruf: python3 tools/waerme/wuppertal.py [Ordner mit den beiden heruntergeladenen JSON-Dateien]
Ohne Ordner werden die Dateien geladen.
"""
import json, os, sys, urllib.request, datetime

BASIS = 'https://daten.wuppertal.de/Infrastruktur_Bauen_Wohnen/Kommunale-Waermeplanung-{}_EPSG4326_JSON.json'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'waerme', 'wuppertal.json')


def lade(ordner, name):
    if ordner:
        with open(os.path.join(ordner, name + '.json'), encoding='utf-8') as f:
            return json.load(f)
    req = urllib.request.Request(BASIS.format(name), headers={'user-agent': 'opendata-client'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def runde(geo):
    r = lambda c: [round(c[0], 5), round(c[1], 5)]
    if geo['type'] == 'Polygon':
        return [[[r(c) for c in ring] for ring in geo['coordinates']]]
    if geo['type'] == 'MultiPolygon':
        return [[[r(c) for c in ring] for ring in p] for p in geo['coordinates']]
    raise SystemExit('unerwartete Geometrie ' + geo['type'])


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else None
    netz, dez = lade(ordner, 'Waermenetz'), lade(ordner, 'dezentrale-Waermeversorgung')
    netze = []
    for f in netz['features']:
        p = f['properties']
        netze.append({'name': p['Name'], 'kategorie': p['Kategorie'], 'zieljahr': p['Zieljahr'], 'gebaeude': p.get('Gebaeude'),
                      'waermebedarf_gwh': p.get('WaerBedarf'), 'waermeliniendichte_kwh_m': p.get('WaerLiDi'), 'steckbrief': p.get('URL_PDF'),
                      'polygone': runde(f['geometry'])})
    if len(netze) < 5:
        raise SystemExit('zu wenige Eignungsgebiete: %d' % len(netze))
    dezentral = [q for f in dez['features'] for q in runde(f['geometry'])]
    aus = {'stand': datetime.date.today().isoformat(), 'quelle': 'Stadt Wuppertal, Kommunale Wärmeplanung (Offene Daten)', 'lizenz': 'CC BY 4.0',
           'netze': sorted(netze, key=lambda n: n['name']), 'dezentral': dezentral,
           'dezentral_text': dez['features'][0]['properties'].get('Infotext')}
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, 'w', encoding='utf-8') as f:
        json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
    print(len(netze), 'Eignungsgebiete,', len(dezentral), 'Teilflächen dezentral,', os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
    main()
