#!/usr/bin/env python3
"""Haltestellen mit Abfahrten je Tag aus dem deutschlandweiten Soll-Fahrplan (GTFS) als Kacheldateien für die Abfrage je Adresse.

Quelle: DELFI e. V. (Soll-Fahrplandaten Deutschland), als GTFS aufbereitet von gtfs.de, Creative Commons Namensnennung 4.0.
Datei: https://download.gtfs.de/germany/free/latest.zip (rund 370 MB, stop_times.txt entpackt 2,8 GB; wird als Strom gelesen).

Aufruf: python3 tools/haltestellen/build.py [vorhandene.zip]
   -> public/data/haltestellen/meta.json und public/data/haltestellen/t/<ix>_<iy>.json
Kachel: 0,2 Grad Kantenlänge ab 5 Grad Ost / 47 Grad Nord. Je Haltestelle eine Zeile:
  [x, y, Name, Abfahrten Werktag, Abfahrten Samstag, Abfahrten Sonntag, [Verkehrsmittel (GTFS route_type)], [Linien, höchstens 8], Linienzahl]
  x, y: Lage in der Kachel in 1/100000 Grad.
Gezählt wird je Haltestelle (alle Steige zusammen) jede Abfahrt, also jeder Halt einer Fahrt außer ihrem letzten, an drei Stichtagen.
"""
import collections, csv, datetime, io, json, pathlib, shutil, sys, tempfile, urllib.request, zipfile

URL = 'https://download.gtfs.de/germany/free/latest.zip'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'haltestellen'
X0, Y0, KANTE = 5.0, 47.0, 0.2
GRENZEN = (5.0, 16.0, 47.0, 55.2)
LINIEN_MAX = 8
MITTEL = {'0': 'Straßenbahn', '1': 'U-Bahn', '2': 'Bahn', '3': 'Bus', '4': 'Fähre', '6': 'Seilbahn', '7': 'Standseilbahn'}
FOLGE = ['2', '1', '0', '3', '4', '6', '7']


def lies(z, name):
    return csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig'))


def tag(s):
    return datetime.date(int(s[:4]), int(s[4:6]), int(s[6:]))


def stichtage(beginn, ende):
    """Erster Dienstag ab drei Tagen nach Beginn der Daten, nicht zwischen 21.12. und 6.1.; dazu der Samstag und Sonntag danach."""
    d = beginn + datetime.timedelta(days=3)
    while d.weekday() != 1 or (d.month, d.day) >= (12, 21) or (d.month, d.day) <= (1, 6):
        d += datetime.timedelta(days=1)
    tage = [d, d + datetime.timedelta(days=4), d + datetime.timedelta(days=5)]
    assert tage[2] <= ende, 'Fahrplandaten reichen nicht bis zu den Stichtagen'
    return tage


