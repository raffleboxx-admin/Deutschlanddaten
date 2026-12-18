"""Fahrraddiebstähle in Berlin je Planungsraum (LOR 2021).

Quelle der Taten: Polizei Berlin, „Fahrraddiebstahl in Berlin“, www.polizei-berlin.eu/Fahrraddiebstahl/Fahrraddiebstahl.csv
(täglich neu, alle angezeigten Taten seit 1. Januar des Vorjahres), Lizenz laut Datenregister Berlin: CC BY ohne Versionsangabe.
Grenzen der Planungsräume: Amt für Statistik Berlin-Brandenburg, WFS gdi.berlin.de/services/wfs/lor_2021 (Ebene a_lor_plr_2021),
CC BY 3.0 DE. Die Grenzen ändern sich selten: nur mit --grenzen neu laden (braucht ogr2ogr), sonst bleibt plr.json.

Schreibt public/data/fahrrad_berlin/plr.json (Grenzen, vereinfacht auf rund 10 m), meta.json (Berlin, Verzeichnis mit Ausdehnung)
und b/<bezirk>.json (Grenzen mit Werten je Planungsraum: die Taten
der letzten 365 Tage nach Anzeigedatum, davon Versuche, Tageszeit des Tatbeginns, Fahrradart, Median der Schadenshöhe;
dazu Werte für ganz Berlin). Aufruf: python3 tools/fahrraddiebstahl/build.py [--grenzen]
"""
import csv, datetime, io, json, os, pathlib, statistics, subprocess, sys, tempfile, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'fahrrad_berlin'
CSV_URL = 'https://www.polizei-berlin.eu/Fahrraddiebstahl/Fahrraddiebstahl.csv'
WFS = 'https://gdi.berlin.de/services/wfs/lor_2021?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=lor_2021:a_lor_plr_2021&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326'
UA = {'user-agent': 'opendata-client'}
ZEITEN = [('nachts', 0, 6), ('morgens', 6, 12), ('nachmittags', 12, 18), ('abends', 18, 24)]


