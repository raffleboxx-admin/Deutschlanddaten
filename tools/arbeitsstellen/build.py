#!/usr/bin/env python3
"""Arbeitsstellen auf Autobahnen (ab vier Tagen Dauer) als eine GeoJSON-Datei.

Quellen, beide CC BY 4.0:
- Bundesanstalt für Straßen- und Verkehrswesen (BASt), Verkehrsanalysesystem: "Arbeitsstellen auf deutschen Autobahnen",
  DATEX II über die Mobilithek (Angebot 608447464874934272), Eingabe durch die Autobahn GmbH des Bundes.
- BASt, Location Code List (LCL 22.0): Koordinaten der Anschlussstellen und Kreuze, auf die sich die Meldungen beziehen.

Die Meldungen nennen keine Koordinaten, sondern zwei Punkte der Location Code List. Die Linie hier verbindet die Punkte
der Liste zwischen diesen beiden; sie ist also auf Anschlussstellen genau, nicht auf den Meter.

Aufruf: python3 tools/arbeitsstellen/build.py   -> public/data/arbeitsstellen.json   (nur Standardbibliothek)
"""
import collections, csv, datetime, io, json, pathlib, urllib.request, zipfile, gzip
import xml.etree.ElementTree as ET

DATEX = 'https://mobilithek.info/mdp-api/mdp-conn-server/v1/publication/608447464874934272/file/noauth'
LCL = 'https://www.bast.de/DE/Themen/Digitales/HF_1/Massnahmen/LCL/lcl-download.zip?__blob=publicationFile&v=2'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'arbeitsstellen.json'
NS = '{http://datex2.eu/schema/2/2_0}'


def hole(url):
    req = urllib.request.Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'opendata-build'})
    with urllib.request.urlopen(req, timeout=600) as r:
        d = r.read()
        return gzip.decompress(d) if r.headers.get('Content-Encoding') == 'gzip' else d


def lcl_laden():
    z = zipfile.ZipFile(io.BytesIO(hole(LCL)))
    def tab(name):
        n = next(x for x in z.namelist() if x.endswith('/' + name))
        return csv.DictReader(io.StringIO(z.read(n).decode('utf-8-sig')), delimiter=';')
    pkt = {}
    for r in tab('POINTS.DAT'):
        if r['XCOORD'] and r['YCOORD']:
            pkt[r['LCD']] = [round(int(r['XCOORD']) / 1e5, 5), round(int(r['YCOORD']) / 1e5, 5)]
    off = {r['LCD']: (r['NEG_OFF_LCD'], r['POS_OFF_LCD']) for r in tab('POFFSETS.DAT')}
    version = next(x for x in z.namelist() if 'LCL22' in x and x.endswith('POINTS.DAT')).split('/')[-2]
    return pkt, off, version


def kette(a, b, pkt, off):
    """Punkte der Liste von a nach b entlang der Straße; von beiden Zählrichtungen die kürzere."""
    if a not in pkt or b not in pkt:
        return None
    if a == b:
        return [pkt[a]]
    wege = []
    for richtung in (1, 0):
        weg, cur = [pkt[a]], a
        for _ in range(80):
            cur = off.get(cur, ('', ''))[richtung]
            if not cur or cur not in pkt:
                break
            weg.append(pkt[cur])
            if cur == b:
                wege.append(weg)
                break
    if not wege:
        wege = [[pkt[a], pkt[b]]]
    weg = min(wege, key=km)  # auf Ringautobahnen führt eine Zählrichtung außen herum
    return weg if km(weg) <= 45 else None  # längere Linien sind fast immer falsch zugeordnete Punkte


def km(l):
    return sum((((p[0] - q[0]) * 70) ** 2 + ((p[1] - q[1]) * 111) ** 2) ** .5 for p, q in zip(l, l[1:]))


def text(el, pfad):
    x = el.find(pfad)
    return x.text if x is not None else None


def gemeinsam(namen):
    """Gemeinsamer Anfang der Namen aller Abschnitte, an einer Wortgrenze abgeschnitten."""
    namen = [n for n in namen if n]
    if not namen:
        return None
    p = namen[0]
    for n in namen[1:]:
        i = 0
        while i < min(len(p), len(n)) and p[i] == n[i]:
            i += 1
        p = p[:i]
    if p not in namen:
        p = p[:max(p.rfind(' '), 0)]
    p = p.rstrip(' -–,.(/')
    return p if len(p) >= 12 else None


