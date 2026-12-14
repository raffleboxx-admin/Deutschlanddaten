#!/usr/bin/env python3
"""Bundestagswahl 2025 je Gemeinde und Kreis aus der Wahlbezirksstatistik der Bundeswahlleiterin.

Quelle: Die Bundeswahlleiterin (im Auftrag der Herausgebergemeinschaft), Wiesbaden 2025: Ergebnisse der
Wahlbezirksstatistik zur Bundestagswahl 2025 (btw25_wbz.zip, Seite „Weitere Ergebnisse“).
Nutzung laut Impressum der Lieferung: „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet.“

Je Gemeinde werden alle Wahlbezirke (Urne, Brief, Sonderbezirke) summiert. Bilden mehrere Gemeinden eines Kreises einen
gemeinsamen Briefwahlvorstand (Feld „Briefwahlzugehörigkeit“), lassen sich deren Briefwahlstimmen keiner Gemeinde zuordnen;
für diese Gemeinden steht deshalb das Ergebnis des ganzen Verbunds (alle Mitgliedsgemeinden und die gemeinsame Briefwahl),
mit den Namen der Mitglieder. Kreise und Bund aus der Summe aller Bezirke. Hamburg und Berlin
(in der Statistik nach Bezirken geschlüsselt) stehen als eine Gemeinde und ein Kreis.

Ausgabe: public/data/wahl/btw2025/<land>.json (Gemeinden und Verbünde eines Landes), public/data/wahl/btw2025/meta.json
(Parteien, Bund, Länder, Kreise). Aufruf: python3 tools/wahl/build.py [btw25_wbz.zip]
"""
import csv, io, json, pathlib, sys, urllib.request, zipfile
from collections import defaultdict

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'wahl' / 'btw2025'
URL = 'https://www.bundeswahlleiterin.de/dam/jcr/e79a7bd3-0607-4e87-9752-8e601e299e00/btw25_wbz.zip'
SEITE = 'https://www.bundeswahlleiterin.de/bundestagswahlen/2025/ergebnisse/weitere-ergebnisse.html'
STADTSTAATEN = {'02': 'Hamburg', '11': 'Berlin'}
LAENDER = {'01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen',
           '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', '10': 'Saarland', '11': 'Berlin', '12': 'Brandenburg',
           '13': 'Mecklenburg-Vorpommern', '14': 'Sachsen', '15': 'Sachsen-Anhalt', '16': 'Thüringen'}


