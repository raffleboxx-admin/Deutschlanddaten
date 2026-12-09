#!/usr/bin/env python3
"""Bahnstrecken mit Bauzustand "im Bau" aus den Infrastrukturdaten der DB InfraGO.

Quelle: Mobilithek, Angebot 922109165921083392 "Infrastrukturdaten" (GeoPackage, EPSG:25832), CC BY 4.0.
Aufruf: python3 tools/bahnbau/build.py   -> public/data/bahnbau.json
Braucht nur die Standardbibliothek (GeoPackage ist SQLite; Umrechnung UTM 32 -> WGS 84 ist unten ausgeschrieben).
"""
import datetime, io, json, math, pathlib, sqlite3, struct, tempfile, urllib.request, zipfile

URL = 'https://mobilithek.info/mdp-api/files/aux/922109165921083392/Infrastrukturdaten.gpkg.zip'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'bahnbau.json'


def utm32(e, n):
    """ETRS89 / UTM Zone 32N (EPSG:25832) nach geografischen Koordinaten, GRS80."""
    a, f, k0, lon0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(9)
    e2 = f * (2 - f); ep2 = e2 / (1 - e2); x = e - 500000.0
    m = n / k0
    mu = m / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    p1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
          + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    c1 = ep2 * math.cos(p1) ** 2; t1 = math.tan(p1) ** 2
    n1 = a / math.sqrt(1 - e2 * math.sin(p1) ** 2); r1 = a * (1 - e2) / (1 - e2 * math.sin(p1) ** 2) ** 1.5
    d = x / (n1 * k0)
    lat = p1 - (n1 * math.tan(p1) / r1) * (d ** 2 / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4 / 24
                                           + (61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6 / 720)
    lon = lon0 + (d - (1 + 2 * t1 + c1) * d ** 3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * ep2 + 24 * t1 ** 2) * d ** 5 / 120) / math.cos(p1)
    return [round(math.degrees(lon), 5), round(math.degrees(lat), 5)]


def linien(blob):
    """GeoPackage-Geometrie (MultiCurve oder MultiLineString aus LineStrings) -> Liste von Linien in WGS 84."""
    assert blob[:2] == b'GP'
    env = (blob[3] >> 1) & 7
    pos = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]

    def lese(pos):
        bo = '<' if blob[pos] == 1 else '>'
        typ, = struct.unpack_from(bo + 'I', blob, pos + 1); pos += 5
        dim = 2 + (1 if typ // 1000 in (1, 2) else 0) + (2 if typ // 1000 == 3 else 0)
        if typ % 1000 == 2:
            n, = struct.unpack_from(bo + 'I', blob, pos); pos += 4
            pts = [struct.unpack_from(bo + 'dd', blob, pos + i * 8 * dim) for i in range(n)]
            return [[utm32(x, y) for x, y in pts]], pos + n * 8 * dim
        if typ % 1000 in (5, 11):
            n, = struct.unpack_from(bo + 'I', blob, pos); pos += 4; out = []
            for _ in range(n):
                teil, pos = lese(pos); out += teil
            return out, pos
        raise ValueError('Geometrietyp %d wird nicht unterstützt' % typ)
    return lese(pos)[0]


def main():
    assert abs(utm32(500000, 5538630.70)[1] - 50) < 1e-4  # 9° Ost, 50° Nord: Meridianbogen GRS80 * 0,9996
    with urllib.request.urlopen(URL, timeout=300) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.endswith('.gpkg'))
    datum = '%02d.%02d.%04d' % z.getinfo(name).date_time[2::-1]
    with tempfile.TemporaryDirectory() as tmp:
        pfad = z.extract(name, tmp)
        con = sqlite3.connect(pfad)
        rows = con.execute('select geom,"Streckennummer","Streckenkurzname","Länge","km_von_l","km_bis_l","Gleisanzahl","Elektrifizierung","Bundesland","Richtung" '
                           'from "M1 Streckennetz" where "Bauzustand"=\'im Bau\'''').fetchall()
        con.close()
    feats = [{'type': 'Feature', 'geometry': {'type': 'MultiLineString', 'coordinates': linien(g)},
              'properties': {'art': 'bahn', 'nr': nr, 'name': kn, 'km': round(lg, 2) if lg is not None else None, 'von': v, 'bis': b,
                             'gleise': gl, 'strom': el, 'land': land, 'richtung': ri}} for g, nr, kn, lg, v, b, gl, el, land, ri in rows]
    out = {'type': 'FeatureCollection', 'meta': {
        'quelle': 'DB InfraGO AG, Infrastrukturdaten (Modul 1, Streckennetz), bezogen über die Mobilithek',
        'lizenz': 'CC BY 4.0', 'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/deed.de',
        'stand': 'Datei vom ' + datum, 'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Abschnitte, die DB InfraGO mit Bauzustand "im Bau" führt. Die Quelle erklärt nicht, ob damit nur Neubau oder auch Umbau im Bestand '
                   'gemeint ist. Geplante Strecken und Bauzeiträume sind nicht enthalten. Manche Abschnitte sind je Gleis einzeln geführt (Feld richtung), '
                   'Längen deshalb nicht einfach zusammenzählen.',
        'anzahl': len(feats), 'strecken': len({f['properties']['nr'] for f in feats})}, 'features': feats}
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(ZIEL, ZIEL.stat().st_size, out['meta'])


if __name__ == '__main__':
    main()
