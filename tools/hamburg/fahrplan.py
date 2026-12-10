"""Fahrten der Hamburger U-, S- und A-Bahnen nach Soll-Fahrplan, als kompakte Datei für die Karte.

Aufruf:  python3 tools/hamburg/fahrplan.py [vorhandene.zip]
Quelle:  hvv Fahrplandaten (GTFS), Hamburger Verkehrsverbund, über das Transparenzportal Hamburg
         (https://suche.transparenz.hamburg.de, Suche „hvv Fahrplandaten GTFS“; die Adresse der Datei wechselt mit jeder Ausgabe, deshalb URL unten von Hand anpassen)
Lizenz:  Datenlizenz Deutschland – Namensnennung – Version 2.0
Braucht: nur die Standardbibliothek

Schreibt public/hh/fahrplan.json:
  stichtage   [Werktag, Samstag, Sonntag] als JJJJ-MM-TT: die drei Tage, deren Fahrten enthalten sind
  halte       Namen der Haltestellen
  linien      [{name, farbe}]
  muster      je Fahrtverlauf (gleiche Linie, gleicher Weg, gleiche Fahrzeiten):
              l = Nummer der Linie, z = Ziel, p = Weg als [[lon, lat], ...],
              h = je Halt [Nummer in halte, Meter ab Beginn des Wegs, Ankunft, Abfahrt] (Sekunden ab Start der Fahrt),
              s = [[Startzeiten Werktag], [Samstag], [Sonntag]] in Sekunden ab Mitternacht des Betriebstags (über 86400 = nach Mitternacht)
Soll-Fahrplan: keine Verspätungen, keine Ausfälle, keine Sperrungen, die nach dem Stand der Datei gemeldet wurden.
"""
import sys
sys.dont_write_bytecode = True
import os, csv, io, json, math, zipfile, datetime, collections, tempfile, urllib.request

URL = 'https://daten.transparenz.hamburg.de/Dataport.HmbTG.ZS.Webservice.GetRessource100/GetRessource100.svc/c803e824-3745-4dcd-a124-799c10fde96a/Upload__hvv_Rohdaten_GTFS_Fpl_20261120_UeF.ZIP'
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'hh', 'fahrplan.json')
NETZ = os.path.join(os.path.dirname(ZIEL), 'netz.json')
GLATT_M = 2                           # Wegpunkte, die weniger als so viele Meter von der Verbindung ihrer Nachbarn abweichen, entfallen
KY = 111320.0
KX = KY * math.cos(math.radians(53.55))


def lies(z, name):
    return csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig'))


def sek(t):
    h, m, s = t.split(':')
    return int(h) * 3600 + int(m) * 60 + int(s)


def tag(s):
    return datetime.date(int(s[:4]), int(s[4:6]), int(s[6:]))


def stichtage(beginn, ende):
    """Erster Dienstag ab heute (frühestens drei Tage nach Beginn der Daten), nicht zwischen 21.12. und 6.1.; dazu der Samstag und Sonntag danach.
    So gilt der Fahrplan der laufenden Wochen und nicht der vom Beginn der Datei."""
    d = max(beginn + datetime.timedelta(days=3), datetime.date.today())
    while d.weekday() != 1 or (d.month, d.day) >= (12, 21) or (d.month, d.day) <= (1, 6):
        d += datetime.timedelta(days=1)
    tage = [d, d + datetime.timedelta(days=4), d + datetime.timedelta(days=5)]
    assert tage[2] <= ende, 'Fahrplandaten reichen nicht bis zu den Stichtagen'
    return tage


def schnellbahn(r):
    n = r['route_short_name']
    return r['route_type'] in ('402', '109', '1') or (r['route_type'] == '2' and len(n) == 2 and n[0] == 'A' and n[1].isdigit())


