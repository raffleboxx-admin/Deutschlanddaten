#!/usr/bin/env python3
"""Öffentliche Bauaufträge: laufende Ausschreibungen und vergebene Aufträge aus dem Bekanntmachungsservice des Bundes.

Quelle: Bekanntmachungsservice (Datenservice Öffentlicher Einkauf, Beschaffungsamt des BMI), https://oeffentlichevergabe.de,
Tagesexporte https://oeffentlichevergabe.de/api/notice-exports?pubDay=JJJJ-MM-TT&format=ocds.zip (und eforms.zip für die Angebotsfrist).
Lizenz laut Datensatz: CC0 (https://opendefinition.org/licenses/cc-zero/).
Lage: Postleitzahl des Erfüllungsorts (Mittelpunkt aus GeoNames, https://download.geonames.org/export/zip/, CC BY 4.0), sonst
NUTS-3-Code (Kreis) als Punkt der Kreis-Beschriftung von Eurostat/GISCO (© EuroGeographics).
Nationale Bekanntmachungen kommen in einem Kurzformat ohne Auftragsart und mit zweistelligem CPV-Code; sie werden nach CPV 45/71 zugeordnet.

Aufruf: python3 tools/vergabe/build.py   -> public/data/vergabe.json
Es bleiben die letzten TAGE Veröffentlichungstage; schon enthaltene Tage werden nicht erneut geladen.
Aufgenommen werden Bekanntmachungen der Art Bauleistung (mainProcurementCategory works) und Planungsleistungen
(Dienstleistungen mit CPV 71: Architektur- und Ingenieurbüros), Feld art = bau oder planung.
Feld schwelle: eu (Rechtsgrundlage ist eine EU-Richtlinie), national (VOB/A, UVgO und andere) oder leer (im Export nicht angegeben).
"""
import time, datetime, io, json, pathlib, re, sys, urllib.error, urllib.request, zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import nrw  # noqa: E402  nationale Ausschreibungen der Plattformen in NRW

API = 'https://oeffentlichevergabe.de/api/notice-exports?pubDay={}&format={}'
NUTS = 'https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_LB_2021_4326_LEVL_3.geojson'
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'vergabe.json'
TAGE = 60
# Die Exporte nutzen wechselnde Namensraum-Kürzel (cbc:, ns3: ...), deshalb ohne festes Kürzel suchen
FRIST = re.compile(rb'<(?:\w+:)?TenderSubmissionDeadlinePeriod>\s*<(?:\w+:)?EndDate>([^<]+)</(?:\w+:)?EndDate>(?:\s*<(?:\w+:)?EndTime>([^<]+)</(?:\w+:)?EndTime>)?')
PLZ_URL = 'https://download.geonames.org/export/zip/DE.zip'
PLZ_RE = re.compile(r'\b(\d{5})\b')
RECHT = re.compile(rb'<(?:\w+:)?RegulatoryDomain>([^<]+)')
SUBTYP = re.compile(rb'<(?:\w+:)?SubTypeCode[^>]*>([^<]+)')
VERFART = re.compile(rb'<(?:\w+:)?ProcedureCode[^>]*>([^<]+)')


def schwelle_aus(x):
    m, s, v = RECHT.search(x), SUBTYP.search(x), VERFART.search(x)
    r, t, a = (m.group(1).decode().strip().lower() if m else ''), (s.group(1).decode().strip() if s else ''), (v.group(1).decode().strip().lower() if v else '')
    if r[:1] == '3' or t.isdigit():
        return 'eu'
    if r or t[:1] == 'E' or a.startswith('de-') or a in VERFAHREN_NATIONAL:
        return 'national'
    return None


VERFAHREN = {'open': 'Offenes Verfahren', 'selective': 'Nicht offenes Verfahren', 'limited': 'Verhandlungsverfahren', 'direct': 'Direktvergabe'}
# Verfahrensart nationaler Bekanntmachungen aus dem eForms-XML; nur Codes, deren Bedeutung feststeht (übrige bleiben ohne Angabe)
VERFAHREN_NATIONAL = {'de-open': 'Öffentliche Ausschreibung', 'de-restricted-wo-call': 'Beschränkte Ausschreibung ohne Teilnahmewettbewerb', 'de-restricted-w-call': 'Beschränkte Ausschreibung mit Teilnahmewettbewerb',
                      'beabsichtigte beschränkte ausschreibung': 'Beabsichtigte Beschränkte Ausschreibung'}


