#!/usr/bin/env python3
"""Flächensuche Freiflächen-Solar: Vorprüfung auf dem 100-m-Raster für ganz Deutschland -> public/data/solarflaeche/

Wunsch des Nutzers (17. Dezember 2026), Recherche docs/recherche/flaechensuche-2026-12.md. Vorprüfung, keine Aussage über Genehmigung,
Zuschlag oder Netzanschluss.

Raster: ETRS89-LAEA (EPSG:3035), 100 m, Ursprung wie das Klimaraster der Seite (x0 4031000, y0 2689000), 6720 × 8640 Zellen.
Je Zelle zwei Byte:
  Byte 1 (Merkmale): 1 Streifen bis 500 m an Autobahn oder Schienenweg (EEG § 37 Abs. 1 Nr. 2 Buchst. c, gemessen ab Achse, gerastert)
                     2 Streifen bis 200 m (§ 35 Abs. 1 Nr. 8 Buchst. b BauGB; hier für alle Schienenwege, das Gesetz verlangt Strecken
                       des übergeordneten Netzes mit mindestens zwei Hauptgleisen)
                     4 landwirtschaftlich benachteiligtes Gebiet (nur Brandenburg, Nordrhein-Westfalen, Saarland offen)
                     8 Naturschutzgebiet, Nationalpark oder Biosphärenreservat (DLM250)      16 Truppenübungsplatz (DLM250, Sonstiges Recht)
                     32 Wald   64 Gewässer   128 Siedlung, Industrie- und Gewerbefläche, Friedhof, Sport- und Freizeitfläche, besondere Funktion
  Byte 2: Bit 0–4 Abstand zur nächsten Autobahn oder Bahnstrecke in 100-m-Stufen (0–30, 31 = weiter als 3 km), Bit 5 nächste ist eine
          Bahnstrecke, Bit 7 Zelle liegt in Deutschland.
Blöcke zu 100 × 100 Zellen, gzip, unter public/data/solarflaeche/b/{bx}_{by}.bin.gz (gebündelt). Dazu meta.json und die Umspannwerke ab
110 kV aus OpenStreetMap (umspannwerke.json).

Kacheln (Web-Mercator, z5–z11, PNG mit Farbtabelle) unter public/data/solarflaeche/k/{z}_{x}_{y}.png (gebündelt, über /api/v1/solarkachel):
  1 Streifen bis 200 m, 2 Streifen 200–500 m, 3 benachteiligtes Gebiet außerhalb der Streifen; jeweils nur ohne Ausschluss.
FFH- und Vogelschutzgebiete (Natura 2000) trägt danach tools/solar/natura.py ein (Bit 64 im zweiten Byte); nach jedem Lauf dieses Skripts
auch natura.py laufen lassen. Landschaftsschutzgebiete sind nicht abgezogen; die Prüfung am Punkt fragt sie beim BfN ab.

Braucht GDAL (ogr2ogr, gdal_rasterize, gdal_translate) und numpy.
Aufruf: python3 tools/solar/build.py <ordner>   (der Ordner nimmt die Downloads auf; vorhandene Dateien werden wiederverwendet)
"""
import datetime, gzip, json, math, pathlib, struct, subprocess, sys, tempfile, urllib.parse, urllib.request, zipfile, zlib
import numpy as np

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import buendeln  # noqa: E402

X0, Y0, Z, NX, NY, B = 4031000, 2689000, 100, 6720, 8640, 100
ZIEL = WURZEL / 'public/data/solarflaeche'
KACHELN = ZIEL / 'k'  # flach {z}_{x}_{y}.png, gebündelt je Zoomstufe und Spalte; ausgeliefert über /api/v1/solarkachel
UA = {'User-Agent': 'opendata-client'}
QUELLEN = {
    'dlm250': ('https://daten.gdz.bkg.bund.de/produkte/dlm/dlm250/aktuell/dlm250.utm32s.shape.ebenen.zip', 'dlm250.zip'),
    'vg250': ('https://daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/vg250_01-01.utm32s.gpkg.ebenen.zip', 'vg250.zip'),
    'bb': ('https://data.geobasis-bb.de/geofachdaten/Landwirtschaft/bengeb.zip', 'ben_bb.zip'),
    'nw': ('https://www.opengeodata.nrw.de/produkte/umwelt_klima/bodennutzung/landwirtschaft/BENA_EPSG25832_Shape.zip', 'ben_nw.zip'),
    'sl': ('https://geoportal.saarland.de/arcgis/services/Internet/Landwirtschaft/MapServer/WFSServer?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=Landwirtschaft:ben_Gebiete_Gde_2023', 'ben_sl.gml'),
}
OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
UW_ABFRAGE = '[out:json][timeout:600];(node["power"="substation"]["voltage"](47.2,5.8,55.1,15.1);way["power"="substation"]["voltage"](47.2,5.8,55.1,15.1);relation["power"="substation"]["voltage"](47.2,5.8,55.1,15.1););out center tags;'


