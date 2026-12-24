#!/usr/bin/env python3
"""Sucher: findet offene Daten aller Ebenen (Bund, Länder, Kreise, Gemeinden, Behörden) und stellt sie in die Warteschlange.

Quelle ist GovData (ckan.govdata.de), das die Kataloge der Länder, Kommunen und der GDI-DE zusammenführt.
Gelesen werden Datensätze mit abfragbarem Dienst (WMS, WFS, OGC API, GeoJSON, JSON). Je Dienst:
Lizenz einordnen, Ort (Land, Kreis) aus der Ausdehnung bestimmen, Thema über Stichworte zuordnen,
mit der Abdeckung (public/data/abdeckung.json) und den schon genutzten Rechnern abgleichen, bewerten.

    python3 tools/entdeckung/suche.py            # alles neu einlesen (rund 40 Abrufe, wenige Minuten)
    python3 tools/entdeckung/suche.py --max 2000 # nur die ersten 2000 Datensätze (zum Ausprobieren)

Ergebnis: docs/entdeckung/warteschlange.json (Einträge behalten ihren Status über Läufe hinweg) und
docs/entdeckung/warteschlange.md (Übersicht, die obersten Einträge). Abgearbeitet wird die Schlange vom
Bauer (docs/entdeckung/bauer.md). Gespeichert werden nur Organisation und Namensnennung, keine E-Mail-Adressen
oder Personennamen aus den Metadaten.
"""
import argparse, datetime, hashlib, json, pathlib, re, sys, time, urllib.parse, urllib.request

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'docs' / 'entdeckung'
API = 'https://ckan.govdata.de/api/3/action/package_search'
FT = 'http://publications.europa.eu/resource/authority/file-type/'
FORMATE = {FT + 'WMS_SRVC': 'WMS', FT + 'WFS_SRVC': 'WFS', FT + 'GEOJSON': 'GeoJSON', FT + 'JSON': 'JSON', 'WMS': 'WMS', 'WFS': 'WFS', 'GeoJSON': 'GeoJSON', 'OGC API': 'OGC API'}

# Lizenzen nach den Regeln in CLAUDE.md
OFFEN = ('dl-zero-de', 'dl-by-de', 'cc-zero', 'cc-by/', 'cc-by-de', 'geonutz', 'odbl', 'official-work')
OFFEN_OHNE_VERSION = ('licenses/cc-by',)  # „CC BY“ ohne Version: seit 14.12.2026 zugelassen
NK = ('cc-by-nc', 'dl-by-nc')


def lizenz(u):
    u = (u or '').lower()
    if not u:
        return 'unbekannt'
    if any(k in u for k in NK):
        return 'nur nicht kommerziell'
    if 'cc-by-nd' in u or 'other-closed' in u:
        return 'nicht offen'
    if any(k in u for k in OFFEN) or u.rstrip('/').endswith(OFFEN_OHNE_VERSION):
        return 'offen'
    if 'other-open' in u or 'cc-by-sa' in u:
        return 'offen (prüfen)'
    return 'unbekannt'


