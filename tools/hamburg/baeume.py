"""Hamburger Straßenbäume aus dem Straßenbaumkataster der Stadt.

Aufruf:  python3 tools/hamburg/baeume.py [Ordner mit bereits geladenen Seiten p0.json, p1.json, ...]
Quelle:  WFS https://geodienste.hamburg.de/HH_WFS_Strassenbaumkataster (Ebene de.hh.up:strassenbaumkataster, GeoJSON, EPSG:25832)
         Herausgeber: Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft
Lizenz:  Datenlizenz Deutschland – Namensnennung – Version 2.0
Braucht: pyproj, mapbox-vector-tile

Enthalten sind laut Herausgeber die Bäume auf öffentlichen Straßenflurstücken, also keine Bäume in Parks, Wäldern
oder auf Privatgrund. Eine Baumhöhe liefert der Dienst nicht.

Schreibt:
  public/tiles/hhb/14/x/y.pbf      Vektorkacheln für die Karte, Ebene "t": Punkt je Baum mit
                                   a = Art (deutsch), k = Kronendurchmesser (m), j = Pflanzjahr, u = Stammumfang (cm)
  public/data/baeume/t/ix_iy.json  Blöcke von 0,02 Grad für die Schnittstelle: je Baum [dx, dy, Art, Pflanzjahr, Krone, Umfang];
                                   dx, dy in 1/100.000 Grad ab der Südwestecke des Blocks, Art als Nummer in meta.json, 0 = keine Angabe
  public/data/baeume/meta.json     Quelle, Stand, Lizenz, Artenliste, Blockliste
"""
import pathlib
import sys
sys.dont_write_bytecode = True
import os, json, math, shutil, datetime, collections, urllib.request, urllib.parse
import pyproj
import mapbox_vector_tile

WFS = 'https://geodienste.hamburg.de/HH_WFS_Strassenbaumkataster'
EBENE = 'de.hh.up:strassenbaumkataster'
SEITE = 50000
WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
KACHELN, DATEN = os.path.join(WURZEL, 'tiles', 'hhb'), os.path.join(WURZEL, 'data', 'baeume')
Z, EXT = 14, 4096
X0, Y0, KANTE = 9.7, 53.38, 0.02
JAHR_AB = 1700                        # ältere Pflanzjahre (im Kataster einzelne Tippfehler wie 175) gelten als keine Angabe


def seiten(ordner):
    if ordner:
        i = 0
        while os.path.exists(os.path.join(ordner, f'p{i}.json')):
            with open(os.path.join(ordner, f'p{i}.json'), encoding='utf-8') as f:
                yield json.load(f)['features']
            i += 1
        return
    start = 0
    while True:
        q = urllib.parse.urlencode({'SERVICE': 'WFS', 'REQUEST': 'GetFeature', 'VERSION': '2.0.0', 'TYPENAMES': EBENE, 'COUNT': SEITE,
                                    'STARTINDEX': start, 'SORTBY': 'baumid', 'OUTPUTFORMAT': 'application/geo+json'})
        with urllib.request.urlopen(WFS + '?' + q, timeout=600) as r:
            fs = json.load(r)['features']
        if not fs:
            return
        yield fs
        start += SEITE


