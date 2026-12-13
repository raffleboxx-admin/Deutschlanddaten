#!/usr/bin/env python3
"""Gemeinden: Grenzen (BKG, VG250) und Kennzahlen (Regionalstatistik) -> public/data/gemeinden/

Quellen:
- Grenzen: © BKG, Verwaltungsgebiete 1:250 000 (VG250), Stand 1. Januar, dl-de/by-2-0.
- Kennzahlen: Statistische Ämter des Bundes und der Länder, Regionalstatistik, dl-de/by-2-0, Tabellen in TABELLEN.

Aufruf:  python3 tools/gemeinden/build.py [Pfad zu DE_VG250.gpkg]
Ohne Pfad lädt das Skript das Archiv des BKG (70 MB). Die Tabellen der Regionalstatistik lädt es immer selbst.

Ablage: je Kreis eine Datei <AGS des Kreises>.json mit den Gemeinden. Grenzen in ETRS89/UTM32 (EPSG:25832),
ganze Meter, vereinfacht (Douglas-Peucker, 30 m): g = Liste von Flächen, jede Fläche eine Liste von Ringen,
jeder Ring [x0, y0, x1, y1, ...]; der erste Ring ist der äußere.
"""
import pathlib
import datetime, io, json, os, re, sqlite3, struct, sys, tempfile, urllib.request, zipfile
from collections import defaultdict

VG = 'https://daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/vg250_01-01.utm32s.gpkg.ebenen.zip'
RS = 'https://www.regionalstatistik.de/genesisws/downloader/00/tables/{}_00.csv'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'gemeinden')
TOL = 30.0
# Gemeinden, deren Schlüssel sich zum Gebietsstand der Grenzen geändert hat und die in den Tabellen noch unter dem alten stehen
ALTER_SCHLUESSEL = {'06415000': '06435014'}  # Hanau, kreisfrei seit 1. Januar 2026
# Tabelle -> Felder: (id, Name, Einheit, Spalte nach dem Gemeindenamen, 0 = erste)
TABELLEN = {
    '12411-01-01-5': [('einwohner', 'Einwohner', 'Personen', 0)],
    '11111-01-01-5': [('flaeche', 'Fläche', 'km²', 0)],
    '31231-02-01-5': [('wohngebaeude', 'Wohngebäude', 'Anzahl', 0), ('wohnungen', 'Wohnungen in Wohn- und Nichtwohngebäuden', 'Anzahl', 6)],
    '13111-01-03-5': [('beschaeftigte', 'Sozialversicherungspflichtig Beschäftigte am Arbeitsort', 'Personen', 0)],
    '71231-01-03-5': [('hebesatz_grundsteuer_a', 'Hebesatz Grundsteuer A', '%', 6), ('hebesatz_grundsteuer_b', 'Hebesatz Grundsteuer B', '%', 7), ('hebesatz_gewerbesteuer', 'Hebesatz Gewerbesteuer', '%', 8)],
}


def lade(url, versuche=4):
    for i in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
                return r.read()
        except Exception as e:  # der Dienst antwortet zeitweise mit 503
            if i == versuche - 1:
                raise
            print('  Wiederholung', url, e)


def gpkg_pfad():
    if len(sys.argv) > 1:
        return sys.argv[1]
    tmp = tempfile.mkdtemp(prefix='vg250_')
    print('lade', VG)
    a = zipfile.ZipFile(io.BytesIO(lade(VG)))
    name = [n for n in a.namelist() if n.endswith('.gpkg')][0]
    a.extract(name, tmp)
    return os.path.join(tmp, name)


def wkb(blob):
    """GeoPackage-Geometrie -> Liste von Flächen, jede eine Liste von Ringen [(x, y), ...]."""
    assert blob[:2] == b'GP'
    env = (blob[3] >> 1) & 7
    pos = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]

    def lies(pos):
        le = blob[pos] == 1
        f = '<' if le else '>'
        typ = struct.unpack_from(f + 'I', blob, pos + 1)[0] % 1000
        pos += 5
        if typ == 3:
            n = struct.unpack_from(f + 'I', blob, pos)[0]; pos += 4
            ringe = []
            for _ in range(n):
                k = struct.unpack_from(f + 'I', blob, pos)[0]; pos += 4
                z = struct.unpack_from(f + '%dd' % (2 * k), blob, pos); pos += 16 * k
                ringe.append(list(zip(z[0::2], z[1::2])))
            return [ringe], pos
        assert typ == 6, typ
        n = struct.unpack_from(f + 'I', blob, pos)[0]; pos += 4
        alle = []
        for _ in range(n):
            p, pos = lies(pos)
            alle += p
        return alle, pos
    return lies(pos)[0]


def dp(p, tol):
    """Douglas-Peucker ohne Rekursion."""
    if len(p) < 3:
        return p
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


def ring(r):
    # geschlossenen Ring in zwei Hälften vereinfachen, damit Anfangs- und Endpunkt nicht zusammenfallen
    m = len(r) // 2
    s = dp(r[:m + 1], TOL)[:-1] + dp(r[m:], TOL)
    if len(s) < 4:
        return None
    return [int(round(v)) for q in s for v in q]


def zahl(s):
    s = s.strip().replace(',', '.')
    try:
        return float(s) if '.' in s else int(s)
    except ValueError:
        return None


