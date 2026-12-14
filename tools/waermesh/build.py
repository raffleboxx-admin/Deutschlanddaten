#!/usr/bin/env python3
"""Wärmebedarfskarte Schleswig-Holstein (KGE 2019) im 100-m-Gitter des Zensus für den Block waermebedarf_gitter in v1/waerme.

Quelle: Landesamt für Vermessung und Geoinformation Schleswig-Holstein, „Wärmebedarfskarte KGE 2019“ (erstellt im Projekt
Kommunales Gebäudeenergiemanagement der Universität Kiel), ATOM-Downloaddienst
https://service.gdi-sh.de/SH_OpenGBD/feeds/Waerme/Waermebedarf.xml; Lizenz laut license.txt im Paket CC BY 4.0
(„© GeoBasis-DE/LVermGeo SH/CC BY 4.0“), das Zensusgitter dl-de/by-2-0 („© Statistische Ämter des Bundes und der Länder“).
Felder je Zelle: Wärmebedarf der Wohngebäude und der Nichtwohngebäude in MWh je Jahr.

Ausgabe: public/data/waermesh/meta.json (mit Summen je Gemeinde) und public/data/waermesh/b/<E10>_<N10>.json
(Blöcke von 10 km × 10 km, Schlüssel „e_n“ = Zelle innerhalb des Blocks, Wert [Wohngebäude, Nichtwohngebäude] in ganzen MWh),
gebündelt (siehe lib/dateien.js).
Aufruf: python3 tools/waermesh/build.py [Waermebedarf_..._Gitter.zip]
"""
import json, pathlib, re, sys, urllib.request, zipfile, io
from collections import defaultdict
from datetime import date

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
sys.path.insert(0, str(WURZEL / 'tools' / 'oevguete'))
from build import dbf  # noqa: E402  (dBase-Leser aus tools/oevguete/build.py)

URL = 'https://service.gdi-sh.de/SH_OpenGBD/feeds/Waerme/data/Waermebedarf_1916a9bd-c5c7-4e32-9bfd-a814156db063_Gitter.zip'
ZIEL = WURZEL / 'public' / 'data' / 'waermesh'


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=300).read()
    z = zipfile.ZipFile(io.BytesIO(roh))
    lic = z.read('license.txt').decode('cp1252', 'replace')
    if 'CC BY 4.0' not in lic:
        sys.exit('Lizenz im Paket hat sich geändert: ' + lic[:200])
    zeilen = dbf(z.read(next(n for n in z.namelist() if n.endswith('.dbf'))))
    bl, gem, n = defaultdict(dict), defaultdict(lambda: [0.0, 0.0, '', 0]), 0
    for r in zeilen:
        m = re.match(r'100mN(\d+)E(\d+)$', r['ZENSUS2011'])
        if not m:
            continue
        nn, ee = int(m.group(1)), int(m.group(2))
        w, nw = float(r['MWh_a_WGeb'] or 0), float(r.get('MWh_a_NWGe') or 0)
        if w <= 0 and nw <= 0:
            continue
        bl[f'{ee // 100}_{nn // 100}'][f'{ee % 100}_{nn % 100}'] = [round(w), round(nw)]
        g = gem[r['SCHLGMD']]; g[0] += w; g[1] += nw; g[2] = r['GEMEINDE']; g[3] += 1
        n += 1
    (ZIEL / 'b').mkdir(parents=True, exist_ok=True)
    for k, v in bl.items():
        (ZIEL / 'b' / f'{k}.json').write_text(json.dumps(v, separators=(',', ':')), encoding='utf-8')
    (ZIEL / 'meta.json').write_text(json.dumps({
        'quelle': 'Landesamt für Vermessung und Geoinformation Schleswig-Holstein: Wärmebedarfskarte KGE 2019 (Projekt Kommunales Gebäudeenergiemanagement, Universität Kiel), 100-m-Gitter',
        'quelle_url': 'https://service.gdi-sh.de/SH_OpenGBD/feeds/Waerme/Waermebedarf.xml', 'lizenz': 'CC BY 4.0 (© GeoBasis-DE/LVermGeo SH/CC BY 4.0); Zensusgitter dl-de/by-2-0 (© Statistische Ämter des Bundes und der Länder)',
        'stand': 'Bezugsjahr 2019, veröffentlicht November 2022', 'abruf': date.today().isoformat(), 'land': '01', 'zellen': n,
        'gemeinden': {k: {'name': v[2], 'wohngebaeude_mwh': round(v[0]), 'nichtwohngebaeude_mwh': round(v[1]), 'zellen': v[3]} for k, v in sorted(gem.items())},
    }, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(n, 'Zellen,', len(bl), 'Blöcke,', len(gem), 'Gemeinden', file=sys.stderr)
    from gemeinsam.buendel import buendeln
    buendeln()


if __name__ == '__main__':
    main()
