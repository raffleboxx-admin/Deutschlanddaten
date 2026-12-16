#!/usr/bin/env python3
"""Offene Flächen- und Leerstandsbörsen -> public/data/angebote.json

Nur Quellen mit offener Lizenz und freiem Abruf (Recherche: docs/recherche/angebote-2026-12.md). Inserate von Portalen,
Wohnungsunternehmen, Landesbetrieben, Zwangsversteigerungen und Insolvenzen sind nicht dabei: Deren Bedingungen erlauben die Übernahme nicht.

Je Eintrag: [quelle, art, titel, ort, lon, lat, groesse_m2, zusatz, link]; zusatz ist die Verfügbarkeit (Flächen) oder die Lage im Einzelhandelskonzept (Leerstand)
Keine Telefonnummern, E-Mail-Adressen oder Namen von Personen; aus dem Leerstandskataster nur Adresse und Lage.

Aufruf: python3 tools/angebote/build.py
"""
import datetime, json, pathlib, re, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
UA = {'User-Agent': 'opendata-client'}
HEUTE = datetime.date.today().isoformat()


def holen(url, versuche=3):
    for i in range(versuche):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        except Exception as e:  # noqa: BLE001
            if i == versuche - 1: raise
            print('  neuer Versuch:', url[:80], e)


def r5(v): return round(v, 5)


def mitte(geom):
    """Schwerpunkt der Eckpunkte des äußeren Rings (reicht für kleine Flächen)."""
    if geom['type'] == 'Point': return geom['coordinates']
    ring = geom['coordinates'][0] if geom['type'] == 'Polygon' else geom['coordinates'][0][0]
    xs, ys = [p[0] for p in ring[:-1] or ring], [p[1] for p in ring[:-1] or ring]
    return [sum(xs) / len(xs), sum(ys) / len(ys)]


QUELLEN = {
    'ge': {'name': 'Stadt Gelsenkirchen: Gewerbe-Leerstand (Infrastrukturdatenbank)', 'gebiet': 'Gelsenkirchen', 'kreise': ['05513'],
           'url': 'https://maps.gelsenkirchen.de/geoserver/infrastrukturdatenbank/ogc/features/v1/collections/gewerbe-leerstand/items?f=json',
           'lizenz': 'dl-de/zero-2-0', 'inhalt': 'nicht vermietete Laden-, Büro- und Gewerbeeinheiten'},
    'rkn': {'name': 'Rhein-Kreis Neuss: Gewerbeflächen (Gewerbeflächenportal)', 'gebiet': 'Rhein-Kreis Neuss', 'kreise': ['05162'],
            'url': 'https://opendata.rhein-kreis-neuss.de/explore/dataset/rhein-kreis-neuss-gewerbeflachen/',
            'lizenz': 'dl-de/zero-2-0', 'inhalt': 'verfügbare Gewerbeflächen (sofort, kurz- oder mittelfristig, Option); nicht verfügbare Flächen sind weggelassen'},
    'saar': {'name': 'gwSaar Gesellschaft für Wirtschaftsförderung Saar: Gewerbeflächen Saarland, verfügbare freie Flächen', 'gebiet': 'Saarland', 'kreise': ['10041', '10042', '10043', '10044', '10045', '10046'],
             'url': 'https://geoportal.saarland.de/arcgis/services/Internet/Gewerbe/MapServer/WFSServer?REQUEST=GetCapabilities&SERVICE=WFS',
             'lizenz': 'CC BY 4.0', 'inhalt': 'verfügbare freie Flächen in Gewerbegebieten'},
    'kle': {'name': 'Kreis Kleve, Städte und Gemeinden: kommunale Verkaufsgrundstücke (KRZN)', 'gebiet': 'Kreis Kleve (Kleve, Kevelaer, Straelen, Uedem, Bedburg-Hau, Wachtendonk)', 'kreise': ['05154'],
            'url': 'https://geoservices.krzn.de/security-proxy/services/wfs_kkle_verkaufsgrund?Service=WFS&Version=2.0.0&Request=GetCapabilities',
            'lizenz': 'dl-de/zero-2-0', 'inhalt': 'Baugrundstücke der Gemeinden in der Vermarktung oder reserviert, mit Kaufpreis; verkaufte Grundstücke sind weggelassen'},
}


