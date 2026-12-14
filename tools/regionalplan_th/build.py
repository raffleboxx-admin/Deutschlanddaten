#!/usr/bin/env python3
"""Festlegungen der vier Thüringer Regionalpläne als Flächen in Blöcken für v1/regionalplan.

Quelle: Thüringer Landesamt für Bodenmanagement und Geoinformation, Geoportal Thüringen, Download-Dienst Raumordnung,
https://www.geoproxy.geoportal-th.de/download-service/opendata/raumordnung/RP_TH_komplett.zip
(Shapes der Regionalpläne Mittel-, Nord-, Ost- und Südwestthüringen und des Sachlichen Teilplans Windenergie Ostthüringen;
CC BY 4.0, Namensnennung „© GDI-Th“ laut Metadaten). Die Datei enthält je Plan ein inneres ZIP; vor dem Aufruf entpacken.

Aufruf:  python3 -I tools/regionalplan_th/build.py <Ordner RP_TH_komplett mit entpackten Unterordnern>
(braucht ogr2ogr und shapely). Ergebnis: public/data/regionalplan_th/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Je Block: Liste [plan, thema, festlegung, nummer, bezeichnung, flaechen]; plan ist ein Schlüssel in meta.plaene,
flaechen = Polygone als Ringe in Millionstel Grad relativ zur Blockecke.
Nur flächenhafte Festlegungen; Linien (Trassen, Verbindungen, Siedlungszäsuren) und Punkte bleiben weg.
Einträge mit Kategorie „nicht genehmigt“ (Ostthüringen 2025) bleiben weg, ebenso die Ebene „nicht genehmigt“.
"""
import collections, datetime, json, os, pathlib, re, shutil, subprocess, sys, tempfile

from shapely.geometry import shape, box, mapping
from shapely.validation import make_valid

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'regionalplan_th'
X0, Y0, KANTE = 9.8, 50.15, 0.05

PLAENE = {
    'M': 'Regionalplan Mittelthüringen (2011)',
    'N': 'Regionalplan Nordthüringen (2012)',
    'O': 'Regionalplan Ostthüringen (2025)',
    'S': 'Regionalplan Südwestthüringen (2012)',
    'W': 'Sachlicher Teilplan Windenergie Ostthüringen (2020)',
}
ORDNER = {'RP-M_2011': 'M', 'RP-N_2012': 'N', 'RP-O_2025': 'O', 'RP-S_2012': 'S', 'STP-O_2020': 'W'}
# Ebene (Dateiname ohne Präfix) -> (Thema, Festlegung)
EBENEN = {
    'Freiraumsicherung_Vorrang': ('Freiraumsicherung', 'Vorranggebiet'),
    'Freiraumsicherung_Vorbehalt': ('Freiraumsicherung', 'Vorbehaltsgebiet'),
    'Freiraumpotenzial_Vorbehalt': ('Freiraumpotenzial', 'Vorbehaltsgebiet'),
    'Hochwasserschutz_Vorrang': ('Hochwasserschutz', 'Vorranggebiet'),
    'Hochwasserschutz_Vorbehalt': ('Hochwasserschutz', 'Vorbehaltsgebiet'),
    'Hochwasserrisiko_Vorrang': ('Hochwasserrisiko', 'Vorranggebiet'),
    'Hochwasserrisiko_Vorbehalt': ('Hochwasserrisiko', 'Vorbehaltsgebiet'),
    'Landwirtschaftliche_Bodennutzung_Vorrang': ('Landwirtschaftliche Bodennutzung', 'Vorranggebiet'),
    'Landwirtschaftliche_Bodennutzung_Vorbehalt': ('Landwirtschaftliche Bodennutzung', 'Vorbehaltsgebiet'),
    'Rohstoffe_Vorrang': ('Rohstoffe', 'Vorranggebiet'),
    'Rohstoffe_Vorbehalt': ('Rohstoffe', 'Vorbehaltsgebiet'),
    'Waldmehrung_Vorrang': ('Waldmehrung', 'Vorranggebiet'),
    'Waldmehrung_Vorbehalt': ('Waldmehrung', 'Vorbehaltsgebiet'),
    'Tourismus_und_Erholung_Vorbehalt': ('Tourismus und Erholung', 'Vorbehaltsgebiet'),
    'Windenergie_Vorrang': ('Windenergie', 'Vorranggebiet'),
    'VR_Wind_OT': ('Windenergie', 'Vorranggebiet'),
    'Großflächige_Industrieansiedlungen': ('Industrie und Gewerbe', 'Vorranggebiet Großflächige Industrieansiedlungen'),
    'Regional_bedeutsame_Industrie-_und_Gewerbeansiedlungen': ('Industrie und Gewerbe', 'Vorranggebiet Regional bedeutsame Industrie- und Gewerbeansiedlungen'),
    'Regional_bedeutsame_Industrie_und_Gewerbeansiedlungen': ('Industrie und Gewerbe', 'Vorranggebiet Regional bedeutsame Industrie- und Gewerbeansiedlungen'),
    'Regional_bedeutsame_Konversions_und_Brachfl_Vorbehalt': ('Konversions- und Brachflächen', 'Vorbehaltsgebiet'),
    'Pumpspeicherkraftwerk_Leutenberg_Probstzella': ('Energie', 'Vorranggebiet Pumpspeicherkraftwerk Leutenberg/Probstzella'),
    'Standortsicherung_für_Talsperren_(F)': ('Hochwasserschutz', 'Standortsicherung für Talsperren'),
}
# Ebenen, die bewusst wegbleiben: VR_Wind_OT_Höhe200m (Teilmenge von VR_Wind_OT, Bedeutung im Datensatz nicht erklärt), nicht_genehmigt