def main():
    heute = datetime.date.today().isoformat()
    pkt, off, lclv = lcl_laden()
    root = ET.fromstring(hole(DATEX))
    pub = text(root, './/' + NS + 'publicationTime')
    feats, ohne_lage, abgelaufen = [], 0, 0
    for s in root.iter(NS + 'situation'):
        recs = []
        for r in s.findall(NS + 'situationRecord'):
            von = (text(r, './/' + NS + 'overallStartTime') or '')[:10]
            bis = (text(r, './/' + NS + 'overallEndTime') or '')[:10] or None
            if bis and bis < heute:
                continue
            kom = {text(c, './/' + NS + 'commentType2'): text(c, './/' + NS + 'value') for c in r.findall(NS + 'generalPublicComment')}
            codes = [e.text for e in r.iter(NS + 'specificLocation')]
            tempo = text(r, './/' + NS + 'mainSpeedLimit')
            recs.append({'von': von, 'bis': bis, 'name': kom.get('roadworksName'), 'art': kom.get('roadworksType'),
                         'codes': tuple(codes[:2]) if len(codes) >= 2 else None, 'strassen': [e.text for e in r.iter(NS + 'roadNumber')],
                         'tempo': int(tempo) if tempo and tempo.isdigit() else None, 'laeuft': von <= heute})
        if not recs:
            abgelaufen += 1
            continue
        laufend = [r for r in recs if r['laeuft']]
        linien, gesehen = [], set()
        for r in (laufend or recs):
            c = r['codes']
            if not c or frozenset(c) in gesehen:
                continue
            gesehen.add(frozenset(c))
            k = kette(c[0], c[1], pkt, off)
            if k and len(k) > 1:
                linien.append(k)
            elif k:
                linien.append([k[0], k[0]])
        if not linien:
            ohne_lage += 1
            continue
        basis = laufend or recs
        arten = [a for a, _ in collections.Counter(r['art'] for r in basis if r['art']).most_common(3)]
        strassen = sorted({x for r in recs for x in r['strassen']}, key=lambda t: (len(t), t))
        tempo = [r['tempo'] for r in laufend if r['tempo']]
        enden = [r['bis'] for r in recs]
        feats.append({'type': 'Feature', 'geometry': {'type': 'MultiLineString', 'coordinates': linien}, 'properties': {
            'art': 'as', 'nr': s.get('id'), 'strasse': ', '.join(strassen[:4]),
            'name': gemeinsam([r['name'] for r in recs]) or (basis[0]['name'] or '')[:160] or None,
            'arten': arten, 'von': min(r['von'] for r in recs), 'bis': None if None in enden else max(enden),
            'geplant': 0 if laufend else 1, 'abschnitte': len(recs), 'laufend': len(laufend), 'tempo': min(tempo) if tempo else None}})
    out = {'type': 'FeatureCollection', 'meta': {
        'quelle': 'Bundesanstalt für Straßen- und Verkehrswesen (BASt), Verkehrsanalysesystem: Arbeitsstellen auf deutschen Autobahnen; '
                  'Eingabe durch die Autobahn GmbH des Bundes; bezogen über die Mobilithek. Verortung: BASt, Location Code List ' + lclv,
        'lizenz': 'CC BY 4.0', 'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/deed.de',
        'stand': pub, 'abruf': heute,
        'hinweis': 'Meldepflichtige Arbeitsstellen ab vier Tagen Dauer; Tagesbaustellen und kurzfristige Sperrungen fehlen. Abgelaufene Abschnitte sind '
                   'ausgelassen; "geplant" heißt, dass noch kein Abschnitt begonnen hat. Die Lage ist auf Anschlussstellen genau (Punkte der '
                   'Location Code List), nicht auf den Meter. Zeiträume sind Planungen der Autobahn GmbH und können sich ändern.',
        'anzahl': len(feats), 'laufend': sum(1 for f in feats if not f['properties']['geplant']),
        'ohne_lage': ohne_lage, 'abgelaufen': abgelaufen}, 'features': feats}
    for f in feats:
        f['properties'] = {k: v for k, v in f['properties'].items() if v is not None}
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(ZIEL, ZIEL.stat().st_size, {k: v for k, v in out['meta'].items() if k in ('stand', 'anzahl', 'laufend', 'ohne_lage', 'abgelaufen')})


if __name__ == '__main__':
    main()