def verfahren_national(x):
    v = VERFART.search(x)
    return VERFAHREN_NATIONAL.get(v.group(1).decode().strip().lower()) if v else None


def hole(url, versuche=3):
    for i in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if i == versuche - 1:
                raise
        except Exception:
            if i == versuche - 1:
                raise
        time.sleep(20 * (i + 1))  # der Dienst antwortet zeitweise nicht (Zeitüberschreitung am 12.12.2026)


def kurz(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'


def tag_laden(tag, punkte, plz):
    roh = hole(API.format(tag, 'ocds.zip'))
    if not roh:
        return None
    try:
        z = zipfile.ZipFile(io.BytesIO(roh))
    except zipfile.BadZipFile:
        return None
    fristen, schwellen, national = {}, {}, {}
    xml = hole(API.format(tag, 'eforms.zip'))
    if xml:
        zx = zipfile.ZipFile(io.BytesIO(xml))
        for n in zx.namelist():
            x = zx.read(n)
            schwellen[n.rsplit('.', 1)[0]] = schwelle_aus(x)
            national[n.rsplit('.', 1)[0]] = verfahren_national(x)
            m = FRIST.findall(x)
            if m:
                d, t = min(m)
                fristen[n.rsplit('.', 1)[0]] = d.decode()[:10] + ('T' + t.decode()[:5] if t else '')
    aus, zu, vor = [], [], []
    for n in z.namelist():
        d = json.loads(z.read(n))
        for r in d.get('releases', []):
            t = r.get('tender') or {}
            art = r.get('tag') or []
            if not ({'tender', 'award', 'planning'} & set(art)):
                continue
            cpvs = [(i.get('classification') or {}).get('id') or '' for i in t.get('items', []) if (i.get('classification') or {}).get('scheme') == 'CPV']
            kat = t.get('mainProcurementCategory')
            # nationale Bekanntmachungen im Kurzformat nennen keine Auftragsart, nur die CPV-Abteilung (45 Bau, 71 Planung)
            if kat == 'works' or (kat is None and cpvs and cpvs[0].startswith('45')):
                was = 'bau'
            elif kat in ('services', None) and cpvs and cpvs[0].startswith('71'):
                was = 'planung'
            else:
                continue
            regionen = [((i.get('deliveryAddress') or {}).get('region'), (i.get('deliveryAddress') or {}).get('locality')) for i in t.get('items', [])]
            nuts = next((a for a, _ in regionen if a and a in punkte), None)
            ort = next((o for _, o in regionen if o), None)
            land = next((a[2] for a, _ in regionen if a and len(a) >= 3 and a.startswith('DE')), None)
            pz = next((c for c in [((i.get('deliveryAddress') or {}).get('postalCode') or '') for i in t.get('items', [])] + [m.group(1) for _, o in regionen if o for m in [PLZ_RE.search(o)] if m] if c in plz), None)
            if ort and pz:
                ort = re.sub(r'^\s*' + pz + r'\s*', '', ort) or ort
            cpv = next(((i.get('classification') or {}).get('id') for i in t.get('items', []) if (i.get('classification') or {}).get('scheme') == 'CPV'), None)
            kopf = {'id': r['id'], 'verfahren_id': t.get('id'), 'tag': tag, 'titel': kurz(t.get('title'), 160), 'auftraggeber': kurz((r.get('buyer') or {}).get('name') or (t.get('procuringEntity') or {}).get('name'), 90),
                    'nuts': nuts, 'ort': kurz(ort, 50) if ort else None, 'cpv': cpv, 'art': was, 'schwelle': schwellen.get(n.rsplit('.', 1)[0]), 'plz': pz, 'land': land}
            if 'planning' in art and 'tender' not in art and 'award' not in art:
                wert = (t.get('value') or {}).get('amount')
                vor.append({**kopf, 'wert_geschaetzt': wert if wert and wert > 1 else None})
            elif 'tender' in art:
                wert = (t.get('value') or {}).get('amount')
                aus.append({**kopf, 'frist': fristen.get(n.rsplit('.', 1)[0]), 'wert_geschaetzt': wert if wert and wert > 1 else None,
                            'verfahren': national.get(n.rsplit('.', 1)[0]) or VERFAHREN.get(t.get('procurementMethod')), 'lose': len(t.get('lots', [])) or None,
                            'unterlagen': next((x.get('url') for x in t.get('documents', []) if str(x.get('url', '')).startswith('http')), None)})
            else:
                firmen = [p['name'] for p in r.get('parties', []) if 'supplier' in (p.get('roles') or []) and p.get('name')]
                werte = [a['value']['amount'] for a in r.get('awards', []) if (a.get('value') or {}).get('amount') and (a['value'].get('currency') or 'EUR') == 'EUR']
                summe = sum(werte)
                zu.append({**kopf, 'auftragnehmer': [kurz(f, 80) for f in dict.fromkeys(firmen)][:4], 'wert': round(summe) if summe > 1 else None,
                           'datum': next((a.get('date', '')[:10] for a in r.get('awards', []) if a.get('date')), None)})
    return aus, zu, vor


def main():
    heute = datetime.date.today()
    punkte = {f['properties']['NUTS_ID']: [round(f['properties']['LON'], 4), round(f['properties']['LAT'], 4), f['properties']['NUTS_NAME']]
              for f in json.loads(hole(NUTS))['features'] if f['properties']['CNTR_CODE'] == 'DE'}
    plz = {}
    with zipfile.ZipFile(io.BytesIO(hole(PLZ_URL))) as zp:
        for zeile in zp.read('DE.txt').decode('utf-8').splitlines():
            f = zeile.split('\t')
            e = plz.setdefault(f[1], [0.0, 0.0, 0, f[2], f[7] or f[3]])
            e[0] += float(f[10]); e[1] += float(f[9]); e[2] += 1
    plz = {k: [round(v[0] / v[2], 4), round(v[1] / v[2], 4), v[3], v[4]] for k, v in plz.items()}
    alt = json.loads(ZIEL.read_text(encoding='utf-8')) if ZIEL.exists() and '--neu' not in sys.argv else {}
    fenster = [(heute - datetime.timedelta(days=i)).isoformat() for i in range(1, TAGE + 1)]
    da = set(alt.get('tage', [])) & set(fenster) if alt.get('fassung') == 4 else set()
    aus = [x for x in alt.get('ausschreibungen', []) if x['tag'] in da and x.get('herkunft') != 'nrw']
    zu = [x for x in alt.get('zuschlaege', []) if x['tag'] in da]
    vor = [x for x in alt.get('vorinformationen', []) if x['tag'] in da]
    for tag in fenster:
        if tag in da:
            continue
        try:
            erg = tag_laden(tag, punkte, plz)
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            print(tag, 'nicht erreichbar, beim nächsten Lauf erneut:', e, flush=True)
            continue
        if erg is None:
            continue                      # Tag (noch) nicht veröffentlicht; beim nächsten Lauf erneut versuchen
        aus += erg[0]; zu += erg[1]; vor += erg[2]; da.add(tag)
        print(tag, len(erg[0]), 'Ausschreibungen,', len(erg[1]), 'Zuschläge', flush=True)
    # je Verfahren nur die jüngste Fassung der Ausschreibung (Berichtigungen ersetzen die ältere)
    juengste = {}
    for x in sorted(aus, key=lambda x: (x['tag'], x['id'])):
        juengste[x.get('verfahren_id') or x['id']] = x
    aus = list(juengste.values())
    # Ergänzung: nationale Ausschreibungen der Plattformen in NRW (tools/vergabe/nrw.py), ohne die schon im Bekanntmachungsservice stehenden
    ort_plz = {}
    for k in sorted(plz):
        ort_plz.setdefault(plz[k][2].lower(), k)
    alt_nrw = [x for x in alt.get('ausschreibungen', []) if x.get('herkunft') == 'nrw']
    try:
        nrw_aus, nrw_je, nrw_fehler = nrw.laden(plz, ort_plz, heute.isoformat(), {x['id']: x['tag'] for x in alt_nrw})
    except Exception as e:
        print('vergabe.NRW gescheitert, die alten Einträge bleiben:', e, flush=True)
        nrw_aus, nrw_je, nrw_fehler = [], {}, [n for n, _ in nrw.PLATTFORMEN]
    nrw_aus += [x for x in alt_nrw if x.get('plattform') in nrw_fehler and (not x.get('frist') or x['frist'][:10] >= heute.isoformat())]
    schluessel = lambda x: (re.sub(r'\W', '', (x.get('titel') or '').lower())[:50], x.get('plz'))
    im_bund = {schluessel(x) for x in aus}
    nrw_neu = [x for x in nrw_aus if schluessel(x) not in im_bund]
    print('vergabe.NRW:', len(nrw_aus), 'Einträge,', len(nrw_aus) - len(nrw_neu), 'schon im Bekanntmachungsservice', flush=True)
    aus = sorted(aus + nrw_neu, key=lambda x: (x['tag'], x['id']), reverse=True)
    zu = sorted({x['id']: x for x in zu}.values(), key=lambda x: (x['tag'], x['id']), reverse=True)
    vor = sorted({x['id']: x for x in vor}.values(), key=lambda x: (x['tag'], x['id']), reverse=True)
    # leere Felder weglassen, die Datei wird bei jeder Anfrage gelesen
    aus, zu, vor = ([{k: v for k, v in x.items() if v not in (None, [], '') or k in ('nuts', 'frist', 'schwelle')} for x in l] for l in (aus, zu, vor))
    benutzt = {x['nuts'] for x in aus + zu + vor if x['nuts']}
    out = {
        'quelle': 'Bekanntmachungsservice des Bundes (Datenservice Öffentlicher Einkauf), oeffentlichevergabe.de',
        'quelle_url': 'https://oeffentlichevergabe.de', 'lizenz': 'CC0', 'lizenz_url': 'https://opendefinition.org/licenses/cc-zero/',
        'stand': 'Veröffentlichungen vom ' + '.'.join(reversed(min(da).split('-'))) + ' bis ' + '.'.join(reversed(max(da).split('-'))) if da else None,
        'abruf': heute.isoformat(), 'fassung': 4,
        'hinweis': 'Nur Bekanntmachungen über Bauleistungen und Planungsleistungen (Architektur- und Ingenieurbüros), die öffentliche Auftraggeber an den Bekanntmachungsservice gemeldet haben; EU-weite Verfahren '
                   'vollständig, nationale Verfahren unterhalb der Schwellenwerte nur, soweit die Vergabeplattform des Auftraggebers dorthin meldet; '
                   'für Nordrhein-Westfalen ergänzt um die offenen Daten der Vergabeplattformen des Landes (vergabe.NRW). Die Lage ist der Ort oder Kreis des Erfüllungsorts, nicht die Baustelle. '
                   'Maßgeblich sind allein die Bekanntmachung und die Vergabeunterlagen beim Auftraggeber; Fristen dort prüfen.',
        'lage': 'Mittelpunkt des Postleitzahlgebiets des Erfüllungsorts (GeoNames, CC BY 4.0), sonst Punkt der Kreis-Beschriftung (NUTS 3, Eurostat/GISCO, © EuroGeographics)',
        'orte': {k: plz[k] for k in sorted({x['plz'] for x in aus + zu + vor if x.get('plz')})},
        'tage': sorted(da), 'kreise': {k: v for k, v in punkte.items() if k in benutzt},
        'ausschreibungen': aus, 'zuschlaege': zu, 'vorinformationen': vor,
        'quellen_zusatz': [{**nrw.QUELLE, 'eintraege': len(nrw_neu), 'je_plattform': nrw_je, 'nicht_erreicht': nrw_fehler,
                            'hinweis': 'Ohne Veröffentlichungsdatum in den Daten; veroeffentlicht ist der Tag, an dem die Bekanntmachung hier zum ersten Mal stand. Nennt die Bekanntmachung keine Postleitzahl des Erfüllungsorts, gilt die des Auftraggebers am selben Ort oder die erste Postleitzahl des Orts.'}],
    }
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(aus), 'Ausschreibungen,', len(zu), 'Zuschläge,', len(vor), 'Vorinformationen,', len(da), 'Tage,', ZIEL.stat().st_size // 1024, 'KB;',
          sum(1 for x in aus if x['frist']), 'mit Frist,', sum(1 for x in aus if not x['nuts'] and not x.get('plz')), 'ohne Lage,', sum(1 for x in aus if x.get('plz')), 'mit Postleitzahl,', sum(1 for x in aus if x['schwelle'] == 'national'), 'national')


if __name__ == '__main__':
    main()