def tabelle(nr):
    text = lade(RS.format(nr)).decode('cp1252')
    assert text.startswith(('Tabelle', 'GENESIS-Tabelle')), text[:80]
    stand_tab = (re.search(r'Stand: ([0-9.]+)', text) or [None, None])[1]
    zeit, werte = None, {}
    zeilen = text.splitlines()
    kopf = ' '.join(zeilen[:14])
    fest = re.search(r'(?:Jahr|Stichtag): ([0-9.]+)', kopf) or re.search(r'\b(\d\d\.\d\d\.\d{4})\b', kopf)
    for z in zeilen:
        f = z.split(';')
        vorn = 0
        if re.fullmatch(r'\d\d\.\d\d\.\d{4}|\d{4}', f[0]) and len(f) > 2 and re.fullmatch(r'DG|\d{2,8}', f[1]):
            vorn = 1
        if len(f) < vorn + 3 or not re.fullmatch(r'\d{2,8}', f[vorn]):
            continue
        z_ = f[0] if vorn else (fest.group(1) if fest else None)
        if vorn:
            # mehrere Jahre: nur das jüngste behalten
            key = tuple(reversed(z_.split('.')))
            if zeit is None or key > zeit[0]:
                zeit, werte = (key, z_), {}
            elif key < zeit[0]:
                continue
        elif zeit is None:
            zeit = ((), z_)
        werte[f[vorn]] = f[vorn + 2:]
    print(' ', nr, len(werte), 'Zeilen, Zeit', zeit[1], 'Stand der Tabelle', stand_tab)
    return werte, zeit[1], stand_tab


def main():
    c = sqlite3.connect(gpkg_pfad())
    gem = {}
    for ags, name, bez, gf, blob in c.execute('select "Gemeindeschlüssel_AGS", "GeografischerName_GEN", "Bezeichnung", "GF", geom from v_vg250_gem'):
        if gf != 4 or not ags:
            continue  # 4 = Landfläche; Wasserflächen und gemeindefreie Küstengewässer bleiben weg
        g = gem.setdefault(ags, {'ags': ags, 'name': name, 'bezeichnung': bez, 'g': []})
        for flaeche in wkb(blob):
            ringe = [ring(r) for r in flaeche]
            if ringe[0]:
                g['g'].append([r for r in ringe if r])
    print(len(gem), 'Gemeinden mit Grenze')
    felder, punkte = [], 0
    for nr, spalten in TABELLEN.items():
        werte, zeit, stand_tab = tabelle(nr)
        for fid, name, einheit, sp in spalten:
            felder.append({'id': fid, 'name': name, 'einheit': einheit, 'zeit': zeit, 'tabelle': nr, 'stand_der_tabelle': stand_tab})
            n = 0
            for ags, g in gem.items():
                # kreisfreie Städte stehen in den Tabellen mit dem Kreisschlüssel, Berlin und Hamburg mit dem Landesschlüssel
                z = werte.get(ags) or werte.get(ALTER_SCHLUESSEL.get(ags, '-')) or (werte.get(ags[:5]) if ags.endswith('000') else None) or (werte.get(ags[:2]) if ags[2:] == '000000' else None)
                v = zahl(z[sp]) if z and len(z) > sp else None
                g.setdefault('werte', {})[fid] = v
                n += v is not None
            felder[-1]['gemeinden_mit_wert'] = n
            print('   ', fid, n)
    os.makedirs(ZIEL, exist_ok=True)
    for alt in os.listdir(ZIEL):
        os.remove(os.path.join(ZIEL, alt))
    kreise = defaultdict(list)
    for g in gem.values():
        punkte += sum(len(r) // 2 for f in g['g'] for r in f)
        kreise[g['ags'][:5]].append(g)
    gross, rahmen = 0, {}
    for k, liste in kreise.items():
        xs = [v for g in liste for f in g['g'] for v in f[0][0::2]]; ys = [v for g in liste for f in g['g'] for v in f[0][1::2]]
        rahmen[k] = [min(xs), min(ys), max(xs), max(ys)]
        liste.sort(key=lambda g: g['name'])
        s = json.dumps({'kreis': k, 'gemeinden': liste}, ensure_ascii=False, separators=(',', ':'))
        gross += len(s.encode())
        with open(os.path.join(ZIEL, k + '.json'), 'w', encoding='utf-8') as f:
            f.write(s)
    meta = {
        'quelle': 'Statistische Ämter des Bundes und der Länder, Regionalstatistik; Gemeindegrenzen: © BKG (2026), Verwaltungsgebiete 1:250 000',
        'quelle_url': 'https://www.regionalstatistik.de',
        'lizenz': 'dl-de/by-2-0',
        'abruf': datetime.date.today().isoformat(),
        'stand': 'Gebietsstand 1. Januar 2026; Zeitbezug je Kennzahl in felder',
        'hinweis': 'Amtliche Werte für die ganze Gemeinde. Die Grenzen sind auf rund 30 m vereinfacht; nahe einer Gemeindegrenze kann die Zuordnung eines Punkts abweichen. Wo eine Tabelle für eine Gemeinde keinen Wert nennt, bleibt er leer.',
        'raster': {'epsg': 25832, 'vereinfachung_m': TOL},
        'felder': felder, 'gemeinden': len(gem), 'kreise': sorted(kreise),
        # umschließendes Rechteck je Kreisdatei (UTM32), um Punkte nahe einer Kreisgrenze auch im Nachbarkreis zu suchen
        'rahmen': dict(sorted(rahmen.items())),
    }
    with open(os.path.join(ZIEL, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(len(gem), 'Gemeinden,', len(kreise), 'Kreise,', punkte, 'Stützpunkte,', round(gross / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
