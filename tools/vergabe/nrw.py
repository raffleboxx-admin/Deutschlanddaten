"""Nationale Ausschreibungen der Vergabeplattformen in Nordrhein-Westfalen (vergabe.NRW), als Ergänzung zum Bekanntmachungsservice.

Quelle: Ministerium der Finanzen des Landes NRW, Datensatz „Ausschreibungen Vergabemarktplatz NRW“ auf GovData
(https://www.govdata.de/ckan/api/3/action/package_show?id=ausschreibungen-vergabemarktplatz-nrw94044), täglich,
Lizenz je Ressource: Datenlizenz Deutschland – Zero – Version 2.0. Je Plattform ein ZIP mit einer XML-Datei je Bekanntmachung.

Übernommen werden nur Bekanntmachungen im nationalen Format NOTICE_NAT nach VOB, UVgO oder sonstiger Grundlage (nicht VgV:
EU-weite Verfahren stehen schon im Bekanntmachungsservice), Bauleistungen und Planungsleistungen (CPV 71), mit noch offener
Angebotsfrist oder als Vorabinformation (Ex ante). Zuschläge (Ex post) nennen kein Datum und bleiben deshalb weg.
Kontaktangaben (Telefon, E-Mail, Ansprechperson) werden nicht gelesen. Die Dateien nennen kein Veröffentlichungsdatum;
tag ist der Tag, an dem die Bekanntmachung zum ersten Mal in einem Paket stand.
"""
import io, re, time, urllib.request, zipfile
import xml.etree.ElementTree as ET

PLATTFORMEN = [
    ('vergabe.NRW', 'https://www.evergabe.nrw.de/VMPSatellite/opendata?id=0bb4c8bc-514f-49bf-a490-d93103c377f0'),
    ('Vergabeplattform Metropole Ruhr', 'https://www.vergabe.metropoleruhr.de/VMPSatellite/opendata?id=4985b1a5-d2e8-4611-a4c6-20694a130bb3'),
    ('Vergabemarktplatz Rheinland', 'https://www.vmp-rheinland.de/VMPSatellite/opendata?id=35eb26cf-9d6c-4780-903a-89059f382b03'),
    ('Vergabeplattform des BLB NRW', 'https://evergabe.blb.nrw.de/Vergabe/opendata?id=f33b7b4a-082d-4bbb-b176-d8b4ebf75a51'),
    ('Vergabemarktplatz Westfalen', 'https://www.vergabe-westfalen.de/VMPSatellite/opendata?id=d5a5e23b-5059-4a2d-9c2f-409de53790f6'),
    ('Vergabeplattform Wirtschaftsregion Aachen', 'https://www.vergaben-wirtschaftsregion-aachen.de/VMPSatellite/opendata?id=1ec5f6d2-e483-4de9-9d24-6517b091abb1'),
]
QUELLE = {'name': 'Vergabeplattformen in Nordrhein-Westfalen (vergabe.NRW), Ministerium der Finanzen NRW', 'url': 'https://www.govdata.de/ckan/api/3/action/package_show?id=ausschreibungen-vergabemarktplatz-nrw94044',
          'lizenz': 'dl-de/zero-2-0', 'lizenz_url': 'https://www.govdata.de/dl-de/zero-2-0', 'gilt_fuer': 'nationale Ausschreibungen und Vorabinformationen in Nordrhein-Westfalen'}
REGELN = {'VOB', 'UVGO', 'OTHER'}
AUSSCHREIBUNG = {'Öffentliche Ausschreibung', 'Verhandlungsvergabe mit öffentlichem Teilnahmewettbewerb', 'Teilnahmewettbewerb', 'Beschränkte Ausschreibung mit Teilnahmewettbewerb'}
EX_ANTE = {'Ex ante Veröffentlichung', 'Ex ante Veröffentlichung (Binnenmarktrelevanz)'}
BEABSICHTIGT = 'Beabsichtigte Beschränkte Ausschreibung'   # gleiche Bezeichnung wie in tools/vergabe/build.py und lib/vergabe.js


def hole(url, versuche=3):
    for i in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
                return r.read()
        except Exception:
            if i == versuche - 1:
                raise
            time.sleep(15 * (i + 1))


def text(e, pfad):
    x = e.find(pfad)
    return re.sub(r'\s+', ' ', ''.join(x.itertext())).strip() if x is not None else ''


