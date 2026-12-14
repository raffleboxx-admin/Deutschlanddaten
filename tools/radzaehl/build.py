#!/usr/bin/env python3
"""Fahrradzählstellen Baden-Württemberg (Eco-Counter, über MobiData BW) für v1/radzaehlung.

Quelle: MobiData BW, Datensatz „Eco-Counter Fahrradzähler“, Stundenwerte je Monat unter
https://mobidata-bw.de/daten/eco-counter/v2/fahrradzaehler_stundenwerten_JJJJMM.csv.gz, Lizenz dl-de/by-2-0.
Gerechnet wird je Zählstelle über die letzten zwölf vollen Monate: Tagessummen (Spalte channels_all) nur aus Tagen mit
24 gültigen Stunden, daraus Mittel je Tag, je Werktag (Mo–Fr) und Wochenendtag, Mittel je Monat und der stärkste Tag.
Dazu München: Landeshauptstadt München, Mobilitätsreferat, „Daten der Raddauerzählstellen München“ (Tageswerte je Monat,
Datensätze daten-der-raddauerzaehlstellen-muenchen-JJJJ auf opendata.muenchen.de, dl-de/by-2-0), Lage aus dem WFS
mor_wfs:raddauerzaehlstellen; die jüngsten zwölf veröffentlichten Monate (München veröffentlicht mit Verzug).
Ausgabe: public/data/radzaehl.json. Aufruf: python3 tools/radzaehl/build.py [Ordner mit den .csv.gz] (monatlich).
"""
import csv, gzip, io, json, pathlib, re, sys, urllib.request
from collections import defaultdict
from datetime import date

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'radzaehl.json'
URL = 'https://mobidata-bw.de/daten/eco-counter/v2/fahrradzaehler_stundenwerten_{m}.csv.gz'
MUC_CKAN = 'https://opendata.muenchen.de/api/3/action/package_show?id=daten-der-raddauerzaehlstellen-muenchen-{j}'
MUC_WFS = 'https://geoportal.muenchen.de/geoserver/mor_wfs/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=mor_wfs:raddauerzaehlstellen&outputFormat=application/json&srsName=EPSG:4326'


def holen(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=300).read()


def statistik(voll):
    wt = [v for d, v in voll.items() if date.fromisoformat(d).weekday() < 5]
    we = [v for d, v in voll.items() if date.fromisoformat(d).weekday() >= 5]
    jm = defaultdict(list)
    for d, v in voll.items():
        jm[d[:7]].append(v)
    sp = max(voll.items(), key=lambda x: x[1])
    return {'tage': len(voll), 'mittel_tag': round(sum(voll.values()) / len(voll)), 'mittel_werktag': round(sum(wt) / len(wt)) if wt else None,
            'mittel_wochenende': round(sum(we) / len(we)) if we else None, 'je_monat': {k: round(sum(v) / len(v)) for k, v in sorted(jm.items())},
            'staerkster_tag': {'datum': sp[0], 'anzahl': sp[1]}, 'letzter_tag': max(voll)}


def muenchen():
    res = []
    for j in range(date.today().year - 1, date.today().year + 1):
        try:
            pk = json.loads(holen(MUC_CKAN.format(j=j)))['result']
        except Exception as e:  # noqa: BLE001
            print('München', j, e, file=sys.stderr)
            continue
        if pk.get('license_id') not in ('dl-by-de/2.0', 'dl-de-by-2.0'):
            sys.exit('München: Lizenz geändert: ' + str(pk.get('license_id')))
        for r in pk['resources']:
            m = re.search(r'rad_(\d{4})_(\d{2})_tage\.csv$', r['url'])
            if m:
                res.append((m.group(1) + '-' + m.group(2), r['url']))
    res = sorted(res)[-12:]
    lage = {f['properties']['zaehlstelle']: f for f in json.loads(holen(MUC_WFS))['features']}
    tage = defaultdict(dict)
    for _, url in res:
        for r in csv.DictReader(io.StringIO(holen(url).decode('utf-8-sig'))):
            try:
                tage[r['zaehlstelle'].strip()][r['datum'].replace('.', '-')] = int(float(r['gesamt']))
            except (ValueError, KeyError):
                continue
    aus = []
    for name, voll in tage.items():
        f = lage.get(name)
        if not f or len(voll) < 30:
            continue
        p = f['properties']
        aus.append({'id': 'muc-' + name.lower(), 'name': p.get('zaehlstelle_lang') or name, 'betreiber': 'Landeshauptstadt München', 'lon': round(p['longitude'], 5), 'lat': round(p['latitude'], 5),
                    **statistik(voll), 'zeitraum': [res[0][0], res[-1][0]], 'quelle': 'Landeshauptstadt München, Mobilitätsreferat: Daten der Raddauerzählstellen', 'lizenz': 'dl-de/by-2-0'})
    print(len(aus), 'Zählstellen München', res[0][0] if res else '', 'bis', res[-1][0] if res else '')
    return aus


def monate():
    h = date.today().replace(day=1)
    j, m = h.year, h.month
    aus = []
    for _ in range(12):
        m -= 1
        if m == 0:
            j, m = j - 1, 12
        aus.append(f'{j}{m:02d}')
    return sorted(aus)


def lies(m, ordner):
    if ordner:
        return (ordner / f'h_{m}.csv.gz').read_bytes()
    return holen(URL.format(m=m))


def main():
    ordner = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    ms = monate()
    stellen, tage = {}, defaultdict(lambda: defaultdict(lambda: [0, 0]))  # id -> tag -> [summe, stunden]
    for m in ms:
        for r in csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(lies(m, ordner))), 'utf-8')):
            i = r['counter_site_id']
            try:
                n = int(float(r['channels_all']))
            except ValueError:
                continue
            stellen[i] = (r['counter_site'].strip(), r['domain_name'].strip(), float(r['longitude']), float(r['latitude']))
            t = tage[i][r['iso_timestamp'][:10]]
            t[0] += n
            t[1] += 1
    aus = []
    for i, (name, betr, lon, lat) in stellen.items():
        voll = {d: v[0] for d, v in tage[i].items() if v[1] >= 24}
        if len(voll) < 30 or not (5.5 < lon < 15.5 and 47 < lat < 55.2):
            continue
        aus.append({'id': i, 'name': name, 'betreiber': betr, 'lon': round(lon, 5), 'lat': round(lat, 5), **statistik(voll),
                    'zeitraum': [ms[0][:4] + '-' + ms[0][4:], ms[-1][:4] + '-' + ms[-1][4:]], 'quelle': 'MobiData BW, Eco-Counter Fahrradzähler', 'lizenz': 'dl-de/by-2-0'})
    aus += muenchen()
    aus.sort(key=lambda x: x['id'])
    ZIEL.write_text(json.dumps({'stand': date.today().isoformat(), 'zeitraum': [ms[0][:4] + '-' + ms[0][4:], ms[-1][:4] + '-' + ms[-1][4:]],
                                'quelle': 'MobiData BW, Eco-Counter Fahrradzähler (Kommunen und Landkreise in Baden-Württemberg); Landeshauptstadt München, Raddauerzählstellen', 'lizenz': 'dl-de/by-2-0',
                                'stellen': aus}, ensure_ascii=False, separators=(',', ':')))
    print(len(aus), 'Zählstellen', ms[0], 'bis', ms[-1])


if __name__ == '__main__':
    main()