# Stichwort → Thema der Abdeckung (public/data/abdeckung.json); neue Themen ohne Schnittstelle mit „neu:“
THEMEN = [
    ('bodenrichtwert', r'bodenrichtwert|boris'), ('immobilienrichtwert', r'immobilienrichtwert'),
    ('bebauungsplan', r'bebauungsplan|b-plan|bplan|xplan|bauleitplan'), ('satzungen', r'sanierungsgebiet|erhaltungssatzung|gestaltungssatzung|veränderungssperre|vorkaufs|stadtumbau|soziale erhaltung'),
    ('denkmal', r'denkmal|baudenkmal|bodendenkmal'), ('boden', r'bodenkarte|bodenkundl|bük|bk25|bk50|bodenschätzung'),
    ('grundwasser', r'grundwasser|hydrogeolog'), ('georisiko', r'erdfall|subrosion|rutschung|bergbau|georisik|baugrund|tagesbruch'),
    ('bohrungen', r'bohrung|bohrpunkt|bohrdaten'), ('altlasten', r'altlast|altablager|altstandort'),
    ('wasserrecht', r'wasserschutzgebiet|überschwemmungsgebiet|heilquellenschutz|trinkwasserschutz'),
    ('waerme', r'geotherm|erdwärme|wärmeplan|wärmekataster|fernwärme'), ('solar', r'solarkataster|solarpotenzial|photovoltaik.*dach|gründach'),
    ('regionalplan', r'regionalplan|raumordnung|vorranggebiet'), ('standort.hochwassergefahr', r'hochwassergefahr|hochwasserrisiko|hwrm'),
    ('standort.starkregen', r'starkregen|sturzflut|fließpfad'), ('standort.radon', r'radon'),
    ('laerm.strasse', r'straßenlärm|lärmkart|umgebungslärm|lärmaktionsplan'), ('laerm.schiene', r'schienenlärm|eisenbahnlärm'),
    ('baeume', r'baumkataster|straßenbäume|stadtbäume|baumbestand'), ('ort.baustellen', r'baustelle|verkehrsbehinderung|sperrung|arbeitsstelle'),
    ('parken', r'parkhaus|parkplatz|parkraum|parkleit'), ('laden', r'ladesäule|ladestation|e-ladepunkt|ladeinfrastruktur'),
    ('haltestellen', r'haltestelle'), ('schulen', r'schule|schulstandort|kita|kindertages'), ('krankenhaus', r'krankenhaus|klinik'),
    ('unfaelle', r'unfall'), ('radzaehlung', r'radzähl|fahrradzähl'), ('zaehlstellen', r'verkehrszähl|verkehrsstärke|dtv'),
    ('breitband', r'breitband|glasfaser'), ('gebaeude', r'lod2|gebäudemodell|3d-gebäude|hausumring'),
    ('flurstueck', r'flurstück|alkis|liegenschaftskataster'), ('energie', r'windkraft|windenergie|kraftwerk|energieanlage'),
    ('sharing', r'carsharing|bikesharing|leihrad|e-scooter'), ('emissionen', r'emission|luftschadstoff|luftqualität'),
    ('gesundheit', r'apotheke|arztpraxis|hausarzt'), ('wahl', r'wahlbezirk|wahlergebnis|stimmbezirk'),
    ('neu:oepnv', r'gtfs|netex|fahrplan|nahverkehr|öpnv|oepnv|soll-fahrplan|linienverlauf|\bhaltestellen'),
    ('neu:spielplatz', r'spielplatz'), ('neu:toiletten', r'toilette'), ('neu:badestelle', r'badestelle|badegewässer|freibad|hallenbad'),
    ('neu:wochenmarkt', r'wochenmarkt'), ('neu:friedhof', r'friedhof'), ('neu:barrierefrei', r'barrierefrei'),
    ('neu:defibrillator', r'defibrillator|\baed\b'), ('neu:abfall', r'wertstoff|recyclinghof|altglas|abfall'),
    ('neu:sport', r'sportstätte|sportplatz|sporthalle'), ('neu:naturschutz', r'biotop|naturschutz|landschaftsschutz'),
]
THEMEN = [(t, re.compile(m, re.I)) for t, m in THEMEN]

LAND = {'01': 'SH', '02': 'HH', '03': 'NI', '04': 'HB', '05': 'NW', '06': 'HE', '07': 'RP', '08': 'BW', '09': 'BY', '10': 'SL', '11': 'BE', '12': 'BB', '13': 'MV', '14': 'SN', '15': 'ST', '16': 'TH'}


def im_ring(r, x, y):
    drin, j = False, len(r) - 1
    for i in range(len(r)):
        a, b = r[i], r[j]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            drin = not drin
        j = i
    return drin