def main():
    if len(sys.argv) > 1:
        pfad = pathlib.Path(sys.argv[1])
    else:
        pfad = pathlib.Path(tempfile.mkdtemp()) / 'gtfs.zip'
        with urllib.request.urlopen(URL, timeout=600) as r, open(pfad, 'wb') as f:
            shutil.copyfileobj(r, f)
    z = zipfile.ZipFile(pfad)
    erzeugt = datetime.date(*z.getinfo('stop_times.txt').date_time[:3]) if z.getinfo('stop_times.txt').date_time[0] > 1980 else None

    kal = list(lies(z, 'calendar.txt'))
    beginn, ende = min(tag(r['start_date']) for r in kal), max(tag(r['end_date']) for r in kal)
    tage = stichtage(beginn, ende)
    wt = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    dienst = collections.defaultdict(int)          # service_id -> Bitmaske der Stichtage
    for r in kal:
        for i, d in enumerate(tage):
            if r[wt[d.weekday()]] == '1' and tag(r['start_date']) <= d <= tag(r['end_date']):
                dienst[r['service_id']] |= 1 << i
    for r in lies(z, 'calendar_dates.txt'):
        for i, d in enumerate(tage):
            if tag(r['date']) == d:
                if r['exception_type'] == '1':
                    dienst[r['service_id']] |= 1 << i
                else:
                    dienst[r['service_id']] &= ~(1 << i)

    linie = {r['route_id']: ((r['route_short_name'] or r['route_long_name']).strip(), r['route_type']) for r in lies(z, 'routes.txt')}
    fahrt = {}                                     # trip_id -> (route_id, Maske), nur Fahrten an einem Stichtag
    for r in lies(z, 'trips.txt'):
        m = dienst.get(r['service_id'], 0)
        if m:
            fahrt[r['trip_id']] = (r['route_id'], m)

    station, ort = {}, {}                          # stop_id -> Haltestelle; Haltestelle -> (Name, lat, lon)
    steige = []
    for r in lies(z, 'stops.txt'):
        if r['parent_station']:
            station[r['stop_id']] = r['parent_station']; steige.append(r)
        else:
            station[r['stop_id']] = r['stop_id']; ort[r['stop_id']] = (r['stop_name'].strip(), float(r['stop_lat']), float(r['stop_lon']))
    for r in steige:                               # Steig ohne eigenen Eintrag der Haltestelle
        if r['parent_station'] not in ort:
            ort[r['parent_station']] = (r['stop_name'].strip(), float(r['stop_lat']), float(r['stop_lon']))

    abf = collections.defaultdict(lambda: [0, 0, 0])
    lin = collections.defaultdict(collections.Counter)   # Haltestelle -> route_id -> Abfahrten (alle Stichtage)
    zeilen = csv.reader(io.TextIOWrapper(z.open('stop_times.txt'), encoding='utf-8-sig'))
    kopf = next(zeilen); it, isid, ipick = kopf.index('trip_id'), kopf.index('stop_id'), kopf.index('pickup_type')
    vor = None                                     # vorige Zeile: zählt erst, wenn die Fahrt danach weitergeht
    for row in zeilen:
        t = row[it]
        if vor is not None and vor[0] == t and vor[2] != '1':
            f = fahrt.get(t)
            if f:
                s = station.get(vor[1])
                if s:
                    a = abf[s]; n = 0
                    for i in range(3):
                        if f[1] >> i & 1:
                            a[i] += 1; n += 1
                    lin[s][f[0]] += n
        vor = (t, row[isid], row[ipick])

    kacheln, anzahl, summe, ausserhalb = collections.defaultdict(list), 0, [0, 0, 0], 0
    for s, a in abf.items():
        name, lat, lon = ort[s]
        if not (GRENZEN[0] <= lon < GRENZEN[1] and GRENZEN[2] <= lat < GRENZEN[3]):
            ausserhalb += 1; continue
        je_name, typen = collections.Counter(), set()
        for rid, n in lin[s].items():
            je_name[linie[rid][0]] += n; typen.add(linie[rid][1])
        namen = [n for n, _ in sorted(je_name.items(), key=lambda kv: (-kv[1], kv[0])) if n]
        ix, iy = int((lon - X0) / KANTE), int((lat - Y0) / KANTE)
        kacheln[(ix, iy)].append([round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5), name, a[0], a[1], a[2],
                                  [int(t) for t in FOLGE if t in typen], namen[:LINIEN_MAX], len(namen)])
        anzahl += 1
        for i in range(3):
            summe[i] += a[i]

    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 't').mkdir(parents=True)
    for (ix, iy), liste in kacheln.items():
        liste.sort(key=lambda h: (h[2], h[0], h[1]))
        (ZIEL / 't' / f'{ix}_{iy}.json').write_text(json.dumps(liste, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    de = lambda d: f'{d.day}.{d.month}.{d.year}'
    meta = {
        'quelle': 'DELFI e. V., Soll-Fahrplandaten Deutschland, als GTFS aufbereitet von gtfs.de',
        'quelle_url': 'https://gtfs.de/de/feeds/de_full/', 'lizenz': 'CC BY 4.0', 'lizenz_url': 'https://creativecommons.org/licenses/by/4.0/',
        'stand': f'Fahrplan vom {de(beginn)} bis {de(ende)}; gezählt am Dienstag {de(tage[0])}, Samstag {de(tage[1])} und Sonntag {de(tage[2])}',
        'abruf': datetime.date.today().isoformat(), 'datei_vom': erzeugt.isoformat() if erzeugt else None,
        'stichtage': {'werktag': tage[0].isoformat(), 'samstag': tage[1].isoformat(), 'sonntag': tage[2].isoformat()},
        'hinweis': 'Abfahrten laut Soll-Fahrplan an drei Stichtagen, alle Steige einer Haltestelle zusammen und alle Richtungen; gezählt wird jeder Halt '
                   'einer Fahrt außer ihrem letzten. Keine Echtzeit: Ausfälle, Verspätungen und Baufahrpläne nach dem Stand der Daten fehlen. '
                   'Haltestellen ohne Abfahrt an den drei Stichtagen (etwa reine Schulbus- oder Saisonhalte) sind nicht enthalten. '
                   'Die Entfernung ist Luftlinie, nicht Fußweg.',
        'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'verkehrsmittel': {k: MITTEL[k] for k in FOLGE},
        'felder': ['x', 'y', 'name', 'abfahrten_werktag', 'abfahrten_samstag', 'abfahrten_sonntag', 'verkehrsmittel', 'linien', 'linien_anzahl'],
        'linien_max': LINIEN_MAX, 'anzahl': anzahl, 'abfahrten': {'werktag': summe[0], 'samstag': summe[1], 'sonntag': summe[2]},
        'ausserhalb_ausgelassen': ausserhalb, 'kacheln': sorted(f'{ix}_{iy}' for ix, iy in kacheln),
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print(anzahl, 'Haltestellen in', len(kacheln), 'Kacheln;', meta['stand'], '; Abfahrten', summe, '; außerhalb', ausserhalb)


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
