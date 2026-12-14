#!/usr/bin/env python3
"""Wasserschutz-, Heilquellenschutz- und Überschwemmungsgebiete der WasserBLIcK-Zusammenstellung (BfG) als Flächen in Blöcken
für v1/wasserrecht, nur für die Länder ohne eigenen offenen Dienst dort (Register LAENDER in lib/wasserrecht.js).

Quelle: Bundesanstalt für Gewässerkunde (BfG), WasserBLIcK, nach den Meldungen der Länder (Berichterstattung WRRL und HWRM-RL):
„Wasserschutzgebiete und Heilquellenschutzgebiete in Deutschland“ und „Festgesetzte und vorläufig gesicherte Überschwemmungsgebiete
in Deutschland“, CC BY 4.0 laut Datensatz-Feed (geprüft am 14.12.2026, aktualisiert am 07.10.2026).
Dateien: AM_waterProtectionArea-DE.gdb und AM_floodplain-DE.gdb (EPSG:4258) aus
  https://geoportal.bafg.de/inspire/download/AM/waterProtectionArea/AM_waterProtectionArea-DE_GDB.zip
  https://geoportal.bafg.de/inspire/download/AM/floodplain/AM_floodplain-DE_GDB.zip
(Datensatz-Feeds: .../AM/waterProtectionArea/datasetfeed.xml und .../AM/floodplain/datasetfeed.xml)

Aufruf:  python3 -I tools/wasserschutz_bfg/build.py <Ordner mit beiden .gdb>   (braucht ogr2ogr und shapely)
Ergebnis: public/data/wasserschutz_bfg/meta.json und Blöcke b/<ix>_<iy>.json (0,05 Grad), gebündelt.
Je Block: Liste [art, name, zone, status, stand, verweis, flaechen]; art W (Trinkwasser), H (Heilquelle), U (Überschwemmungsgebiet);
flaechen = Polygone als Ringe in Millionstel Grad relativ zur Blockecke.
"""
import collections, datetime, json, pathlib, re, shutil, subprocess, sys, tempfile
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.validation import make_valid

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'wasserschutz_bfg'
X0, Y0, KANTE = 5.8, 47.2, 0.05
# Kürzel der BfG -> Kennziffer des Landes. Wasserschutzgebiete nur für Länder ohne eigenen Dienst in lib/wasserrecht.js,
# Überschwemmungsgebiete auch für Berlin, Brandenburg und Schleswig-Holstein, deren Landesdienste dort nur Wasserschutzgebiete liefern
LAENDER = {'DEHB': '04', 'DEBW': '08', 'DEMV': '13', 'DEST': '15', 'DEBE': '11', 'DEBB': '12', 'DESH': '01'}
NUR_WSG = ('DEHB', 'DEBW', 'DEMV', 'DEST')
STATUS_WSG = {'F': 'festgesetzt', 'P': 'in Planung oder im Verfahren'}
STATUS_UESG = {'1': 'festgesetzt (§ 76 Abs. 2 WHG)', '2': 'vorläufig gesichert (§ 76 Abs. 3 WHG)'}


def lade(gdb, ebene, laender):
    wo = 'LAND_CD IN (%s)' % ','.join("'%s'" % k for k in laender)
    with tempfile.TemporaryDirectory() as t:
        ziel = pathlib.Path(t) / 'w.geojson'
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-dim', 'XY', '-makevalid', '-nlt', 'MULTIPOLYGON', '-where', wo,
                        '-lco', 'COORDINATE_PRECISION=6', str(ziel), str(gdb), ebene], check=True)
        return json.loads(ziel.read_text(encoding='utf-8'))['features']


# In der Quelle sind einzelne Umlaute zerstört (Ersatzzeichen U+FFFD); bekannte Namen hier richtiggestellt, übrige Ersatzzeichen entfernt
KAPUTT = {'Tegeler Flie\ufffd': 'Tegeler Fließ', 'M\ufffdggelspree': 'Müggelspree'}


def t(v):
    v = re.sub(r'\s+', ' ', str(v)).strip() if v is not None else ''
    for a, b in KAPUTT.items():
        v = v.replace(a, b)
    return v.replace('\ufffd', '') or None


def datum(v):
    v = t(v)
    if not v:
        return None
    m = re.match(r'(\d{4})[-/]?(\d{2})[-/]?(\d{2})', v)
    return '%s-%s-%s' % m.groups() if m else None