def glaetten(p):
    """Douglas-Peucker in Metern."""
    if len(p) < 3:
        return p
    behalten, stapel = {0, len(p) - 1}, [(0, len(p) - 1)]
    while stapel:
        a, b = stapel.pop()
        ax, ay, bx, by = p[a][0] * KX, p[a][1] * KY, p[b][0] * KX, p[b][1] * KY
        dx, dy = bx - ax, by - ay
        l2, mx, mi = dx * dx + dy * dy, 0, -1
        for i in range(a + 1, b):
            px, py = p[i][0] * KX - ax, p[i][1] * KY - ay
            t = max(0, min(1, (px * dx + py * dy) / l2)) if l2 else 0
            d = math.hypot(px - t * dx, py - t * dy)
            if d > mx:
                mx, mi = d, i
        if mx > GLATT_M:
            behalten.add(mi)
            stapel += [(a, mi), (mi, b)]
    return [p[i] for i in sorted(behalten)]


def lage_auf_weg(p, kum, halte_xy):
    """Meter ab Wegbeginn je Halt, in Fahrtrichtung fortschreitend (Ringlinien und Kehren treffen denselben Ort mehrfach)."""
    aus, ab = [], 0.0
    for hx, hy in halte_xy:
        kand = []
        for i in range(len(p) - 1):
            if kum[i + 1] < ab:
                continue
            ax, ay, bx, by = p[i][0] * KX, p[i][1] * KY, p[i + 1][0] * KX, p[i + 1][1] * KY
            dx, dy, px, py = bx - ax, by - ay, hx * KX - ax, hy * KY - ay
            l2 = dx * dx + dy * dy
            t = max(0, min(1, (px * dx + py * dy) / l2)) if l2 else 0
            m = kum[i] + t * math.sqrt(l2)
            if m >= ab:
                kand.append((math.hypot(px - t * dx, py - t * dy), m))
        if not kand:
            aus.append(ab)
            continue
        nah = min(k[0] for k in kand)
        ab = min(m for d, m in kand if d <= nah + 40)       # die früheste Stelle, die kaum weiter weg ist als die nächste
        aus.append(ab)
    return aus


