#!/usr/bin/env python3
"""Landtagswahlkreise und Landtagsabgeordnete -> public/data/abgeordnete/lt/

- Abgeordnete der 16 Landtage in der laufenden Wahlperiode, ihr Wahlkreis (in dem sie kandidiert haben), Art des Mandats, Fraktion
  und ihre Stimmen bei den letzten namentlichen Abstimmungen, soweit abgeordnetenwatch.de sie für den Landtag führt
  (API, CC0 1.0 laut meta.abgeordnetenwatch_api.licence jeder Antwort). Nur Angaben zum öffentlichen Mandat.
- Wahlkreisgrenzen je Land aus den offenen Daten der Landeswahlleitungen (Register LAENDER: Quelle, Lizenz, Feldnamen), mit ogr2ogr
  nach WGS84 gebracht und auf rund 10 m vereinfacht; je Wahlkreis eine Datei lt/<land>-<nr>.json (gebündelt je Land), dazu je Land
  lt/<land>.json mit Namen, Rahmen, Abgeordneten und Abstimmungen. Länder ohne offene Grenzen bekommen nur die Abgeordneten;
  die Schnittstelle sagt dann, dass sie den Wahlkreis nicht bestimmen kann.

Aufruf: python3 tools/abgeordnete/landtage.py [ordner für Downloads] [--nur-abgeordnete] [--land=NW,BE]
`--nur-abgeordnete`: Grenzen bleiben, nur Mandate und Abstimmungen neu (wöchentlich im Daten-Workflow).
"""
import datetime, json, pathlib, re, subprocess, sys, tempfile, time, zipfile

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import buendeln  # noqa: E402
sys.path.insert(0, str(WURZEL / 'tools' / 'abgeordnete'))
from build import holen, api, alle, www, ohne_zusatz  # noqa: E402

ZIEL = WURZEL / 'public/data/abgeordnete/lt'
ABSTIMMUNGEN = 8
PARLAMENT = {  # Kürzel → Name bei abgeordnetenwatch (parliaments.label)
    'SH': 'Schleswig-Holstein', 'HH': 'Hamburg', 'NI': 'Niedersachsen', 'HB': 'Bremen', 'NW': 'Nordrhein-Westfalen', 'HE': 'Hessen',
    'RP': 'Rheinland-Pfalz', 'BW': 'Baden-Württemberg', 'BY': 'Bayern', 'SL': 'Saarland', 'BE': 'Berlin', 'BB': 'Brandenburg',
    'MV': 'Mecklenburg-Vorpommern', 'SN': 'Sachsen', 'ST': 'Sachsen-Anhalt', 'TH': 'Thüringen'}