def zahl(v, lo, hi):
    return int(v) if isinstance(v, (int, float)) and lo <= v <= hi else 0


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else None
    heute = datetime.date.today()
    nach = pyproj.Transformer.from_crs(25832, 4326, always_xy=True)
    arten, art_nr, gesehen = [None], {}, set()
    kacheln, bloecke = collections.defaultdict(list), collections.defaultdict(list)
    n = ohne_art = ohne_jahr = ohne_krone = 0
    berichtsjahr = collections.Counter()
    for fs in seiten(ordner):
        for f in fs:
            p, g = f['properties'], f.get('geometry')
            if not g or p['baumid'] in gesehen:
                continue
            gesehen.add(p['baumid'])
            c = g['coordinates'][0] if g['type'] == 'MultiPoint' else g['coordinates']
            lon, lat = nach.transform(c[0], c[1])
            deutsch = (p.get('art_deutsch') or p.get('gattung_deutsch') or '').strip()
            latein = (p.get('art_latein') or p.get('gattung_latein') or '').strip()
            gattung = (p.get('gattung_deutsch') or '').strip()
            a = 0
            if deutsch or latein:
                key = (deutsch, latein, gattung)
                if key not in art_nr:
                    art_nr[key] = len(arten)
                    arten.append({'name': deutsch or latein, 'latein': latein or None, 'gattung': gattung or None})
                a = art_nr[key]
            else:
                ohne_art += 1
            j = zahl(p.get('pflanzjahr'), JAHR_AB, heute.year)
            k = zahl(p.get('kronendurchmesser'), 1, 60)
            u = zahl(p.get('stammumfang'), 1, 2000)
            ohne_jahr += not j
            ohne_krone += not k
            if p.get('daten_aus_vorjahr'):
                berichtsjahr[p['daten_aus_vorjahr']] += 1
            n += 1
            wx = (lon + 180) / 360 * 2 ** Z
            wy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** Z
            tx, ty = int(wx), int(wy)
            eig = {}
            if a:
                eig['a'] = arten[a]['name']
            if k:
                eig['k'] = k
            if j:
                eig['j'] = j
            if u:
                eig['u'] = u
            kacheln[(tx, ty)].append({'geometry': {'type': 'Point', 'coordinates': [round((wx - tx) * EXT), round((wy - ty) * EXT)]}, 'properties': eig})
            ix, iy = int((lon - X0) / KANTE), int((lat - Y0) / KANTE)
            bloecke[(ix, iy)].append([round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5), a, j, k, u])

    for d in (KACHELN, DATEN):
        shutil.rmtree(d, ignore_errors=True)
    gr = 0
    for (tx, ty), feats in kacheln.items():
        os.makedirs(os.path.join(KACHELN, str(Z), str(tx)), exist_ok=True)
        b = mapbox_vector_tile.encode([{'name': 't', 'features': feats}], default_options={'extents': EXT, 'y_coord_down': True})
        gr += len(b)
        with open(os.path.join(KACHELN, str(Z), str(tx), f'{ty}.pbf'), 'wb') as f:
            f.write(b)
    os.makedirs(os.path.join(DATEN, 't'))
    for (ix, iy), l in bloecke.items():
        with open(os.path.join(DATEN, 't', f'{ix}_{iy}.json'), 'w', encoding='utf-8') as f:
            json.dump(l, f, separators=(',', ':'))
    meta = {
        'quelle': 'Freie und Hansestadt Hamburg, Behörde für Umwelt, Klima, Energie und Agrarwirtschaft: Straßenbaumkataster Hamburg',
        'quelle_url': WFS, 'lizenz': 'dl-de/by-2-0', 'stand': heute.isoformat(),
        'berichtsjahr': max(berichtsjahr) if berichtsjahr else None,
        'gebiet': 'Hamburg', 'grenzen': [X0, Y0, 10.33, 53.75],
        'hinweis': 'Nur Bäume auf öffentlichen Straßenflurstücken; Bäume in Parks, Wäldern und auf Privatgrund sind nicht enthalten. '
                   'Kronendurchmesser, Stammumfang und Pflanzjahr sind Angaben des Katasters; eine Baumhöhe liefert der Dienst nicht.',
        'baeume': n, 'ohne_art': ohne_art, 'ohne_pflanzjahr': ohne_jahr, 'ohne_kronendurchmesser': ohne_krone,
        'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'felder': ['dx', 'dy', 'art', 'pflanzjahr', 'kronendurchmesser_m', 'stammumfang_cm'],
        'kachel_zoom': Z, 'arten': arten, 'bloecke': sorted(f'{ix}_{iy}' for ix, iy in bloecke),
    }
    with open(os.path.join(DATEN, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{n} Bäume, {len(arten) - 1} Arten, {len(kacheln)} Kacheln ({gr / 1e6:.1f} MB), {len(bloecke)} Blöcke; '
          f'ohne Art {ohne_art}, ohne Pflanzjahr {ohne_jahr}, ohne Krone {ohne_krone}; Berichtsjahr {meta["berichtsjahr"]}')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
