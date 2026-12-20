#!/usr/bin/env python3
"""Verzeichnis der Orte für die Seiten je Gemeinde, Kreis und Land (/ort/…) und für Suchmaschinen.

Wunsch des Nutzers (20. Dezember 2026): „Mache es so, dass Suchmaschinen die Seite finden.“ Die Karte lädt ihre Inhalte erst im
Browser; Suchmaschinen sehen davon wenig. Deshalb erzeugt functions/ort/[[pfad]].js je Gemeinde, Kreis und Land eine eigene Seite
mit Text, und dieses Skript schreibt die Grundlage dafür:

- public/data/orte/<land>.json: je Gemeinde Schlüssel, Name, Art, Kreis, Einwohner, Fläche, ein Punkt im Gemeindegebiet
  (shapely representative_point, für den Link in die Karte) und der Pfad; dazu die Kreise des Landes und die Themen, die die
  Ortsauskunft in diesem Land beantwortet (aus public/data/abdeckung.json).
- public/sitemap.xml und public/robots.txt.

Grundlage: public/data/gemeinden/ (Regionalstatistik, Grenzen BKG VG250, dl-de/by-2-0), public/data/kreise.json.
Aufruf: python3 tools/seiten/orte.py   (nach jedem Neubau der Gemeindedaten, also etwa jährlich, und nach der Abdeckungsprüfung)
"""
import json, pathlib, re, sys, unicodedata, datetime
from shapely.geometry import Polygon, MultiPolygon
from pyproj import Transformer

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools' / 'gemeinsam'))
import buendel  # noqa: E402

PUB = WURZEL / 'public'
BASIS = 'https://lagebild-dah.pages.dev'   # bei eigener Domain hier ändern und neu laufen lassen
LAENDER = {'01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen',
           '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', '10': 'Saarland', '11': 'Berlin', '12': 'Brandenburg',
           '13': 'Mecklenburg-Vorpommern', '14': 'Sachsen', '15': 'Sachsen-Anhalt', '16': 'Thüringen'}
KUERZEL = {'SH': '01', 'HH': '02', 'NI': '03', 'HB': '04', 'NW': '05', 'HE': '06', 'RP': '07', 'BW': '08', 'BY': '09', 'SL': '10', 'BE': '11',
           'BB': '12', 'MV': '13', 'SN': '14', 'ST': '15', 'TH': '16'}
UTM = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True)