def hole(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def grenzen():
    with tempfile.TemporaryDirectory() as t:
        roh, aus = pathlib.Path(t) / 'plr.json', pathlib.Path(t) / 'plr_v.json'
        roh.write_bytes(hole(WFS))
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-simplify', '0.0001', '-lco', 'COORDINATE_PRECISION=5', '-select', 'plr_id,plr_name,bzr_name,bez,finhalt', str(aus), str(roh)], check=True)
        g = json.loads(aus.read_text())
    fs = [{'type': 'Feature', 'properties': {'id': f['properties']['plr_id'], 'name': f['properties']['plr_name'], 'bezirksregion': f['properties']['bzr_name'], 'bezirk': f['properties']['bez'].split(' - ', 1)[-1], 'flaeche_km2': round(f['properties']['finhalt'] / 1e6, 3)}, 'geometry': f['geometry']} for f in g['features']]
    assert len(fs) > 500, 'zu wenige Planungsräume'
    (ZIEL / 'plr.json').write_text(json.dumps({'type': 'FeatureCollection', 'quelle': 'Amt für Statistik Berlin-Brandenburg, LOR-Planungsräume 2021', 'lizenz': 'CC BY 3.0 DE', 'features': fs}, ensure_ascii=False, separators=(',', ':')))
    print(len(fs), 'Planungsräume')


def datum(s):
    return datetime.date(int(s[6:10]), int(s[3:5]), int(s[:2]))


def stats():
    text = hole(CSV_URL).decode('latin-1')
    zeilen = list(csv.DictReader(io.StringIO(text)))
    assert zeilen and 'LOR' in zeilen[0], 'Spalten unerwartet'
    bis = max(datum(z['ANGELEGT_AM']) for z in zeilen)
    ab = bis - datetime.timedelta(days=364)
    plr = {f['properties']['id']: f['properties'] for f in json.loads((ZIEL / 'plr.json').read_text())['features']}
    je, alle_schaden, n_alle, ohne = {}, [], 0, 0
    for z in zeilen:
        if datum(z['ANGELEGT_AM']) < ab:
            continue
        lor = z['LOR'].strip().zfill(8)
        if lor not in plr:
            ohne += 1; continue
        e = je.setdefault(lor, {'faelle': 0, 'versuche': 0, 'zeit': {k: 0 for k, _, _ in ZEITEN}, 'art': {}, 'schaden': []})
        e['faelle'] += 1; n_alle += 1
        if z['VERSUCH'].strip().lower() == 'ja':
            e['versuche'] += 1
        try:
            h = int(z['TATZEIT_ANFANG_STUNDE'])
            e['zeit'][next(k for k, a, b in ZEITEN if a <= h < b)] += 1
        except (ValueError, StopIteration):
            pass
        a = z['ART_DES_FAHRRADS'].strip() or 'ohne Angabe'
        e['art'][a] = e['art'].get(a, 0) + 1
        try:
            s = int(z['SCHADENSHOEHE'])
            if s > 0:
                e['schaden'].append(s); alle_schaden.append(s)
        except ValueError:
            pass
    aus = {}
    for k, e in je.items():
        aus[k] = {'faelle': e['faelle'], 'versuche': e['versuche'], 'je_km2': round(e['faelle'] / plr[k]['flaeche_km2'], 1) if plr[k]['flaeche_km2'] else None, 'tageszeit': e['zeit'],
                  'arten': dict(sorted(e['art'].items(), key=lambda x: -x[1])[:3]), 'schaden_median_eur': int(statistics.median(e['schaden'])) if e['schaden'] else None}
    werte = sorted([aus.get(k, {}).get('faelle', 0) for k in plr])
    flaeche = sum(p['flaeche_km2'] for p in plr.values())
    meta = {'stand': bis.isoformat(), 'zeitraum': [ab.isoformat(), bis.isoformat()], 'faelle': n_alle, 'ohne_planungsraum': ohne, 'planungsraeume': len(plr),
            'mittel_je_planungsraum': round(n_alle / len(plr), 1), 'median_je_planungsraum': werte[len(werte) // 2], 'je_km2': round(n_alle / flaeche, 1),
            'schaden_median_eur': int(statistics.median(alle_schaden)) if alle_schaden else None,
            'quelle': 'Polizei Berlin, Fahrraddiebstahl in Berlin (angezeigte Taten)', 'lizenz': 'CC BY (ohne Versionsangabe)'}
    # Für die Schnittstelle (10 ms Rechenzeit je Anfrage): kleines Verzeichnis mit Ausdehnung je Planungsraum und je Bezirk eine Datei
    # mit Grenzen und Werten, damit je Abfrage nur ein Bruchteil gelesen wird
    g = json.loads((ZIEL / 'plr.json').read_text())
    def box(geo):
        xs, ys = [], []
        for poly in ([geo['coordinates']] if geo['type'] == 'Polygon' else geo['coordinates']):
            for x, y in poly[0]:
                xs.append(x); ys.append(y)
        return [min(xs), min(ys), max(xs), max(ys)]
    je_bez, index = {}, []
    for f in g['features']:
        k = f['properties']['id']; bez = k[:2]
        index.append([k, round(box(f['geometry'])[0], 5), round(box(f['geometry'])[1], 5), round(box(f['geometry'])[2], 5), round(box(f['geometry'])[3], 5)])
        je_bez.setdefault(bez, []).append({'type': 'Feature', 'properties': {**f['properties'], 'werte': aus.get(k)}, 'geometry': f['geometry']})
    (ZIEL / 'b').mkdir(exist_ok=True)
    for bez, fs in je_bez.items():
        (ZIEL / 'b' / (bez + '.json')).write_text(json.dumps({'type': 'FeatureCollection', 'features': fs}, ensure_ascii=False, separators=(',', ':')))
    meta['grenzen_quelle'], meta['grenzen_lizenz'] = g['quelle'], g['lizenz']
    (ZIEL / 'meta.json').write_text(json.dumps({'berlin': meta, 'index': index}, ensure_ascii=False, separators=(',', ':')))
    if (ZIEL / 'stats.json').exists():
        (ZIEL / 'stats.json').unlink()
    print(n_alle, 'Taten in 365 Tagen bis', bis, '| ohne Planungsraum', ohne)


if __name__ == '__main__':
    ZIEL.mkdir(parents=True, exist_ok=True)
    if '--grenzen' in sys.argv or not (ZIEL / 'plr.json').exists():
        grenzen()
    stats()
