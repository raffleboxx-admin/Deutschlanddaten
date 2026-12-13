"""Straßenbäume weiterer Städte aus ihren Baumkatastern (Hamburg hat ein eigenes Skript: tools/hamburg/baeume.py).

Aufruf:  python3 tools/baeume/staedte.py berlin|leipzig [Ordner mit bereits geladenen Seiten p0.json, p1.json, ...]
Braucht: mapbox-vector-tile

Je Stadt steht unten in STAEDTE: Dienst (WFS, GeoJSON in EPSG:4326), Ebenen, Felder, Herausgeber, Lizenz, Hinweis.
Geprüft am 13. Dezember 2026:
  berlin   Geoportal Berlin, WFS baumbestand, Ebene strassenbaeume (rund 435.000), dl-de/zero-2-0 (laut Dienst)
  leipzig  Stadt Leipzig, Amt für Stadtgrün und Gewässer, WFS OpenData:Baeume (rund 188.000, auch Parks, Friedhöfe,
           Schulen), dl-de/by-2-0 (laut Datensatz im Open-Data-Portal); gefällte Bäume (gefaellt_am gesetzt) bleiben weg

Schreibt (Format wie Hamburg, dazu die Baumhöhe als siebtes Feld):
  public/tiles/bm/<stadt>/14/x/y.pbf       Vektorkacheln, Ebene "t": a Art, k Krone (m), j Pflanzjahr, u Stammumfang (cm), h Höhe (m)
  public/data/baeume/<stadt>/t/ix_iy.json  Blöcke von 0,02 Grad: je Baum [dx, dy, Art, Pflanzjahr, Krone, Umfang, Höhe]
  public/data/baeume/<stadt>/meta.json     Quelle, Stand, Lizenz, Grenzen, Artenliste, Blockliste
Danach bündelt buendeln() die Blöcke (Eintrag in BUENDEL in lib/dateien.js).
"""
import pathlib, sys
sys.dont_write_bytecode = True
import os, json, math, shutil, datetime, collections, urllib.request, urllib.parse
import mapbox_vector_tile

WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
Z, EXT, KANTE, SEITE = 14, 4096, 0.02, 100000
JAHR_AB = 1700


def leer(v):
    return v is None or (isinstance(v, str) and not v.strip())


STAEDTE = {
    'berlin': {
        'gebiet': 'Berlin', 'wfs': 'https://gdi.berlin.de/services/wfs/baumbestand', 'ebenen': ['baumbestand:strassenbaeume'], 'sortby': 'gisid',
        'quelle': 'Geoportal Berlin / Baumbestand Berlin – Straßenbäume (Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt, Daten der Straßen- und Grünflächenämter)',
        'lizenz': 'dl-de/zero-2-0', 'kurz': 'Straßenbäume: Geoportal Berlin, dl-de/zero-2-0',
        'hinweis': 'Nur Straßenbäume des Landes Berlin; Bäume in Grünanlagen, Wäldern und auf Privatgrund sind nicht enthalten. '
                   'Art, Pflanzjahr, Kronendurchmesser, Stammumfang und Höhe sind Angaben des Katasters; ein Kronendurchmesser von 0 gilt als keine Angabe.',
        'felder': lambda p: dict(deutsch=p.get('art_dtsch') or p.get('gattung_deutsch'), latein=p.get('art_bot') or p.get('gattung'), gattung=p.get('gattung_deutsch'),
                                 gattung_latein=p.get('gattung'), jahr=p.get('pflanzjahr'), krone=p.get('kronedurch'), umfang=p.get('stammumfg'), hoehe=p.get('baumhoehe')),
        'id': lambda f: f['properties'].get('gisid') or f.get('id'),
        'weg': lambda p: False,
    },
    'leipzig': {
        'gebiet': 'Leipzig', 'wfs': 'https://geodienste.leipzig.de/l3/OpenData/wfs', 'ebenen': ['OpenData:Baeume'], 'sortby': 'objectid',
        'quelle': 'Stadt Leipzig, Amt für Stadtgrün und Gewässer: Baumkataster, Stadt Leipzig',
        'lizenz': 'dl-de/by-2-0', 'kurz': 'Bäume: Stadt Leipzig, Amt für Stadtgrün und Gewässer, dl-de/by-2-0',
        'hinweis': 'Bäume im öffentlichen Straßenraum und auf Liegenschaften der Stadt (Parks und Grünanlagen, Friedhöfe, Wald, Schulen und weitere); '
                   'Bäume auf Privatgrund sind nicht enthalten. Laut Stadt ist die Erfassung noch nicht abgeschlossen. Gefällte Bäume sind herausgenommen. '
                   'Die Gattung nennt der Dienst nur lateinisch; der deutsche Name der Gattung ist aus den Katastern von Berlin und Hamburg übernommen, wo es ihn gibt.',
        'felder': lambda p: dict(deutsch=p.get('ga_lang_deutsch'), latein=p.get('ga_lang_wiss'), gattung=None, gattung_latein=p.get('gattung'),
                                 jahr=p.get('pflanzjahr'), krone=p.get('kr_durchm'), umfang=p.get('st_umfang'), hoehe=p.get('baumhoehe')),
        'id': lambda f: f['properties'].get('objectid') or f.get('id'),
        'weg': lambda p: not leer(p.get('gefaellt_am')),
    },
}


