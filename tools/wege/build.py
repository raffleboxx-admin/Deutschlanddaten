#!/usr/bin/env python3
"""Fahrplan für die Wegezeiten (v1/wege): alle Fahrten des Werktags-Stichtags am Morgen als Verbindungen, gekachelt.

Quelle: DELFI e. V. (Soll-Fahrplandaten Deutschland), als GTFS aufbereitet von gtfs.de, CC BY 4.0
(derselbe Datensatz und derselbe Stichtag wie tools/haltestellen/build.py).
Aufruf: python3 tools/wege/build.py [vorhandene.zip]
   -> public/data/wege/meta.json und public/data/wege/t/<ix>_<iy>.json (gebündelt, siehe lib/dateien.js)

Eine Verbindung ist die Fahrt eines Fahrzeugs von einem Halt zum nächsten. Gespeichert werden alle Verbindungen,
die am Stichtag (Dienstag) zwischen 6:50 und 10:00 Uhr abfahren; sie liegen in der Kachel ihres Abfahrtshalts.
Halte sind Haltestellen (alle Steige zusammen, wie in den Haltestellen-Daten).
Die Rechnung läuft im Browser (public/app/wege.js): der kostenlose Tarif der Functions erlaubt nur 10 ms Rechenzeit.
Die Kacheln werden deshalb nicht gebündelt, sondern einzeln und komprimiert ausgeliefert.
Kachel (0,2 Grad wie die Haltestellen):
  n: [[Halt, x, y, Name], ...]               Halte in der Kachel, x/y in 1/100000 Grad ab Kachelecke
  f: [Halt, Nachbar, Sekunden, ...]           flach: Umsteigen zu Fuß zu Halten bis 400 m Luftlinie (höchstens 12 je Halt)
  h: [Halt, ...]                              alle Halte, auf die sich c bezieht
  z: [[Fahrt, Verkehrsmittel (GTFS route_type), Linie], ...]
  c: [von, nach, ab, Dauer, Fahrt, ...]       flach, je 5 Zahlen, nach Abfahrt sortiert; von/nach = Stelle in h, Fahrt = Stelle in z,
                                              ab = Minuten seit der vorigen Verbindung (die erste: seit 0 Uhr),
                                              Dauer = Fahrminuten mal 4 plus Merker (1 kein Einstieg am Abfahrtshalt, 2 kein Ausstieg am Ankunftshalt)
Halt- und Fahrtnummern gelten für ganz Deutschland.
"""
import collections, csv, datetime, io, json, math, pathlib, shutil, sys, tempfile, urllib.request, zipfile

URL = 'https://download.gtfs.de/germany/free/latest.zip'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'wege'
X0, Y0, KANTE = 5.0, 47.0, 0.2
GRENZEN = (5.0, 16.0, 47.0, 55.2)
VON, BIS = 6 * 60 + 50, 10 * 60                # Abfahrten in diesem Fenster (Minuten)
FUSS_M, FUSS_MAX, UMWEG, GEHEN = 400, 12, 1.3, 4.5 / 3.6   # Umsteigen zu Fuß: Luftlinie mal Umweg, 4,5 km/h

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from haltestellen.build import lies, tag, stichtage  # noqa: E402


def minuten(s):
    h, m, _ = s.split(':')
    return int(h) * 60 + int(m)