def holen(url, ziel, timeout=900):
    if ziel.exists() and ziel.stat().st_size > 1000:
        return ziel
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        ziel.write_bytes(r.read())
    return ziel


def entpacken(z, ordner):
    if not ordner.exists():
        zipfile.ZipFile(z).extractall(ordner)
    return ordner


def lauf(*cmd):
    subprocess.run([str(c) for c in cmd], check=True, stdout=subprocess.DEVNULL)


def raster(tmp, quelle, name, where=None, layer=None, linien=False):
    """Vektor -> 0/1-Raster (numpy, Zeile 0 = Süden). Erst nach EPSG:3035, dann rastern."""
    g = tmp / (name + '.gpkg')
    cmd = ['ogr2ogr', '-f', 'GPKG', '-t_srs', 'EPSG:3035', '-nln', 'x', '-nlt', 'PROMOTE_TO_MULTI', g, quelle]
    if layer:
        cmd.append(layer)
    if where:
        cmd[1:1] = ['-where', where]
    lauf(*cmd)
    tif = tmp / (name + '.tif')
    lauf('gdal_rasterize', '-l', 'x', '-burn', '1', '-ot', 'Byte', '-init', '0', '-te', X0, Y0, X0 + NX * Z, Y0 + NY * Z, '-tr', Z, Z,
         *(['-at'] if linien else []), g, tif)
    roh = tmp / (name + '.bin')
    lauf('gdal_translate', '-q', '-of', 'ENVI', tif, roh)
    a = np.fromfile(roh, dtype=np.uint8).reshape(NY, NX)
    return np.flipud(a).astype(bool)


def abstand(m, bis):
    """Abstand in Zellen (Achteck-Näherung) bis 'bis'; weiter weg = bis + 1."""
    d = np.full(m.shape, bis + 1, np.uint8); d[m] = 0; cur = m.copy()
    for r in range(1, bis + 1):
        nb = cur.copy()
        nb[1:, :] |= cur[:-1, :]; nb[:-1, :] |= cur[1:, :]; nb[:, 1:] |= cur[:, :-1]; nb[:, :-1] |= cur[:, 1:]
        if r % 2 == 0:
            nb[1:, 1:] |= cur[:-1, :-1]; nb[1:, :-1] |= cur[:-1, 1:]; nb[:-1, 1:] |= cur[1:, :-1]; nb[:-1, :-1] |= cur[1:, 1:]
        d[nb & ~cur] = r; cur = nb
    return d


# LAEA (EPSG:3035) vorwärts, wie lib/gitter.js
def laea(lon, lat):
    a, e2 = 6378137.0, 0.0066943800229
    e = math.sqrt(e2); lat0, lon0 = math.radians(52), math.radians(10)
    def q(p):
        s = np.sin(p); return (1 - e2) * (s / (1 - e2 * s * s) - (1 / (2 * e)) * np.log((1 - e * s) / (1 + e * s)))
    qp, q0 = q(math.pi / 2), q(lat0)
    beta0 = math.asin(q0 / qp); Rq = a * math.sqrt(qp / 2)
    D = a * (math.cos(lat0) / math.sqrt(1 - e2 * math.sin(lat0) ** 2)) / (Rq * math.cos(beta0))
    la, lo = np.radians(lat), np.radians(lon)
    beta = np.arcsin(q(la) / qp); dl = lo - lon0
    Bb = Rq * np.sqrt(2 / (1 + math.sin(beta0) * np.sin(beta) + math.cos(beta0) * np.cos(beta) * np.cos(dl)))
    x = 4321000 + Bb * D * np.cos(beta) * np.sin(dl)
    y = 3210000 + (Bb / D) * (math.cos(beta0) * np.sin(beta) - math.sin(beta0) * np.cos(beta) * np.cos(dl))
    return x, y


