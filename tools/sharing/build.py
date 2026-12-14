#!/usr/bin/env python3
"""Leihrad-Systeme von nextbike in Deutschland für v1/sharing: je System Name, Kennung, Lizenz und Ausdehnung.

Quelle: nextbike GmbH, GBFS 2.3 unter https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_<domain>/gbfs.json;
Liste der Systeme aus https://maps.nextbike.net/maps/nextbike-live.json?list_cities=1 (höchstens 1 Abruf je Sekunde).
Übernommen werden nur Systeme, deren system_information die Lizenz CC0-1.0 nennt und die Stationen in Deutschland haben;
Firmen-, Test- und Roaming-Systeme bleiben weg (AUS). Die Stationen und freien Räder liest die Schnittstelle laufend.
Ausgabe: public/data/sharing/systeme.json. Aufruf: python3 tools/sharing/build.py (monatlich genügt).
"""
import json, pathlib, sys, time, urllib.request
from datetime import date

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'sharing' / 'systeme.json'
GBFS = 'https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_{d}/'
AUS = {'bd', 'et', 'xt', 'rr', 'ds', 'wp', 'ed'}  # Firmenkunden, Testsystem, Roaming


def hole(url):
    time.sleep(1.1)
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=60) as r:
        return json.load(r)


def main():
    liste = hole('https://maps.nextbike.net/maps/nextbike-live.json?list_cities=1')
    systeme = []
    for c in liste['countries']:
        d = c.get('domain')
        if c.get('country') != 'DE' or not d or d in AUS:
            continue
        try:
            si = hole(GBFS.format(d=d) + 'de/system_information.json')['data']
            st = hole(GBFS.format(d=d) + 'de/station_information.json')['data']['stations']
        except Exception as e:  # noqa: BLE001
            print('übersprungen', d, e, file=sys.stderr)
            continue
        if si.get('license_id') != 'CC0-1.0':
            print('andere Lizenz', d, si.get('license_id'), si.get('license_url'), file=sys.stderr)
            continue
        pt = [(s['lon'], s['lat']) for s in st if 47 < s.get('lat', 0) < 55.2 and 5.5 < s.get('lon', 0) < 15.5]
        if not pt:
            continue
        b = [round(min(p[0] for p in pt), 4), round(min(p[1] for p in pt), 4), round(max(p[0] for p in pt), 4), round(max(p[1] for p in pt), 4)]
        systeme.append({'id': 'nextbike_' + d, 'name': si.get('name') or c.get('name'), 'stationen': len(pt), 'bbox': b, 'url': si.get('url'), 'lizenz': 'CC0-1.0'})
    systeme.sort(key=lambda s: s['id'])
    ZIEL.parent.mkdir(parents=True, exist_ok=True)
    ZIEL.write_text(json.dumps({'stand': date.today().isoformat(), 'quelle': 'nextbike GmbH, GBFS 2.3 (gbfs.nextbike.net)', 'lizenz': 'CC0-1.0', 'systeme': systeme}, ensure_ascii=False, separators=(',', ':')))
    print(len(systeme), 'Systeme,', sum(s['stationen'] for s in systeme), 'Stationen')


if __name__ == '__main__':
    main()
