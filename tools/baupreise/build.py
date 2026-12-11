#!/usr/bin/env python3
"""Baupreisindizes des Statistischen Bundesamts als Zeitreihe.

Quelle: Statistisches Bundesamt (Destatis), Konjunkturindikatoren „Preisindizes für Bauwerke“
(Seiten bpr110 und bpr210 auf destatis.de: Neubau von Wohn- und Nichtwohngebäuden, Ingenieurbau,
Instandhaltung; Originalwerte, 2021 = 100, einschließlich Umsatzsteuer, vierteljährlich).
Vervielfältigung und Verbreitung mit Quellennachweis gestattet. GENESIS-Online (Tabellen 61261) hätte
zusätzlich einzelne Bauarbeiten, verlangt aber seit 2025 ein Benutzerkonto.

Aufruf: python3 tools/baupreise/build.py [Ordner mit bpr110.html und bpr210.html]
        -> public/data/baupreise.json
        python3 tools/baupreise/build.py --eurostat
        -> schreibt die vorhandene Datei fort: Destatis schaltet die Seiten Anfang 2027 ab. Eurostat führt den Index für
           neue Wohngebäude (Datensatz sts_copi_q, Deutschland, Erzeugerpreise, 2021 = 100, CC BY 4.0) mit denselben Werten
           weiter. Das Skript vergleicht alle gemeinsamen Quartale mit der Datei und hängt nur neuere an; die übrigen
           Reihen bekommen dort keinen Wert.
Die Seiten zeigen etwa die letzten sechs Jahre; ältere Quartale bleiben aus der vorhandenen Datei erhalten.
"""
import datetime, html, json, pathlib, re, sys, urllib.request

BASIS = 'https://www.destatis.de/DE/Themen/Wirtschaft/Konjunkturindikatoren/Preise/'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'baupreise.json'
SEITEN = {
    'bpr110': [('wohngebaeude', 'Neubau Wohngebäude', 'Neubau'), ('buerogebaeude', 'Neubau Bürogebäude', 'Neubau'),
               ('betriebsgebaeude', 'Neubau gewerbliche Betriebsgebäude', 'Neubau')],
    'bpr210': [('strassenbau', 'Straßenbau', 'Ingenieurbau'), ('bruecken', 'Brücken im Straßenbau', 'Ingenieurbau'),
               ('ortskanaele', 'Ortskanäle', 'Ingenieurbau'),
               ('instandhaltung', 'Instandhaltung von Wohngebäuden (ohne Schönheitsreparaturen)', 'Instandhaltung'),
               ('schoenheitsreparaturen', 'Schönheitsreparaturen in einer Wohnung', 'Instandhaltung')],
}
ROEM = {'I': 1, 'II': 2, 'III': 3, 'IV': 4}
MONATE = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()


