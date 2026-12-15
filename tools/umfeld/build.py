#!/usr/bin/env python3
"""Einrichtungen im Umfeld aus OpenStreetMap: Schulen, Kitas, Praxen, Apotheken, Krankenhäuser, Supermärkte,
Spielplätze und Schwimmbäder, dazu für den Bau Baumärkte, Wertstoffhöfe und Tankstellen. Baustoffhändler fehlen bewusst:
In OpenStreetMap sind bundesweit nur rund 500 als solche erfasst, das wäre irreführend lückenhaft.

Quelle: © OpenStreetMap-Mitwirkende, ODbL 1.0. Auszug Deutschland von Geofabrik (täglich neu):
https://download.geofabrik.de/europe/germany-latest.osm.pbf (4,9 GB; Spiegel: ftp5.gwdg.de/pub/misc/openstreetmap/download.geofabrik.de/)

Aufruf: python3 tools/umfeld/build.py germany-latest.osm.pbf     (braucht das Paket osmium; zwei Durchläufe, einige Minuten)
Schreibt public/data/umfeld/: meta.json, t/<ix>_<iy>.json (Kacheln von 0,2 Grad) und weit.json (dünn gesäte Arten ganz).
Je Eintrag: [dx, dy, Art, Name]; dx, dy in 1/100000 Grad ab der Südwestecke der Kachel (in weit.json: Länge, Breite).
Flächen (Schulgelände, Märkte als Gebäude) zählen mit dem Mittelpunkt ihrer Umrisspunkte; Relationen bleiben aus.
Dieselbe Einrichtung als Punkt und als Gebäude (gleiche Art, gleicher Name, unter 300 m) zählt einmal.
Praxen stehen ohne Namen in den Daten: dort steht meist der Name einer Person.
"""
import collections, datetime, json, math, pathlib, re, shutil, sys
import osmium

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'umfeld'
KANTE, X0, Y0 = 0.2, 5.0, 47.0
ARTEN = [  # Kennung, Name, Mehrzahl, ohne Namen, weit (dünn gesät: eine Datei für ganz Deutschland)
    ('schule', 'Schule', 'Schulen', False, False), ('kita', 'Kita', 'Kitas', False, False), ('arzt', 'Arztpraxis', 'Arztpraxen', True, False),
    ('zahnarzt', 'Zahnarztpraxis', 'Zahnarztpraxen', True, False), ('apotheke', 'Apotheke', 'Apotheken', False, False),
    ('krankenhaus', 'Krankenhaus', 'Krankenhäuser', False, True), ('supermarkt', 'Supermarkt', 'Supermärkte', False, False),
    ('baumarkt', 'Baumarkt', 'Baumärkte', False, True),
    ('wertstoffhof', 'Wertstoffhof', 'Wertstoffhöfe', False, True), ('tankstelle', 'Tankstelle', 'Tankstellen', False, False),
    # seit 1.160.0 (Wunsch des Nutzers): neue Arten nur hinten anfügen, die Nummer steht in den Dateien
    ('spielplatz', 'Spielplatz', 'Spielplätze', False, False), ('schwimmbad', 'Schwimmbad', 'Schwimmbäder', False, True),
]
NICHT_OEFFENTLICH = ('private', 'no', 'customers', 'members')
NR = {a[0]: i for i, a in enumerate(ARTEN)}


def art(t):
    a, s = t.get('amenity'), t.get('shop')
    if a == 'school': return 'schule'
    if a == 'kindergarten': return 'kita'
    if a == 'doctors': return 'arzt'
    if a == 'dentist': return 'zahnarzt'
    if a == 'pharmacy': return 'apotheke'
    if a == 'hospital': return 'krankenhaus'
    if a == 'fuel': return 'tankstelle'
    if a == 'recycling' and t.get('recycling_type') == 'centre': return 'wertstoffhof'
    if s == 'supermarket': return 'supermarkt'
    if s == 'doityourself': return 'baumarkt'
    l = t.get('leisure')
    if l == 'playground': return 'spielplatz'
    # Hallen-, Frei- und Spaßbäder: Sportanlage mit Sportart Schwimmen, Spaßbad, öffentliches Bad; einzelne Becken (leisure=swimming_pool) nicht
    if a == 'public_bath' and (t.get('bath:type') in ('hammam', 'onsen', 'foot_bath', 'sauna') or re.search(r'ha?mm?am|sauna|banja', (t.get('name') or '').lower())):
        return None  # Dampfbäder und Saunen sind keine Schwimmbäder
    if l == 'water_park' or a == 'public_bath' or (l == 'sports_centre' and 'swimming' in (t.get('sport') or '').split(';')): return 'schwimmbad'
    return None


