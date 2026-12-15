#!/usr/bin/env python3
"""Wohngeld-Mietenstufen je Gemeinde -> public/data/mietenstufen.json

Quellen (amtliche Werke, § 5 UrhG):
- geltende Anlage zu § 1 Abs. 3 Wohngeldverordnung (ab 1. Januar 2023), gesetze-im-internet.de/wogv/anlage.html
- neue Anlage „ab dem 1. Januar 2027“ aus dem Entwurf der Bundesregierung, BR-Drucksache 474/26 (noch nicht verkündet)

Die Tabellen nennen Gemeinden ab 10.000 Einwohnern einzeln, alle übrigen über ihren Kreis; nur Namen, keine Schlüssel.
Zuordnung über Land und Namen an die Gemeinden aus public/data/gemeinden (Gebietsstand 1.1.2026) und die Kreise aus public/data/kreise.json.
Was sich nicht eindeutig zuordnen lässt, steht in UNKLAR am Ende der Ausgabe; die Gemeinde fällt dann auf die Stufe ihres Kreises zurück.

Aufruf: python3 tools/wohngeld/build.py [Ordner mit anlage.html, brd.pdf]
Ohne Ordner werden die Dateien in einen neuen Ordner unter /tmp geladen. Braucht pdftotext.
"""
import collections, glob, html, json, pathlib, re, subprocess, sys, tempfile, urllib.request, datetime

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools' / 'gemeinsam'))
import buendel  # noqa: E402

URL_ALT = 'https://www.gesetze-im-internet.de/wogv/anlage.html'
URL_NEU = 'https://dserver.bundestag.de/brd/2026/0474-26.pdf'
LAND = {'01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen', '07': 'Rheinland-Pfalz',
        '08': 'Baden-Württemberg', '09': 'Bayern', '10': 'Saarland', '11': 'Berlin', '12': 'Brandenburg', '13': 'Mecklenburg-Vorpommern', '14': 'Sachsen',
        '15': 'Sachsen-Anhalt', '16': 'Thüringen'}
STUFEN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

# Einzelfälle, die sich über Namen nicht eindeutig lösen lassen: (Land, Name in der Anlage) -> Schlüssel
FEST = {
    ('Baden-Württemberg', 'Malsch'): '08215046',          # Malsch (Landkreis Karlsruhe), rund 15.000 Einwohner; Malsch bei Wiesloch ist kleiner
    ('Baden-Württemberg', 'Rheinau, Stadt'): '08317153',  # Rheinau (Ortenaukreis)
    ('Bayern', 'Amberg, Stadt'): '09361000',
    ('Bayern', 'Eching'): '09178120',                     # Eching (Landkreis Freising)
    ('Bayern', 'Eching, Landkreis Freising'): '09178120',
    ('Bayern', 'Holzkirchen, Markt'): '09182120',         # Holzkirchen (Landkreis Miesbach)
    ('Bayern', 'Taufkirchen'): '09184145',                # Taufkirchen (Landkreis München)
    ('Bayern', 'Taufkirchen, Landkreis München'): '09184145',
    ('Brandenburg', 'Mittenwalde, Stadt'): '12061332',    # Mittenwalde (Dahme-Spreewald)
    ('Niedersachsen', 'Burgdorf, Stadt'): '03241003',     # Burgdorf (Region Hannover)
    ('Baden-Württemberg', 'Phillipsburg, Stadt'): '08215066',  # Schreibweise der Anlage
    ('Brandenburg', 'Ahrensfelde-Blumberg'): '12060005',
    ('Hessen', 'Arolsen, Stadt'): '06635002',
    ('Hessen', 'Höchst i. Odenwald'): '06437009',
    ('Hessen', 'Moerlenbach'): '06431017',
    ('Niedersachsen', 'Emsbueren'): '03454010',
    ('Sachsen', 'Oelsnitz/Vogtland, Stadt'): '14523300',
    ('Baden-Württemberg', 'Heilbronn'): '08125', ('Baden-Württemberg', 'Karlsruhe'): '08215',  # im Abschnitt „Kreis“: die Landkreise
    ('Bayern', 'Neustadt/Aisch-Bad Windsheim'): '09575',
    ('Niedersachsen', 'Soltau-Fallingbostel (Heidekreis)'): '03358',
    ('Rheinland-Pfalz', 'Bitburg-Prüm'): '07232',
}


