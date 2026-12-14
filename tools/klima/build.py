#!/usr/bin/env python3
"""Klimawerte 1991–2020 des Deutschen Wetterdienstes je 1-km-Zelle für v1/klima.

Quelle: DWD Climate Data Center, vieljährige Mittel 1991–2020 auf dem 1-km-Raster
(opendata.dwd.de/climate_environment/CDC/grids_germany/multi_annual/), Lizenz CC BY 4.0.
Die Raster des DWD liegen in Gauß-Krüger 3 (EPSG:31467). Damit die Schnittstelle nur eine Umrechnung braucht,
übernimmt das Skript je Zelle des Zensus-Gitters (EPSG:3035, wie public/data/gitter/meta.json) den Wert der
DWD-Zelle, in der die Zellmitte liegt.

Zusätzlich die Stationsliste der täglich berechneten Bodenwerte (Frosteindringtiefe, Bodentemperatur), aus der
lib/klima.js die nächste Station wählt (derived_germany/soil/daily/recent/).

Ausgabe: public/data/klima/meta.json, public/data/klima/b/<bx>_<by>.bin (gebündelt, siehe lib/dateien.js),
public/data/klima/boden_stationen.json. Aufruf: python3 tools/klima/build.py (die Mittel ändern sich erst mit
der nächsten Klimanormalperiode; die Stationsliste bei Bedarf neu).
Blockaufbau: je Feld 32 × 32 Werte int16 little endian, Feld für Feld; -32768 = kein Wert; Wert = Zahl / faktor.
"""
import gzip, io, json, pathlib, struct, sys, urllib.request, zipfile
from datetime import date

import numpy as np
from pyproj import Transformer

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
ZIEL = WURZEL / 'public' / 'data' / 'klima'
CDC = 'https://opendata.dwd.de/climate_environment/CDC/'
MA = CDC + 'grids_germany/multi_annual/'
UA = {'User-Agent': 'opendata-client'}
LEER = -32768

# id, Name, Einheit, Datei, Teiler der Rohwerte, Faktor der Ablage
FELDER = [
    ('temperatur_jahr', 'Lufttemperatur, Jahresmittel', '°C', 'air_temperature_mean/grids_germany_multi_annual_air_temp_mean_1991_2020_17.asc.gz', 10, 10),
    ('temperatur_januar', 'Lufttemperatur, Mittel im Januar', '°C', 'air_temperature_mean/grids_germany_multi_annual_air_temp_mean_1991_2020_01.asc.gz', 10, 10),
    ('temperatur_juli', 'Lufttemperatur, Mittel im Juli', '°C', 'air_temperature_mean/grids_germany_multi_annual_air_temp_mean_1991_2020_07.asc.gz', 10, 10),
    ('niederschlag_jahr', 'Niederschlag im Jahr', 'mm', 'precipitation/grids_germany_multi_annual_precipitation_1991-2020_17.asc.gz', 1, 1),
    ('niederschlag_sommer', 'Niederschlag Juni bis August', 'mm', 'precipitation/grids_germany_multi_annual_precipitation_1991-2020_15.asc.gz', 1, 1),
    ('niederschlag_winter', 'Niederschlag Dezember bis Februar', 'mm', 'precipitation/grids_germany_multi_annual_precipitation_1991-2020_13.asc.gz', 1, 1),
    ('sonnenstunden_jahr', 'Sonnenscheindauer im Jahr', 'h', 'sunshine_duration/grids_germany_multi_annual_sunshine_duration_1991-2020_17.asc.gz', 1, 1),
    ('globalstrahlung_jahr', 'Globalstrahlung im Jahr (horizontale Fläche)', 'kWh/m²', 'radiation_global/grids_germany_multi_annual_radiation_global_1991_2020.zip', 1, 1),
    ('frosttage', 'Frosttage (Tiefstwert unter 0 °C)', 'Tage im Jahr', 'frost_days/grids_germany_multi_annual_frost_days_1991-2020_17.asc.gz', 1, 10),
    ('eistage', 'Eistage (Höchstwert unter 0 °C)', 'Tage im Jahr', 'ice_days/grids_germany_multi_annual_ice_days_1991-2020_17.asc.gz', 1, 10),
    ('sommertage', 'Sommertage (Höchstwert ab 25 °C)', 'Tage im Jahr', 'summer_days/grids_germany_multi_annual_summer_days_1991-2020_17.asc.gz', 1, 10),
    ('heisse_tage', 'Heiße Tage (Höchstwert ab 30 °C)', 'Tage im Jahr', 'hot_days/grids_germany_multi_annual_hot_days_1991-2020_17.asc.gz', 1, 10),
    ('schneedeckentage', 'Tage mit Schneedecke', 'Tage im Jahr', 'snowcover_days/grids_germany_multi_annual_snowcover_days_1991-2020_17.asc.gz', 1, 10),
]