# Lagekennungen des Einzelhandelskonzepts: Haupt-, Stadtteil- und Nahversorgungszentrum, „int“ und „niL“ für Lagen außerhalb der Zentren
ZENTRUM = {'HZ': 'Hauptzentrum', 'STZ': 'Stadtteilzentrum', 'NVZ': 'Nahversorgungszentrum', 'persp. NVZ': 'geplantes Nahversorgungszentrum'}


def lage_text(roh):
    roh = (roh or '').strip()
    if not roh: return None
    if roh == 'int': return 'Lage außerhalb der Zentren, integriert'
    if roh == 'niL': return 'Lage außerhalb der Zentren, nicht integriert'
    m = re.match(r'^(persp\. NVZ|HZ|STZ|NVZ)_(.+)$', roh)
    return (ZENTRUM[m.group(1)] + ' ' + m.group(2).replace('_', ', ')) if m else roh


def gelsenkirchen():
    aus, start = [], 0
    while True:
        d = json.loads(holen(QUELLEN['ge']['url'] + f'&limit=500&startIndex={start}'))
        f = d.get('features', [])
        for x in f:
            p, (lon, lat) = x['properties'], x['geometry']['coordinates']
            if not p.get('Veroeffentlicht', True): continue
            lage = lage_text(p.get('LAGEBEZ'))
            aus.append(['ge', 'leerstand', 'Leerstand (' + (p.get('ARTBEZ') or 'Gewerbe') + ')', ', '.join(filter(None, [(p.get('Strasse') or '').strip(), ' '.join(filter(None, [str(p.get('PLZ') or ''), 'Gelsenkirchen']))])),
                        r5(lon), r5(lat), p.get('Nutzfl') or p.get('VKF') or None, lage, None])
        if len(f) < 500: break
        start += 500
    return aus


def rhein_kreis_neuss():
    d = json.loads(holen('https://opendata.rhein-kreis-neuss.de/api/v2/catalog/datasets/rhein-kreis-neuss-gewerbeflachen/exports/json'))
    aus = []
    for x in d:
        if (x.get('availability') or '').startswith('Nicht verfügbar'): continue
        lon, lat = x['geo_point_2d']['lon'], x['geo_point_2d']['lat']
        aus.append(['rkn', 'gewerbeflaeche', 'Gewerbefläche' + (' im Gewerbegebiet ' + x['gewerbegebiet'] if x.get('gewerbegebiet') else ''), x.get('city'),
                    r5(lon), r5(lat), x.get('size'), x.get('availability'), x.get('exposelink')])
    return aus


def saarland():
    s = holen('https://geoportal.saarland.de/arcgis/services/Internet/Gewerbe/MapServer/WFSServer?REQUEST=GetFeature&SERVICE=WFS&VERSION=1.1.0&TYPENAME=Gewerbe:Verfuegbare_Fl&srsName=urn:ogc:def:crs:EPSG::4326').decode('utf-8')
    aus = []
    for m in re.findall(r'<gml:featureMember>(.*?)</gml:featureMember>', s, re.S):
        a = dict(re.findall(r'<Gewerbe:([^>\s]+)>([^<]*)</Gewerbe:\1>', m))
        pos = re.findall(r'<gml:posList[^>]*>([^<]+)</gml:posList>', m) or re.findall(r'<gml:pos[^>]*>([^<]+)</gml:pos>', m)
        if not pos: continue
        z = [float(v) for v in pos[0].split()]; ring = [[z[i + 1], z[i]] for i in range(0, len(z) - 1, 2)]  # Achsenfolge Breite, Länge
        lon, lat = mitte({'type': 'Polygon', 'coordinates': [ring]})
        ha = a.get('Größe_in_ha'); m2 = round(float(ha) * 10000) if ha else None
        aus.append(['saar', 'gewerbeflaeche', 'Freie Gewerbefläche' + (' ' + a['GG_NAME'] if a.get('GG_NAME') else ''), a.get('Gemeinde'),
                    r5(lon), r5(lat), m2, ('Ausweisung ' + a['Ausweisung']) if a.get('Ausweisung') else None, None])
    return aus


# Kennung im Dienst des Kommunalen Rechenzentrums Niederrhein -> Gemeinde
KLEVE = {'skle': 'Kleve', 'keve': 'Kevelaer', 'stra': 'Straelen', 'uede': 'Uedem', 'bedh': 'Bedburg-Hau', 'wach': 'Wachtendonk'}


def zahl_m2(t):
    m = re.match(r'^\s*([\d.]+)(?:,\d+)?\s*(?:m²|m2|qm)?\s*$', t or '')
    return int(m.group(1).replace('.', '')) if m else None