def slug(s):
    s = s.replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('Ä', 'Ae').replace('Ö', 'Oe').replace('Ü', 'Ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:80]


def flaeche(g):
    # g: Liste von Flächen, je Fläche Liste von Ringen als flache Koordinatenliste [x, y, x, y, …] in EPSG:25832
    polys = []
    for f in g:
        ringe = [[(r[i], r[i + 1]) for i in range(0, len(r) - 1, 2)] for r in f]
        if len(ringe[0]) >= 3:
            polys.append(Polygon(ringe[0], [x for x in ringe[1:] if len(x) >= 3]).buffer(0))
    return MultiPolygon([p for q in polys for p in (q.geoms if hasattr(q, 'geoms') else [q])]) if polys else None


def main():
    meta = json.loads((PUB / 'data' / 'gemeinden' / 'meta.json').read_text())
    kreise = {k['ags']: k for k in json.loads((PUB / 'data' / 'kreise.json').read_text())}
    dateien = {}
    for p in sorted((PUB / 'data' / 'gemeinden').glob('pack-*.bin')):
        dateien.update(buendel.lesen(p))
    abd = json.loads((PUB / 'data' / 'abdeckung.json').read_text())
    namen = {t['id']: t['name'] for t in abd['themen']}
    themen = {}
    for r in abd['ergebnis']:
        if r['status'] == 'ja':
            themen.setdefault(KUERZEL.get(r['land'], r['land']), set()).add(r['thema'])
    je_land, urls = {}, []
    for kreis in meta['kreise']:
        roh = dateien.get(kreis + '.json')
        if roh is None:
            continue
        d = json.loads(roh) if isinstance(roh, (bytes, str)) else roh
        g = d['gemeinden']
        for x in g:
            geo = json.loads(x['g']) if isinstance(x['g'], str) else x['g']
            fl = flaeche(geo)
            if fl is None or fl.is_empty:
                continue
            pt = fl.representative_point()
            lon, lat = UTM.transform(pt.x, pt.y)
            w = x.get('werte') or {}
            if isinstance(w, str):
                w = json.loads(w)
            land = x['ags'][:2]
            je_land.setdefault(land, {'gemeinden': [], 'kreise': {}})
            pfad = f"/ort/{x['ags']}-{slug(x['name'])}"
            je_land[land]['gemeinden'].append({'ags': x['ags'], 'name': x['name'], 'art': x.get('bezeichnung') or '', 'kreis': kreis,
                                               'ew': w.get('einwohner'), 'km2': w.get('flaeche'), 'lat': round(lat, 4), 'lon': round(lon, 4), 'pfad': pfad})
            urls.append(pfad)
        k = kreise.get(kreis, {})
        kn = k.get('name') or (g[0]['name'] if len(g) == 1 else kreis)
        je_land.setdefault(kreis[:2], {'gemeinden': [], 'kreise': {}})['kreise'][kreis] = {'name': kn, 'art': k.get('bez') or '', 'ew': k.get('pop'), 'pfad': f'/ort/k/{kreis}-{slug(kn)}'}
        urls.append(f'/ort/k/{kreis}-{slug(kn)}')
    ziel = PUB / 'data' / 'orte'
    ziel.mkdir(parents=True, exist_ok=True)
    n = 0
    for land, v in sorted(je_land.items()):
        v['gemeinden'].sort(key=lambda x: x['name'])
        out = {'land': land, 'name': LAENDER[land], 'pfad': f'/ort/l/{land}-{slug(LAENDER[land])}',
               'themen': sorted(({'id': t, 'name': namen.get(t, t)} for t in themen.get(land, ())), key=lambda t: t['name']),
               'kreise': v['kreise'], 'gemeinden': v['gemeinden'],
               'quelle': meta['quelle'], 'lizenz': meta['lizenz'], 'stand': meta['stand'], 'abdeckung_stand': abd.get('stand')}
        (ziel / f'{land}.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
        urls.append(out['pfad'])
        n += len(v['gemeinden'])
    heute = datetime.date.today().isoformat()
    # Sitemap-Verzeichnis mit einer Datei je Land und einer für die festen Seiten; Adressen ohne „.html“, weil Pages diese umleitet
    kopf = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    teil = lambda us: kopf + ''.join(f'<url><loc>{BASIS}{u}</loc><lastmod>{heute}</lastmod></url>\n' for u in us) + '</urlset>\n'
    for alt in PUB.glob('sitemap-*.xml'):
        alt.unlink()
    fest = ['/', '/ort/', '/vor-dem-kauf', '/quellen', '/datenlage', '/bau', '/doku', '/blog', '/vergleich'] + sorted('/' + f.stem for f in PUB.glob('blog-*.html')) + [s_ for s_ in sorted(urls) if s_.startswith('/ort/k/') is False and s_.startswith('/ort/l/')]
    dateien_sm = {'sitemap-seiten.xml': fest}
    for land in sorted(je_land):
        dateien_sm[f'sitemap-{land}.xml'] = sorted(u for u in urls if (u.startswith('/ort/k/' + land) or re.match(r'/ort/' + land + r'\d{6}-', u)))
    for name, us in dateien_sm.items():
        (PUB / name).write_text(teil(us))
    (PUB / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                     + ''.join(f'<sitemap><loc>{BASIS}/{n}</loc><lastmod>{heute}</lastmod></sitemap>\n' for n in dateien_sm) + '</sitemapindex>\n')
    alle = [u for us in dateien_sm.values() for u in us]
    (PUB / 'robots.txt').write_text('# Alle Seiten dürfen gelesen werden; die Schnittstellen unter /api/ sind für Programme, nicht für die Suche.\n'
                                    'User-agent: *\nAllow: /\nDisallow: /api/\n\n' f'Sitemap: {BASIS}/sitemap.xml\n')
    print(n, 'Gemeinden,', sum(len(v['kreise']) for v in je_land.values()), 'Kreise,', len(je_land), 'Länder,', len(alle), 'Adressen in der Sitemap')


if __name__ == '__main__':
    main()