def norm(s):
    s = re.sub(r',\s*(Große Kreisstadt|Kreisstadt|Stadt|St\.|Hansestadt|Universitätsstadt|Landeshauptstadt|Landeshaupstadt|Markt|Gemeinde|Flecken|[^,]*stadt|[^,]*gemeinde|Kurort|Landkreis [^,]+)\b.*$', '', s)
    s = s.lower().replace('ß', 'ss')
    for a, b in ((r'\bi\.\s*d\.\s*', 'in der '), (r'\ba\.\s*d\.\s*', 'an der '), (r'\bb\.\s*', 'bei '), (r'\ba\.\s*', 'am '), (r'\bi\.\s*', 'im '), (r'\bst\.\s*', 'sankt '),
                 (r'\bopf\.?', 'oberpfalz'), (r'\bufr\.?', 'unterfranken'), (r'\bbay\.?\b', 'bayern'), (r'\bbergstr\.?', 'bergstrasse')):
        s = re.sub(a, b, s)
    return re.sub(r'[^a-zäöü0-9]', '', s)


def kurz(s):
    """Nur der erste Namensteil (vor Klammer, Komma, Zusatz wie „an der“), für den zweiten Versuch."""
    s = re.split(r'[,(/]| (?:am|an|bei|im|in|i\.|a\.|b\.|ob|vor) ', s)[0]
    return norm(s)


def lade(url, ziel):
    if not ziel.exists():
        req = urllib.request.Request(url, headers={'User-Agent': 'opendata-client'})
        ziel.write_bytes(urllib.request.urlopen(req, timeout=120).read())
    return ziel