def kreise():
    g = json.loads((WURZEL / 'public/data/kreise_geo.json').read_text())
    aus = []
    for f in g['features']:
        polys = [f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']
        aus.append((f['properties']['ags'], [p[0] for p in polys]))
    return aus


def ort(spatial, K):
    """Mitte der Ausdehnung → (Land, Kreis); bei sehr großer Ausdehnung nur Land oder Bund."""
    def paare(c):
        if isinstance(c, (list, tuple)) and len(c) >= 2 and all(isinstance(v, (int, float)) for v in c[:2]):
            yield c[0], c[1]
        elif isinstance(c, (list, tuple)):
            for t in c:
                yield from paare(t)
    try:
        pts = list(paare(json.loads(spatial).get('coordinates')))
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        if not pts:
            return None, None, None
    except Exception:
        return None, None, None
    x, y, breite = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(max(xs) - min(xs), max(ys) - min(ys))
    if breite > 6:
        return 'DE', None, 'Bund'
    for ags, ringe in K:
        if any(im_ring(r, x, y) for r in ringe):
            return LAND.get(ags[:2]), ags, 'Land' if breite > 1.2 else ('Kreis' if breite > 0.15 else 'Gemeinde')
    return None, None, None


def holen(params, versuche=4):
    u = API + '?' + urllib.parse.urlencode(params)
    for i in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'opendata-client'}), timeout=90) as r:
                return json.load(r)['result']
        except Exception as e:
            if i == versuche - 1:
                raise
            time.sleep(5 * (i + 1))


def genutzte_rechner():
    hosts = set()
    for d in ('lib', 'functions', 'tools', 'public/app'):
        for p in (WURZEL / d).rglob('*'):
            if p.suffix in ('.js', '.mjs', '.py') and 'entdeckung' not in str(p):
                hosts.update(h.lower() for h in re.findall(r'https?://([a-z0-9.-]+\.[a-z]{2,})', p.read_text(errors='ignore'), re.I))
    return hosts


def basis(url):
    p = urllib.parse.urlsplit(url)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if k.lower() not in ('request', 'service', 'version', 'typename', 'typenames', 'layers', 'outputformat')]
    return urllib.parse.urlunsplit((p.scheme, p.netloc.lower(), p.path.rstrip('/'), urllib.parse.urlencode(q), ''))


def blickgewicht(abd):
    """Thema -> in wie vielen Blickwinkeln der Nutzer (abdeckung.json) es vorkommt; 'laerm' zählt auch für 'laerm.strasse'."""
    aus = {}
    for b in abd.get('blickwinkel', []):
        for t in {x.split('.')[0] for x in b['themen']} | set(b['themen']):
            aus[t] = aus.get(t, 0) + 1
    return aus


def bewerten(e, stand, einw, blick):
    """Punkte und Gründe eines Eintrags. Eine Lücke im Land für ein vorhandenes Thema zählt am meisten, gewichtet nach Einwohnern
    und (seit 24. Dezember 2026, docs/analyse/agenten-2026-12.md) danach, in wie vielen Blickwinkeln der Nutzer das Thema vorkommt;
    dann neue Themen. Themen, die kein Blickwinkel braucht, zählen halb."""
    p, gruende = 0, []
    for t in e['themen']:
        if t.startswith('neu:'):
            p += 8; gruende.append(f'neues Thema {t[4:]}')
        elif e['land'] and e['land'] != 'DE':
            s = stand.get((e['land'], t), set()) | set().union(*[v for (l, th), v in stand.items() if l == e['land'] and th.startswith(t + '.')] or [set()])
            if 'ja' not in s:
                n = blick.get(t, 0)
                w = 10 + round(10 * einw.get(e['land'], 0) / 18e6) + 3 * n
                if not n:
                    w //= 2
                p += w if e['ebene'] in ('Land', 'Bund') else w // 2
                gruende.append(f'Lücke {t} in {e["land"]}' + ('' if e['ebene'] in ('Land', 'Bund') else f' (nur {e["ebene"]})') + (f', {n} Blickwinkel' if n else ', kein Blickwinkel'))
    if e['lizenz'] == 'offen':
        p += 5
    elif e['lizenz'] in ('nur nicht kommerziell', 'offen (prüfen)'):
        p += 1
    else:
        p = 0; gruende.append('Lizenz ' + e['lizenz'])
    if 'WFS' in e['arten'] or 'OGC API' in e['arten']:
        p += 3
    if e['schon_genutzt']:
        p = p // 3; gruende.append('Rechner schon genutzt')
    return p, gruende


