#!/usr/bin/env python3
"""Hangneigung und Ausrichtung in das Raster der Flächensuche eintragen -> public/data/solarflaeche/

Ergänzt die Blöcke von tools/solar/build.py (und natura.py) um zwei Byte je Zelle; ein Block hat danach vier Byte je Zelle
(erst alle Merkmale, dann alle Abstände, dann alle Neigungen, dann alle Ausrichtungen):
  Byte 3: Hangneigung in halben Prozent (0–253, 254 = 127 % und mehr, 255 = kein Wert)
  Byte 4: Ausrichtung des Hangs: 0 eben (unter 1 % Neigung), 1 Nord, 2 Nordost, 3 Ost, 4 Südost, 5 Süd, 6 Südwest, 7 West, 8 Nordwest,
          255 kein Wert
Quelle: BKG, Digitales Geländemodell Gitterweite 200 m (DGM200), dl-de/by-2-0, Vermerk „© GeoBasis-DE / BKG (Jahr)“. Neigung und
Ausrichtung rechnet gdaldem auf dem 200-m-Gitter (UTM 32), danach auf das 100-m-Gitter (EPSG:3035): Neigung bilinear, Ausrichtung
nächster Nachbar. Ein 200-m-Gitter glättet:
steile Böschungen und kleine Kuppen fehlen, die Werte sind eine Übersicht, kein Geländeschnitt. Offen sind beim BKG nur DGM200 und DGM1000;
feinere Geländemodelle bieten die Länder einzeln an.

Braucht GDAL und numpy. Aufruf: python3 tools/solar/hang.py <ordner>   (nach build.py und natura.py)
"""
import gzip, json, pathlib, subprocess, sys, tempfile, urllib.request
import numpy as np

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
sys.path.insert(0, str(WURZEL / 'tools' / 'solar'))
from gemeinsam.buendel import buendeln, lesen  # noqa: E402
from build import X0, Y0, Z, NX, NY, B, ZIEL, UA  # noqa: E402

URL = 'https://daten.gdz.bkg.bund.de/produkte/dgm/dgm200/prod/hoehe/dgm200_utm32s.tif'


def lauf(*c):
    subprocess.run([str(x) for x in c], check=True, stdout=subprocess.DEVNULL)


def auf_gitter(t, quelle, name, verfahren='bilinear'):
    """Raster (UTM 32) bilinear (oder nächster Nachbar) auf das 100-m-Gitter der Flächensuche; Zeile 0 = Süden, NaN = kein Wert."""
    tif = t / (name + '_3035.tif')
    lauf('gdalwarp', '-q', '-t_srs', 'EPSG:3035', '-te', X0, Y0, X0 + NX * Z, Y0 + NY * Z, '-tr', Z, Z, '-r', verfahren,
         '-ot', 'Float32', '-dstnodata', '-9999', quelle, tif)
    roh = t / (name + '.bin')
    lauf('gdal_translate', '-q', '-of', 'ENVI', tif, roh)
    a = np.flipud(np.fromfile(roh, dtype=np.float32).reshape(NY, NX))
    a[a <= -9998] = np.nan
    return a


def main():
    ordner = pathlib.Path(sys.argv[1]); ordner.mkdir(parents=True, exist_ok=True)
    dgm = ordner / 'dgm200_utm32s.tif'
    if not dgm.exists() or dgm.stat().st_size < 1_000_000:
        with urllib.request.urlopen(urllib.request.Request(URL, headers=UA), timeout=900) as r:
            dgm.write_bytes(r.read())
    with tempfile.TemporaryDirectory(dir=ordner) as t:
        t = pathlib.Path(t)
        lauf('gdaldem', 'slope', '-q', '-p', '-compute_edges', dgm, t / 'neigung.tif')
        lauf('gdaldem', 'aspect', '-q', '-zero_for_flat', '-compute_edges', dgm, t / 'richtung.tif')
        neig = auf_gitter(t, t / 'neigung.tif', 'neigung')
        # Ausrichtung mit nächstem Nachbarn, damit 359° und 1° beim Umrechnen nicht zu 180° gemittelt werden
        ri = auf_gitter(t, t / 'richtung.tif', 'richtung', 'near')
    b3 = np.where(np.isnan(neig), 255, np.minimum(np.round(neig * 2), 254)).astype(np.uint8)
    sek = (np.floor(((ri + 22.5) % 360) / 45) + 1)
    b4 = np.where(np.isnan(ri) | np.isnan(neig), 255, np.where(neig < 1, 0, sek)).astype(np.uint8)
    da = {}
    for p in (ZIEL / 'b').glob('pack-*.bin'):
        da.update(lesen(p))
    for p in (ZIEL / 'b').glob('*.bin.gz'):
        da[p.name] = p.read_bytes()
    for p in (ZIEL / 'b').iterdir(): p.unlink()
    n = B * B
    for name, roh in da.items():
        bx, by = map(int, name.split('.')[0].split('_'))
        a = np.frombuffer(gzip.decompress(roh), np.uint8)[:2 * n]
        s = (slice(by * B, (by + 1) * B), slice(bx * B, (bx + 1) * B))
        (ZIEL / 'b' / name).write_bytes(gzip.compress(np.concatenate([a, b3[s].ravel(), b4[s].ravel()]).tobytes(), 9, mtime=0))
    land = np.zeros((NY, NX), bool)
    for name in da:
        bx, by = map(int, name.split('.')[0].split('_'))
        land[by * B:(by + 1) * B, bx * B:(bx + 1) * B] = True
    meta = json.loads((ZIEL / 'meta.json').read_text())
    meta['byte_je_zelle'] = 4
    meta['hangneigung'] = {'byte3': 'Neigung in halben Prozent, 254 = 127 % und mehr, 255 = kein Wert', 'byte4': '0 eben, 1 N, 2 NO, 3 O, 4 SO, 5 S, 6 SW, 7 W, 8 NW, 255 kein Wert',
                           'gitter_quelle_m': 200, 'anteil_ueber_10_prozent': round(float(np.nanmean(neig[land] > 10)) * 100, 1)}
    meta['quellen'] = [q for q in meta['quellen'] if 'DGM200' not in q['name']] + [
        {'name': 'BKG, Digitales Geländemodell Gitterweite 200 m (DGM200): Hangneigung und Ausrichtung, eigene Berechnung', 'lizenz': 'dl-de/by-2-0', 'vermerk': '© GeoBasis-DE / BKG (2021)', 'url': URL}]
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print('Blöcke', len(da), 'Anteil über 10 % Neigung', meta['hangneigung']['anteil_ueber_10_prozent'], '%', flush=True)
    buendeln(['/data/solarflaeche/b/'])


if __name__ == '__main__':
    main()