def ebene(dateiname):
    n = re.sub(r'#U([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), dateiname)
    return re.sub(r'^DB_(ETRS89_)?(M|N|O|SW)_', '', n[:-4])


def lies(pfad):
    with tempfile.TemporaryDirectory() as t:
        z = pathlib.Path(t) / 'e.geojson'
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-dim', 'XY', '-lco', 'COORDINATE_PRECISION=6', '-nln', 'e', str(z), pfad], check=True, capture_output=True)
        return json.loads(z.read_text(encoding='utf-8'))['features']


def feld(p, *namen):
    for n in namen:
        for k, v in p.items():
            if k.lower() == n and v not in (None, ''):
                return str(v).strip()
    return None


def main(wurzel):
    bloecke, zahl, ohne = collections.defaultdict(list), collections.Counter(), set()
    for dp, _, dateien in os.walk(os.fsencode(wurzel)):
        plan = next((v for k, v in ORDNER.items() if k.encode() in dp), None)
        for b in sorted(dateien):
            if not b.endswith(b'.shp'):
                continue
            name = ebene(b.decode('cp437') if not re.match(rb'^[\x00-\x7f]*$', b) else b.decode())
            if name not in EBENEN:
                ohne.add(name); continue
            thema, fest = EBENEN[name]
            for f in lies(os.fsdecode(os.path.join(dp, b))):
                p, g = f.get('properties') or {}, f.get('geometry')
                if not g or g['type'] not in ('Polygon', 'MultiPolygon') or (feld(p, 'kategorie') or '') == 'nicht genehmigt':
                    continue
                nr = feld(p, 'name'); bez = feld(p, 'bezeichnun', 'bezeichn', 'bez')
                if bez and nr and bez.startswith(nr + ' - '):
                    bez = bez[len(nr) + 3:]
                if bez and nr and bez == nr:
                    bez = None
                geo = make_valid(make_valid(shape(g)).simplify(0.00003))
                x1, y1, x2, y2 = geo.bounds
                zahl[plan] += 1
                for ix in range(int((x1 - X0) // KANTE), int((x2 - X0) // KANTE) + 1):
                    for iy in range(int((y1 - Y0) // KANTE), int((y2 - Y0) // KANTE) + 1):
                        bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                        teil = geo.intersection(box(bx, by, bx + KANTE, by + KANTE))
                        polys = [q for q in getattr(teil, 'geoms', [teil]) if q.geom_type == 'Polygon' and not q.is_empty]
                        polys += [r for q in getattr(teil, 'geoms', []) if q.geom_type == 'MultiPolygon' for r in q.geoms]
                        if not polys:
                            continue
                        fl = [[[v for x, y in ring.coords for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for ring in [q.exterior, *q.interiors]] for q in polys]
                        bloecke[(ix, iy)].append([plan, thema, fest, nr, bez, fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'Regionale Planungsgemeinschaften Thüringens, Regionalpläne über das Geoportal Thüringen (TLBG)',
            'quelle_url': 'https://www.geoproxy.geoportal-th.de/download-service/opendata/raumordnung/RP_TH_komplett.zip', 'lizenz': 'CC BY 4.0',
            'plaene': PLAENE, 'abruf': datetime.date.today().isoformat(), 'x0': X0, 'y0': Y0, 'kante_grad': KANTE,
            'bloecke': sorted('%d_%d' % k for k in bloecke), 'anzahl': sum(zahl.values()), 'je_plan': dict(zahl)}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Flächen,', len(bloecke), 'Blöcke,', dict(zahl))
    print('nicht übernommen:', sorted(ohne))


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
