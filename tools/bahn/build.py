#!/usr/bin/env python3
"""Bahnstrecken, Bahnübergänge, Eisenbahnbrücken über Straßen und Bahnhöfe aus den Infrastrukturdaten der DB InfraGO.

Quelle: Mobilithek, Angebot 922109165921083392 "Infrastrukturdaten" (GeoPackage, EPSG:25832), CC BY 4.0.
Aufruf: python3 tools/bahn/build.py [Infrastrukturdaten.gpkg.zip]   -> public/data/bahn/
Ohne Datei lädt das Skript die Datei selbst (rund 25 MB). Braucht nur die Standardbibliothek.

Aufbau: meta.json (Quelle, Lizenz, Nachschlagetabellen, Liste der Blöcke) und b/<ix>_<iy>.json je Block von 1 Grad.
Ein Block hat vier Listen, Koordinaten als ganze Zahlen in 1e-5 Grad relativ zur Ecke des Blocks:
  s  Streckenabschnitte [nr, name, strom, gleise, v_kmh, db_betrieb, [x0, y0, x1, y1, ...]] (vereinfacht auf 5 m)
  u  Bahnübergänge     [x, y, nr, km, sicherung, strassenart]
  b  Brücken über Straßen und Wege [x, y, nr, bezeichnung, kreuzungsart, laenge_m]
  h  Bahnhöfe und Haltepunkte in Betrieb [x, y, bezeichnung, art]
strom, gleise, sicherung, strassenart, kreuzungsart, art sind Stellen in den Tabellen von meta.json.
"""
import datetime, io, re, json, math, pathlib, sqlite3, struct, sys, tempfile, urllib.request, zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from bahnbau.build import URL, utm32  # noqa: E402

ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'bahn'
KANTE, X0, Y0 = 1.0, 5.0, 47.0
# Kreuzungsarten, unter denen Straßenverkehr durchfährt (Wasserläufe, Gleise, Bahnsteigzugänge bleiben weg)
STRASSE = ('Straße', 'Autobahn', 'Fahrverkehr', 'KFZ-Verkehr', 'Rad-/Fußweg')