def seiten(c, ordner):
    if ordner:
        i = 0
        while os.path.exists(os.path.join(ordner, f'p{i}.json')):
            with open(os.path.join(ordner, f'p{i}.json'), encoding='utf-8') as f:
                yield json.load(f)['features']
            i += 1
        return
    for ebene in c['ebenen']:
        start = 0
        while True:
            q = urllib.parse.urlencode({'SERVICE': 'WFS', 'REQUEST': 'GetFeature', 'VERSION': '2.0.0', 'TYPENAMES': ebene, 'COUNT': SEITE, 'STARTINDEX': start,
                                        'SORTBY': c['sortby'], 'OUTPUTFORMAT': 'application/json', 'SRSNAME': 'EPSG:4326'})
            rq = urllib.request.Request(c['wfs'] + '?' + q, headers={'User-Agent': 'opendata-client'})
            with urllib.request.urlopen(rq, timeout=900) as r:
                fs = json.load(r)['features']
            if not fs:
                break
            yield fs
            start += SEITE


def zahl(v, lo, hi):
    try:
        v = float(str(v).replace(',', '.')) if isinstance(v, str) else v
    except ValueError:
        return 0
    return int(round(v)) if isinstance(v, (int, float)) and lo <= v <= hi else 0


def gattungen_deutsch():
    """Lateinische Gattung -> deutscher Gattungsname, aus den vorhandenen Katastern (Hamburg, Berlin)."""
    d = {}
    for p in [os.path.join(WURZEL, 'data', 'baeume', 'meta.json'), os.path.join(WURZEL, 'data', 'baeume', 'berlin', 'meta.json')]:
        if not os.path.exists(p):
            continue
        for a in json.load(open(p, encoding='utf-8'))['arten'][1:]:
            if a.get('latein') and a.get('gattung'):
                g = a['latein'].split()[0]
                if g[:1].isupper():
                    d.setdefault(g, a['gattung'])
    return d