def alt_lesen(p):
    s = p.read_text(encoding='iso-8859-1', errors='replace'); teile = re.split(r'Land:</span>&#160;<span[^>]*>([^<]+)</span>', s); rows = []
    for i in range(1, len(teile), 2):
        land, art = html.unescape(teile[i]).strip(), None
        for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', teile[i + 1], re.S):
            c = [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', x))).strip() for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, re.S)]
            if not c: continue
            if c[0] in ('Gemeinde', 'Kreis'): art = c[0]; continue
            if len(c) == 2 and c[1] in STUFEN: rows.append([land, art, c[0], c[1]])
    return rows


def neu_lesen(p):
    txt = p.with_suffix('.txt')
    subprocess.run(['pdftotext', '-raw', str(p), str(txt)], check=True)
    L = txt.read_text().split('\n'); st = next(i for i, z in enumerate(L) if 'Mietenstufen der Gemeinden nach Ländern ab dem 1. Januar 2027' in z)
    rows, land, art, offen = [], None, None, None
    for z in L[st:]:
        t = z.strip()
        if t.startswith('Begründung'): break
        m = re.match(r'^Land: (.+)$', t)
        if m: land = m.group(1).strip(); continue
        if re.match(r'^(Gemeinde|Kreis) Mietenstufe$', t): art = t.split()[0]; continue
        m = re.match(r'^(.+?) (I|II|III|IV|V|VI|VII)$', t)
        if m and land and art:
            name = m.group(1).strip()
            if offen and offen.endswith(name) and offen != name: name = offen  # Textschicht des PDF zerreißt manche Namen: „Eningen unter Achalm“ / „halm V“
            rows.append([land, art, name, m.group(2)]); offen = None
        elif t and not t.startswith(('Drucksache', '- ')): offen = t
    return rows


def main():
    ordner = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(tempfile.mkdtemp(prefix='wogv-'))
    alt = alt_lesen(lade(URL_ALT, ordner / 'anlage.html'))
    neu = neu_lesen(lade(URL_NEU, ordner / 'brd.pdf'))

    gem = []
    for p in sorted(glob.glob(str(WURZEL / 'public/data/gemeinden/pack-*.bin'))):
        for name, b in buendel.lesen(pathlib.Path(p)).items():
            if name.endswith('.json') and name != 'meta.json':
                for g in json.loads(b)['gemeinden']: gem.append((g['ags'], g['name'], g['werte'].get('einwohner') or 0))
    kreise = json.loads((WURZEL / 'public/data/kreise.json').read_text())
    idx, idk = collections.defaultdict(list), collections.defaultdict(list)
    for ags, name, ew in gem: idx[(LAND[ags[:2]], norm(name))].append((ags, ew)); idk[(LAND[ags[:2]], kurz(name))].append((ags, ew))
    kidx = collections.defaultdict(list)
    for k in kreise:
        if 'reisfrei' in k['bez'] or k['ags'][:2] in ('02', '11'): continue
        for n in {norm(k['name']), kurz(k['name']), norm(re.sub(r'^(Landkreis|Kreis|Region) ', '', k['name']))}: kidx[(k['land'], n)].append(k['ags'])

    def finde(land, art, name):
        if (land, name) in FEST: return FEST[(land, name)]
        if name == 'Inseln ohne Festlandanschluss': return 'ohne'
        if art == 'Kreis':
            for n in (norm(name), kurz(name), norm(re.sub(r'^(Landkreis|Kreis) ', '', name)), norm(re.sub(r'\s*\(.*\)', '', name))):
                t = sorted(set(kidx.get((land, n), [])))
                if len(t) == 1: return t[0]
            return None
        t = idx.get((land, norm(name)), [])
        if len(t) == 1: return t[0][0]
        t = [x for x in idk.get((land, kurz(name)), []) if x[1] >= 7000]  # einzeln genannt werden nur Gemeinden ab 10.000 Einwohnern
        if len(t) == 1: return t[0][0]
        return None

    aus, unklar = {}, []
    for schl, rows in (('2023', alt), ('2027', neu)):
        g, k = {}, {}
        for land, art, name, stufe in rows:
            a = finde(land, art, name)
            if a == 'ohne': continue
            if not a: unklar.append(f'{schl} {land}: {art} „{name}“'); continue
            (k if art == 'Kreis' else g)[a] = STUFEN.index(stufe) + 1
        aus[schl] = {'gemeinden': g, 'kreise': k}
        print(schl, len(rows), 'Zeilen,', len(g), 'Gemeinden,', len(k), 'Kreise zugeordnet')
    # Gemeinden ohne eigene Zeile und ohne Kreiszeile: kreisfreie Städte, deren Name abweicht -> unklar
    for schl in aus:
        ohne = [a for a, n, ew in gem if a not in aus[schl]['gemeinden'] and a[:5] not in aus[schl]['kreise'] and not a.startswith(('02', '11'))]
        kreise_ohne = sorted({a[:5] for a in ohne})
        if kreise_ohne: unklar.append(f'{schl}: ohne Stufe {len(ohne)} Gemeinden in den Kreisen {", ".join(kreise_ohne[:40])}')

    meta = {
        'quelle': 'Wohngeldverordnung, Anlage zu § 1 Abs. 3 (Mietenstufen ab 1. Januar 2023); Entwurf der neuen Anlage ab 1. Januar 2027 (BR-Drucksache 474/26)',
        'quelle_url': URL_ALT, 'quelle_url_2027': URL_NEU,
        'lizenz': 'Amtliches Werk (§ 5 Abs. 1 UrhG), frei',
        'stand': 'Mietenstufen 2023 bis 2026: Wohngeldstatistik Ende 2019 und 2020, Gebietsstand 31.3.2021; Entwurf 2027: Wohngeldstatistik Ende 2023 und 2024, Gebietsstand 31.3.2025',
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Die Mietenstufe (I bis VII) bestimmt, bis zu welcher Miete das Wohngeld rechnet. Gemeinden ab 10.000 Einwohnern sind einzeln eingestuft, alle anderen nach ihrem Kreis. Die Stufen ab 2027 stammen aus dem Entwurf der Bundesregierung; sie gelten erst nach Verkündung und können sich noch ändern. Zuordnung über den Gemeindenamen; bei Gemeinden, die seit 2021 zusammengelegt wurden, kann sie abweichen. Für Inseln ohne Festlandanschluss gilt nach beiden Tabellen gemeinsam Stufe V; diese Sonderregel ist hier nicht je Gemeinde zugeordnet.',
    }
    ziel = WURZEL / 'public/data/mietenstufen.json'
    ziel.write_text(json.dumps({**meta, 'stufen': aus, 'unklar': unklar}, ensure_ascii=False, separators=(',', ':')))
    print(ziel, ziel.stat().st_size, 'Bytes;', len(unklar), 'unklar'); print('\n'.join(unklar[:80]))


if __name__ == '__main__':
    main()
