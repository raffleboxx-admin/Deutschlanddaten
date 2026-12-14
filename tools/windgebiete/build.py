#!/usr/bin/env python3
"""Ausgewiesene Windenergiegebiete aller Länder (Regionalplanung und Bauleitplanung) als Flächen in Blöcken für v1/regionalplan.

Quelle: Umweltbundesamt, „Ausgewiesene Windenergieflächen der Regional- und Kommunalplanung 2025“ (Meldungen der Länder an den
Bund-Länder-Kooperationsausschuss nach § 98 EEG, Stand 31.12.2025), CC0 laut Metadatensatz 0cdf2e3a-0637-4276-a637-78bd8405dd0e
(GDI-DE, geprüft am 14.12.2026). Datei: https://gis.uba.de/daten2/KoopA_Veroeffentlichung_2026.zip (GeoPackage je Land, EPSG:25832)

Aufruf:  python3 -I tools/windgebiete/build.py <entpackter Ordner mit den *.gpkg>   (braucht ogr2ogr)
Ergebnis: public/data/windgebiete/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Je Block: Liste [ebene, land, plan, region, gemeinde, kategorie, in_kraft, flaeche_ha, rotor_out, flaechen];
ebene „R“ (Regionalplanung) oder „B“ (Bauleitplanung); flaechen = Polygone als Ringe in Millionstel Grad relativ zur Blockecke.
"""
import collections, datetime, json, pathlib, re, shutil, subprocess, sys, tempfile
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.validation import make_valid

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'windgebiete'
X0, Y0, KANTE = 5.8, 47.2, 0.05
LAND = {'bb': 'Brandenburg', 'bw': 'Baden-Württemberg', 'by': 'Bayern', 'hb': 'Bremen', 'he': 'Hessen', 'hh': 'Hamburg', 'mv': 'Mecklenburg-Vorpommern',
        'ni': 'Niedersachsen', 'nw': 'Nordrhein-Westfalen', 'rp': 'Rheinland-Pfalz', 'sh': 'Schleswig-Holstein', 'sl': 'Saarland', 'sn': 'Sachsen',
        'st': 'Sachsen-Anhalt', 'th': 'Thüringen', 'be': 'Berlin'}


def lade(pfad):
    with tempfile.TemporaryDirectory() as t:
        ziel = pathlib.Path(t) / 'w.geojson'
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-dim', 'XY', '-makevalid', '-lco', 'COORDINATE_PRECISION=6', str(ziel), str(pfad)], check=True)
        return json.loads(ziel.read_text(encoding='utf-8'))


def feld(p, *namen):
    k = {n.lower(): v for n, v in p.items()}
    for n in namen:
        v = k.get(n.lower())
        if v not in (None, '', 'k.A.', 'k. A.'):
            return v.strip() if isinstance(v, str) else v
    return None


def datum(v):
    if not v:
        return None
    m = re.match(r'(\d{4})[-/](\d{2})[-/](\d{2})', str(v)) or None
    if m:
        return '%s-%s-%s' % m.groups()
    m = re.search(r'(\d{2})\.(\d{2})\.(\d{4})', str(v))
    return '%s-%s-%s' % (m.group(3), m.group(2), m.group(1)) if m else None


def kategorie(k):
    """Schreibweisen der Länder vereinheitlichen (Tippfehler und Kürzel der Meldungen)."""
    if not k:
        return None
    k = re.sub(r'\s+', ' ', str(k)).strip()
    k = re.sub(r'^Vor(an|range)gebiet', 'Vorranggebiet', k)
    k = {'FNP': 'Flächennutzungsplan', 'fnp': 'Flächennutzungsplan', 'BP': 'Bebauungsplan', 'Vorrang': 'Vorranggebiet',
         'Vorranggebiet (außerh. Ausschlussgebiet': 'Vorranggebiet', 'Eignungsgebiet für Windenergieanlagen': 'Eignungsgebiet'}.get(k, k)
    return k


