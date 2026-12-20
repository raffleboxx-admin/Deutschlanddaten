#!/usr/bin/env python3
"""Bundestagswahlkreise und Abgeordnete -> public/data/abgeordnete/

- Wahlkreisgrenzen der Bundestagswahl 2025 (Bundeswahlleiterin, auf Grundlage der Verwaltungsgrenzen 1:250.000 des BKG, WGS84),
  dl-de/by-2-0 laut Kopf der Wahlkreisnamen-Datei; vereinfacht auf rund 10 m (ogr2ogr -simplify 0.0001), je Wahlkreis eine Datei
  wk/NNN.json (gebündelt, BUENDEL in lib/dateien.js), dazu Rahmen und Namen in meta.json.
- Abgeordnete des 21. Bundestags, ihr Wahlkreis (in dem sie kandidiert haben), Art des Mandats, Fraktion und ihre Stimmen bei den
  letzten namentlichen Abstimmungen: abgeordnetenwatch.de API, CC0 1.0 laut Feld meta.abgeordnetenwatch_api.licence jeder Antwort.
  Übernommen werden nur Angaben zum öffentlichen Mandat (Name, Fraktion, Wahlkreis, Liste, Abstimmungsverhalten), keine Fotos oder Lebensläufe.

Braucht ogr2ogr (GDAL) für die Grenzen. Aufruf: python3 tools/abgeordnete/build.py [ordner für die Downloads]
`--nur-abgeordnete`: Grenzen und Wahlkreise aus der vorhandenen meta.json übernehmen, nur Mandate und Abstimmungen neu (wöchentlich im Daten-Workflow).
"""
import datetime, json, pathlib, re, subprocess, sys, tempfile, time, urllib.request, zipfile

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import buendeln  # noqa: E402

BWL = 'https://www.bundeswahlleiterin.de/dam/jcr/'
GRENZEN = BWL + 'a3b60aa9-8fa5-4223-9fb4-0a3a3cebd7d1/btw25_geometrie_wahlkreise_vg250_shp_geo.zip'
NAMEN = BWL + '17e066f6-a0af-42df-a5d2-365dc87769ab/btw25_wahlkreisnamen_utf8.csv'
API = 'https://www.abgeordnetenwatch.de/api/v2/'
PERIODE = 161  # Bundestag 2025 - 2029; prüfen mit parliaments?label=Bundestag (current_project)
ABSTIMMUNGEN = 8
UA = {'User-Agent': 'opendata-client'}
ZIEL = WURZEL / 'public/data/abgeordnete'


def holen(url, versuche=4):
    for i in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if i == versuche - 1:
                raise
            print('  neuer Versuch:', url[:90], e, flush=True); time.sleep(3 * (i + 1))


def api(pfad):
    d = json.loads(holen(API + pfad))
    lizenz = d['meta']['abgeordnetenwatch_api'].get('licence')
    assert lizenz == 'CC0 1.0', 'Lizenz der API hat sich geändert: ' + str(lizenz)
    return d


def alle(pfad):
    aus, start = [], 0
    while True:
        d = api(pfad + ('&' if '?' in pfad else '?') + 'range_start=%d&range_end=%d' % (start, start + 1000))
        aus += d['data']
        if len(aus) >= d['meta']['result']['total'] or not d['data']:
            return aus
        start += 1000


def www(u):
    return re.sub(r'^https://api\.abgeordnetenwatch\.de/', 'https://www.abgeordnetenwatch.de/', u or '') or None


def ohne_zusatz(t):
    t = re.sub(r'\s*\((Bundestag|EU-Parlament|Landtag)[^)]*\)\s*$', '', (t or '').replace('\xad', ''))
    return re.sub(r'\s*\([^()]*\d{4}\s*-\s*\d{4}\)\s*$', '', t).strip()  # Landtage: „SPD (Hamburg 2025 - 2029)“


def grenzen(ordner):
    z = ordner / 'wahlkreise_vg250_geo.zip'
    if not z.exists():
        z.write_bytes(holen(GRENZEN))
    with tempfile.TemporaryDirectory() as t:
        zipfile.ZipFile(z).extractall(t)
        shp = next(pathlib.Path(t).rglob('*.shp'))
        gj = pathlib.Path(t) / 'wk.json'
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-simplify', '0.0001', '-lco', 'COORDINATE_PRECISION=5', str(gj), str(shp)], check=True)
        return json.loads(gj.read_text())


def namen():
    zeilen = [z for z in holen(NAMEN).decode('utf-8-sig').splitlines()]
    lizenz = next((z.lstrip('# ').split(';')[0] for z in zeilen if 'Datenlizenz' in z), None)
    assert lizenz and 'Namensnennung' in lizenz, 'Lizenz der Wahlkreisdaten prüfen'
    n = {}
    for z in zeilen:
        f = z.split(';')
        if re.fullmatch(r'\d{3}', f[0]):
            n[int(f[0])] = {'name': f[1], 'land': f[3]}
    return n, lizenz