def png(pfad, idx, farben):
    """PNG mit Farbtabelle (Farbtyp 3) und Transparenz; idx: uint8 256×256."""
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    roh = b''.join(b'\x00' + idx[r].tobytes() for r in range(idx.shape[0]))
    plte = b''.join(bytes(c[:3]) for c in farben); trns = bytes(c[3] for c in farben)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', idx.shape[1], idx.shape[0], 8, 3, 0, 0, 0))
                     + chunk(b'PLTE', plte) + chunk(b'tRNS', trns) + chunk(b'IDAT', zlib.compress(roh, 9)) + chunk(b'IEND', b''))


def kacheln(klasse, zmin=5, zmax=11):
    """klasse: uint8 (Zeile 0 = Süden), 0 = leer. Web-Mercator-Kacheln für den Rahmen Deutschlands."""
    farben = [(0, 0, 0, 0), (34, 170, 90, 200), (110, 220, 140, 170), (215, 230, 90, 150)]
    n = 0
    KACHELN.mkdir(parents=True, exist_ok=True)
    for p in list(KACHELN.iterdir()): p.unlink()
    for z in range(zmin, zmax + 1):
        N = 2 ** z
        tx = lambda lon: int((lon + 180) / 360 * N)
        ty = lambda lat: int((1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * N)
        for x in range(tx(5.8), tx(15.1) + 1):
            for y in range(ty(55.1), ty(47.2) + 1):
                px = (x + (np.arange(256) + 0.5) / 256) / N * 360 - 180
                py = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y + (np.arange(256) + 0.5) / 256) / N))))
                LON, LAT = np.meshgrid(px, py)
                X, Y = laea(LON, LAT)
                cx = np.floor((X - X0) / Z).astype(np.int64); cy = np.floor((Y - Y0) / Z).astype(np.int64)
                ok = (cx >= 0) & (cy >= 0) & (cx < NX) & (cy < NY)
                idx = np.zeros((256, 256), np.uint8)
                idx[ok] = klasse[cy[ok], cx[ok]]
                if idx.any():
                    png(KACHELN / ('%d_%d_%d.png' % (z, x, y)), idx, farben); n += 1
        print('  Kacheln bis z%d: %d' % (z, n), flush=True)
    return n


