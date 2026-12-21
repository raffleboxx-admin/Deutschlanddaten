#!/usr/bin/env python3
"""Natura 2000 (FFH- und Vogelschutzgebiete) in das Raster der Flächensuche eintragen -> public/data/solarflaeche/

Ergänzt die vorhandenen Blöcke von tools/solar/build.py, ohne DLM250 und VG250 neu zu laden: Byte 2 jeder Zelle bekommt Bit 6 (Wert 64)
für „liegt in einem Natura-2000-Gebiet“. Die Kacheln der Flächenkulisse werden neu gezeichnet, Natura-2000-Zellen gelten als Ausschluss.

Quelle: EEA, Natura 2000 (Stand Ende 2024), ArcGIS-Dienst ProtectedSites/Natura2000Sites, Ebene 2 (FFH- und Vogelschutzgebiete), nur
MS = 'DE'. Lizenz laut Datahub der EEA: CC BY 4.0, Rechteinhaber Generaldirektion Umwelt der EU-Kommission. Der Download der EEA
(sdi.eea.europa.eu) antwortete am 17. und 21. Dezember 2026 mit 503, deshalb der Weg über den Kartendienst (Abfrage mit Seiten zu 100,
Geometrie in EPSG:3035, auf 20 m vereinfacht).

Braucht GDAL und numpy. Aufruf: python3 tools/solar/natura.py <ordner>   (der Ordner nimmt die Abrufe auf)
"""
import datetime, gzip, json, pathlib, sys, tempfile, time, urllib.parse, urllib.request
import numpy as np

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
sys.path.insert(0, str(WURZEL / 'tools' / 'solar'))
from gemeinsam.buendel import buendeln, lesen  # noqa: E402
from build import raster, kacheln, NX, NY, B, ZIEL, UA  # noqa: E402

DIENST = 'https://bio.discomap.eea.europa.eu/arcgis/rest/services/ProtectedSites/Natura2000Sites/MapServer/2/query'
NATURA = 64  # Bit in Byte 2


def abrufen(ordner, dienst=None, wo="MS='DE'", felder='SITECODE,SITENAME,SITETYPE', datei='natura2000_de.geojson', mindestens=5000):
    dienst = dienst or DIENST
    ziel = ordner / datei
    if ziel.exists() and ziel.stat().st_size > 1000:
        return ziel
    alle, start = [], 0
    while True:
        q = urllib.parse.urlencode({'where': wo, 'outFields': felder, 'outSR': 3035, 'maxAllowableOffset': 20,
                                    'resultOffset': start, 'resultRecordCount': 100, 'orderByFields': 'OBJECTID', 'f': 'geojson'})
        for v in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(dienst + '?' + q, headers=UA), timeout=300) as r:
                    d = json.loads(r.read()); break
            except Exception as e:  # noqa: BLE001
                if v == 3: raise
                print('  neuer Versuch', start, e, flush=True); time.sleep(5 * (v + 1))
        f = d.get('features') or []
        alle += f; start += len(f)
        print('  Abruf:', start, flush=True)
        if len(f) < 100:
            break
    assert len(alle) > mindestens, len(alle)
    ziel.write_text(json.dumps({'type': 'FeatureCollection', 'crs': {'type': 'name', 'properties': {'name': 'urn:ogc:def:crs:EPSG::3035'}}, 'features': alle}))
    return ziel


def bloecke_lesen():
    m = np.zeros((NY, NX), np.uint8); d2 = np.zeros((NY, NX), np.uint8); da = {}
    for p in (ZIEL / 'b').glob('pack-*.bin'):
        da.update(lesen(p))
    for p in (ZIEL / 'b').glob('*.bin.gz'):
        da[p.name] = p.read_bytes()
    for name, roh in da.items():
        bx, by = map(int, name.split('.')[0].split('_'))
        a = np.frombuffer(gzip.decompress(roh), np.uint8)
        s = (slice(by * B, (by + 1) * B), slice(bx * B, (bx + 1) * B))
        m[s] = a[:B * B].reshape(B, B); d2[s] = a[B * B:].reshape(B, B)
    return m, d2, len(da)


def main():
    ordner = pathlib.Path(sys.argv[1]); ordner.mkdir(parents=True, exist_ok=True)
    gj = abrufen(ordner)
    m, d2, n = bloecke_lesen()
    print('Blöcke gelesen:', n, flush=True)
    with tempfile.TemporaryDirectory(dir=ordner) as t:
        nat = raster(pathlib.Path(t), gj, 'natura')
    land = (d2 & 128) > 0
    d2 = (d2 & np.uint8(255 - NATURA)) | ((nat & land) * np.uint8(NATURA))
    aus = ((m & (8 | 16 | 32 | 64 | 128)) > 0) | ((d2 & NATURA) > 0)
    klasse = np.zeros((NY, NX), np.uint8)
    klasse[(m & 4) > 0] = 3; klasse[(m & 1) > 0] = 2; klasse[(m & 2) > 0] = 1; klasse[aus] = 0
    for p in (ZIEL / 'b').iterdir(): p.unlink()
    bl = 0
    for by in range(NY // B):
        for bx in range(NX // B):
            s = (slice(by * B, (by + 1) * B), slice(bx * B, (bx + 1) * B))
            if not land[s].any():
                continue
            (ZIEL / 'b' / ('%d_%d.bin.gz' % (bx, by))).write_bytes(gzip.compress(np.concatenate([m[s].ravel(), d2[s].ravel()]).tobytes(), 9, mtime=0))
            bl += 1
    meta = json.loads((ZIEL / 'meta.json').read_text())
    meta['bits_byte2'] = {'natura2000': NATURA}
    meta['natura2000_km2'] = round(int((nat & land).sum()) / 100)
    meta['flaeche_km2'].update({'streifen_500m_ohne_ausschluss': round(int(((m & 1) > 0)[~aus & land].sum()) / 100),
                                'streifen_200m_ohne_ausschluss': round(int(((m & 2) > 0)[~aus & land].sum()) / 100),
                                'benachteiligt_ohne_ausschluss': round(int(((m & 4) > 0)[~aus & land].sum()) / 100)})
    meta['quellen'] = [q for q in meta['quellen'] if 'Natura' not in q['name']] + [
        {'name': 'EEA, Natura 2000 (Stand Ende 2024): FFH- und Vogelschutzgebiete in Deutschland, über den Kartendienst ProtectedSites/Natura2000Sites', 'lizenz': 'CC BY 4.0', 'vermerk': '© Europäische Kommission, Generaldirektion Umwelt; EEA', 'url': 'https://www.eea.europa.eu/en/datahub/datahubitem-view/6fc8ad2d-195d-40f4-bdec-576e7d1268e4'}]
    meta['hinweis'] = meta['hinweis'].replace('Abgezogen sind Naturschutzgebiete,', 'Abgezogen sind FFH- und Vogelschutzgebiete (Natura 2000), Naturschutzgebiete,').replace('Nicht abgezogen: FFH- und Vogelschutzgebiete, Landschaftsschutzgebiete,', 'Nicht abgezogen: Landschaftsschutzgebiete,')
    meta['abruf_natura2000'] = datetime.date.today().isoformat()
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print('Blöcke', bl, 'Natura 2000 km²', meta['natura2000_km2'], 'Flächen', meta['flaeche_km2'], flush=True)
    print('Kacheln', kacheln(klasse), flush=True)
    buendeln(['/data/solarflaeche/b/', '/data/solarflaeche/k/'])


if __name__ == '__main__':
    main()