def name(t, k):
    if ARTEN[NR[k]][3]:
        return ''
    n = (t.get('name') or t.get('brand') or t.get('operator') or '').strip()
    return n[:80]


def main():
    pbf = sys.argv[1]
    punkte, wege, brauche = [], [], set()
    zeit = None
    for o in osmium.FileProcessor(pbf, osmium.osm.NODE | osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('amenity', 'shop', 'leisure')):
        k = art(o.tags)
        if not k or o.tags.get('disused') == 'yes' or o.tags.get('access') == 'private' or (k in ('spielplatz', 'schwimmbad') and o.tags.get('access') in NICHT_OEFFENTLICH):
            continue
        if o.is_node():
            punkte.append((o.lon, o.lat, k, name(o.tags, k)))
        else:
            refs = [n.ref for n in o.nodes]
            if len(refs) >= 3:
                wege.append((refs, k, name(o.tags, k)))
                brauche.update(refs)
    ort = {}
    for o in osmium.FileProcessor(pbf, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(brauche)):
        ort[o.id] = (o.lon, o.lat)
    for refs, k, n in wege:
        p = [ort[r] for r in set(refs) if r in ort]
        if p:
            punkte.append((sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p), k, n))
    # Doppelte: dieselbe Einrichtung ist oft als Punkt und als Gebäude erfasst. Gleiche Art, gleicher Name, unter 300 m: nur einmal.
    gesehen, einmal = collections.defaultdict(list), []
    for x, y, k, n in punkte:
        if n:
            s = (k, re.sub(r'[^a-z0-9äöüß]', '', n.lower().replace('sankt', 'st')), round(x, 1), round(y, 1))
            if any(math.hypot((x - a) * 66000, (y - b) * 111000) < 300 for a, b in gesehen[s]):
                continue
            gesehen[s].append((x, y))
        einmal.append((x, y, k, n))
    doppelt, punkte = len(punkte) - len(einmal), einmal
    try:
        zeit = osmium.io.Reader(pbf).header().get('osmosis_replication_timestamp')
    except Exception:
        zeit = None
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 't').mkdir(parents=True)
    kacheln, weit, zahl = collections.defaultdict(list), [], collections.Counter()
    for x, y, k, n in punkte:
        zahl[k] += 1
        if ARTEN[NR[k]][4]:
            weit.append([round(x, 5), round(y, 5), NR[k], n])
            continue
        ix, iy = int((x - X0) // KANTE), int((y - Y0) // KANTE)
        kacheln[(ix, iy)].append([round((x - X0 - ix * KANTE) * 1e5), round((y - Y0 - iy * KANTE) * 1e5), NR[k], n])
    for (ix, iy), l in kacheln.items():
        (ZIEL / 't' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(sorted(l), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (ZIEL / 'weit.json').write_text(json.dumps(sorted(weit), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {
        'quelle': '© OpenStreetMap-Mitwirkende', 'quelle_url': 'https://www.openstreetmap.org/copyright', 'lizenz': 'Open Database License (ODbL) 1.0',
        'stand': (zeit or '')[:10] or datetime.date.today().isoformat(), 'abruf': datetime.date.today().isoformat(),
        'hinweis': 'OpenStreetMap wird von Freiwilligen gepflegt und ist nicht vollständig; besonders Arztpraxen fehlen häufig. Entfernungen sind Luftlinie. Flächen zählen mit ihrem Mittelpunkt. Ob eine Einrichtung geöffnet ist, Plätze frei hat oder Patienten annimmt, steht nicht in den Daten.',
        'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'arten': [{'id': a[0], 'name': a[1], 'mehrzahl': a[2], 'ohne_namen': a[3], 'weit': a[4], 'anzahl': zahl[a[0]]} for a in ARTEN],
        'kacheln': sorted('%d_%d' % k for k in kacheln), 'anzahl': len(punkte), 'doppelte_entfernt': doppelt,
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(punkte), 'Einrichtungen,', len(kacheln), 'Kacheln, Stand', meta['stand'], dict(zahl))


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