def main():
    stadt = sys.argv[1]
    c = STAEDTE[stadt]
    ordner = sys.argv[2] if len(sys.argv) > 2 else None
    heute = datetime.date.today()
    deutsch_g = gattungen_deutsch() if stadt != 'berlin' else {}
    kacheln_dir, daten_dir = os.path.join(WURZEL, 'tiles', 'bm', stadt), os.path.join(WURZEL, 'data', 'baeume', stadt)
    arten, art_nr, gesehen = [None], {}, set()
    roh = []
    n = ohne_art = ohne_jahr = ohne_krone = ohne_hoehe = weg = 0
    for fs in seiten(c, ordner):
        for f in fs:
            p, g = f['properties'], f.get('geometry')
            k_id = c['id'](f)
            if not g or k_id in gesehen:
                continue
            gesehen.add(k_id)
            if c['weg'](p):
                weg += 1
                continue
            lon, lat = (g['coordinates'][0] if g['type'] == 'MultiPoint' else g['coordinates'])[:2]
            v = c['felder'](p)
            deutsch, latein = (v['deutsch'] or '').strip(), (v['latein'] or '').strip()
            gattung = (v['gattung'] or '').strip() or deutsch_g.get((v['gattung_latein'] or '').strip(), '') or (v['gattung_latein'] or '').strip()
            a = 0
            if deutsch or latein:
                key = (deutsch, latein, gattung)
                if key not in art_nr:
                    art_nr[key] = len(arten)
                    arten.append({'name': deutsch or latein, 'latein': latein or None, 'gattung': gattung or None})
                a = art_nr[key]
            else:
                ohne_art += 1
            j, k, u, h = zahl(v['jahr'], JAHR_AB, heute.year), zahl(v['krone'], 1, 60), zahl(v['umfang'], 1, 2000), zahl(v['hoehe'], 1, 70)
            ohne_jahr += not j; ohne_krone += not k; ohne_hoehe += not h
            n += 1
            roh.append((lon, lat, a, j, k, u, h))
    if not roh:
        sys.exit('keine Bäume geladen')
    xs, ys = [r[0] for r in roh], [r[1] for r in roh]
    X0, Y0 = math.floor(min(xs) * 50) / 50, math.floor(min(ys) * 50) / 50
    kacheln, bloecke = collections.defaultdict(list), collections.defaultdict(list)
    for lon, lat, a, j, k, u, h in roh:
        wx = (lon + 180) / 360 * 2 ** Z
        wy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** Z
        tx, ty = int(wx), int(wy)
        eig = {}
        if a: eig['a'] = arten[a]['name']
        if k: eig['k'] = k
        if j: eig['j'] = j
        if u: eig['u'] = u
        if h: eig['h'] = h
        kacheln[(tx, ty)].append({'geometry': {'type': 'Point', 'coordinates': [round((wx - tx) * EXT), round((wy - ty) * EXT)]}, 'properties': eig})
        ix, iy = int((lon - X0) / KANTE), int((lat - Y0) / KANTE)
        bloecke[(ix, iy)].append([round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5), a, j, k, u, h])
    for d in (kacheln_dir, daten_dir):
        shutil.rmtree(d, ignore_errors=True)
    gr = 0
    for (tx, ty), feats in kacheln.items():
        os.makedirs(os.path.join(kacheln_dir, str(Z), str(tx)), exist_ok=True)
        b = mapbox_vector_tile.encode([{'name': 't', 'features': feats}], default_options={'extents': EXT, 'y_coord_down': True})
        gr += len(b)
        with open(os.path.join(kacheln_dir, str(Z), str(tx), f'{ty}.pbf'), 'wb') as f:
            f.write(b)
    os.makedirs(os.path.join(daten_dir, 't'))
    for (ix, iy), l in bloecke.items():
        with open(os.path.join(daten_dir, 't', f'{ix}_{iy}.json'), 'w', encoding='utf-8') as f:
            json.dump(l, f, separators=(',', ':'))
    grenzen = [round(min(xs), 4), round(min(ys), 4), round(max(xs), 4), round(max(ys), 4)]
    meta = {
        'quelle': c['quelle'], 'quelle_url': c['wfs'], 'lizenz': c['lizenz'], 'kurz': c['kurz'], 'stand': heute.isoformat(), 'berichtsjahr': None,
        'gebiet': c['gebiet'], 'grenzen': grenzen, 'hinweis': c['hinweis'],
        'baeume': n, 'gefaellt_ausgelassen': weg, 'ohne_art': ohne_art, 'ohne_pflanzjahr': ohne_jahr, 'ohne_kronendurchmesser': ohne_krone, 'ohne_hoehe': ohne_hoehe,
        'x0': X0, 'y0': Y0, 'kante_grad': KANTE, 'felder': ['dx', 'dy', 'art', 'pflanzjahr', 'kronendurchmesser_m', 'stammumfang_cm', 'hoehe_m'],
        'kachel_zoom': Z, 'kacheln': f'/tiles/bm/{stadt}/{{z}}/{{x}}/{{y}}.pbf', 'arten': arten, 'bloecke': sorted(f'{ix}_{iy}' for ix, iy in bloecke),
    }
    with open(os.path.join(daten_dir, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{c["gebiet"]}: {n} Bäume, {len(arten) - 1} Arten, {len(kacheln)} Kacheln ({gr / 1e6:.1f} MB), {len(bloecke)} Blöcke; '
          f'ohne Art {ohne_art}, ohne Pflanzjahr {ohne_jahr}, ohne Krone {ohne_krone}, ohne Höhe {ohne_hoehe}; gefällt {weg}; Grenzen {grenzen}')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
