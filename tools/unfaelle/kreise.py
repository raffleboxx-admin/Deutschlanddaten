#!/usr/bin/env python3
"""Verkehrsunfälle je Kreis: amtliche Kreiszahlen statt der Summen aus dem Unfallatlas.

Quellen (beide Statistische Ämter des Bundes und der Länder, Datenlizenz Deutschland – Namensnennung – Version 2.0):
- Regionalstatistik, Tabelle 46241-01-04-4 (Straßenverkehrsunfälle, verunglückte Personen, Jahressumme, Kreise):
  Unfälle mit Personenschaden je Kreis, vollständig. Ergibt die Ebene „unfall“.
- Unfallatlas, Unfallorte des Jahres der Tabelle (opengeodata.nrw.de/produkte/transport_verkehr/unfallatlas/):
  Unfälle mit Getöteten oder Schwerverletzten (UKATEGORIE 1 und 2). Die Tabelle trennt Schwerverletzte nicht aus,
  deshalb kommt die Ebene „unfall_schwer“ weiter aus dem Atlas, der nicht alle Unfälle enthält. Wie viel er je Land
  enthält, steht im Hinweis der Ebene (Unfälle im Atlas geteilt durch Unfälle mit Personenschaden der Tabelle).

Aufruf: python3 tools/unfaelle/kreise.py [Tabelle.csv [Unfallorte.zip]]
Schreibt unfall und unfall_schwer in public/data/kreise.json, die Beschreibung beider Ebenen in public/data/ebenen.json
und die Abdeckung je Land und Kreis in public/data/unfaelle/abdeckung.json (kreise: Kreisschlüssel -> [amtlich, im Unfallatlas]).
Bis 13. Dezember 2026 kamen beide Ebenen aus den Atlassummen 2024 (rund 92 % der amtlichen Zahl).
"""
import collections, csv, io, json, pathlib, re, sys, urllib.request, zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from gemeinsam.regionalstatistik import hole, zahl, kreis, tabellenstand  # noqa: E402

DATEN = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data'
ATLAS = 'https://www.opengeodata.nrw.de/produkte/transport_verkehr/unfallatlas/'
LAENDER = {'01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen',
           '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', '10': 'Saarland', '11': 'Berlin', '12': 'Brandenburg',
           '13': 'Mecklenburg-Vorpommern', '14': 'Sachsen', '15': 'Sachsen-Anhalt', '16': 'Thüringen'}


def tausend(n):
    return f'{n:,}'.replace(',', '.')


def prozent(x):
    return f'{x:.0f}'


