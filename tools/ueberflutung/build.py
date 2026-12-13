#!/usr/bin/env python3
"""Überflutungstiefen der Hochwassergefahrenkarten (HWRM-RL, 3. Zyklus) -> public/data/ueberflutung/

Quelle: Bundesanstalt für Gewässerkunde (BfG), „Überflutungstiefen-DE (Hochwasserrisikomanagement-RL 3. Zyklus
2022-2027)“, Daten der Wasserwirtschaftsverwaltungen der Länder über WasserBLIcK. Nutzung nach GeoNutzV
(readme der Lieferung; GovData nennt CC BY 4.0). Quellenvermerk laut BfG: „WasserBLIcK/BfG & Zuständige Behörden
der Länder <Datum des Datenbezugs>“. Je Land eine ESRI File-Geodatabase, meist in EPSG:3035; einzelne Ebenen von Brandenburg, Hessen und Rheinland-Pfalz in UTM, Sachsen in EPSG:4258 (zusammen rund 9 GB).

Aufruf:  python3 tools/ueberflutung/build.py [--arbeit <Ordner>] [--laender DEHH,DEBE,...]
Braucht gdal_rasterize (Paket gdal-bin), pyogrio, rasterio, shapely, pyproj, numpy. Lädt jedes Land einzeln, rastert und löscht die Lieferung wieder.
Die Zwischenblöcke und je Land eine Marke fertig_<Land> bleiben im Arbeitsordner (ein abgebrochener Lauf setzt dort fort); wer nur einzelne Länder erneuert, gibt denselben --arbeit an,
sonst fehlen die übrigen Länder in der Ausgabe (der Ordner b/ wird jedes Mal neu geschrieben).

Raster: 20 m in EPSG:3035 (ETRS89-LAEA). Je Zelle und Szenario (H häufig, M mittel = HQ100, L selten/extrem)
die Klasse T_CLASS der BfG (Zehner: 1 klassisches, 2 nachrichtliches, 3 hochwassergeschütztes Überflutungsgebiet;
Einer: Tiefe 1 bis 0,5 m, 2 bis 1 m, 3 bis 2 m, 4 bis 4 m, 5 über 4 m, 6 0,5 bis 2 m, 7 über 2 m, die beiden
letzten nur in Teilen Sachsens). Fluss- (RW) und Küstenhochwasser (CW) werden zusammengelegt; überlappen Flächen,
gilt die größere Tiefe.
Ablage: je Block von 20 km eine Datei b/<Ost/20km>_<Nord/20km>.bin. Aufbau: für Szenario H, M, L nacheinander je
Zeile (1000 Zeilen, Nord nach Süd) uint16 Zahl der Läufe, dann je Lauf uint16 Anfangsspalte, uint16 Länge,
uint8 Klasse (little endian). Dazu meta.json.
"""
import pathlib
import datetime, json, os, shutil, struct, subprocess, sys, tempfile, time, urllib.request, zipfile, email.utils

os.environ.setdefault('OGR_ORGANIZE_POLYGONS', 'ONLY_CCW')  # Esri-Ringe: Löcher gegen den Uhrzeigersinn; viel schneller
import numpy as np, pyogrio, pyogrio.raw, rasterio, rasterio.enums, rasterio.features, rasterio.transform, shapely, pyproj

LAENDER = ['DEBB', 'DEBE', 'DEBW', 'DEBY', 'DEHB', 'DEHE', 'DEHH', 'DEMV', 'DENI', 'DENW', 'DERP', 'DESH', 'DESL', 'DESN', 'DEST', 'DETH']
URL = 'https://geoportal.bafg.de/download/opendata/ueberflutungstiefen-2025/{l}/Ueberflutungstiefen_{l}.zip'
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'data', 'ueberflutung')
ZELLE, BLOCK_M = 20, 20000
N = BLOCK_M // ZELLE  # 1000 Zellen je Blockseite
SZ = 'HML'
STUECK = 2000000  # Flächen je Aufruf von gdal_rasterize
RIESE_M = 100000  # Flächen mit längerem Umfang gesondert brennen, siehe riesen()
# Rang der Tiefe (Einer der Klasse): tiefer gewinnt
RANG = {1: 1, 2: 2, 6: 3, 3: 4, 7: 5, 4: 6, 5: 7}
RANG_LUT = np.array([0] + [RANG.get(v % 10, 0) if 11 <= v <= 37 else 0 for v in range(1, 256)], np.uint8)