def text(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def lies(seite, ordner):
    if ordner:
        t = (pathlib.Path(ordner) / (seite + '.html')).read_text(encoding='utf-8')
    else:
        with urllib.request.urlopen(urllib.request.Request(BASIS + seite + '.html', headers={'User-Agent': 'Mozilla/5.0 opendata-client'}), timeout=90) as r:
            t = r.read().decode('utf-8')
    tab = next(x for x in re.findall(r'<table.*?</table>', t, re.S) if 'Originalwert' in text(re.search(r'<caption>(.*?)</caption>', x, re.S).group(1)))
    kopf = text(re.search(r'<caption>(.*?)</caption>', tab, re.S).group(1))
    assert '2021=100' in kopf.replace(' ', '') and 'einschließlich Umsatzsteuer' in kopf, kopf
    n = len(SEITEN[seite])
    werte, jahr = {}, None
    for zeile in re.findall(r'<tr.*?</tr>', tab, re.S):
        z = [text(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', zeile, re.S)]
        if z and re.fullmatch(r'(19|20)\d\d', z[0]):
            jahr, z = int(z[0]), z[1:]
        if not z or z[0] not in ROEM or jahr is None:
            continue
        zahlen = z[1:]
        assert len(zahlen) == n, (seite, z)
        werte['%d-%d' % (jahr, ROEM[z[0]])] = [float(x.replace(',', '.')) if re.fullmatch(r'\d+,\d', x) else None for x in zahlen]
    m = re.search(r'Stand(?:&nbsp;|\s)+(\d{1,2})\.\s*(\w+)\s+(\d{4})', t)
    stand = '%s-%02d-%02d' % (m.group(3), MONATE.index(m.group(2)) + 1, int(m.group(1))) if m else None
    return werte, stand


EUROSTAT = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_copi_q?format=JSON&geo=DE&unit=I21&indic_bt=PRC_PRR&sinceTimePeriod=2021-Q1'


def eurostat():
    a = json.loads(ZIEL.read_text(encoding='utf-8'))
    with urllib.request.urlopen(urllib.request.Request(EUROSTAT, headers={'User-Agent': 'opendata-client'}), timeout=90) as r:
        d = json.load(r)
    assert d['id'][-1] == 'time' and all(n == 1 for n in d['size'][:-1]), d['size']  # genau eine Reihe
    neu = {k.replace('-Q', '-'): d['value'].get(str(i)) for k, i in d['dimension']['time']['category']['index'].items()}
    wohn = next(r for r in a['reihen'] if r['id'] == 'wohngebaeude')
    alt = dict(zip(a['quartale'], wohn['werte']))
    gemeinsam = [q for q in alt if alt[q] is not None and neu.get(q) is not None]
    abweichend = [(q, alt[q], neu[q]) for q in gemeinsam if abs(alt[q] - neu[q]) > 0.051]
    assert len(gemeinsam) >= 12 and not abweichend, abweichend  # Eurostat muss die Destatis-Reihe sein
    key = lambda q: tuple(map(int, q.split('-')))
    dazu = sorted((q for q in neu if neu[q] is not None and key(q) > key(a['quartale'][-1])), key=key)
    for q in dazu:
        a['quartale'].append(q)
        for r in a['reihen']:
            r['werte'].append(neu[q] if r['id'] == 'wohngebaeude' else None)
    if dazu:
        f = a['meta'].setdefault('fortschreibung', {'reihe': 'wohngebaeude', 'ab': dazu[0], 'quelle': 'Eurostat, Datensatz sts_copi_q (Erzeugerpreise im Baugewerbe, neue Wohngebäude)', 'lizenz': 'CC BY 4.0', 'url': 'https://ec.europa.eu/eurostat/databrowser/view/sts_copi_q/default/table?lang=de'})
        f['stand'] = dazu[-1].replace('-', ' Q')
        a['meta']['stand'], a['meta']['abruf'] = f['stand'], datetime.date.today().isoformat()
        ZIEL.write_text(json.dumps(a, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(gemeinsam), 'gemeinsame Quartale stimmen überein,', len(dazu), 'neue angehängt', dazu)


def main():
    if '--eurostat' in sys.argv:
        return eurostat()
    ordner = sys.argv[1] if len(sys.argv) > 1 else None
    alt = {}
    if ZIEL.exists():
        a = json.loads(ZIEL.read_text(encoding='utf-8'))
        alt = {r['id']: dict(zip(a['quartale'], r['werte'])) for r in a['reihen']}
    reihen, staende = [], []
    for seite, spalten in SEITEN.items():
        werte, stand = lies(seite, ordner)
        assert len(werte) >= 12, (seite, len(werte))
        if stand:
            staende.append(stand)
        for i, (rid, name, gruppe) in enumerate(spalten):
            w = dict(alt.get(rid, {}))
            w.update({q: v[i] for q, v in werte.items()})
            reihen.append((rid, name, gruppe, w))
    quartale = sorted({q for r in reihen for q in r[3]}, key=lambda q: tuple(map(int, q.split('-'))))
    for rid, _, _, w in reihen:
        j = [w.get('2021-%d' % k) for k in (1, 2, 3, 4)]
        assert all(j) and abs(sum(j) / 4 - 100) < 0.11, (rid, j)  # Jahresmittel 2021 muss 100 ergeben
    aus = {
        'meta': {'stand': quartale[-1].replace('-', ' Q'), 'veroeffentlicht': max(staende) if staende else None, 'abruf': datetime.date.today().isoformat(),
                 'quelle': 'Statistisches Bundesamt (Destatis), Preisindizes für Bauwerke', 'lizenz': 'Vervielfältigung und Verbreitung mit Quellennachweis gestattet (© Statistisches Bundesamt)',
                 'url': BASIS + 'bpr110.html'},
        'basis': '2021 = 100', 'quartale': quartale,
        'reihen': [{'id': rid, 'name': name, 'gruppe': gruppe, 'werte': [w.get(q) for q in quartale]} for rid, name, gruppe, w in reihen],
    }
    ZIEL.write_text(json.dumps(aus, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(reihen), 'Reihen,', quartale[0], 'bis', quartale[-1], '· veröffentlicht', aus['meta']['veroeffentlicht'])


if __name__ == '__main__':
    main()