def geometrie(blob):
    """GeoPackage-Geometrie -> Liste von Linien in UTM 32 (Punkte als Liste mit einer Linie aus einem Punkt)."""
    assert blob[:2] == b'GP'
    env = (blob[3] >> 1) & 7
    pos = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]

    def lese(pos):
        bo = '<' if blob[pos] == 1 else '>'
        typ, = struct.unpack_from(bo + 'I', blob, pos + 1); pos += 5
        dim = 2 + (1 if typ // 1000 in (1, 2) else 0) + (2 if typ // 1000 == 3 else 0)
        if typ % 1000 == 1:
            return [[struct.unpack_from(bo + 'dd', blob, pos)]], pos + 8 * dim
        if typ % 1000 == 2:
            n, = struct.unpack_from(bo + 'I', blob, pos); pos += 4
            return [[struct.unpack_from(bo + 'dd', blob, pos + i * 8 * dim) for i in range(n)]], pos + n * 8 * dim
        if typ % 1000 in (4, 5, 11):
            n, = struct.unpack_from(bo + 'I', blob, pos); pos += 4; out = []
            for _ in range(n):
                teil, pos = lese(pos); out += teil
            return out, pos
        raise ValueError('Geometrietyp %d wird nicht unterstützt' % typ)
    return lese(pos)[0]


def vereinfache(pts, tol=5.0):
    """Douglas-Peucker in Metern (UTM)."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stapel = [(0, len(pts) - 1)]
    while stapel:
        a, b = stapel.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; ll = dx * dx + dy * dy
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if ll == 0:
                d = math.hypot(px - ax, py - ay)
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / ll)); d = math.hypot(px - ax - t * dx, py - ay - t * dy)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True; stapel += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


class Tabelle(list):
    def __call__(self, wert):
        if wert not in self:
            self.append(wert)
        return self.index(wert)


def block(lon, lat):
    return '%d_%d' % (math.floor((lon - X0) / KANTE), math.floor((lat - Y0) / KANTE))


def rel(lon, lat, k):
    ix, iy = map(int, k.split('_'))
    return round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5)


def main():
    assert abs(utm32(500000, 5538630.70)[1] - 50) < 1e-4
    if len(sys.argv) > 1:
        z = zipfile.ZipFile(sys.argv[1])
    else:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
            z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.endswith('.gpkg'))
    datum = '%04d-%02d-%02d' % z.getinfo(name).date_time[:3]
    bl = {}
    def zu(k):
        return bl.setdefault(k, {'s': [], 'u': [], 'b': [], 'h': []})
    strom, gleise, sich, sart, kart, hart = Tabelle(), Tabelle(), Tabelle(), Tabelle(), Tabelle(), Tabelle()
    zahl = {'s': 0, 'u': 0, 'b': 0, 'h': 0}
    with tempfile.TemporaryDirectory() as tmp:
        con = sqlite3.connect(z.extract(name, tmp))
        q = lambda sql: con.execute(sql).fetchall()
        # Strecken: Streckenachse und ein Richtungsgleis genügen; das Gegenrichtungsgleis liegt daneben
        for g, nr, kn, el, gl, v, db in q('select geom,"Streckennummer","Streckenkurzname","Elektrifizierung","Gleisanzahl","Geschwindigkeit","DB Betrieb" '
                                          'from "M1 Streckennetz" where "Richtung"!=\'Gegenrichtungsgleis\''):
            el = el if el in ('Oberleitung', 'Stromschiene', 'nicht elektrifiziert') else None
            gl = gl if gl in ('eingleisig', 'zweigleisig') else None
            vk = int(v.split()[0]) if v and v.endswith(' km/h') else None
            for linie in geometrie(g):
                ll = [utm32(x, y) for x, y in vereinfache(linie)]
                for k in sorted({block(*p) for p in ll}):
                    flach = []
                    for p in ll:
                        flach += rel(p[0], p[1], k)
                    zu(k)['s'].append([nr, kn, strom(el), gleise(gl), vk, 1 if db == 'In DB Netz Betrieb' else 0, flach])
                zahl['s'] += 1
        for nr, km, si, sa, lon, lat in q('select "Streckennummer","Bezeichnung","Technische Sicherung","Straßenart",'
                                          '"Geographische Länge (EPSG 4326)","Geographische Breite (EPSG 4326)" from "M1 Bahnübergänge"'):
            if lon is None:
                continue
            k = block(lon, lat); zu(k)['u'].append([*rel(lon, lat, k), nr, re.sub(r'^\s*km\s*', '', km or '', flags=re.I), sich(si), sart(sa)]); zahl['u'] += 1
        for g, nr, bez, ka, lg in q('select geom,"Streckennummer","Bezeichnung","Kreuzungsart","Länge" from "M1 Eisenbahnbrücken"'):
            if not ka or not any(w in ka for w in STRASSE):
                continue
            linie = max(geometrie(g), key=len); mx = sum(p[0] for p in linie) / len(linie); my = sum(p[1] for p in linie) / len(linie)
            lon, lat = utm32(mx, my); k = block(lon, lat)
            zu(k)['b'].append([*rel(lon, lat, k), nr, ' '.join((bez or '').split()) or None, kart(ka), round(lg) if lg else None]); zahl['b'] += 1
        for art, bez, zust, lon, lat in q('select "Art lang","Bezeichnung","Betriebszustand","Geographische Länge (EPSG 4326)","Geographische Breite (EPSG 4326)" '
                                          'from "M1 Betriebsstellen"'):
            if lon is None or zust != 'in Betrieb' or art not in ('Bahnhof', 'Haltepunkt') and not art.startswith('Haltepunkt '):
                continue
            art = 'Haltepunkt' if art.startswith('Haltepunkt') else art
            k = block(lon, lat); zu(k)['h'].append([*rel(lon, lat, k), ' '.join(bez.split()), hart(art)]); zahl['h'] += 1
        con.close()
    (ZIEL / 'b').mkdir(parents=True, exist_ok=True)
    for alt in (ZIEL / 'b').glob('*.json'):
        alt.unlink()
    for k, d in bl.items():
        (ZIEL / 'b' / (k + '.json')).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'DB InfraGO AG, Infrastrukturdaten (Modul 1: Streckennetz, Bahnübergänge, Eisenbahnbrücken, Betriebsstellen), bezogen über die Mobilithek',
            'quelle_url': 'https://mobilithek.info/offers/922109165921083392', 'lizenz': 'CC BY 4.0',
            'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/deed.de', 'stand': datum, 'abruf': datetime.date.today().isoformat(),
            'kante_grad': KANTE, 'x0': X0, 'y0': Y0, 'bloecke': sorted(bl), 'anzahl': zahl,
            'strom': strom, 'gleise': gleise, 'sicherung': sich, 'strassenart': sart, 'kreuzungsart': kart, 'art': hart}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    groesse = sum(p.stat().st_size for p in ZIEL.rglob('*.json'))
    print(len(bl), 'Blöcke,', groesse, 'Bytes,', zahl)


if __name__ == '__main__':
    main()