def args():
    a = sys.argv[1:]; arbeit, laender = None, LAENDER
    if '--arbeit' in a: arbeit = a[a.index('--arbeit') + 1]
    if '--laender' in a: laender = a[a.index('--laender') + 1].split(',')
    return arbeit or tempfile.mkdtemp(prefix='ueberflutung_'), laender


def laden(land, arbeit):
    ordner = os.path.join(arbeit, land); marke = os.path.join(ordner, 'stand.txt')
    if os.path.exists(marke):  # nach Abbruch: entpackte Lieferung weiterverwenden
        gdb = [os.path.join(dp, d) for dp, dn, _ in os.walk(ordner) for d in dn if d.endswith('.gdb')][0]
        return gdb, ordner, open(marke).read().strip() or None
    ziel = os.path.join(arbeit, land + '.zip'); url = URL.format(l=land)
    req = urllib.request.Request(url, headers={'User-Agent': 'opendata-client'})
    for versuch in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r, open(ziel, 'wb') as f:
                stand = r.headers.get('Last-Modified'); shutil.copyfileobj(r, f, 1 << 22)
            break
        except Exception as e:
            print('  Abruf fehlgeschlagen, neuer Versuch:', e, file=sys.stderr); time.sleep(10 * (versuch + 1))
    else:
        raise SystemExit('Abruf ' + url + ' fehlgeschlagen')
    zipfile.ZipFile(ziel).extractall(ordner); os.remove(ziel)
    gdb = [os.path.join(dp, d) for dp, dn, _ in os.walk(ordner) for d in dn if d.endswith('.gdb')][0]
    stand = email.utils.parsedate_to_datetime(stand).date().isoformat() if stand else None
    open(marke, 'w').write(stand or '')
    return gdb, ordner, stand