def datum(e, pfad):
    x = e.find(pfad)
    if x is None or not text(x, 'YEAR'):
        return None
    d = '%04d-%02d-%02d' % (int(text(x, 'YEAR')), int(text(x, 'MONTH')), int(text(x, 'DAY')))
    return d + ('T%02d:%02d' % (int(text(x, 'HOUR')), int(text(x, 'MIN') or 0)) if text(x, 'HOUR') else '')


def bekanntmachung(roh, plattform, plz, ort_plz, heute):
    if b'<!DOCTYPE' in roh[:500] or b'<!ENTITY' in roh:
        return None
    try:
        w = ET.fromstring(roh)
    except ET.ParseError:
        return None
    if w.tag != 'NOTICE_NAT':
        return None
    regel, art_text, label = text(w, 'PROCEDURE/CONTRACTING_RULE'), text(w, 'PROCEDURE/TYPE_OF_TENDER'), text(w, 'PROCEDURE/PROCEDURE_TYPE_LABEL')
    cpv = text(w, 'OBJECT_CONTRACT/CPV_CODES/CPV_CODE')[:10] or None
    if regel not in REGELN:
        return None
    art = 'bau' if art_text == 'WORKS' else 'planung' if art_text == 'SERVICES' and (cpv or '').startswith('71') else None
    if not art or not (label in AUSSCHREIBUNG or label in EX_ANTE):
        return None
    frist = datum(w, 'PROCEDURE/RECEIPT_TENDER')
    if label in AUSSCHREIBUNG and (not frist or frist[:10] < heute):
        return None
    pid = text(w, 'PROCEDURE/PUBLICATION_ID')
    ort, pz = text(w, 'OBJECT_CONTRACT/PLACE_OF_FULLFILMENT/MAINPLACE/TOWN'), text(w, 'OBJECT_CONTRACT/PLACE_OF_FULLFILMENT/MAINPLACE/POSTAL_CODE')
    sitz, sitz_pz = text(w, 'CONTRACTING_BODY/ADDRESS_CONTRACTING_BODY/TOWN'), text(w, 'CONTRACTING_BODY/ADDRESS_CONTRACTING_BODY/POSTAL_CODE')
    if pz not in plz:
        pz = sitz_pz if (not ort or ort == sitz) and sitz_pz in plz else ort_plz.get((ort or '').lower())
    link = text(w, 'CONTRACTING_BODY/ADDRESS_TENDERS_REQUEST/URL_PARTICIPATION') or text(w, 'CONTRACTING_BODY/ADDRESS_DOCUMENTS/DOCUMENT_URL')
    kurz = lambda s, n: s if len(s) <= n else s[:n - 1].rstrip() + '…'
    return {'id': 'nrw-' + pid, 'verfahren_id': 'nrw-' + pid, 'titel': kurz(text(w, 'OBJECT_CONTRACT/TITLE'), 160),
            'auftraggeber': kurz(text(w, 'CONTRACTING_BODY/ADDRESS_CONTRACTING_BODY/OFFICIALNAME'), 90), 'nuts': None, 'ort': kurz(ort or sitz, 50) or None,
            'cpv': cpv, 'art': art, 'schwelle': 'national', 'plz': pz or None, 'land': 'A', 'frist': frist if label in AUSSCHREIBUNG else None,
            'verfahren': BEABSICHTIGT if label in EX_ANTE and regel == 'VOB' else label, 'vergaberegel': {'VOB': 'VOB/A', 'UVGO': 'UVgO'}.get(regel),
            'unterlagen': link if link.startswith('https://') else None, 'link': link if link.startswith('https://') else None, 'herkunft': 'nrw', 'plattform': plattform}


def laden(plz, ort_plz, heute, gesehen):
    """Offene nationale Ausschreibungen aller sechs Plattformen. gesehen: id -> Tag des ersten Auftretens aus dem letzten Lauf."""
    aus, je_plattform, fehler = {}, {}, []
    for name, url in PLATTFORMEN:
        try:
            z = zipfile.ZipFile(io.BytesIO(hole(url)))
        except Exception as e:
            fehler.append(name); print('vergabe.NRW:', name, 'nicht erreichbar:', e, flush=True); continue
        n = 0
        for f in z.namelist():
            x = bekanntmachung(z.read(f), name, plz, ort_plz, heute)
            if x and x['id'] not in aus:
                x['tag'] = gesehen.get(x['id'], heute); aus[x['id']] = x; n += 1
        je_plattform[name] = n
        print('vergabe.NRW:', name, n, 'offene nationale Bau- und Planungsbekanntmachungen', flush=True)
    return list(aus.values()), je_plattform, fehler