def uesg_name(v, bemerkung=None):
    v = t(v)
    if v and re.match(r'^DE[A-Z]{2,6}_', v):  # Kennungen wie DEBB_92 oder DEUESG_DESH_1: Gewässer aus der Bemerkung, sonst die Kennung
        return t(bemerkung) or 'Kennung ' + v
    return re.sub(r'^UE(GEB|SG)_', '', v).replace('_', ' ').strip() if v else None


def main(ordner):
    ordner = pathlib.Path(ordner)
    bloecke, zahl = collections.defaultdict(list), collections.Counter()
    quellen = [(ordner / 'AM_waterProtectionArea-DE.gdb', 'AM_drinkingWaterProtectionArea_DE', 'W'),
               (ordner / 'AM_waterProtectionArea-DE.gdb', 'AM_mineralSpringProtectionArea_DE', 'H'),
               (ordner / 'AM_floodplain-DE.gdb', 'AM_floodplain_DE', 'U')]
    for gdb, ebene, art in quellen:
        for ft in lade(gdb, ebene, LAENDER if art == 'U' else NUR_WSG):
            g, p = ft.get('geometry'), ft.get('properties') or {}
            if not g or g['type'] != 'MultiPolygon':
                continue
            if art == 'U':
                e = [art, uesg_name(p.get('ESTFL_AREA'), p.get('COMMENTS')), None, STATUS_UESG.get(t(p.get('EFLATYPE'))), datum(p.get('INS_WHEN')), None]
            else:
                url = t(p.get('URL'))
                zone = t(p.get('WSG_ZONE'))
                zone = None if zone and ',' in zone else zone  # Baden-Württemberg meldet je Gebiet die Liste aller Zonen, nicht die Zone der Fläche
                e = [art, t(p.get('NAME')), zone, STATUS_WSG.get(t(p.get('AREASTATUS'))), datum(p.get('DELIVERY')),
                     url if url and re.match(r'^https?://\S+$', url) else None]
            if not e[1]:
                continue
            zahl[(LAENDER[p['LAND_CD']], art)] += 1
            form = make_valid(make_valid(MultiPolygon([Polygon(q[0], q[1:]) for q in g["coordinates"]])).simplify(0.00003))  # rund 3 m, danach wieder gültig machen
            x1, y1, x2, y2 = form.bounds
            for ix in range(int((x1 - X0) // KANTE), int((x2 - X0) // KANTE) + 1):
                for iy in range(int((y1 - Y0) // KANTE), int((y2 - Y0) // KANTE) + 1):
                    bx, by = X0 + ix * KANTE, Y0 + iy * KANTE
                    teil = form.intersection(box(bx, by, bx + KANTE, by + KANTE))
                    stuecke = [s for s in getattr(teil, 'geoms', [teil]) if s.geom_type == 'Polygon' and not s.is_empty and s.area > 0]
                    if not stuecke:
                        continue
                    fl = [[[v for x, y in r.coords for v in (round((x - bx) * 1e6), round((y - by) * 1e6))] for r in [s.exterior, *s.interiors]] for s in stuecke]
                    bloecke[(ix, iy)].append(e + [fl])
    shutil.rmtree(ZIEL, ignore_errors=True)
    (ZIEL / 'b').mkdir(parents=True)
    for (ix, iy), l in bloecke.items():
        (ZIEL / 'b' / ('%d_%d.json' % (ix, iy))).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    je = {kz: {'trinkwasser': zahl[(kz, 'W')], 'heilquellen': zahl[(kz, 'H')], 'ueberschwemmung': zahl[(kz, 'U')]} for kz in LAENDER.values()}
    meta = {'quelle': 'Bundesanstalt für Gewässerkunde (BfG), WasserBLIcK, nach den Meldungen der Länder: Wasserschutzgebiete und Heilquellenschutzgebiete; '
                      'festgesetzte und vorläufig gesicherte Überschwemmungsgebiete',
            'quelle_url': 'https://geoportal.bafg.de/inspire/download/AM/', 'lizenz': 'CC BY 4.0', 'stand': '2026-10-07',
            'abruf': datetime.date.today().isoformat(), 'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'je_land': je,
            'bloecke': sorted('%d_%d' % k for k in bloecke), 'anzahl': sum(zahl.values())}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Flächen,', len(bloecke), 'Blöcke'); print(je)


if __name__ == '__main__':
    main(sys.argv[1])
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