def hole(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def raster(roh):
    """ASCII-Raster des DWD (mit oder ohne vorangestellten [header]-Teil) -> (Kopf, Feld; Zeile 0 = Norden)."""
    zeilen = roh.decode('latin-1').splitlines()
    i = next(k for k, z in enumerate(zeilen) if z.strip().upper().startswith('NCOLS'))
    kopf = {}
    for z in zeilen[i:i + 6]:
        k, v = z.split()
        kopf[k.upper()] = float(v)
    a = np.array(' '.join(zeilen[i + 6:]).split(), dtype=float).reshape(int(kopf['NROWS']), int(kopf['NCOLS']))
    a[a == kopf['NODATA_VALUE']] = np.nan
    return kopf, a


def lade(datei):
    roh = hole(MA + datei)
    if datei.endswith('.zip'):
        z = zipfile.ZipFile(io.BytesIO(roh))
        roh = z.read(next(n for n in z.namelist() if n.endswith('.asc')))
    else:
        roh = gzip.decompress(roh)
    return raster(roh)


def main():
    meta_g = json.loads((WURZEL / 'public' / 'data' / 'gitter' / 'meta.json').read_text(encoding='utf-8'))
    R = meta_g['raster']
    X0, Y0, C, ZE, B = R['x0'], R['y0'], R['spalten'], R['zeilen'], R['block']
    xs = X0 + 500 + 1000 * np.arange(C)
    ys = Y0 + 500 + 1000 * np.arange(ZE)
    gx, gy = np.meshgrid(xs, ys)  # Zeile cy = Süd nach Nord wie im Zensus-Gitter
    gk_x, gk_y = Transformer.from_crs('EPSG:3035', 'EPSG:31467', always_xy=True).transform(gx, gy)

    werte = []
    for fid, name, einheit, datei, teiler, faktor in FELDER:
        kopf, a = lade(datei)
        sp = np.floor((gk_x - kopf['XLLCORNER']) / kopf['CELLSIZE']).astype(int)
        zl = int(kopf['NROWS']) - 1 - np.floor((gk_y - kopf['YLLCORNER']) / kopf['CELLSIZE']).astype(int)
        ok = (sp >= 0) & (zl >= 0) & (sp < a.shape[1]) & (zl < a.shape[0])
        v = np.full(gx.shape, np.nan)
        v[ok] = a[zl[ok], sp[ok]]
        code = np.where(np.isnan(v), LEER, np.round(v / teiler * faktor)).astype(np.int64)
        assert code[code != LEER].min() > LEER and code.max() < 32768, fid
        werte.append(code.astype(np.int16))
        print(fid, 'Zellen mit Wert', int((code != LEER).sum()), file=sys.stderr)

    blockdir = ZIEL / 'b'
    blockdir.mkdir(parents=True, exist_ok=True)
    for alt in blockdir.glob('*.bin'):
        alt.unlink()
    nb = 0
    for by in range(0, (ZE + B - 1) // B):
        for bx in range(0, (C + B - 1) // B):
            teile, leer = [], True
            for w in werte:
                blk = np.full((B, B), LEER, dtype=np.int16)
                s = w[by * B:(by + 1) * B, bx * B:(bx + 1) * B]
                blk[:s.shape[0], :s.shape[1]] = s
                leer = leer and bool((blk == LEER).all())
                teile.append(blk.astype('<i2').tobytes())
            if leer:
                continue
            (blockdir / f'{bx}_{by}.bin').write_bytes(b''.join(teile))
            nb += 1

    meta = {
        'quelle': 'Deutscher Wetterdienst, Climate Data Center: vieljährige Mittel 1991–2020 auf dem 1-km-Raster',
        'quelle_url': MA,
        'lizenz': 'CC BY 4.0',
        'zeitraum': '1991–2020',
        'stand': date.today().isoformat(),
        'raster': {'x0': X0, 'y0': Y0, 'zelle_m': 1000, 'spalten': C, 'zeilen': ZE, 'block': B},
        'leer': LEER,
        'bloecke': nb,
        'felder': [{'id': f[0], 'name': f[1], 'einheit': f[2], 'faktor': f[5]} for f in FELDER],
        'hinweis': 'Rasterwerte des DWD aus Messungen interpoliert (1 km); Mittel über 30 Jahre, kein Wetter eines bestimmten Jahres. '
                   'Zugeordnet ist die DWD-Zelle, in der die Mitte der Zensus-Gitterzelle liegt.',
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')

    # Stationen der täglichen Bodenwerte
    roh = hole(CDC + 'derived_germany/soil/daily/recent/derived_germany_soil_daily_recent_stations_list.txt').decode('latin-1')
    st = []
    for z in roh.splitlines()[1:]:
        t = [x.strip() for x in z.split(';')]
        if len(t) < 5 or not t[0].isdigit():
            continue
        st.append([int(t[0]), t[4], round(float(t[2]), 4), round(float(t[3]), 4), int(float(t[1]))])
    (ZIEL / 'boden_stationen.json').write_text(json.dumps({
        'quelle': 'Deutscher Wetterdienst, Climate Data Center: berechnete Tageswerte für Boden (Modell AMBETI/AMBAV)',
        'stand': date.today().isoformat(), 'lizenz': 'CC BY 4.0', 'felder': ['id', 'name', 'lat', 'lon', 'hoehe_m'], 'stationen': st,
    }, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(nb, 'Blöcke,', len(st), 'Bodenstationen', file=sys.stderr)

    from gemeinsam.buendel import buendeln
    buendeln()


if __name__ == '__main__':
    main()
