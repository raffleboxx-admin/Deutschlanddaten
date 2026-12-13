#!/usr/bin/env python3
"""Amtliche Schulverzeichnisse als Blöcke für v1/schulen (Block in_der_naehe.amtlich).

Quellen (je Land eine, geprüft am 13. Dezember 2026):
- Nordrhein-Westfalen: Ministerium für Schule und Bildung, Open Data „Schuldaten“
  (apps.schulministerium.nrw.de/BiPo/OpenData/Schuldaten/schuldaten.csv, Schlüssellisten daneben), dl-de/by-2-0.
- Berlin: Senatsverwaltung für Bildung, WFS gdi.berlin.de/services/wfs/schulen (Ebene schulen:schulen), dl-de/zero-2-0.

Übernommen werden Name, Schulform, Träger (öffentlich/privat), Anschrift und Internetseite; Telefon, Fax und E-Mail nicht.
NRW: nur Schulen im Betrieb (Schulbetriebsschlüssel 0 bis 3), ohne Schulaufsicht, Zentren für schulpraktische Lehrerausbildung und Seminare.

Schreibt public/data/schulen_amtlich/meta.json und t/{ix}_{iy}.json (Kante 0,1°), am Ende gebündelt.
Aufruf: python3 tools/schulen/amtlich.py [Ordner mit schuldaten.csv, key_schulformschluessel.csv, berlin.json]
Ohne Ordner werden die Dateien geladen.
"""
import csv, datetime, io, json, math, os, pathlib, shutil, sys, urllib.request

from pyproj import Transformer

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'schulen_amtlich'
NRW = 'https://apps.schulministerium.nrw.de/BiPo/OpenData/Schuldaten/'
BERLIN = 'https://gdi.berlin.de/services/wfs/schulen?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=schulen:schulen&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326'
X0, Y0, KANTE = 5.0, 47.0, 0.1
OHNE_SCHULFORM = {'0A', '50', '51', '52', '53', '56', '58'}
IM_BETRIEB = {'0', '1', '2', '3'}


def hole(ordner, name, url):
    if ordner:
        return (pathlib.Path(ordner) / name).read_bytes()
    req = urllib.request.Request(url, headers={'user-agent': 'opendata-client'})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read()


def csv_lesen(roh):
    text = roh.decode('utf-8-sig')
    if text.startswith('sep='):
        text = text.split('\n', 1)[1]
    return list(csv.DictReader(io.StringIO(text), delimiter=';'))


def nrw(ordner):
    formen = {r['Schluessel']: r['Schulform'] for r in csv_lesen(hole(ordner, 'key_schulformschluessel.csv', NRW + 'key_schulformschluessel.csv'))}
    zeilen = csv_lesen(hole(ordner, 'schuldaten.csv', NRW + 'schuldaten.csv'))
    if len(zeilen) < 4000:
        raise SystemExit('NRW: zu wenige Schulen: %d' % len(zeilen))
    tf = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True)
    aus = []
    for z in zeilen:
        if z['Schulbetriebsschluessel'] not in IM_BETRIEB or z['Schulform'] in OHNE_SCHULFORM:
            continue
        if z.get('EPSG') != 'EPSG:25832' or not z['UTMRechtswert'] or not z['UTMHochwert']:
            continue
        lon, lat = tf.transform(float(z['UTMRechtswert']), float(z['UTMHochwert']))
        name = ' '.join(x.strip() for x in (z['Schulbezeichnung_1'], z['Schulbezeichnung_2'], z['Schulbezeichnung_3']) if x.strip())
        aus.append([round(lon, 5), round(lat, 5), name, formen.get(z['Schulform'], None), 'öffentlich' if z['Rechtsform'] == '1' else 'privat' if z['Rechtsform'] == '2' else None,
                    ', '.join(x for x in (z['Strasse'].strip(), (z['PLZ'].strip() + ' ' + z['Ort'].strip()).strip()) if x), z['Homepage'].strip() or None, '05'])
    return aus


def berlin(ordner):
    d = json.loads(hole(ordner, 'berlin.json', BERLIN))
    if len(d['features']) < 500:
        raise SystemExit('Berlin: zu wenige Schulen: %d' % len(d['features']))
    aus = []
    for f in d['features']:
        p, (lon, lat) = f['properties'], f['geometry']['coordinates'][:2]
        if not (12.8 < lon < 14 and 52.2 < lat < 52.8):
            raise SystemExit('Berlin: Koordinaten nicht in WGS84')
        traeger = {'oeffentlich': 'öffentlich', 'privat': 'privat'}.get(p.get('traeger'))
        art = p.get('schulart') or p.get('schultyp')  # schultyp nennt bei freien Trägern nur „Privatschule“
        adr = ', '.join(x for x in (' '.join(y for y in (p.get('strasse') or '', p.get('hausnr') or '') if y).strip(), ((p.get('plz') or '') + ' Berlin').strip()) if x)
        aus.append([round(lon, 5), round(lat, 5), p['schulname'].strip(), art, traeger, adr, (p.get('internet') or '').strip() or None, '11'])
    return aus


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else None
    schulen = nrw(ordner) + berlin(ordner)
    bloecke = {}
    for s in schulen:
        k = '%d_%d' % (math.floor((s[0] - X0) / KANTE), math.floor((s[1] - Y0) / KANTE))
        bloecke.setdefault(k, []).append(s)
    if (ZIEL / 't').exists():
        shutil.rmtree(ZIEL / 't')
    (ZIEL / 't').mkdir(parents=True)
    for k, liste in bloecke.items():
        (ZIEL / 't' / (k + '.json')).write_text(json.dumps(liste, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    heute = datetime.date.today().isoformat()
    meta = {'stand': heute, 'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'bloecke': sorted(bloecke),
            'felder': ['lon', 'lat', 'name', 'schulform', 'traeger', 'anschrift', 'internet', 'land'],
            'laender': {
                '05': {'land': 'Nordrhein-Westfalen', 'quelle': 'Ministerium für Schule und Bildung des Landes Nordrhein-Westfalen, Open Data Schuldaten', 'quelle_url': 'https://www.schulministerium.nrw/open-data', 'lizenz': 'dl-de/by-2-0', 'abruf': heute,
                       'anzahl': sum(1 for s in schulen if s[7] == '05')},
                '11': {'land': 'Berlin', 'quelle': 'Senatsverwaltung für Bildung, Jugend und Familie Berlin, Schulverzeichnis (Geoportal Berlin, WFS Schulen)', 'quelle_url': 'https://gdi.berlin.de/services/wfs/schulen?SERVICE=WFS&REQUEST=GetCapabilities', 'lizenz': 'dl-de/zero-2-0', 'abruf': heute,
                       'anzahl': sum(1 for s in schulen if s[7] == '11')}}}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(schulen), 'Schulen,', len(bloecke), 'Blöcke;', {k: v['anzahl'] for k, v in meta['laender'].items()})
    sys.path.insert(0, str(WURZEL / 'tools'))
    from gemeinsam.buendel import buendeln
    buendeln(nur=['/data/schulen_amtlich/t/'])


if __name__ == '__main__':
    main()
