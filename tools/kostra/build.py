#!/usr/bin/env python3
"""Bemessungsregen KOSTRA-DWD-2020: Starkniederschlagshöhen je Rasterfeld (5 km) für drei Dauerstufen und fünf Wiederkehrzeiten.

Quelle: Deutscher Wetterdienst, KOSTRA-DWD-2020 (Koordinierte Starkniederschlagsregionalisierung und -auswertung), CC BY 4.0
https://opendata.dwd.de/climate_environment/CDC/grids_germany/return_periods/precipitation/KOSTRA/KOSTRA_DWD_2020/tab/

Aufruf: python3 tools/kostra/build.py <Ordner>
  Der Ordner enthält KOSTRA-DWD-2020_geog_Bezug.xlsx (15 MB) und die entpackten Tabellen StatRR_KOSTRA-DWD-2020_D00015.csv,
  …_D00060.csv, …_D01440.csv. Braucht openpyxl.
Ergebnis: public/data/kostra/meta.json und public/data/kostra/felder.bin
  je Rasterfeld 57 Bytes: Breite, Länge der Feldmitte (float32), Index (uint32), dann je Dauerstufe und Wiederkehrzeit
  die Niederschlagshöhe in Zehntel Millimetern (uint16), danach je Dauerstufe und Wiederkehrzeit der Unsicherheitsbereich in Prozent (uint8)
KOSTRA-DWD-2020 gilt bis zur nächsten Fortschreibung (bisher etwa alle zehn Jahre); kein regelmäßiger Abruf.
"""
import csv, datetime, json, pathlib, struct, sys
import openpyxl

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'kostra'
DAUER = [15, 60, 1440]
JAHRE = [1, 5, 10, 30, 100]


def main():
    ordner = pathlib.Path(sys.argv[1])
    werte = {}
    for d in DAUER:
        with open(ordner / ('StatRR_KOSTRA-DWD-2020_D%05d.csv' % d), encoding='latin1') as f:
            for z in csv.DictReader(f, delimiter=';'):
                hn = [float(z['HN_%03dA' % j].replace(',', '.')) for j in JAHRE]
                if min(hn) <= 0:
                    continue
                uc = [int(float(z['UC_%03dA' % j].replace(',', '.'))) for j in JAHRE]
                werte.setdefault(int(z['INDEX_RC']), {})[d] = (hn, uc)
    ws = openpyxl.load_workbook(ordner / 'KOSTRA-DWD-2020_geog_Bezug.xlsx', read_only=True)['Raster_geog_Bezug']
    kopf, mitte = None, {}
    for r in ws.iter_rows(values_only=True):
        if kopf is None:
            kopf = {k: i for i, k in enumerate(r) if k}
            continue
        if r[0] is not None:
            mitte[int(r[kopf['index_rc']])] = (float(r[kopf['Y5_CENT_WGS84']]), float(r[kopf['X5_CENT_WGS84']]))
    aus = bytearray()
    n = 0
    for idx in sorted(werte):
        w = werte[idx]
        if len(w) != len(DAUER) or idx not in mitte:
            continue
        lat, lon = mitte[idx]
        aus += struct.pack('<ffI', lat, lon, idx)
        for d in DAUER:
            aus += struct.pack('<5H', *[round(v * 10) for v in w[d][0]])
        for d in DAUER:
            aus += struct.pack('<5B', *[min(255, max(0, v)) for v in w[d][1]])
        n += 1
    if n < 10000:
        raise SystemExit('nur %d Rasterfelder, Aufbau geändert?' % n)
    ZIEL.mkdir(parents=True, exist_ok=True)
    (ZIEL / 'felder.bin').write_bytes(aus)
    (ZIEL / 'meta.json').write_text(json.dumps({
        'quelle': 'Deutscher Wetterdienst, KOSTRA-DWD-2020', 'lizenz': 'CC BY 4.0', 'stand': 'KOSTRA-DWD-2020', 'abruf': datetime.date.today().isoformat(),
        'felder': n, 'bytes_je_feld': 57, 'dauerstufen_min': DAUER, 'wiederkehrzeiten_a': JAHRE, 'raster_km': 5,
        'aufbau': 'float32 Breite, float32 Länge, uint32 Index, 15 x uint16 Höhe in 0,1 mm (Dauerstufe außen, Wiederkehrzeit innen), 15 x uint8 Unsicherheitsbereich in Prozent'}, ensure_ascii=False, indent=1), encoding='utf8')
    print(n, 'Rasterfelder,', len(aus) // 1024, 'kB')


if __name__ == '__main__':
    main()