def main():
    pfad = sys.argv[1] if len(sys.argv) > 1 else None
    if not pfad:
        pfad = os.path.join(tempfile.mkdtemp(), 'hvv.zip')
        urllib.request.urlretrieve(URL, pfad)
    z = zipfile.ZipFile(pfad)
    info = next(lies(z, 'feed_info.txt'))
    tage = stichtage(tag(info['feed_start_date']), tag(info['feed_end_date']))
    farbe_netz = {}
    try:
        for f in json.load(open(NETZ, encoding='utf-8'))['features']:
            for n in (f['properties'].get('lines') or '').split():
                farbe_netz.setdefault(n, f['properties'].get('col'))
    except OSError:
        pass
    linien, lnr, route_linie = [], {}, {}
    for r in lies(z, 'routes.txt'):
        if not schnellbahn(r):
            continue
        n = r['route_short_name']
        if n not in lnr:
            lnr[n] = len(linien)
            linien.append({'name': n, 'farbe': None})
        if r['route_color'] and r['route_color'].upper() not in ('FFFFFF', '000000') and not linien[lnr[n]]['farbe']:
            linien[lnr[n]]['farbe'] = '#' + r['route_color'].lower()
        route_linie[r['route_id']] = lnr[n]
    for l in linien:
        l['farbe'] = l['farbe'] or farbe_netz.get(l['name']) or '#cfd6ea'

    # welche Dienste fahren an den Stichtagen
    dienst = collections.defaultdict(set)
    wt = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    for c in lies(z, 'calendar.txt'):
        for i, d in enumerate(tage):
            if c[wt[d.weekday()]] == '1' and tag(c['start_date']) <= d <= tag(c['end_date']):
                dienst[c['service_id']].add(i)
    for c in lies(z, 'calendar_dates.txt'):
        for i, d in enumerate(tage):
            if tag(c['date']) == d:
                (dienst[c['service_id']].add if c['exception_type'] == '1' else dienst[c['service_id']].discard)(i)

    fahrt = {}
    for t in lies(z, 'trips.txt'):
        if t['route_id'] in route_linie and dienst.get(t['service_id']):
            fahrt[t['trip_id']] = (route_linie[t['route_id']], t['shape_id'], t['trip_headsign'], dienst[t['service_id']])
    zeiten = collections.defaultdict(list)
    for s in lies(z, 'stop_times.txt'):
        if s['trip_id'] in fahrt:
            zeiten[s['trip_id']].append((int(s['stop_sequence']), s['stop_id'], sek(s['arrival_time']), sek(s['departure_time'])))
    gebraucht = {x[1] for l in zeiten.values() for x in l}
    halt = {s['stop_id']: (s['stop_name'], float(s['stop_lon']), float(s['stop_lat'])) for s in lies(z, 'stops.txt') if s['stop_id'] in gebraucht}
    formen = collections.defaultdict(list)
    wege = {f[1] for f in fahrt.values()}
    for s in lies(z, 'shapes.txt'):
        if s['shape_id'] in wege:
            formen[s['shape_id']].append((int(s['shape_pt_sequence']), float(s['shape_pt_lon']), float(s['shape_pt_lat'])))

    namen, nnr, muster = [], {}, {}
    ohne_weg = 0
    for tid, l in zeiten.items():
        l.sort()
        linie, weg, ziel, tg = fahrt[tid]
        if len(l) < 2 or weg not in formen:
            ohne_weg += 1
            continue
        t0 = l[0][3]
        key = (linie, weg, ziel, tuple((x[1], x[2] - t0, x[3] - t0) for x in l))
        m = muster.setdefault(key, [[], [], []])
        for i in tg:
            m[i].append(t0)
    aus, weg_cache, groesste_abw = [], {}, 0
    for (linie, weg, ziel, hs), starts in muster.items():
        if weg not in weg_cache:
            p = glaetten([[x[1], x[2]] for x in sorted(formen[weg])])
            kum = [0.0]
            for i in range(1, len(p)):
                kum.append(kum[-1] + math.hypot((p[i][0] - p[i - 1][0]) * KX, (p[i][1] - p[i - 1][1]) * KY))
            weg_cache[weg] = (p, kum)
        p, kum = weg_cache[weg]
        lage = lage_auf_weg(p, kum, [halt[h[0]][1:] for h in hs])
        hl = []
        for (sid, an, ab), m in zip(hs, lage):
            name = halt[sid][0]
            if name not in nnr:
                nnr[name] = len(namen)
                namen.append(name)
            hl.append([nnr[name], round(m), max(0, an), ab])
        aus.append({'l': linie, 'z': ziel, 'p': [[round(x, 5), round(y, 5)] for x, y in p], 'h': hl, 's': [sorted(s) for s in starts]})
    aus.sort(key=lambda m: (linien[m['l']]['name'], m['z'], -sum(len(s) for s in m['s'])))
    fahrten = [sum(len(m['s'][i]) for m in aus) for i in range(3)]
    je_linie = collections.Counter()
    for m in aus:
        je_linie[linien[m['l']]['name']] += len(m['s'][0])
    d = {'quelle': 'Hamburger Verkehrsverbund (hvv): Fahrplandaten (GTFS), Transparenzportal Hamburg', 'quelle_url': 'https://suche.transparenz.hamburg.de/?q=hvv+Fahrplandaten+GTFS',
         'lizenz': 'dl-de/by-2-0', 'stand': tag(info['feed_version'][:10].replace('-', '')).isoformat(), 'abruf': datetime.date.today().isoformat(),
         'stichtage': [t.isoformat() for t in tage], 'fahrten': fahrten,
         'hinweis': 'Soll-Fahrplan dreier Stichtage (Werktag, Samstag, Sonntag) für U-Bahn, S-Bahn und AKN. Keine Echtzeit: Verspätungen, Ausfälle, Feiertage und später gemeldete Sperrungen sind nicht enthalten. '
                    'Die Lage zwischen zwei Halten ist gleichmäßig über die Fahrzeit verteilt, also gerechnet.',
         'halte': namen, 'linien': linien, 'muster': aus}
    with open(ZIEL, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Stichtage {d["stichtage"]}, Fahrten {fahrten}, {len(aus)} Muster, {len(weg_cache)} Wege, {len(namen)} Halte, ohne Weg {ohne_weg}, {os.path.getsize(ZIEL) / 1e6:.2f} MB')
    print('Werktag je Linie:', dict(sorted(je_linie.items())))


if __name__ == '__main__':
    main()