def umspannwerke(ordner, land):
    f = ordner / 'umspannwerke_osm.json'
    if not f.exists():
        for u in OVERPASS:
            try:
                b = urllib.request.urlopen(urllib.request.Request(u, data=urllib.parse.urlencode({'data': UW_ABFRAGE}).encode(), headers=UA), timeout=900).read()
                json.loads(b); f.write_bytes(b); break
            except Exception as e:  # noqa: BLE001
                print('  Overpass', u, e, flush=True)
    d = json.loads(f.read_text())
    aus = []
    for e in d['elements']:
        t = e.get('tags', {})
        if t.get('substation') in ('traction', 'industrial', 'minor_distribution'):
            continue
        kv = []
        for v in str(t.get('voltage', '')).replace(',', ';').split(';'):
            try: kv.append(int(float(v)))
            except ValueError: pass
        if not kv or max(kv) < 110000:
            continue
        lat, lon = (e['lat'], e['lon']) if 'lat' in e else (e['center']['lat'], e['center']['lon'])
        x, y = laea(np.array([lon]), np.array([lat])); cx, cy = int((x[0] - X0) // Z), int((y[0] - Y0) // Z)
        if not (0 <= cx < NX and 0 <= cy < NY and land[cy, cx]):
            continue
        aus.append([round(lon, 5), round(lat, 5), max(kv) // 1000, (t.get('name') or '')[:80] or None])
    return aus, d.get('osm3s', {}).get('timestamp_osm_base')


def main():
    ordner = pathlib.Path(sys.argv[1]); ordner.mkdir(parents=True, exist_ok=True)
    dat = {k: holen(u, ordner / n) for k, (u, n) in QUELLEN.items()}
    dlm = next(entpacken(dat['dlm250'], ordner / 'dlm250').rglob('dlm250_ebenen'))
    vg = next(entpacken(dat['vg250'], ordner / 'vg250').rglob('DE_VG250.gpkg'))
    bb = next(entpacken(dat['bb'], ordner / 'ben_bb').rglob('*.shp')); nw = next(entpacken(dat['nw'], ordner / 'ben_nw').rglob('*.shp'))
    with tempfile.TemporaryDirectory(dir=ordner) as t:
        t = pathlib.Path(t)
        print('rastern …', flush=True)
        land = raster(t, vg, 'land', where='GF = 4', layer='vg250_sta')
        autobahn = raster(t, dlm / 'ver01_l.shp', 'autobahn', where="WDM = '1301'", linien=True)
        schiene = raster(t, dlm / 'ver03_l.shp', 'schiene', where="OBJART_TXT = 'AX_Bahnstrecke' AND (BKT LIKE '%1100%' OR BKT LIKE '%1101%' OR BKT LIKE '%1102%' OR BKT LIKE '%1104%')", linien=True)
        schutz = raster(t, dlm / 'geb03_f.shp', 'schutz', where="ADF IN ('1621', '1670', '1690')")
        militaer = raster(t, dlm / 'geb03_f.shp', 'militaer', where="ADF = '4720'")
        wald = raster(t, dlm / 'veg02_f.shp', 'wald')
        wasser = raster(t, dlm / 'gew01_f.shp', 'wasser')
        siedlung = raster(t, dlm / 'sie02_f.shp', 'siedlung', where="OBJART_TXT IN ('AX_Siedlungsflaeche', 'AX_IndustrieUndGewerbeflaeche', 'AX_Friedhof', 'AX_SportFreizeitUndErholungsflaeche', 'AX_FlaecheBesondererFunktionalerPraegung')")
        ben = raster(t, bb, 'ben_bb') | raster(t, nw, 'ben_nw') | raster(t, dat['sl'], 'ben_sl')
    print('Abstände …', flush=True)
    da, ds = abstand(autobahn, 30), abstand(schiene, 30)
    dmin = np.minimum(da, ds)
    m = np.zeros((NY, NX), np.uint8)
    m |= (dmin <= 5) * np.uint8(1); m |= (dmin <= 2) * np.uint8(2); m |= ben * np.uint8(4); m |= schutz * np.uint8(8); m |= militaer * np.uint8(16)
    m |= wald * np.uint8(32); m |= wasser * np.uint8(64); m |= siedlung * np.uint8(128)
    m[~land] = 0
    d2 = np.minimum(dmin, 31).astype(np.uint8) | ((ds < da) * np.uint8(32)) | (land * np.uint8(128))
    d2[~land] = 0
    aus = (m & (8 | 16 | 32 | 64 | 128)) > 0
    klasse = np.zeros((NY, NX), np.uint8)
    klasse[(m & 4) > 0] = 3; klasse[(m & 1) > 0] = 2; klasse[(m & 2) > 0] = 1; klasse[aus] = 0
    # Blöcke
    (ZIEL / 'b').mkdir(parents=True, exist_ok=True)
    for p in (ZIEL / 'b').iterdir(): p.unlink()
    bl = 0
    for by in range(NY // B):
        for bx in range(NX // B):
            s = (slice(by * B, (by + 1) * B), slice(bx * B, (bx + 1) * B))
            if not land[s].any():
                continue
            (ZIEL / 'b' / ('%d_%d.bin.gz' % (bx, by))).write_bytes(gzip.compress(np.concatenate([m[s].ravel(), d2[s].ravel()]).tobytes(), 9, mtime=0))
            bl += 1
    uw, uw_stand = umspannwerke(ordner, land)
    (ZIEL / 'umspannwerke.json').write_text(json.dumps({'quelle': '© OpenStreetMap-Mitwirkende, Umspannwerke (power=substation) mit Spannung ab 110 kV, ohne Bahnstrom-, Industrie- und Ortsnetzstationen', 'lizenz': 'ODbL 1.0', 'stand': uw_stand, 'felder': ['lon', 'lat', 'kv', 'name'], 'umspannwerke': uw}, ensure_ascii=False, separators=(',', ':')))
    zellen = int(land.sum())
    meta = {
        'raster': {'crs': 'EPSG:3035', 'x0': X0, 'y0': Y0, 'zelle_m': Z, 'spalten': NX, 'zeilen': NY, 'block': B},
        'bits': {'streifen_500m': 1, 'streifen_200m': 2, 'benachteiligt': 4, 'schutzgebiet': 8, 'truppenuebungsplatz': 16, 'wald': 32, 'gewaesser': 64, 'siedlung': 128},
        'benachteiligt_laender': ['Brandenburg', 'Nordrhein-Westfalen', 'Saarland'],
        'flaeche_km2': {'streifen_500m_ohne_ausschluss': round(int(((m & 1) > 0)[~aus & land].sum()) / 100), 'streifen_200m_ohne_ausschluss': round(int(((m & 2) > 0)[~aus & land].sum()) / 100),
                        'benachteiligt_ohne_ausschluss': round(int(((m & 4) > 0)[~aus & land].sum()) / 100), 'deutschland': round(zellen / 100)},
        'bloecke': bl, 'umspannwerke': len(uw),
        'quellen': [
            {'name': 'BKG, Digitales Landschaftsmodell 1:250.000 (DLM250): Autobahnen, Bahnstrecken, Wald, Gewässer, Siedlung, Schutzgebiete', 'lizenz': 'dl-de/by-2-0', 'vermerk': '© GeoBasis-DE / BKG (2025)', 'url': QUELLEN['dlm250'][0]},
            {'name': 'BKG, Verwaltungsgebiete 1:250.000 (VG250): Staatsgebiet', 'lizenz': 'dl-de/by-2-0', 'vermerk': '© GeoBasis-DE / BKG (2025)', 'url': QUELLEN['vg250'][0]},
            {'name': 'Land Brandenburg: Benachteiligtes Gebiet', 'lizenz': 'dl-de/by-2-0', 'url': QUELLEN['bb'][0]},
            {'name': 'Land Nordrhein-Westfalen: Landwirtschaftlich benachteiligte Gebiete', 'lizenz': 'dl-de/by-2-0', 'url': QUELLEN['nw'][0]},
            {'name': 'Saarland: benachteiligte Gebiete je Gemeinde (2023)', 'lizenz': 'CC BY 4.0', 'url': QUELLEN['sl'][0]},
            {'name': 'OpenStreetMap: Umspannwerke ab 110 kV', 'lizenz': 'ODbL 1.0', 'vermerk': '© OpenStreetMap-Mitwirkende'},
        ],
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Vorprüfung auf einem 100-m-Raster aus Übersichtsdaten (1:250.000), keine Aussage über Genehmigung, Förderung, Zuschlag oder Netzanschluss. Streifen ab der Achse von Autobahnen und Bahnstrecken gemessen (das EEG misst ab dem äußeren Fahrbahnrand); als Schienenwege zählen alle Eisenbahnstrecken. Abgezogen sind Naturschutzgebiete, Nationalparke, Biosphärenreservate, Truppenübungsplätze, Wald, Gewässer und Siedlungsflächen. Nicht abgezogen: FFH- und Vogelschutzgebiete, Landschaftsschutzgebiete, gesetzlich geschützte Biotope, Überschwemmungsgebiete, Hangneigung; die Prüfung am Punkt nennt Schutzgebiete und Überschwemmungsgebiete. Benachteiligte Gebiete gibt es offen nur für Brandenburg, Nordrhein-Westfalen und das Saarland; ob ein Land Solarparks dort fördert, regelt seine Verordnung.',
    }
    ZIEL.mkdir(parents=True, exist_ok=True)
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print('Blöcke', bl, 'Umspannwerke', len(uw), 'Flächen', meta['flaeche_km2'], flush=True)
    n = kacheln(klasse)
    print('Kacheln', n, flush=True)
    buendeln(['/data/solarflaeche/b/', '/data/solarflaeche/k/'])


if __name__ == '__main__':
    main()