def main():
    kreise = json.loads((DATEN / 'kreise.json').read_text(encoding='utf-8'))
    ags_alle = {k['ags'] for k in kreise}
    text = pathlib.Path(sys.argv[1]).read_text(encoding='cp1252') if len(sys.argv) > 1 else hole('46241-01-04-4')
    assert 'Unfälle mit Personenschaden' in text and 'Datenlizenz Deutschland' in text
    kopf = next(z.split(';') for z in text.splitlines() if 'Unfälle mit Personenschaden' in z)
    sp = kopf.index('Unfälle mit Personenschaden')
    amtlich, jahre = {}, set()
    for z in text.splitlines():
        f = z.split(';')
        if len(f) > sp and re.fullmatch(r'\d{4}', f[0]):
            w = zahl(f[sp])
            if w is None:
                continue                  # aufgelöste Kreise stehen mit „-“ in der Tabelle
            if f[1] in LAENDER:
                amtlich[f[1]] = w
            k = kreis(f[1], ags_alle)
            if k:
                amtlich[k] = w; jahre.add(f[0])
    assert len(jahre) == 1, jahre
    jahr = int(jahre.pop())
    fehlt = sorted(ags_alle - set(amtlich))
    assert not fehlt, fehlt
    assert abs(sum(amtlich[a] for a in ags_alle) - amtlich['DG']) <= 5, 'Kreissumme weicht von der Bundeszahl ab'

    # Unfallatlas desselben Jahres: alle Unfälle und schwere Unfälle je Kreis
    if len(sys.argv) > 2:
        roh = pathlib.Path(sys.argv[2]).read_bytes()
    else:
        with urllib.request.urlopen(urllib.request.Request(ATLAS + 'index.json', headers={'User-Agent': 'opendata-client'}), timeout=120) as r:
            index = json.load(r)
        satz = next(d for d in index['datasets'] if d['name'] == f'Unfallorte{jahr}')
        name = next(f['name'] for f in satz['files'] if f['name'].endswith('_CSV.zip'))
        with urllib.request.urlopen(urllib.request.Request(ATLAS + name, headers={'User-Agent': 'opendata-client'}), timeout=600) as r:
            roh = r.read()
    z = zipfile.ZipFile(io.BytesIO(roh))
    datei = next(n for n in z.namelist() if n.lower().endswith('.csv'))
    atlas, schwer = collections.Counter(), collections.Counter()
    for row in csv.DictReader(io.TextIOWrapper(z.open(datei), encoding='utf-8-sig'), delimiter=';'):
        assert int(row['UJAHR']) == jahr, row['UJAHR']
        land = row['ULAND'].zfill(2)
        ags = {'02': '02000', '11': '11000'}.get(land) or land + row['UREGBEZ'] + row['UKREIS'].zfill(2)
        atlas[ags] += 1; schwer[ags] += int(row['UKATEGORIE']) <= 2
    assert set(atlas) == ags_alle, 'Kreisschlüssel des Unfallatlas und der Seite weichen ab: ' + str(sorted(set(atlas) ^ ags_alle))

    alt = {k['ags']: k['v']['unfall'][0] for k in kreise}
    for k in kreise:
        k['v']['unfall'] = [amtlich[k['ags']], None, None]
        k['v']['unfall_schwer'] = [schwer[k['ags']], None, None]

    je_land = {}
    for l, name in LAENDER.items():
        a = sum(v for g, v in atlas.items() if g[:2] == l)
        je_land[l] = {'land': name, 'amtlich': amtlich[l], 'im_unfallatlas': a, 'anteil_pct': round(100 * a / amtlich[l], 1)}
    summe_atlas = sum(atlas.values())
    anteil = 100 * summe_atlas / amtlich['DG']
    niedrig = sorted(je_land.values(), key=lambda x: x['anteil_pct'])
    stand = tabellenstand(text)

    meta = json.loads((DATEN / 'ebenen.json').read_text(encoding='utf-8'))
    e = next(x for x in meta['ebenen'] if x['id'] == 'unfall')
    e.update({'jahr': jahr, 'kuerzel': 'Regionalstatistik', 'lizenz': 'dl-de/by-2-0',
              'hinweis': 'Quelle: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 46241-01-04-4 (Statistik der Straßenverkehrsunfälle), '
                         'Unfälle mit Personenschaden %d (Tabelle vom %s); vollständig, %s Unfälle bundesweit. Gezählt wird am Unfallort, nicht am Wohnort der Beteiligten; '
                         'über die Verkehrsmenge sagt die Zahl nichts. Ein Vergleichsjahr ist nicht hinterlegt.' % (jahr, stand, tausend(amtlich['DG']))})
    e = next(x for x in meta['ebenen'] if x['id'] == 'unfall_schwer')
    e.update({'jahr': jahr, 'kuerzel': 'Unfallatlas', 'lizenz': 'dl-de/by-2-0',
              'hinweis': 'Quelle: Unfallatlas der Statistischen Ämter, Unfälle mit Getöteten oder Schwerverletzten %d. Unvollständig: Der Unfallatlas enthält %s der '
                         '%s Unfälle mit Personenschaden der amtlichen Statistik (%s %%), und der Anteil schwankt je Land zwischen %s %% (%s) und %s %% (%s). '
                         'Vergleiche zwischen Ländern sind deshalb unsicher; die Anteile je Land stehen in /data/unfaelle/abdeckung.json. Ein Vergleichsjahr ist nicht hinterlegt.'
                         % (jahr, tausend(summe_atlas), tausend(amtlich['DG']), prozent(anteil), prozent(niedrig[0]['anteil_pct']), niedrig[0]['land'],
                            prozent(niedrig[-1]['anteil_pct']), niedrig[-1]['land'])})
    if '46241-01-04-4' not in meta['quelle']:
        meta['quelle'] += '; Verkehrsunfälle je Kreis: Regionalstatistik, Tabelle 46241-01-04-4'

    abdeckung = {'quelle': 'Statistische Ämter des Bundes und der Länder: Regionalstatistik, Tabelle 46241-01-04-4, und Unfallatlas (Unfallorte %d)' % jahr,
                 'lizenz': 'dl-de/by-2-0', 'jahr': jahr, 'tabelle_vom': stand,
                 'hinweis': 'Unfälle mit Personenschaden: amtliche Zahl je Land und Zahl der Unfälle im Unfallatlas (mit Koordinate erfasst). Der Rest fehlt im Atlas, '
                            'etwa weil die Polizei keine Koordinate erfasst hat; welche Unfälle fehlen, sagen die Daten nicht.',
                 'bund': {'amtlich': amtlich['DG'], 'im_unfallatlas': summe_atlas, 'anteil_pct': round(anteil, 1)}, 'laender': je_land,
                 'kreise': {a: [amtlich[a], atlas[a]] for a in sorted(ags_alle)}}
    (DATEN / 'unfaelle' / 'abdeckung.json').write_text(json.dumps(abdeckung, ensure_ascii=False, indent=1), encoding='utf-8')
    (DATEN / 'kreise.json').write_text(json.dumps(kreise, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATEN / 'ebenen.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Jahr', jahr, 'amtlich', amtlich['DG'], 'Atlas', summe_atlas, '(%.1f %%), schwer im Atlas' % anteil, sum(schwer.values()))
    for x in niedrig:
        print('  %-24s %6d %6d %5.1f %%' % (x['land'], x['amtlich'], x['im_unfallatlas'], x['anteil_pct']))
    d = sorted(amtlich[a] / alt[a] for a in ags_alle if alt[a])
    print('Verhältnis neu/alt je Kreis: Median %.2f, min %.2f, max %.2f' % (d[200], d[0], d[-1]))


if __name__ == '__main__':
    main()