def main():
    nur = '--nur-abgeordnete' in sys.argv
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    ordner = pathlib.Path(args[0]) if args else pathlib.Path(tempfile.mkdtemp())
    ordner.mkdir(parents=True, exist_ok=True)
    if nur:
        alt = json.loads((ZIEL / 'meta.json').read_text())
        wkn = {int(k): {'name': v['name'], 'land': v['land']} for k, v in alt['wahlkreise'].items()}
        rahmen = {int(k): v['rahmen'] for k, v in alt['wahlkreise'].items()}
        lizenz_wk = next(q['lizenz'] for q in alt['quellen'] if 'Bundeswahlleiterin' in q['name'])
    else:
        wkn, lizenz_wk = namen()
        rahmen = grenzen_schreiben(grenzen(ordner))
    mandate_und_meta(wkn, lizenz_wk, rahmen, nur)


def grenzen_schreiben(gj):
    (ZIEL / 'wk').mkdir(parents=True, exist_ok=True)
    for p in (ZIEL / 'wk').glob('pack-*.bin'):
        p.unlink()
    rahmen = {}
    for f in gj['features']:
        nr = int(f['properties']['WKR_NR'])
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        flach = [[[v for pt in ring for v in pt] for ring in poly] for poly in polys]
        xs = [pt[0] for poly in polys for ring in poly for pt in ring]; ys = [pt[1] for poly in polys for ring in poly for pt in ring]
        rahmen[nr] = [min(xs), min(ys), max(xs), max(ys)]
        (ZIEL / 'wk' / ('%03d.json' % nr)).write_text(json.dumps(flach, separators=(',', ':')))
    assert len(rahmen) == 299, len(rahmen)
    return rahmen


def mandate_und_meta(wkn, lizenz_wk, rahmen, nur):
    # Abgeordnete mit laufendem Mandat
    mandate = [m for m in alle('candidacies-mandates?parliament_period=%d&type=mandate' % PERIODE) if not m.get('end_date')]
    polls = api('polls?field_legislature=%d&sort_by=field_poll_date&sort_direction=desc&range_end=%d' % (PERIODE, ABSTIMMUNGEN))['data']
    abst = []
    stimmen = {}
    for p in polls:
        abst.append({'id': p['id'], 'titel': p['label'].strip(), 'datum': p.get('field_poll_date'), 'angenommen': p.get('field_accepted'), 'link': www(p.get('abgeordnetenwatch_url'))})
        for v in alle('votes?poll=%d' % p['id']):
            stimmen.setdefault(v['mandate']['id'], {})[p['id']] = v['vote']
        time.sleep(0.3)
    abg = []
    for m in mandate:
        e = m.get('electoral_data') or {}
        wk = e.get('constituency') or {}
        nr = re.match(r'(\d+)\s*-', wk.get('label') or '')
        liste = (e.get('electoral_list') or {}).get('label')
        fr = [x for x in (m.get('fraction_membership') or []) if not x.get('valid_until')]
        abg.append({
            'name': m['politician']['label'],
            'fraktion': ohne_zusatz(fr[0]['fraction']['label']) if fr else 'fraktionslos',
            'wahlkreis': int(nr.group(1)) if nr else None,
            'mandat': {'constituency': 'Direktmandat', 'list': 'über die Landesliste', 'moved_up': 'nachgerückt'}.get(e.get('mandate_won'), e.get('mandate_won')),
            'landesliste': ohne_zusatz(liste).replace('Landesliste ', '') if liste else None,
            'link': www(m['politician'].get('abgeordnetenwatch_url')),
            'stimmen': [stimmen.get(m['id'], {}).get(a['id']) for a in abst],
        })
    meta = {
        'wahl': 'Bundestag, 21. Wahlperiode (2025 bis 2029)',
        'wahlkreise': {('%03d' % k): {**wkn[k], 'rahmen': [round(x, 4) for x in rahmen[k]]} for k in sorted(rahmen)},
        'abstimmungen': abst,
        'abgeordnete': abg,
        'quellen': [
            {'name': 'Die Bundeswahlleiterin: Wahlkreiseinteilung für die Wahl zum 21. Deutschen Bundestag, Geometrie auf Grundlage VG250 © GeoBasis-DE / BKG', 'lizenz': lizenz_wk, 'url': 'https://www.bundeswahlleiterin.de/bundestagswahlen/2025/wahlkreiseinteilung/downloads.html'},
            {'name': 'abgeordnetenwatch.de (Parlamentwatch e. V.): Abgeordnete, Mandate, Fraktionen und namentliche Abstimmungen', 'lizenz': 'CC0 1.0', 'url': 'https://www.abgeordnetenwatch.de/api'},
        ],
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Wahlkreisgrenzen vereinfacht auf rund 10 m; an Grenzen kann der Nachbarwahlkreis gelten. Zum Wahlkreis gehören die Abgeordnete mit Direktmandat und alle weiteren Abgeordneten, die dort kandidiert haben und über die Landesliste oder als Nachrücker in den Bundestag kamen. Stimmen: die letzten namentlichen Abstimmungen; „nicht abgegeben“ heißt nur, dass keine Stimme verzeichnet ist.',
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
    print(len(abg), 'Abgeordnete,', sum(1 for a in abg if a['wahlkreis']), 'mit Wahlkreis;', len(abst), 'Abstimmungen; 299 Wahlkreise', flush=True)
    if not nur:
        buendeln(['/data/abgeordnete/wk/'])


if __name__ == '__main__':
    main()