# Wahlkreisgrenzen je Land. url: Download (zip mit Shapefile/GeoPackage oder GeoJSON) oder WFS (dann 'wfs' und 'layer');
# nr: Feld(er) der Wahlkreisnummer, so dass sie der Nummer bei abgeordnetenwatch entspricht; name: Feld des Namens (optional).
LAENDER = {
    'SH': {'url': 'https://opendata.schleswig-holstein.de/dataset/321b9ed2-f325-4afc-80be-a228844870af/resource/5418c0c5-bb8d-47a8-9ab6-c9cef8a8be97/download/landtagswahlkreise_sh_2022.zip',
           'muster': r'\.shp$', 'nr': 'WKNR', 'name': 'WKNAME', 'wahl': 'Landtagswahl 2022',
           'quelle': 'Landeswahlleiter Schleswig-Holstein, Statistikamt Nord: Landtagswahlkreise 2022 (Open-Data-Portal Schleswig-Holstein)',
           'lizenz': 'Amtliches Werk, gemeinfrei nach § 5 Abs. 1 UrhG (laut Open-Data-Portal)', 'seite': 'https://opendata.schleswig-holstein.de/dataset/321b9ed2-f325-4afc-80be-a228844870af'},
    'HH': {'url': 'https://www.statistik-nord.de/fileadmin/Dokumente/Wahlen/Hamburg/B%C3%BCrgerschaftswahlen/2025/Vor_der_Wahl/Wahlkreis_B%C3%9C2025_geojson.zip',
           'muster': r'\.(geo)?json$', 'nr': 'WK_Nr', 'name': 'WK_Name', 'wahl': 'Bürgerschaftswahl 2025',
           'quelle': 'Statistikamt Nord: Wahlkreise der Bürgerschaftswahl 2025 in Hamburg',
           'lizenz': 'dl-de/by-2-0 (laut Transparenzportal Hamburg)', 'seite': 'https://www.statistik-nord.de/wahlen/wahlen-in-hamburg/buergerschaftswahlen'},
    'ST': {'url': 'https://statistik.sachsen-anhalt.de/fileadmin/Bibliothek/Landesaemter/StaLa/startseite/Themen/Wahlen/Wahlkreise/Wahlkreise_LTW_2026.zip',
           'muster': r'\.shp$', 'nr': 'Nr. Wahlkr', 'name': 'Name Wahlk', 'wahl': 'Landtagswahl 2026',
           'quelle': 'Statistisches Landesamt Sachsen-Anhalt: Wahlkreise der Landtagswahl 2026, Geobasis © GeoBasis-DE / LVermGeo ST',
           'lizenz': 'dl-de/by-2-0 (Nutzungsbedingungen des LVermGeo, auf die die Seite verweist)', 'seite': 'https://statistik.sachsen-anhalt.de/themen/wahlen/landtagswahlen'},
    'BE': {'url': 'https://gdi.berlin.de/services/wfs/wahlgebiete_agh2026', 'wfs': True, 'layer': 'wahlgebiete_agh2026:agh2026_awk',
           'nr': 'awk', 'wahl': 'Wahl zum Abgeordnetenhaus 2026',
           'quelle': 'Amt für Statistik Berlin-Brandenburg / Wahlgebiete für die Wahl zum 20. Abgeordnetenhaus von Berlin 2026',
           'lizenz': 'CC BY 3.0 (laut GetCapabilities des Dienstes)', 'seite': 'https://gdi.berlin.de/services/wfs/wahlgebiete_agh2026?REQUEST=GetCapabilities&SERVICE=wfs'},
}

# Länder ohne Grenzdatei: Sachsen fragt den WMS des Landes am Punkt ab (GetFeatureInfo), Bremen und das Saarland setzen ihre
# Wahlkreise aus ganzen Kreisen zusammen (Kreisgrenzen der Seite, VG250 des BKG).
ANDERS = {
    'SN': {'art': 'wms', 'url': 'https://geodienste.sachsen.de/wms_smr_wahlkreise/guest', 'layer': 'landtagswahlkreise', 'wahl': 'Landtagswahl 2024',
           'quelle': 'Verwaltungsatlas Sachsen: Landtagswahlkreise (Staatsbetrieb Geobasisinformation und Vermessung Sachsen)',
           'lizenz': 'dl-de/by-2-0 (laut GetCapabilities des Dienstes)', 'seite': 'https://geodienste.sachsen.de/wms_smr_wahlkreise/guest?REQUEST=GetCapabilities&SERVICE=WMS'},
    'HB': {'art': 'kreise', 'zuordnung': {'04011': 1, '04012': 2}, 'wahl': 'Bürgerschaftswahl 2023 (Wahlbereiche Bremen und Bremerhaven)',
           'quelle': 'Bremisches Wahlgesetz (Wahlbereiche = Stadtgemeinden); Grenzen © GeoBasis-DE / BKG (VG250)', 'lizenz': 'dl-de/by-2-0 (Grenzen); Gesetz gemeinfrei', 'seite': 'https://www.statistik.bremen.de/wahlen'},
    'SL': {'art': 'kreise', 'zuordnung': {'10041': 1, '10044': 2, '10042': 2, '10043': 3, '10045': 3, '10046': 3}, 'wahl': 'Landtagswahl 2022 (drei Wahlkreise aus ganzen Kreisen)',
           'quelle': 'Landtagswahlgesetz Saarland (Wahlkreise Saarbrücken, Saarlouis, Neunkirchen); Grenzen © GeoBasis-DE / BKG (VG250)', 'lizenz': 'dl-de/by-2-0 (Grenzen); Gesetz gemeinfrei', 'seite': 'https://www.saarland.de/stat/DE/themen/wahlen/wahlen.html'},
}


def perioden():
    d = api('parliaments?range_end=50')['data']
    return {k: next(p['current_project'] for p in d if p['label'] == n) for k, n in PARLAMENT.items()}


def wk_nummer(label):
    m = re.match(r'\s*(\d+)\s*-\s*(.*?)\s*(\([^)]*\))?\s*$', label or '')
    return (int(m.group(1)), m.group(2).strip()) if m else (None, None)


