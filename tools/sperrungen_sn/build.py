#!/usr/bin/env python3
"""Straßensperrungen in Sachsen als eine JSON-Datei für /api/live/baustellen.

Quelle: Baustelleninformationssystem Sachsen (SPERRINFOSYS), Landesamt für Straßenbau und Verkehr (LISt), CC BY 4.0,
Quellenvermerk „Baustelleninformationssystem Sachsen“. Die Datei erscheint täglich neu (ZIP mit zwei GeoJSON-Dateien in
EPSG:25833: Sperrungen und Umleitungen); einen abfragbaren Dienst mit allen Einträgen gibt es nicht, deshalb dieser Abzug.
Übernommen werden die Sperrungen; ob dort eine Umleitungsstrecke hinterlegt ist, steht als Hinweis im Text.

Aufruf: python3 tools/sperrungen_sn/build.py [Datei.zip]   -> public/data/sperrungen_sn.json   (nur Standardbibliothek)
"""
import datetime, io, json, math, pathlib, re, sys, urllib.request, zipfile

URL = 'https://www.list.smwa.sachsen.de/gdi/download/baustelleninfo/Baustelleninfo_Sachsen_geojson.zip'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'sperrungen_sn.json'
KLASSE = {'A': 'Autobahn', 'B': 'Bundesstraße', 'S': 'Staatsstraße', 'K': 'Kreisstraße', 'G': 'Gemeindestraße'}


def utm33(e, n):
    """ETRS89 / UTM Zone 33N nach Länge, Breite (Grad); Reihenentwicklung nach Krüger, auf Millimeter genau."""
    a, f, k0, lon0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(15)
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


def tag(s):
    m = re.match(r'(\d{2})\.(\d{2})\.(\d{4})', s or '')
    return '%s-%s-%s' % (m.group(3), m.group(2), m.group(1)) if m else None


def kurz(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return (s[:n - 1] + '…' if len(s) > n else s) or None


def duenn(l, n=14):
    if len(l) <= n:
        return l
    return [l[round(i * (len(l) - 1) / (n - 1))] for i in range(n)]


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-build'}), timeout=300).read()
    z = zipfile.ZipFile(io.BytesIO(roh))
    name = next(x for x in z.namelist() if 'Sperrungen' in x and x.endswith('.geojson'))
    d = json.loads(z.read(name).decode('utf-8'))
    assert d['crs']['properties']['name'] == 'EPSG:25833', d.get('crs')
    umleitung = set()
    for x in z.namelist():
        if 'Umleitungen' in x and x.endswith('.geojson'):
            umleitung = {f['properties'].get('ID') for f in json.loads(z.read(x).decode('utf-8'))['features']}
    aus, heute = [], datetime.date.today().isoformat()
    for f in d['features']:
        p, g = f['properties'], f['geometry']
        if g['type'] != 'LineString' or len(g['coordinates']) < 2:
            continue
        bis = tag(p.get('Sperrung_bis'))
        if bis and bis < heute:
            continue
        l = [utm33(c[0], c[1]) for c in g['coordinates']]
        assert all(11.8 < c[0] < 15.1 and 50.1 < c[1] < 51.7 for c in l), (p.get('ID'), l[0])  # muss in Sachsen liegen
        l = duenn(l)
        strasse = ' '.join(x for x in (p.get('Strasse'), ) if x)
        aus.append({
            'titel': kurz(', '.join(x for x in (strasse, p.get('Ort')) if x), 160),
            'art': p.get('Sperrung_Art_Klartext') or 'Sperrung', 'klasse': KLASSE.get(p.get('Strassenklasse')),
            'von': tag(p.get('Sperrung_von')), 'bis': bis,
            'text': kurz('. '.join(x.strip().rstrip('.') for x in (p.get('Sperrung_Grund'), p.get('Ortslage'), p.get('Bemerkung'), 'Umleitungsstrecke im Baustelleninformationssystem hinterlegt' if p.get('ID') in umleitung else None) if x and x.strip()), 600),
            'traeger': kurz(p.get('Behörde'), 120), 'punkt': list(l[len(l) // 2]), 'linie': [list(c) for c in l],
        })
    assert len(aus) > 50, len(aus)
    stand = max((f['properties'].get('time_stamp') or '')[:8] for f in d['features'])
    meta = {'stand': '%s-%s-%s' % (stand[:4], stand[4:6], stand[6:8]), 'abruf': heute, 'quelle': 'Baustelleninformationssystem Sachsen (Landesamt für Straßenbau und Verkehr)', 'lizenz': 'CC BY 4.0', 'url': URL, 'in_quelle': len(d['features'])}
    ZIEL.write_text(json.dumps({'meta': meta, 'sperrungen': aus}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(aus), 'Sperrungen, Stand', meta['stand'], '·', ZIEL.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
