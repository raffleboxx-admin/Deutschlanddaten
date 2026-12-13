#!/usr/bin/env python3
"""Bahnstrecken mit Bauzustand "im Bau" aus den Infrastrukturdaten der DB InfraGO.

Quelle: Mobilithek, Angebot 922109165921083392 "Infrastrukturdaten" (GeoPackage, EPSG:25832), CC BY 4.0.
Aufruf: python3 tools/bahnbau/build.py   -> public/data/bahnbau.json
Braucht nur die Standardbibliothek (GeoPackage ist SQLite; Umrechnung und Geometrie in tools/gemeinsam/geo.py).
Optional: Pfad zur bereits geladenen Zip-Datei als erstes Argument.
"""
import datetime, io, json, pathlib, sqlite3, sys, tempfile, urllib.request, zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.geo import gpkg_teile, utm32  # noqa: E402

URL = 'https://mobilithek.info/mdp-api/files/aux/922109165921083392/Infrastrukturdaten.gpkg.zip'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'bahnbau.json'








def main():
    if len(sys.argv) > 1:
        z = zipfile.ZipFile(sys.argv[1])
    else:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
            z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.endswith('.gpkg'))
    datum = '%02d.%02d.%04d' % z.getinfo(name).date_time[2::-1]
    with tempfile.TemporaryDirectory() as tmp:
        pfad = z.extract(name, tmp)
        con = sqlite3.connect(pfad)
        rows = con.execute('select geom,"Streckennummer","Streckenkurzname","Länge","km_von_l","km_bis_l","Gleisanzahl","Elektrifizierung","Bundesland","Richtung" '
                           'from "M1 Streckennetz" where "Bauzustand"=\'im Bau\'''').fetchall()
        con.close()
    feats = [{'type': 'Feature', 'geometry': {'type': 'MultiLineString', 'coordinates': [[list(utm32(x, y)) for x, y in l] for l in gpkg_teile(g)]},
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
