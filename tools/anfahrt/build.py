#!/usr/bin/env python3
"""Beschränkungen für Lkw aus OpenStreetMap: Durchfahrtshöhe, Gewicht, Achslast, Breite, Länge und Lkw-Verbot
an befahrbaren Straßen (Autobahn bis Wohnstraße; ohne Zufahrten, Parkhäuser, Feld- und Waldwege).

Quelle: © OpenStreetMap-Mitwirkende, ODbL 1.0. Auszug Deutschland von Geofabrik:
https://download.geofabrik.de/europe/germany-latest.osm.pbf (4,9 GB; Spiegel: ftp5.gwdg.de/pub/misc/openstreetmap/download.geofabrik.de/)

Aufruf: python3 tools/anfahrt/build.py germany-latest.osm.pbf     (Paket osmium; zwei Durchläufe, wenige Minuten)
Schreibt public/data/anfahrt/: meta.json und t/<ix>_<iy>.json (Kacheln von 0,2 Grad).
Je Eintrag: [dx, dy, Art, Wert, Straße, Bauwerk]; dx, dy in 1/100000 Grad ab der Südwestecke der Kachel,
Lage = mittlerer Punkt des Straßenabschnitts; Bauwerk 0 keins, 1 Brücke, 2 Tunnel oder Durchfahrt.
Nur Angaben mit Zahl (Meter, Tonnen); „default“, „none“ und Bedingungen (maxweight:conditional) bleiben aus.
"""
import collections, datetime, json, pathlib, re, shutil, sys
import osmium

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'anfahrt'
KANTE, X0, Y0 = 0.2, 5.0, 47.0
STRASSEN = {a + b for a in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') for b in ('', '_link')} | {'unclassified', 'residential', 'living_street'}
ARTEN = [  # Kennung, Name, Einheit, OSM-Schlüssel, größter sinnvoller Wert
    ('hoehe', 'Durchfahrtshöhe', 'm', 'maxheight', 5.0), ('gewicht', 'Gewicht', 't', 'maxweight', 60.0), ('achslast', 'Achslast', 't', 'maxaxleload', 20.0),
    ('breite', 'Breite', 'm', 'maxwidth', 5.0), ('laenge', 'Länge', 'm', 'maxlength', 30.0), ('lkw_verbot', 'Lkw-Verbot', '', 'hgv', None),
]


def zahl(s, einheit):
    m = re.fullmatch(r'\s*(\d+(?:[.,]\d+)?)\s*(m|t)?\s*', s or '')
    if not m or (m.group(2) and m.group(2) != einheit):
        return None
    return float(m.group(1).replace(',', '.'))


def main():
    pbf = sys.argv[1]
    wege, brauche, roh = [], set(), collections.Counter()
    for o in osmium.FileProcessor(pbf, osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('maxheight', 'maxweight', 'maxaxleload', 'maxwidth', 'maxlength', 'hgv')):
        t = o.tags
        if t.get('highway') not in STRASSEN or t.get('access') in ('private', 'no'):
            continue
        funde = []
        for i, (k, _, einheit, schl, grenze) in enumerate(ARTEN):
            v = t.get(schl)
            if v is None:
                continue
            roh[k] += 1
            if k == 'lkw_verbot':
                if v == 'no':
                    funde.append((i, 0))
                continue
            z = zahl(v, einheit)
            if z is not None and 0 < z <= grenze:
                funde.append((i, round(z, 2)))
        if not funde:
            continue
        refs = [n.ref for n in o.nodes]
        if not refs:
            continue
        mitte = refs[len(refs) // 2]
        bau = 1 if t.get('bridge') not in (None, 'no') else 2 if (t.get('tunnel') not in (None, 'no') or t.get('covered') == 'yes') else 0
        name = (t.get('name') or t.get('ref') or '').strip()[:60]
        brauche.add(mitte)
        for i, z in funde:
            wege.append((mitte, i, z, name, bau))
    ort = {}
    for o in osmium.FileProcessor(pbf, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(brauche)):
        ort[o.id] = (o.lon, o.lat)
    try:
        zeit = osmium.io.Reader(pbf).header().get('osmosis_replication_timestamp')
    except Exception:
        zeit = None
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 't').mkdir(parents=True)
    kacheln, anz = collections.defaultdict(list), collections.Counter()
    for mitte, i, z, name, bau in wege:
        if mitte not in ort:
            continue
        x, y = ort[mitte]
        ix, iy = int((x - X0) // KANTE), int((y - Y0) // KANTE)
        anz[ARTEN[i][0]] += 1
        kacheln[(ix, iy)].append([round((x - X0 - ix * KANTE) * 1e5), round((y - Y0 - iy * KANTE) * 1e5), i, z, name, bau])
    for (ix, iy), l in kacheln.items():
        (ZIEL / 't' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(sorted(l), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {
        'quelle': '© OpenStreetMap-Mitwirkende', 'quelle_url': 'https://www.openstreetmap.org/copyright', 'lizenz': 'Open Database License (ODbL) 1.0',
        'stand': (zeit or '')[:10] or datetime.date.today().isoformat(), 'abruf': datetime.date.today().isoformat(),
        'hinweis': 'In OpenStreetMap von Freiwilligen erfasste Beschränkungen an befahrbaren Straßen; nicht vollständig und nicht amtlich. Fehlt ein Eintrag, heißt das nicht, dass die Anfahrt frei ist: Die meisten Brücken und Unterführungen tragen keine Angabe. Zeitliche und bedingte Beschränkungen fehlen. Die Lage ist die Mitte des Straßenabschnitts, die Entfernung Luftlinie. Maßgeblich sind die Schilder vor Ort; für Großraum- und Schwertransporte gilt das Genehmigungsverfahren.',
        'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'arten': [{'id': a[0], 'name': a[1], 'einheit': a[2], 'osm': a[3], 'anzahl': anz[a[0]], 'wege_mit_schluessel': roh[a[0]]} for a in ARTEN],
        'kacheln': sorted('%d_%d' % k for k in kacheln), 'anzahl': sum(anz.values()),
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Beschränkungen,', len(kacheln), 'Kacheln, Stand', meta['stand'], dict(anz), dict(roh))


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