def mandate(periode):
    ms = [m for m in alle('candidacies-mandates?parliament_period=%d&type=mandate' % periode['id']) if not m.get('end_date')]
    polls = api('polls?field_legislature=%d&sort_by=field_poll_date&sort_direction=desc&range_end=%d' % (periode['id'], ABSTIMMUNGEN))['data']
    abst, stimmen = [], {}
    for p in polls:
        abst.append({'id': p['id'], 'titel': p['label'].strip(), 'datum': p.get('field_poll_date'), 'angenommen': p.get('field_accepted'), 'link': www(p.get('abgeordnetenwatch_url'))})
        for v in alle('votes?poll=%d' % p['id']):
            stimmen.setdefault(v['mandate']['id'], {})[p['id']] = v['vote']
        time.sleep(0.3)
    abg, wkn = [], {}
    for m in ms:
        e = m.get('electoral_data') or {}
        nr, name = wk_nummer((e.get('constituency') or {}).get('label'))
        if nr is not None:
            wkn[nr] = name
        liste = (e.get('electoral_list') or {}).get('label')
        fr = [x for x in (m.get('fraction_membership') or []) if not x.get('valid_until')]
        abg.append({
            'name': m['politician']['label'],
            'fraktion': ohne_zusatz(fr[0]['fraction']['label']) if fr else 'fraktionslos',
            'wahlkreis': nr,
            'mandat': {'constituency': 'Direktmandat', 'list': 'über die Landesliste', 'moved_up': 'nachgerückt'}.get(e.get('mandate_won'), e.get('mandate_won')),
            'landesliste': ohne_zusatz(liste).replace('Landesliste ', '') if liste else None,
            'link': www(m['politician'].get('abgeordnetenwatch_url')),
            'stimmen': [stimmen.get(m['id'], {}).get(a['id']) for a in abst],
        })
    return abg, abst, wkn


def geometrie(land, q, ordner):
    """GeoJSON (WGS84, vereinfacht) der Wahlkreise eines Landes."""
    o = ordner / land
    o.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t)
        if q.get('wfs'):
            quelle = 'WFS:' + q['url']
            schicht = [q['layer']]
        else:
            d = o / q.get('datei', 'wk' + pathlib.Path(q['url'].split('?')[0]).suffix)
            if not d.exists():
                d.write_bytes(holen(q['url']))
            if zipfile.is_zipfile(d):
                zipfile.ZipFile(d).extractall(t / 'x')
                kand = [p for p in (t / 'x').rglob('*') if p.suffix.lower() in ('.shp', '.gpkg', '.geojson', '.json')]
                if q.get('muster'):
                    kand = [p for p in kand if re.search(q['muster'], p.name, re.I)]
                quelle = str(kand[0])
            else:
                quelle = str(d)
            schicht = [q['layer']] if q.get('layer') else []
        gj = t / 'wk.json'
        befehl = ['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-simplify', str(q.get('vereinfachen', 10)), '-lco', 'COORDINATE_PRECISION=5']
        if q.get('s_srs'):
            befehl += ['-s_srs', q['s_srs']]
        # vereinfachen in Metern: erst in UTM 32 vereinfachen, dann nach WGS84
        zw = t / 'zw.gpkg'
        subprocess.run(['ogr2ogr', '-f', 'GPKG', '-t_srs', 'EPSG:25832', '-nlt', 'PROMOTE_TO_MULTI'] + (['-s_srs', q['s_srs']] if q.get('s_srs') else []) + [str(zw), quelle] + schicht, check=True)
        befehl = ['ogr2ogr', '-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-simplify', str(q.get('vereinfachen', 10)), '-lco', 'COORDINATE_PRECISION=5', str(gj), str(zw)]
        subprocess.run(befehl, check=True)
        return json.loads(gj.read_text())


def nummer(props, q):
    f = q['nr']
    if callable(f):
        return f(props)
    return int(float(str(props[f]).strip()))