def main():
    if len(sys.argv) > 1:
        pfad = pathlib.Path(sys.argv[1])
    else:
        pfad = pathlib.Path(tempfile.mkdtemp()) / 'gtfs.zip'
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=600) as r, open(pfad, 'wb') as f:
            shutil.copyfileobj(r, f)
    z = zipfile.ZipFile(pfad)
    kal = list(lies(z, 'calendar.txt'))
    beginn, ende = min(tag(r['start_date']) for r in kal), max(tag(r['end_date']) for r in kal)
    stichtag = stichtage(beginn, ende)[0]
    wt = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'][stichtag.weekday()]
    aktiv = {r['service_id'] for r in kal if r[wt] == '1' and tag(r['start_date']) <= stichtag <= tag(r['end_date'])}
    for r in lies(z, 'calendar_dates.txt'):
        if tag(r['date']) == stichtag:
            (aktiv.add if r['exception_type'] == '1' else aktiv.discard)(r['service_id'])

    linie = {r['route_id']: (int(r['route_type']), (r['route_short_name'] or r['route_long_name']).strip()) for r in lies(z, 'routes.txt')}
    fahrt = {r['trip_id']: r['route_id'] for r in lies(z, 'trips.txt') if r['service_id'] in aktiv}

    station, ort, steige = {}, {}, []
    for r in lies(z, 'stops.txt'):
        if r['parent_station']:
            station[r['stop_id']] = r['parent_station']; steige.append(r)
        else:
            station[r['stop_id']] = r['stop_id']; ort[r['stop_id']] = (r['stop_name'].strip(), float(r['stop_lat']), float(r['stop_lon']))
    for r in steige:
        if r['parent_station'] not in ort:
            ort[r['parent_station']] = (r['stop_name'].strip(), float(r['stop_lat']), float(r['stop_lon']))

    halt, fnr = {}, {}                              # Haltestelle -> Nummer, trip_id -> Nummer
    nr = lambda d, k: d.setdefault(k, len(d))
    verb = []                                       # (von, nach, ab, an, fahrt, merker)
    zeilen = csv.reader(io.TextIOWrapper(z.open('stop_times.txt'), encoding='utf-8-sig'))
    kopf = next(zeilen)
    it, ia, idp, isid, iseq, ipu, ido = (kopf.index(k) for k in ('trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence', 'pickup_type', 'drop_off_type'))
    def fertig(t, liste):
        if len(liste) < 2:
            return
        liste.sort()
        for a, b in zip(liste, liste[1:]):
            if not (VON <= a[2] < BIS):
                continue
            s1, s2 = station.get(a[1]), station.get(b[1])
            if not s1 or not s2 or s1 == s2 or s1 not in ort or s2 not in ort:
                continue
            verb.append((nr(halt, s1), nr(halt, s2), a[2], max(b[3], a[2]), nr(fnr, t), (1 if a[4] == '1' else 0) | (2 if b[5] == '1' else 0)))
    aktuell, liste = None, []
    for row in zeilen:
        t = row[it]
        if t != aktuell:
            if aktuell is not None and aktuell in fahrt:
                fertig(aktuell, liste)
            aktuell, liste = t, []
        if t in fahrt:
            ab, an = row[idp] or row[ia], row[ia] or row[idp]
            if ab and an:
                liste.append((int(row[iseq]), row[isid], minuten(ab), minuten(an), row[ipu], row[ido]))
    if aktuell in fahrt:
        fertig(aktuell, liste)

    nummer = {v: k for k, v in halt.items()}
    lage = {i: ort[nummer[i]] for i in nummer}
    # Umsteigen zu Fuß: Nachbarn bis 400 m Luftlinie über ein Raster
    raster = collections.defaultdict(list)
    zelle = FUSS_M / 111320
    for i, (_, la, lo) in lage.items():
        raster[(int(la / zelle), int(lo / zelle))].append(i)
    fuss = {}
    for i, (_, la, lo) in lage.items():
        kx, ky, cl = int(la / zelle), int(lo / zelle), math.cos(math.radians(la))
        nb = []
        for dx in (-1, 0, 1):
            for dy in (-2, -1, 0, 1, 2):
                for j in raster.get((kx + dx, ky + dy), ()):
                    if j == i:
                        continue
                    _, lb, lob = lage[j]
                    d = math.hypot((lb - la) * 111320, (lob - lo) * 111320 * cl)
                    if d <= FUSS_M:
                        nb.append((d, j))
        nb.sort()
        fuss[i] = [[i, j, round(d * UMWEG / GEHEN)] for d, j in nb[:FUSS_MAX]]

    kach = lambda i: (int((lage[i][2] - X0) / KANTE), int((lage[i][1] - Y0) / KANTE))
    K = collections.defaultdict(lambda: {'n': [], 'f': [], 'v': []})
    ausserhalb = 0
    for i, (name, la, lo) in lage.items():
        if not (GRENZEN[0] <= lo < GRENZEN[1] and GRENZEN[2] <= la < GRENZEN[3]):
            ausserhalb += 1; continue
        ix, iy = kach(i)
        k = K[(ix, iy)]
        k['n'].append([i, round((lo - X0 - ix * KANTE) * 1e5), round((la - Y0 - iy * KANTE) * 1e5), name])
        for f in fuss[i]:
            k['f'].extend(f)
    trip_route = {v: fahrt[k] for k, v in fnr.items()}
    verb.sort(key=lambda c: (c[2], c[3]))
    for c in verb:
        if kach(c[0]) in K:
            K[kach(c[0])]['v'].append(c)
    for k in K.values():
        h, z, c, vor = {}, {}, [], 0
        for a, b, ab, an, t, m in k.pop('v'):
            c.extend((nr(h, a), nr(h, b), ab - vor, (an - ab) * 4 + m, nr(z, t))); vor = ab
        k['h'] = list(h)
        k['z'] = [[t, *linie[trip_route[t]]] for t in z]
        k['c'] = c

    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 't').mkdir(parents=True)
    for (ix, iy), k in K.items():
        (ZIEL / 't' / f'{ix}_{iy}.json').write_text(json.dumps(k, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    de = lambda d: f'{d.day}.{d.month}.{d.year}'
    meta = {
        'quelle': 'DELFI e. V., Soll-Fahrplandaten Deutschland, als GTFS aufbereitet von gtfs.de',
        'quelle_url': 'https://gtfs.de/de/feeds/de_full/', 'lizenz': 'CC BY 4.0', 'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/',
        'stand': f'Fahrplan vom {de(beginn)} bis {de(ende)}; gerechnet für Dienstag, {de(stichtag)}',
        'stichtag': stichtag.isoformat(), 'abruf': datetime.date.today().isoformat(),
        'fenster_minuten': [VON, BIS], 'x0': X0, 'y0': Y0, 'kante_grad': KANTE,
        'fuss': {'umweg': UMWEG, 'm_je_s': GEHEN, 'umsteigen_bis_m': FUSS_M},
        'halte': len(lage) - ausserhalb, 'verbindungen': len(verb), 'fahrten': len(fnr), 'kacheln': sorted(f'{ix}_{iy}' for ix, iy in K),
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print(meta['halte'], 'Halte,', len(verb), 'Verbindungen,', len(fnr), 'Fahrten in', len(K), 'Kacheln;', meta['stand'])


if __name__ == '__main__':
    main()  # nicht gebündelt: der Browser lädt die Kacheln einzeln