def main():
    if len(sys.argv) > 1:
        roh = pathlib.Path(sys.argv[1]).read_bytes()
    else:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
            roh = r.read()
    z = zipfile.ZipFile(io.BytesIO(roh))
    text = z.read('btw25_wbz_ergebnisse.csv').decode('utf-8-sig')
    zeilen = list(csv.reader(text.splitlines()[4:], delimiter=';'))
    kopf, daten = zeilen[0], [r for r in zeilen[1:] if len(r) == len(zeilen[0])]
    i_a, i_b = kopf.index('Wahlberechtigte (A)'), kopf.index('Wählende (B)')
    i_ug, i_g = kopf.index('Ungültige - Zweitstimmen'), kopf.index('Gültige - Zweitstimmen')
    i_ue, i_ge = kopf.index('Ungültige - Erststimmen'), kopf.index('Gültige - Erststimmen')
    zweit = [(i, k[:-len(' - Zweitstimmen')]) for i, k in enumerate(kopf) if k.endswith(' - Zweitstimmen') and i > i_g]
    erst = {k[:-len(' - Erststimmen')]: i for i, k in enumerate(kopf) if k.endswith(' - Erststimmen') and i > i_ge}
    parteien = [p for _, p in zweit] + ['Übrige']  # „Übrige“ nur bei den Erststimmen (Einzelbewerber und Wählergruppen)
    zweit.append((None, 'Übrige'))
    zahl = lambda s: int(s) if s.strip() else 0

    def vektor(r):
        return [zahl(r[i_a]), zahl(r[i_b]), zahl(r[i_ug]), zahl(r[i_g])] + [zahl(r[i]) if i is not None else 0 for i, _ in zweit] + [zahl(r[i_ge])] + [zahl(r[erst[p]]) if p in erst else 0 for p in parteien]

    def plus(a, b):
        return b[:] if a is None else [x + y for x, y in zip(a, b)]

    gem, namen, verbund_von, verbund_brief, verbund_name, kreis, land, bund = {}, {}, {}, {}, {}, {}, {}, None
    for r in daten:
        l, rb, k, g, bwz = r[1], r[2], r[3], r[5], r[7]
        v = vektor(r)
        kr = l + rb + k
        if l in STADTSTAATEN:  # Hamburg und Berlin sind nach Bezirken geschlüsselt; die Seite kennt sie als eine Gemeinde und einen Kreis
            kr, g = l + '000', '000'
        kreis[kr] = plus(kreis.get(kr), v); land[l] = plus(land.get(l), v); bund = plus(bund, v)
        if g.startswith('9'):  # gemeinsamer Briefwahlbezirk mehrerer Gemeinden
            vk = kr + '9' + bwz
            verbund_brief[vk] = plus(verbund_brief.get(vk), v); verbund_name[vk] = r[8]
            continue
        ags = kr + g
        gem[ags] = plus(gem.get(ags), v); namen[ags] = STADTSTAATEN.get(l) or r[8].replace(' (Teil)', '')
        if bwz != '00':
            verbund_von[ags] = kr + '9' + bwz

    mitglieder = defaultdict(list)
    for ags, vk in verbund_von.items():
        mitglieder[vk].append(ags)
    verbuende = {}
    for vk, ms in mitglieder.items():
        s = verbund_brief.get(vk)
        for a in ms:
            s = plus(s, gem[a])
        verbuende[vk] = {'name': verbund_name.get(vk, ''), 'mitglieder': sorted(ms), 'v': s}

    ZIEL.mkdir(parents=True, exist_ok=True)
    je_land = defaultdict(lambda: {'gemeinden': {}, 'verbuende': {}})
    for ags, v in gem.items():
        e = {'name': namen[ags]}
        if ags in verbund_von:
            e['verbund'] = verbund_von[ags]
        else:
            e['v'] = v
        je_land[ags[:2]]['gemeinden'][ags] = e
    for vk, e in verbuende.items():
        je_land[vk[:2]]['verbuende'][vk] = {'name': e['name'], 'mitglieder': [[a, namen[a]] for a in e['mitglieder']], 'v': e['v']}
    for l, d in je_land.items():
        (ZIEL / f'{l}.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    meta = {
        'wahl': 'Bundestagswahl 2025', 'wahltag': '2025-02-23',
        'quelle': 'Die Bundeswahlleiterin (im Auftrag der Herausgebergemeinschaft), Wiesbaden 2025: Ergebnisse der Wahlbezirksstatistik zur Bundestagswahl 2025',
        'quelle_url': SEITE,
        'lizenz': 'Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet',
        'stand': 'Endgültiges Ergebnis; Gebietsstand 31. Dezember 2024',
        'aufbau': 'v = [Wahlberechtigte, Wählende, ungültige Zweitstimmen, gültige Zweitstimmen, Zweitstimmen je Partei in der Reihenfolge parteien, gültige Erststimmen, Erststimmen je Partei in derselben Reihenfolge]',
        'parteien': parteien,
        'bund': bund, 'laender': {l: {'name': LAENDER[l], 'v': v} for l, v in sorted(land.items())}, 'kreise': dict(sorted(kreis.items())),
    }
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    n = len(parteien)
    assert bund[4 + n] == sum(v[4 + n] for v in land.values())
    print(f'{len(gem)} Gemeinden, davon {len(verbund_von)} in {len(verbuende)} Briefwahlverbünden; {len(kreis)} Kreise; '
          f'Bund: {bund[0]} Wahlberechtigte, {bund[3]} gültige Zweitstimmen', file=sys.stderr)


if __name__ == '__main__':
    main()
