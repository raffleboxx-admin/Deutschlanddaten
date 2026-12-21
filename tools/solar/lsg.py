#!/usr/bin/env python3
"""Landschaftsschutzgebiete in das Raster der Flächensuche eintragen -> public/data/solarflaeche/

Setzt Bit 16 in Byte 4 jeder Zelle (Byte 4 trägt sonst die Ausrichtung des Hangs aus tools/solar/hang.py in den Bits 0–3; 255 heißt
weiterhin „kein Wert“). Deshalb nach hang.py laufen lassen. Landschaftsschutz ist nur ein Hinweis, kein Ausschluss: Ob ein Solarpark
im Landschaftsschutzgebiet zulässig ist, regelt die jeweilige Schutzverordnung.

Quelle: EEA, Nationally designated areas (NatDA, früher CDDA), Kartendienst ProtectedSites/CDDA_Dyna_LAEA, Ebene 4, Bezeichnungstyp
DE07 (Landschaftsschutzgebiet), von Deutschland gemeldet. Lizenz laut Katalog der EEA: CC BY 4.0. Abfrage in Seiten zu 100,
Geometrie in EPSG:3035, auf 20 m vereinfacht.

Braucht GDAL und numpy. Aufruf: python3 tools/solar/lsg.py <ordner>
"""
import gzip, json, pathlib, sys, tempfile, datetime
import numpy as np

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
sys.path.insert(0, str(WURZEL / 'tools' / 'solar'))
from gemeinsam.buendel import buendeln, lesen  # noqa: E402
from build import raster, NX, NY, B, ZIEL  # noqa: E402
from natura import abrufen  # noqa: E402

DIENST = 'https://bio.discomap.eea.europa.eu/arcgis/rest/services/ProtectedSites/CDDA_Dyna_LAEA/MapServer/4/query'
LSG = 16


def main():
    ordner = pathlib.Path(sys.argv[1]); ordner.mkdir(parents=True, exist_ok=True)
    gj = abrufen(ordner, DIENST, "designationTypeCode='DE07'", 'siteName,designationTypeCode', 'lsg_de.geojson', 9000)
    with tempfile.TemporaryDirectory(dir=ordner) as t:
        lsg = raster(pathlib.Path(t), gj, 'lsg')
    da = {}
    for p in (ZIEL / 'b').glob('pack-*.bin'):
        da.update(lesen(p))
    for p in (ZIEL / 'b').glob('*.bin.gz'):
        da[p.name] = p.read_bytes()
    n = B * B
    for p in (ZIEL / 'b').iterdir(): p.unlink()
    zellen = 0
    for name, roh in da.items():
        bx, by = map(int, name.split('.')[0].split('_'))
        a = np.frombuffer(gzip.decompress(roh), np.uint8).copy()
        assert len(a) == 4 * n, 'erst hang.py laufen lassen'
        s = (slice(by * B, (by + 1) * B), slice(bx * B, (bx + 1) * B))
        b4 = a[3 * n:]; l = lsg[s].ravel() & ((a[n:2 * n] & 128) > 0)
        b4[:] = np.where(b4 == 255, 255, (b4 & 15) | (l * np.uint8(LSG)))
        zellen += int(l.sum())
        (ZIEL / 'b' / name).write_bytes(gzip.compress(a.tobytes(), 9, mtime=0))
    meta = json.loads((ZIEL / 'meta.json').read_text())
    meta['hangneigung']['byte4'] = 'Bits 0–3: 0 eben, 1 N, 2 NO, 3 O, 4 SO, 5 S, 6 SW, 7 W, 8 NW; Bit 16: Landschaftsschutzgebiet; 255 kein Wert'
    meta['landschaftsschutz_km2'] = round(zellen / 100)
    meta['quellen'] = [q for q in meta['quellen'] if 'designated' not in q['name']] + [
        {'name': 'EEA, Nationally designated areas (NatDA/CDDA): Landschaftsschutzgebiete in Deutschland (Bezeichnungstyp DE07), über den Kartendienst ProtectedSites/CDDA_Dyna_LAEA', 'lizenz': 'CC BY 4.0', 'vermerk': '© European Environment Agency (EEA)', 'url': 'https://www.eea.europa.eu/data-and-maps/data/nationally-designated-areas-national-cdda-14'}]
    meta['hinweis'] = meta['hinweis'].replace('Nicht abgezogen: Landschaftsschutzgebiete,', 'Nicht abgezogen, nur genannt: Landschaftsschutzgebiete (EEA);')
    meta['abruf_landschaftsschutz'] = datetime.date.today().isoformat()
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print('Blöcke', len(da), 'Landschaftsschutz km²', meta['landschaftsschutz_km2'], flush=True)
    buendeln(['/data/solarflaeche/b/'])


if __name__ == '__main__':
    main()