def schreiben(datei, eintraege, gesamt, n_dienste, stand_datum=None):
    eintraege.sort(key=lambda e: (e['status'] != 'offen', -e['punkte']))
    # eine Zeile je Eintrag: kleine Datei, gut lesbare Änderungen im Git
    kopf = json.dumps({'stand': stand_datum or datetime.date.today().isoformat(), 'quelle': 'GovData (ckan.govdata.de)', 'datensaetze': gesamt, 'dienste': n_dienste}, ensure_ascii=False)[:-1]
    datei.write_text(kopf + ', "eintraege": [\n' + ',\n'.join(json.dumps(e, ensure_ascii=False, separators=(',', ':')) for e in eintraege) + '\n]}\n')
    offen = [e for e in eintraege if e['status'] == 'offen' and e['punkte'] > 0]
    z = [f'# Warteschlange offener Daten\n\nErzeugt von `tools/entdeckung/suche.py` am {datetime.date.today().isoformat()} aus GovData: {gesamt} Datensätze mit abfragbarem Dienst, {n_dienste} Dienste, {len(eintraege)} mit erkanntem Thema, davon {len(offen)} offen und verwertbar.',
         '\nStatus: ' + ', '.join(f'{s}: {sum(1 for e in eintraege if e["status"] == s)}' for s in sorted({e["status"] for e in eintraege})),
         '\n## Die obersten 60\n', '| Punkte | Thema | Land/Kreis | Titel | Herausgeber | Art | Gründe |', '|---:|---|---|---|---|---|---|']
    for e in offen[:60]:
        z.append(f"| {e['punkte']} | {', '.join(e['themen'])} | {e['land'] or '?'}{' ' + e['kreis'] if e['kreis'] and e['ebene'] not in ('Land', 'Bund') else ''} | {(e['titel'] or '').replace('|', '/')[:70]}{' (+%d weitere)' % (e['datensaetze'] - 1) if e['datensaetze'] > 1 else ''} | {(e['namensnennung'] or e['herausgeber'] or '').replace('|', '/')[:40]} | {'/'.join(e['arten'])} | {'; '.join(e.get('gruende', []))[:90]} |")
    (ZIEL / 'warteschlange.md').write_text('\n'.join(z) + '\n')
    print(f'{len(eintraege)} Einträge, {len(offen)} offen', file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--max', type=int, default=0); ap.add_argument('--nur-bewerten', action='store_true', help='vorhandene Warteschlange neu bewerten, ohne GovData zu lesen'); a = ap.parse_args()
    ZIEL.mkdir(parents=True, exist_ok=True)
    datei = ZIEL / 'warteschlange.json'
    alt = {e['id']: e for e in json.loads(datei.read_text())['eintraege']} if datei.exists() else {}
    abd = json.loads((WURZEL / 'public/data/abdeckung.json').read_text())
    stand = {}
    for r in abd['ergebnis']:
        stand.setdefault((r['land'], r['thema']), set()).add(r['status'])
    einw = abd['einwohner']
    blick = blickgewicht(abd)
    if a.nur_bewerten:
        roh = json.loads(datei.read_text())
        for e in roh['eintraege']:
            e['punkte'], e['gruende'] = bewerten(e, stand, einw, blick)
        schreiben(datei, roh['eintraege'], roh.get('datensaetze'), roh.get('dienste'), roh.get('stand'))
        return
    K, genutzt = kreise(), genutzte_rechner()
    fq = 'res_format:(' + ' OR '.join(f'"{f}"' for f in (FT + 'WMS_SRVC', FT + 'WFS_SRVC', FT + 'GEOJSON', FT + 'JSON')) + ')'
    dienste, start, gesamt = {}, 0, None
    # zwei Durchgänge: alle abfragbaren Dienste, dann Nahverkehr in jedem Format (Fahrpläne kommen als ZIP mit GTFS oder NeTEx)
    laeufe = [{'fq': fq}, {'q': 'gtfs OR netex OR fahrplan OR nahverkehr OR öpnv OR soll-fahrplan'}]
    lauf = 0
    while True:
        r = holen({**laeufe[lauf], 'rows': 1000, 'start': start, 'sort': 'id asc'})
        gesamt = r['count']
        for d in r['results']:
            # Thema nur aus Titel und Schlagworten: Beschreibungen erwähnen nebenbei vieles
            text = ' '.join([d.get('title') or ''] + [t.get('name', '') for t in d.get('tags', [])])
            themen = [t for t, m in THEMEN if m.search(text)]
            extras = {e['key']: e['value'] for e in d.get('extras', [])}
            land, kreis, ebene = ort(extras.get('spatial') or extras.get('spatial_bbox') or '', K)
            if not land:
                m = re.search(r'(?:municipalityKey|districtKey|stateKey)/(\d{2})(\d{3})?', extras.get('politicalGeocodingURI', ''))
                if m:
                    land, kreis, ebene = LAND.get(m.group(1)), (m.group(1) + m.group(2)) if m.group(2) else None, 'Kreis' if m.group(2) else 'Land'
            her = (d.get('organization') or {}).get('title')
            for res in d.get('resources', []):
                art = FORMATE.get(res.get('format') or '') or (lauf == 1 and 'neu:oepnv' in themen and ((res.get('format') or '').rsplit('/', 1)[-1] or 'Datei'))
                url = res.get('access_url') or res.get('url') or ''
                if not art or not url.startswith('http'):
                    continue
                b = basis(url)
                # ein Eintrag je Rechner, Thema, Namensnennung und Kreis: so werden die Einzelpläne einer Stadt
                # (je Plan ein Datensatz) und die Teildienste eines Datensatzes zu einem Eintrag
                sp = urllib.parse.urlsplit(b)
                i = hashlib.sha1('|'.join([sp.netloc, ','.join(themen), re.sub(r'<[^>]+>', '', res.get('licenseAttributionByText') or her or '').strip()[:80], kreis or land or '']).encode()).hexdigest()[:12]
                e = dienste.get(i)
                if not e:
                    e = dienste[i] = {'id': i, 'titel': d.get('title'), 'herausgeber': her, 'namensnennung': re.sub(r'<[^>]+>', '', res.get('licenseAttributionByText') or '').strip() or None,
                                      'lizenz_url': res.get('license') or d.get('license_id') or '', 'themen': [], 'land': land, 'kreis': kreis, 'ebene': ebene,
                                      'rechner': urllib.parse.urlsplit(b).netloc, 'dienste': [], 'arten': [],
                                      'govdata': 'https://www.govdata.de/suche/daten/' + d.get('name', ''), 'geaendert': (d.get('metadata_modified') or '')[:10]}
                if d.get('name') not in e.setdefault('_ds', set()):
                    e['_ds'].add(d.get('name'))
                    if len(e['_ds']) > 1:
                        e.setdefault('beispiele', []).append(d.get('title')) if len(e.get('beispiele', [])) < 3 else None
                if art not in e['arten']:
                    e['arten'].append(art)
                if len(e['dienste']) < 4 and not any(x['url'] == b for x in e['dienste']):
                    e['dienste'].append({'art': art, 'url': b})
                e['themen'] = sorted(set(e['themen']) | set(themen))
        start += 1000
        print(f'Durchgang {lauf + 1}: {min(start, gesamt)} von {gesamt} Datensätzen', file=sys.stderr)
        if start >= gesamt or (a.max and start >= a.max):
            if lauf == 0:
                gesamt_dienste, lauf, start = gesamt, 1, 0
                continue
            gesamt = gesamt_dienste
            break
    eintraege = []
    for e in dienste.values():
        e['datensaetze'] = len(e.pop('_ds', ()))
        e['lizenz'] = lizenz(e['lizenz_url'])
        e['schon_genutzt'] = e['rechner'] in genutzt
        e['punkte'], e['gruende'] = bewerten(e, stand, einw, blick)
        vorher = alt.get(e['id'], {})
        e['status'] = vorher.get('status', 'offen')
        for k in ('notiz', 'bearbeitet'):
            if k in vorher:
                e[k] = vorher[k]
        if e['themen']:
            eintraege.append(e)
    # Einträge, die nicht mehr im Katalog stehen, behalten ihren Status
    for i, e in alt.items():
        if i not in dienste and e.get('status') != 'offen':
            eintraege.append(e)
    schreiben(datei, eintraege, gesamt, len(dienste))


if __name__ == '__main__':
    main()
