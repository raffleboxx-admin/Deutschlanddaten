#!/usr/bin/env python3
"""Öffentliche Ladesäulen aus dem Ladesäulenregister der Bundesnetzagentur.

Quelle: Bundesnetzagentur, Ladesäulenregister (CSV), CC BY 4.0, Namensnennung „Bundesnetzagentur.de“.
Die Seite https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/start.html verweist auf die
jeweils aktuelle Datei; der Name trägt das Datum (Ladesaeulenregister_BNetzA_JJJJ-MM-TT.csv).

Ladeeinrichtungen mit gleicher Koordinate werden zu einem Standort zusammengefasst. Betreiber und Anzeigename
werden nicht übernommen (darunter können Personennamen sein).

Aufbau von public/data/laden/:
  meta.json   Quelle, Stand, Kantenlänge, Liste der Blöcke, Bedeutung der Steckerbits
  b/<ix>_<iy>.json   je Block von 0,5 Grad eine Liste [dx, dy, ladepunkte, max_kw, schnell, stecker, jahr, rund_um_die_uhr, nur_kunden, strasse, ort]
                     dx, dy in 1e-5 Grad ab der Blockecke; stecker als Bitfeld nach STECKER

Aufruf: python3 tools/ladesaeulen/build.py [Datei.csv]
"""
import csv, datetime, json, math, pathlib, re, shutil, sys, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'laden'
SEITE = 'https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/start.html'
KANTE, X0, Y0 = 0.5, 5.5, 47.0
STECKER = [('Typ 2', ('AC Typ 2 Steckdose', 'AC Typ 2 Fahrzeugkupplung')), ('CCS', ('DC Fahrzeugkupplung Typ Combo 2 (CCS)',)), ('CHAdeMO', ('DC CHAdeMO',)),
           ('Schuko', ('AC Schuko',)), ('CEE', ('AC CEE 3-polig', 'AC CEE 5-polig')), ('MCS (Lkw)', ('DC Megawatt Charging System (MCS)',)),
           ('Typ 1', ('AC Typ 1 Steckdose',)), ('Tesla', ('DC Tesla Fahrzeugkupplung (Typ 2)',))]
BIT = {roh: 1 << i for i, (_, l) in enumerate(STECKER) for roh in l}


def lade():
    if len(sys.argv) > 1:
        p = pathlib.Path(sys.argv[1]); return p.read_text(encoding='utf-8-sig'), re.search(r'(\d{4}-\d\d-\d\d)', p.name).group(1)
    req = lambda u: urllib.request.Request(u, headers={'User-Agent': 'opendata-client'})
    html = urllib.request.urlopen(req(SEITE), timeout=60).read().decode('utf-8', 'replace')
    url = re.search(r'https://data\.bundesnetzagentur\.de/[^"]*Ladesaeulenregister_BNetzA_(\d{4}-\d\d-\d\d)\.csv', html)
    if not url:
        raise SystemExit('Keine CSV-Adresse auf der Seite gefunden')
    return urllib.request.urlopen(req(url.group(0)), timeout=600).read().decode('utf-8-sig'), url.group(1)


def zahl(s):
    try: return float(s.replace(',', '.'))
    except ValueError: return None


def main():
    text, stand = lade()
    zeilen = text.splitlines()
    kopf = next(i for i, z in enumerate(zeilen) if z.startswith('Ladeeinrichtungs-ID'))
    if 'Creative Commons' not in urllib.request.urlopen(urllib.request.Request(SEITE.replace('start.html', 'Ladesaeulenkarte/start.html'), headers={'User-Agent': 'opendata-client'}), timeout=60).read().decode('utf-8', 'replace'):
        raise SystemExit('Lizenzvermerk auf der Seite der Bundesnetzagentur fehlt')
    orte, n = {}, 0
    for f in csv.reader(zeilen[kopf + 1:], delimiter=';'):
        if len(f) < 24 or f[3] not in ('In Betrieb', 'In Wartung'):
            continue
        lat, lon = zahl(f[15]), zahl(f[16])
        if lat is None or lon is None or not (47 <= lat <= 55.2 and 5.5 <= lon <= 15.5):
            continue
        n += 1
        k = (round(lon, 5), round(lat, 5))
        o = orte.setdefault(k, {'lp': 0, 'kw': 0, 'schnell': 0, 'st': 0, 'jahr': 9999, 'rund': 0, 'kunden': 0, 'strasse': ' '.join(x for x in (f[8].strip(), f[9].strip()) if x), 'ort': f[12].strip()})
        o['lp'] += int(zahl(f[5]) or 0)
        o['kw'] = max(o['kw'], zahl(f[6]) or 0)
        o['schnell'] |= f[4] == 'Schnellladeeinrichtung'
        for j in range(23, len(f), 4):
            for s in f[j].split(';'):
                o['st'] |= BIT.get(s.strip(), 0)
        m = re.search(r'(\d{4})$', f[7])
        if m: o['jahr'] = min(o['jahr'], int(m.group(1)))
        o['rund'] |= f[20] == '247'
        o['kunden'] |= f[18].startswith('Nur für Kunden')
    if n < 50000:
        raise SystemExit('Zu wenige Ladeeinrichtungen: %d' % n)
    bloecke = {}
    for (lon, lat), o in orte.items():
        ix, iy = math.floor((lon - X0) / KANTE), math.floor((lat - Y0) / KANTE)
        bloecke.setdefault('%d_%d' % (ix, iy), []).append([round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5), o['lp'], round(o['kw'], 1), int(o['schnell']), o['st'],
                                                         None if o['jahr'] == 9999 else o['jahr'], int(o['rund']), int(o['kunden']), o['strasse'] or None, o['ort'] or None])
    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 'b').mkdir(parents=True)
    for k, l in bloecke.items():
        (ZIEL / 'b' / (k + '.json')).write_text(json.dumps(l, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    meta = {'quelle': 'Bundesnetzagentur.de, Ladesäulenregister', 'quelle_url': SEITE, 'lizenz': 'CC BY 4.0', 'stand': stand, 'abruf': datetime.date.today().isoformat(),
            'kante_grad': KANTE, 'x0': X0, 'y0': Y0, 'bloecke': sorted(bloecke), 'stecker': [s for s, _ in STECKER],
            'felder': ['dx', 'dy', 'ladepunkte', 'max_kw', 'schnell', 'stecker', 'jahr', 'rund_um_die_uhr', 'nur_kunden', 'strasse', 'ort'],
            'ladeeinrichtungen': n, 'standorte': len(orte),
            'hinweis': 'Öffentlich zugängliche Ladeeinrichtungen, deren Betreiber das Anzeigeverfahren bei der Bundesnetzagentur abgeschlossen haben; die tatsächliche Zahl ist größer. Ladeeinrichtungen am selben Ort sind zu einem Standort zusammengefasst. Ob eine Säule gerade frei oder in Betrieb ist, steht nicht im Register.'}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(n, 'Ladeeinrichtungen,', len(orte), 'Standorte,', len(bloecke), 'Blöcke, Stand', stand)


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