def eintrag(kz, ebene, p):
    if kz == 'sh' and ebene == 'B':  # Schleswig-Holstein meldet die Bauleitplanung im Schema seines Landesplanungskatasters
        return [ebene, kz, feld(p, 'BEZEICH'), feld(p, 'KREIS'), None, 'Flächennutzungsplan' if str(feld(p, 'BEZEICH') or '').startswith('FNP') else None,
                datum(feld(p, 'GENEHM')) or datum(feld(p, 'DATUM')), round(float(feld(p, 'AREA') or 0), 1), feld(p, 'rotor out')]
    plan = feld(p, 'PL_BEZEICH') or ' – '.join(x for x in (feld(p, 'PL_BEZEI_1'), feld(p, 'PL_BEZEI_2')) if x) or None
    gem = feld(p, 'GEMEINDE')
    if gem and re.fullmatch(r'[A-Z0-9_]+', str(gem)):  # Gebietskennungen wie PR2_PLO_005 sind keine Gemeinde
        gem = None
    ro = feld(p, 'ROTOR_OUT')
    return [ebene, kz, plan, feld(p, 'PL_REGION'), gem, kategorie(feld(p, 'FL_KATEGOR')), datum(feld(p, 'DAT_INKRAF')),
            round(float(feld(p, 'FL_HA') or 0), 1), ro if ro in ('ja', 'nein') else None]


def main(ordner):
    bloecke, zahl = collections.defaultdict(list), collections.Counter()
    for f in sorted(pathlib.Path(ordner).glob('*_ausgewiesen_*.gpkg')):
        kz, art = f.name.split('_')[:2]
        ebene = 'R' if art == 'rrop' else 'B'
        for ft in lade(f)['features']:
            g = ft.get('geometry')
            if not g or g['type'] not in ('Polygon', 'MultiPolygon', 'GeometryCollection'):
                continue
            polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else \
                [x['coordinates'] for x in g['geometries'] if x['type'] == 'Polygon'] + [c for x in g['geometries'] if x['type'] == 'MultiPolygon' for c in x['coordinates']]
            if not polys:
                continue
            e = eintrag(kz, ebene, ft.get('properties') or {})
            zahl[(kz, ebene)] += 1
            form = make_valid(MultiPolygon([Polygon(p[0], p[1:]) for p in polys])).simplify(0.00005)  # rund 5 m; Planmaßstab 1:50.000 und gröber
            x1, y1, x2, y2 = form.bounds
            for ix in range(int((x1 - X0) // KANTE), int((x2 - X0) // KANTE) + 1):
                for iy in range(int((y1 - Y0) // KANTE), int((y2 - Y0) // KANTE) + 1):
                    bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                    teil = form.intersection(box(bx, by, bx + KANTE, by + KANTE))  # nur der Teil im Block: große Flächen nicht in jedem Block ganz
                    stuecke = [g for g in getattr(teil, 'geoms', [teil]) if g.geom_type == 'Polygon' and not g.is_empty and g.area > 0]
                    if not stuecke:
                        continue
                    fl = [[[v for x, y in r.coords for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for r in [s.exterior, *s.interiors]] for s in stuecke]
                    bloecke[(ix, iy)].append(e + [fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    je = {k: {'regionalplanung': zahl[(k, 'R')], 'bauleitplanung': zahl[(k, 'B')]} for k in LAND}
    meta = {'quelle': 'Umweltbundesamt: Ausgewiesene Windenergieflächen der Regional- und Kommunalplanung 2025 (Meldungen der Länder nach § 98 EEG)',
            'quelle_url': 'https://gis.uba.de/daten2/KoopA_Veroeffentlichung_2026.zip', 'lizenz': 'CC0 1.0', 'stand': '2025-12-31',
            'abruf': datetime.date.today().isoformat(), 'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'laender': LAND, 'je_land': je,
            'bloecke': sorted('%d_%d' % k for k in bloecke), 'anzahl': sum(zahl.values())}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Flächen,', len(bloecke), 'Blöcke'); print(je)


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