def kleve():
    """Kommunale Verkaufsgrundstücke im Kreis Kleve. GeoJSON scheitert an Bögen in den Umrissen, deshalb GML; Mitte aus allen Eckpunkten."""
    aus = []
    for k, gemeinde in KLEVE.items():
        s = holen('https://geoservices.krzn.de/security-proxy/services/wfs_kkle_verkaufsgrund?REQUEST=GetFeature&SERVICE=WFS&VERSION=1.1.0'
                  f'&srsName=urn:ogc:def:crs:EPSG::4326&TYPENAME=gis:{k}_verkaufsgrundstuecke').decode('utf-8')
        if 'ExceptionReport' in s[:400]: raise RuntimeError(gemeinde + ': ' + re.sub(r'<[^>]+>', ' ', s)[:120])
        for m in re.findall(r'<gml:featureMember>(.*?)</gml:featureMember>', s, re.S):
            a = {x: y.strip() for x, y in re.findall(r'<gis:([A-Z_]+)>([^<]*)</gis:\1>', m)}
            status = a.get('STATUS') or ''
            if status.startswith('vermarktet') or 'verkauft' in status: continue
            z = [float(v) for t in re.findall(r'<gml:pos(?:List)?[^>]*>([^<]+)</gml:pos(?:List)?>', m) for v in t.split()]
            if len(z) < 2: continue
            lat, lon = sum(z[0::2]) / (len(z) // 2), sum(z[1::2]) / (len(z) // 2)  # Achsenfolge Breite, Länge
            preis = a.get('KAUFPREIS') or ''
            if re.match(r'^[\d.,]+$', preis): preis += ' €/m²'
            zusatz = ' · '.join(filter(None, [status.replace('/ ', '/').replace(' /', '/').replace('/', ' / ') if status else None,
                                              ('Kaufpreis ' + preis) if preis else None, a.get('GRUNDSTUECKSART'), a.get('BEMERKUNG')]))
            link = a.get('WEBSITE') or None
            if link and not link.startswith('http'): link = 'https://' + link
            aus.append(['kle', 'baugrundstueck', 'Baugrundstück' + (' ' + a['BEZEICHNUNG'] if a.get('BEZEICHNUNG') else ''), gemeinde,
                        r5(lon), r5(lat), zahl_m2(a.get('GRUNDSTUECKSGROESSE')), zusatz or None, link])
    return aus


def main():
    eintraege, stand = [], {}
    for k, f in (('ge', gelsenkirchen), ('rkn', rhein_kreis_neuss), ('saar', saarland), ('kle', kleve)):
        try:
            e = f(); eintraege += e; stand[k] = {'abruf': HEUTE, 'anzahl': len(e)}; print(k, len(e))
        except Exception as ex:  # noqa: BLE001
            print(k, 'nicht geladen:', ex); stand[k] = {'abruf': None, 'anzahl': 0, 'fehler': str(ex)[:120]}
    alt = WURZEL / 'public/data/angebote.json'
    if alt.exists():  # fehlt eine Quelle beim Abruf, bleiben ihre bisherigen Einträge stehen
        vorher = json.loads(alt.read_text())
        for k, s in stand.items():
            if s['abruf'] is None and k in vorher['quellen']:
                e = [x for x in vorher['eintraege'] if x[0] == k]; eintraege += e; stand[k] = {**vorher['quellen'][k], 'anzahl': len(e), 'hinweis': 'beim letzten Abruf nicht erreichbar, Stand davor'}
    q = {k: {**v, **stand[k]} for k, v in QUELLEN.items()}
    alt.write_text(json.dumps({
        'quelle': 'Offene Flächen- und Leerstandsbörsen von Städten, Kreisen und Wirtschaftsförderungen (je Eintrag Feld quelle)',
        'hinweis': 'Nur wenige Orte veröffentlichen ihre Börsen als offene Daten. Wohnungen und Häuser aus Portalen, Angebote von Bund und Ländern, Zwangsversteigerungen und Insolvenzverkäufe sind nicht enthalten, weil deren Bedingungen die Übernahme nicht erlauben.',
        'felder': ['quelle', 'art', 'titel', 'ort', 'lon', 'lat', 'groesse_m2', 'zusatz', 'link'],
        'abruf': HEUTE, 'quellen': q, 'eintraege': eintraege}, ensure_ascii=False, separators=(',', ':')))
    print(alt, len(eintraege), 'Einträge')


if __name__ == '__main__':
    main()