def grenzen_schreiben(land, gj, q):
    for p in list(ZIEL.glob(land + '-*.json')) + list(ZIEL.glob('pack-%s.bin' % land)):
        p.unlink()
    rahmen, namen = {}, {}
    flaechen = {}
    for f in gj['features']:
        if not f.get('geometry'):
            continue
        nr = nummer(f['properties'], q)
        g = f['geometry']
        teile = g.get('geometries') or [g]  # GeometryCollection nach dem Vereinfachen
        polys = [p for t in teile if t.get('coordinates') for p in (t['coordinates'] if t['type'] == 'MultiPolygon' else [t['coordinates']] if t['type'] == 'Polygon' else [])]
        flaechen.setdefault(nr, []).extend(polys)
        if q.get('name') and f['properties'].get(q['name']):
            namen[nr] = str(f['properties'][q['name']]).strip()
    for nr, polys in flaechen.items():
        flach = [[[v for pt in ring for v in pt] for ring in poly] for poly in polys]
        xs = [pt[0] for poly in polys for ring in poly for pt in ring]
        ys = [pt[1] for poly in polys for ring in poly for pt in ring]
        rahmen[nr] = [round(min(xs), 4), round(min(ys), 4), round(max(xs), 4), round(max(ys), 4)]
        (ZIEL / ('%s-%d.json' % (land, nr))).write_text(json.dumps(flach, separators=(',', ':')))
    return rahmen, namen


def main():
    nur = '--nur-abgeordnete' in sys.argv
    wahl = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--land=')), list(PARLAMENT))
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    ordner = pathlib.Path(args[0]) if args else pathlib.Path(tempfile.mkdtemp())
    ordner.mkdir(parents=True, exist_ok=True)
    ZIEL.mkdir(parents=True, exist_ok=True)
    pe = perioden()
    for land in wahl:
        alt_p = ZIEL / (land + '.json')
        alt = json.loads(alt_p.read_text()) if alt_p.exists() else None
        abg, abst, wkn = mandate(pe[land])
        q = LAENDER.get(land)
        if q and not nur:
            rahmen, gnamen = grenzen_schreiben(land, geometrie(land, q, ordner), q)
            grenze = {'quelle': q['quelle'], 'lizenz': q['lizenz'], 'url': q['seite'], 'wahl': q['wahl']}
        elif alt and alt.get('grenzen'):
            rahmen = {int(k): v['rahmen'] for k, v in alt['wahlkreise'].items() if v.get('rahmen')}
            gnamen = {int(k): v['name'] for k, v in alt['wahlkreise'].items()}
            grenze = alt['grenzen']
        else:
            rahmen, gnamen, grenze = {}, {}, None
        if land in ANDERS:
            a = ANDERS[land]
            grenze = {'quelle': a['quelle'], 'lizenz': a['lizenz'], 'url': a['seite'], 'wahl': a['wahl'], 'art': a['art'],
                      **({'dienst': a['url'], 'layer': a['layer']} if a['art'] == 'wms' else {'zuordnung': a['zuordnung']})}
        nrn = sorted(set(wkn) | set(rahmen))
        ohne = [n for n in wkn if rahmen and n not in rahmen]
        if ohne:
            print('  %s: Wahlkreise ohne Grenze: %s' % (land, ohne[:10]), flush=True)
        meta = {
            'land': PARLAMENT[land], 'kuerzel': land,
            'wahl': 'Landtag %s, Wahlperiode %s' % (PARLAMENT[land], re.sub(r'^.*?(\d{4})\s*-\s*(\d{4}).*$', r'\1 bis \2', pe[land]['label'])),
            'wahlkreise': {str(n): {'name': wkn.get(n) or gnamen.get(n), **({'rahmen': rahmen[n]} if n in rahmen else {})} for n in nrn},
            'abstimmungen': abst, 'abgeordnete': abg, 'grenzen': grenze,
            'quellen': ([{'name': grenze['quelle'], 'lizenz': grenze['lizenz'], 'url': grenze['url']}] if grenze else []) + [
                {'name': 'abgeordnetenwatch.de (Parlamentwatch e. V.): Abgeordnete, Mandate, Fraktionen und namentliche Abstimmungen', 'lizenz': 'CC0 1.0', 'url': 'https://www.abgeordnetenwatch.de/api'}],
            'abruf': datetime.date.today().isoformat(),
        }
        alt_p.write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
        print('%s: %d Abgeordnete, %d mit Wahlkreis, %d Wahlkreise, %d mit Grenze, %d Abstimmungen' % (
            land, len(abg), sum(1 for a in abg if a['wahlkreis'] is not None), len(nrn), len(rahmen), len(abst)), flush=True)
        time.sleep(0.5)
    if not nur:
        buendeln(['/data/abgeordnete/lt/'])


if __name__ == '__main__':
    main()