def riesen(gdb, n, laenge, von, bis, feld, x_links, y_oben):
    """Brennt die Flächen mit sehr langem Umfang (Küste Niedersachsen: eine Fläche mit 824.000 Ringen) in feld.
    Ihre Ringe zu Flächen mit Löchern zusammenzusetzen dauert in GDAL Stunden. Deshalb ohne Zusammensetzen lesen
    (OGR_ORGANIZE_POLYGONS=SKIP, jeder Ring eine Fläche), jeden Ring mit 1 addieren und die Parität nehmen:
    ungerade heißt innen (Gerade-ungerade-Regel, wie GDAL selbst Flächen mit Löchern füllt)."""
    pyogrio.set_gdal_config_options({'OGR_ORGANIZE_POLYGONS': 'SKIP'})
    meta, _, wkb, fe = pyogrio.raw.read(gdb, layer=n, where=f'{laenge} >= {RIESE_M} AND FID >= {von} AND FID < {bis}')
    i = [f.lower() for f in meta['fields']].index('t_class')
    for w, k in zip(wkb, fe[i]):
        try: k = int(float(k))
        except (TypeError, ValueError): continue
        if not 11 <= k <= 37 or w is None: continue
        g = shapely.from_wkb(w); x0, y0, x1, y1 = g.bounds
        c0, r0 = max(0, int((x0 - x_links) // ZELLE)), max(0, int((y_oben - y1) // ZELLE))
        c1, r1 = min(feld.shape[1], int((x1 - x_links) // ZELLE) + 1), min(feld.shape[0], int((y_oben - y0) // ZELLE) + 1)
        if c1 <= c0 or r1 <= r0: continue
        tr = rasterio.transform.from_origin(x_links + c0 * ZELLE, y_oben - r0 * ZELLE, ZELLE, ZELLE)
        z = rasterio.features.rasterize(((r, 1) for r in shapely.get_parts(g)), out_shape=(r1 - r0, c1 - c0), transform=tr,
                                        fill=0, dtype='uint16', merge_alg=rasterio.enums.MergeAlg.add)
        teil = feld[r0:r1, c0:c1]; teil[(z % 2 == 1) & (RANG_LUT[teil] < RANG_LUT[k])] = k  # größere Tiefe gewinnt
    return len(wkb)


def fremd(gdb, n, info, j, felder):
    """Ebene in anderer Projektion: in Stücken lesen, nach EPSG:3035 umrechnen, je Block mit rasterio brennen.
    Sehr große Teilflächen werden vorher auf den Block zugeschnitten (Brandenburg: Flächen mit Millionen Punkten)."""
    pyogrio.set_gdal_config_options({'OGR_ORGANIZE_POLYGONS': 'ONLY_CCW'})
    um = pyproj.Transformer.from_crs(info['crs'], 'EPSG:3035', always_xy=True)
    gesamt = info['features']; stueck = min(max(20, gesamt // 20), 200000)
    for start in range(0, gesamt, stueck):
        meta, _, wkb, fe = pyogrio.raw.read(gdb, layer=n, skip_features=start, max_features=stueck)
        i = [f.lower() for f in meta['fields']].index('t_class')
        k = np.asarray(fe[i], dtype=float); ok = np.flatnonzero(np.isfinite(k) & (k >= 11) & (k <= 37))
        if not len(ok): continue
        g, idx = shapely.get_parts(shapely.from_wkb(np.asarray([wkb[x] for x in ok], dtype=object)), return_index=True)
        k = k[ok].astype(int)[idx]; del wkb, fe
        g = shapely.transform(g, lambda xy: np.column_stack(um.transform(xy[:, 0], xy[:, 1])))
        o = np.argsort(RANG_LUT[k], kind='stable'); g, k = g[o], k[o]
        gross = shapely.get_num_coordinates(g) > 50000
        baum = shapely.STRtree(g); x0, y0, x1, y1 = shapely.total_bounds(g)
        for bx in range(int(x0 // BLOCK_M), int(x1 // BLOCK_M) + 1):
            for by in range(int(y0 // BLOCK_M), int(y1 // BLOCK_M) + 1):
                r = (bx * BLOCK_M, by * BLOCK_M, (bx + 1) * BLOCK_M, (by + 1) * BLOCK_M)
                sel = np.sort(baum.query(shapely.box(*r), predicate='intersects'))  # sortiert = Rangfolge
                if not len(sel): continue
                gg = g[sel].copy(); gr = gross[sel]
                if gr.any(): gg[gr] = shapely.clip_by_rect(gg[gr], *r)
                paare = [(x, int(v)) for x, v in zip(gg, k[sel]) if not x.is_empty]
                if not paare: continue
                a = rasterio.features.rasterize(paare, out_shape=(N, N), transform=rasterio.transform.from_origin(r[0], r[3], ZELLE, ZELLE),
                                                fill=0, dtype='uint8')
                if not a.any(): continue
                f = felder.setdefault((bx, by), np.zeros((3, N, N), np.uint8))[j]
                m = RANG_LUT[a] > RANG_LUT[f]; f[m] = a[m]


def rastern(gdb, land, zwischen):
    """Schreibt je Block mit Daten eine Datei <bx>_<by>_<land>.npz (3 x N x N, uint8).
    Jede Ebene wird mit gdal_rasterize (GDAL-Programme, Paket gdal-bin) auf das Blockraster gebrannt; das ist rund
    zehnmal schneller als rasterio mit Millionen Einzelflächen. Überlappen sich Flächen (innerhalb einer Ebene, zwischen
    Fluss und Küste, an Landesgrenzen), gilt überall die größere Tiefe."""
    ebenen = [n for n, _ in pyogrio.list_layers(gdb)]
    felder = {}  # (bx, by) -> 3 x N x N
    tif = os.path.join(zwischen, '..', land + '_ebene.tif')
    for j, s in enumerate(SZ):
        for n in [e for e in ebenen if e.upper().endswith('_' + s)]:
            quelle = gdb; info = pyogrio.read_info(gdb, layer=n)
            if not info['features']: continue
            if info['crs'] != 'EPSG:3035':  # Brandenburg, Hessen, Rheinland-Pfalz teils in UTM, Sachsen in EPSG:4258
                print(f'    {n}: {info["features"]} Objekte in {info["crs"]}, umprojiziert', flush=True)
                fremd(gdb, n, info, j, felder); continue
            info = pyogrio.read_info(gdb, layer=n, force_total_bounds=True)
            laenge = next((f for f in info['fields'] if f.lower() == 'shape_length'), None)
            klasse = next(f for f in info['fields'] if f.lower() == 't_class')  # Sachsen: T_Class, T_class
            x0, y0, x1, y1 = info['total_bounds']
            bx0, by0, bx1, by1 = int(x0 // BLOCK_M), int(y0 // BLOCK_M), int(x1 // BLOCK_M) + 1, int(y1 // BLOCK_M) + 1
            # Flächen einer Ebene überlappen sich teils (Bayern, Extremszenario: Modelle mehrerer Flüsse). Damit auch
            # hier die größere Tiefe gewinnt, je Tiefenstufe aufsteigend brennen; spätere überschreiben frühere.
            # gdal_rasterize hält alle Flächen eines Aufrufs im Speicher (Küste Niedersachsen: 14 Mio. Flächen, 10 GB);
            # große Stufen deshalb in Abschnitten nach FID (FIDs beginnen bei 1).
            _, _, _, fk = pyogrio.raw.read(gdb, layer=n, read_geometry=False, columns=[klasse])
            werte = np.array([float(v) if v not in (None, '') else np.nan for v in fk[0]]); werte = werte[np.isfinite(werte)].astype(int) % 10
            erstes = True
            for d in sorted(RANG, key=RANG.get):
                zahl = int((werte == d).sum())
                if not zahl: continue
                text = info['dtypes'][list(info['fields']).index(klasse)] == 'object'  # T_CLASS teils Text, teils Zahl
                klassen = ','.join(("'%d'" if text else '%d') % (10 * t + d) for t in (1, 2, 3))
                abschnitte = [(v, v + STUECK) for v in range(0, info['features'] + 1, STUECK)] if zahl > STUECK else [None]
                for ab in abschnitte:
                    bed = [f'{klasse} IN ({klassen})']
                    if ab: bed.append(f'FID >= {ab[0]} AND FID < {ab[1]}')
                    if laenge: bed.append(f'{laenge} < {RIESE_M}')
                    neu = ['-ot', 'Byte', '-init', '0', '-tr', str(ZELLE), str(ZELLE), '-te', str(bx0 * BLOCK_M), str(by0 * BLOCK_M),
                           str(bx1 * BLOCK_M), str(by1 * BLOCK_M)] if erstes else []
                    subprocess.run(['gdal_rasterize', '-q', '-l', n, '-a', klasse, '-where', ' AND '.join(bed)] + neu + [quelle, tif],
                                   check=True, env=dict(os.environ, OGR_ORGANIZE_POLYGONS='ONLY_CCW'))
                    erstes = False
            if erstes: continue  # keine gültige Klasse in der Ebene
            abschnitte = [(v, v + STUECK) for v in range(0, info['features'] + 1, STUECK)]
            with rasterio.open(tif) as r: ganz = r.read(1)
            os.remove(tif)
            ganz[(ganz < 11) | (ganz > 37)] = 0
            zr = sum(riesen(quelle, n, laenge, von, bis, ganz, bx0 * BLOCK_M, by1 * BLOCK_M) for von, bis in abschnitte) if laenge else 0
            hoehe = ganz.shape[0]
            for bx in range(bx0, bx1):
                for by in range(by0, by1):
                    a = ganz[hoehe - (by - by0 + 1) * N: hoehe - (by - by0) * N, (bx - bx0) * N: (bx - bx0 + 1) * N]
                    if not a.any(): continue
                    f = felder.setdefault((bx, by), np.zeros((3, N, N), np.uint8))[j]
                    m = RANG_LUT[a] > RANG_LUT[f]; f[m] = a[m]
            del ganz
            print(f'    {n}: {info["features"]} Objekte, davon {zr} mit über {RIESE_M // 1000} km Umfang', flush=True)
    for (bx, by), feld in felder.items():
        np.savez_compressed(os.path.join(zwischen, f'{bx}_{by}_{land}.npz'), a=feld)
    return len(felder)


def kodieren(feld):
    teile = []
    for j in range(3):
        for zeile in feld[j]:
            wechsel = np.flatnonzero(np.diff(zeile.astype(np.int16))) + 1
            anf = np.concatenate(([0], wechsel)); ende = np.concatenate((wechsel, [N]))
            laeufe = [(int(a), int(e - a), int(zeile[a])) for a, e in zip(anf, ende) if zeile[a]]
            teile.append(struct.pack('<H', len(laeufe)))
            teile.extend(struct.pack('<HHB', *l) for l in laeufe)
    return b''.join(teile)


def zusammenfuehren(zwischen):
    je = {}
    for f in os.listdir(zwischen):
        bx, by, _ = f[:-4].split('_', 2); je.setdefault((int(bx), int(by)), []).append(os.path.join(zwischen, f))
    os.makedirs(os.path.join(ZIEL, 'b'), exist_ok=True)
    for f in os.listdir(os.path.join(ZIEL, 'b')): os.remove(os.path.join(ZIEL, 'b', f))
    groesse = 0
    for (bx, by), dateien in sorted(je.items()):
        feld = np.load(dateien[0])['a']
        for d in dateien[1:]:  # Grenzblöcke: die größere Tiefe gewinnt
            b = np.load(d)['a']; m = RANG_LUT[b] > RANG_LUT[feld]; feld[m] = b[m]
        daten = kodieren(feld); groesse += len(daten)
        with open(os.path.join(ZIEL, 'b', f'{bx}_{by}.bin'), 'wb') as f: f.write(daten)
    return len(je), groesse


def main():
    arbeit, laender = args(); zwischen = os.path.join(arbeit, 'bloecke'); os.makedirs(zwischen, exist_ok=True)
    stand = {}
    for land in laender:
        marke = os.path.join(arbeit, 'fertig_' + land)
        if os.path.exists(marke):  # fortsetzen nach Abbruch: fertige Länder überspringen
            stand[land] = open(marke).read().strip() or None; print(land, 'schon fertig', flush=True); continue
        t = time.time(); print(land, 'laden …', flush=True)
        for f in os.listdir(zwischen):
            if f.endswith('_' + land + '.npz'): os.remove(os.path.join(zwischen, f))
        gdb, ordner, stand[land] = laden(land, arbeit)
        n = rastern(gdb, land, zwischen); shutil.rmtree(ordner)
        open(marke, 'w').write(stand[land] or '')
        print(f'  {land}: {n} Blöcke, {time.time() - t:.0f} s', flush=True)
    bloecke, groesse = zusammenfuehren(zwischen)
    alt = {}
    try: alt = json.load(open(os.path.join(ZIEL, 'meta.json'))).get('stand_je_land', {})
    except Exception: pass
    alt.update(stand)
    meta = {
        'quelle': 'WasserBLIcK/BfG & Zuständige Behörden der Länder, Überflutungstiefen-DE (Hochwasserrisikomanagement-RL 3. Zyklus 2022-2027)',
        'lizenz': 'GeoNutzV', 'abruf': datetime.date.today().isoformat(), 'stand': max([v for v in alt.values() if v] or [None]), 'stand_je_land': alt,
        'zelle_m': ZELLE, 'block_m': BLOCK_M, 'crs': 'EPSG:3035', 'szenarien': ['H', 'M', 'L'], 'bloecke': bloecke, 'bytes': groesse,
    }
    json.dump(meta, open(os.path.join(ZIEL, 'meta.json'), 'w'), ensure_ascii=False, indent=1)
    print('fertig:', bloecke, 'Blöcke,', round(groesse / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
