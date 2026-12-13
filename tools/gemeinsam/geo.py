"""Gemeinsame Geometrie-Bausteine der Aufbereitungsskripte (nur Standardbibliothek).

utm(e, n, zone)      ETRS89 / UTM (EPSG:25832, 25833) nach Länge, Breite in Grad, Reihenentwicklung nach Krüger, auf Millimeter genau
gpkg_teile(blob)     GeoPackage-Geometrie lesen: Liste von Teilen; Punkt und Linie als Liste von (x, y), Fläche als Liste von Ringen
vereinfache(p, tol)  Douglas-Peucker ohne Rekursion, tol in den Einheiten der Koordinaten
"""
import math, struct

_A, _F, _K0 = 6378137.0, 1 / 298.257222101, 0.9996
_N = _F / (2 - _F)
_AA = _A / (1 + _N) * (1 + _N ** 2 / 4 + _N ** 4 / 64)
_B = ((1, _N / 2 - 2 * _N ** 2 / 3 + 37 * _N ** 3 / 96), (2, _N ** 2 / 48 + _N ** 3 / 15), (3, 17 * _N ** 3 / 480))
_D = ((1, 2 * _N - 2 * _N ** 2 / 3 - 2 * _N ** 3), (2, 7 * _N ** 2 / 3 - 8 * _N ** 3 / 5), (3, 56 * _N ** 3 / 15))


def utm(e, n, zone=32, stellen=5):
    """Rechtswert e und Hochwert n (Meter, ohne Zonenvorsatz) -> (Länge, Breite) in Grad, gerundet auf stellen Nachkommastellen."""
    xi, eta = n / (_K0 * _AA), (e - 500000) / (_K0 * _AA)
    xi2 = xi - sum(b * math.sin(2 * j * xi) * math.cosh(2 * j * eta) for j, b in _B)
    eta2 = eta - sum(b * math.cos(2 * j * xi) * math.sinh(2 * j * eta) for j, b in _B)
    chi = math.asin(math.sin(xi2) / math.cosh(eta2))
    lat = chi + sum(d * math.sin(2 * j * chi) for j, d in _D)
    lon = math.radians(6 * zone - 183) + math.atan2(math.sinh(eta2), math.cos(xi2))
    return round(math.degrees(lon), stellen), round(math.degrees(lat), stellen)


def utm32(e, n):
    return utm(e, n, 32)


def utm33(e, n):
    return utm(e, n, 33)


def gpkg_teile(blob):
    """GeoPackage-Geometrie (Punkt, Linie, Fläche und ihre Mehrfach- und Sammeltypen) -> Liste von Teilen.
    Punkt: [(x, y)]; Linie: [(x, y), ...]; Fläche: [[(x, y), ...], ...] (Außenring zuerst). Z- und M-Werte fallen weg."""
    assert blob[:2] == b'GP', 'keine GeoPackage-Geometrie'
    pos = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(blob[3] >> 1) & 7]

    def punkte(bo, pos, k, dim):
        z = struct.unpack_from(bo + '%dd' % (dim * k), blob, pos)
        return [(z[i], z[i + 1]) for i in range(0, dim * k, dim)], pos + 8 * dim * k

    def lies(pos):
        bo = '<' if blob[pos] == 1 else '>'
        roh, = struct.unpack_from(bo + 'I', blob, pos + 1); pos += 5
        typ, dim = roh % 1000, 2 + (1 if roh // 1000 in (1, 2) else 0) + (2 if roh // 1000 == 3 else 0)
        if typ == 1:
            p, pos = punkte(bo, pos, 1, dim); return [p], pos
        n, = struct.unpack_from(bo + 'I', blob, pos); pos += 4
        if typ == 2:
            p, pos = punkte(bo, pos, n, dim); return [p], pos
        if typ == 3:
            ringe = []
            for _ in range(n):
                k, = struct.unpack_from(bo + 'I', blob, pos); r, pos = punkte(bo, pos + 4, k, dim); ringe.append(r)
            return [ringe], pos
        if typ in (4, 5, 6, 7, 11, 12):
            alle = []
            for _ in range(n):
                t, pos = lies(pos); alle += t
            return alle, pos
        raise ValueError('Geometrietyp %d wird nicht unterstützt' % roh)
    return lies(pos)[0]


def vereinfache(p, tol):
    """Douglas-Peucker ohne Rekursion; Anfangs- und Endpunkt bleiben."""
    if len(p) < 3:
        return list(p)
    halten = [False] * len(p); halten[0] = halten[-1] = True
    stapel = [(0, len(p) - 1)]
    while stapel:
        a, b = stapel.pop()
        (x1, y1), (x2, y2) = p[a], p[b]
        dx, dy = x2 - x1, y2 - y1
        l2 = dx * dx + dy * dy
        best, bi = 0.0, -1
        for i in range(a + 1, b):
            x, y = p[i]
            if l2 == 0:
                d = (x - x1) ** 2 + (y - y1) ** 2
            else:
                t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / l2))
                d = (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2
            if d > best:
                best, bi = d, i
        if best > tol * tol:
            halten[bi] = True
            stapel += [(a, bi), (bi, b)]
    return [q for q, h in zip(p, halten) if h]


def selbsttest():
    lon, lat = utm(500000, 5538630.70)
    assert abs(lon - 9) < 1e-9 and abs(lat - 50) < 1e-4, (lon, lat)
    assert abs(utm(500000, 5538630.70, 33)[0] - 15) < 1e-9


selbsttest()
