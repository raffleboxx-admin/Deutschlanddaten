#!/usr/bin/env python3
"""Pkw-Fahrzeiten je Gemeinde aus dem Deutschlandatlas des Bundes -> public/data/fahrzeiten/ (meta.json und je Kreis eine Datei, gebündelt)

Quelle: Deutschlandatlas (Statistisches Bundesamt und Bundesministerien), Downloaddateien Stand 2026 (HA26). Bedingung laut
Impressum der Beschreibungsdatei: „Vervielfältigung und Verbreitung, auch auszugsweise, mit Quellenangabe gestattet.“
Recherche: docs/recherche/neue-daten-2026-12.md.

Die Werte gelten für die ganze Gemeinde (Mittel über ihre Wohnorte), nicht für die einzelne Adresse. Kreis- und Bundeswerte gibt der
Atlas für die Fahrzeiten nicht heraus; die Datei rechnet sie selbst, gewichtet mit den Einwohnern der Gemeinden (public/data/gemeinden).
Die Dateien haben verschiedene Gebietsstände (31.12.2018 bis 31.12.2025); Gemeinden, die es im jeweiligen Stand noch nicht gab, haben dort keinen Wert.

Aufruf: python3 tools/fahrzeiten/build.py [ordner mit den heruntergeladenen Dateien]
"""
import datetime, io, json, pathlib, re, sys, urllib.request, zipfile

WURZEL = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(WURZEL / 'tools'))
from gemeinsam.buendel import lesen, buendeln  # noqa: E402

BASIS = 'https://deutschlandatlas.bund.de/fileadmin/Downloaddateien/HA26/'
BESCHREIBUNG = 'Deutschlandatlas-Daten_HA26.xlsx'
# Kennung, Kürzel im Atlas, Datei (Gebietsstand), kurzer Name, Bezugsjahr laut Beschreibung
WERTE = [
    ('hausarzt', 'p_harzt', 'GEM1221', 'Hausarztpraxis', '2021'),
    ('apotheke', 'p_apo', 'GEM1224', 'Apotheke', '2024'),
    ('notaufnahme', 'p_notfall', 'GEM1222', 'Notaufnahme (zentrale Notaufnahme oder Notfallambulanz)', '2024'),
    ('supermarkt', 'p_markt', 'GEM1222', 'Supermarkt oder Discounter', '2021'),
    ('grundschule', 'p_grunds', 'GEM1222', 'Grundschule', '2021 bis 2024'),
    ('sekundarstufe_1', 'p_sek_1', 'GEM1222', 'Schule der Sekundarstufe I', '2021 bis 2024'),
    ('sekundarstufe_2', 'p_sek_2', 'GEM1222', 'Schule der Sekundarstufe II', '2021 bis 2024'),
    ('hallenbad', 'p_hbad', 'GEM1222', 'Hallenbad', '2024'),
    ('freibad', 'p_freibad', 'GEM1222', 'Natur- oder Freibad', '2024'),
    ('ladesaeule', 'p_nelade', 'GEM1225', 'öffentliche Normalladestation für E-Autos', '2026'),
    ('schnellladesaeule', 'p_selade', 'GEM1225', 'öffentliche Schnellladestation für E-Autos', '2026'),
    ('polizei', 'p_poli', 'GEM1225', 'Polizeidienststelle (Fahrzeit von dort zum Ort)', '2026'),
    ('luftrettung', 'luftrtng', 'GEM1218', 'Luftrettung am Tag (Anflugzeit zum Ort)', '2016'),
]
STAND = {'GEM1225': '31.12.2025', 'GEM1224': '31.12.2024', 'GEM1222': '31.12.2022', 'GEM1221': '31.12.2021', 'GEM1218': '31.12.2018'}


def holen(name, ordner):
    p = ordner / name if ordner else None
    if p and p.exists():
        return p.read_bytes()
    with urllib.request.urlopen(urllib.request.Request(BASIS + name, headers={'User-Agent': 'opendata-client'}), timeout=180) as r:
        b = r.read()
    if ordner:
        p.write_bytes(b)
    return b


def zahl(t):
    t = (t or '').strip().replace('.', '').replace(',', '.')
    try:
        v = float(t)
    except ValueError:
        return None
    return None if v < 0 else v  # -9999: kein Wert (Gemeinde ohne Wohnbevölkerung im Raster oder nicht berechnet)


def tabelle(b):
    """CSV des Atlas (Semikolon, Dezimalkomma, Latin-1) -> {ags8: {kürzel: wert}}"""
    zeilen = b.decode('latin-1').splitlines()
    kopf = [k.strip() for k in zeilen[0].split(';')]
    aus = {}
    for z in zeilen[1:]:
        f = z.split(';')
        if not f or not re.fullmatch(r'\d{6,8}', f[0].strip()):
            continue
        aus[f[0].strip().zfill(8)] = {kopf[i]: zahl(f[i]) for i in range(2, min(len(kopf), len(f)))}
    return aus


def beschreibungen(b):
    """Langtexte der Kürzel aus der Beschreibungsdatei; prüft, dass Bezugsjahr und Bedingung noch stimmen."""
    z = zipfile.ZipFile(io.BytesIO(b))
    s = re.findall(r'<t[^>]*>([^<]*)</t>', z.read('xl/sharedStrings.xml').decode('utf-8'))
    s = [x.replace('&amp;', '&') for x in s]
    bedingung = next((x for x in s if 'mit Quellenangabe gestattet' in x), None)
    assert bedingung, 'Nutzungsbedingung in der Beschreibungsdatei nicht gefunden: Lizenz neu prüfen'
    lang = {}
    for i, x in enumerate(s):
        m = re.match(r'Indikatorkürzel:\s*(\S+)\s+(.*)', x.replace('-\r\n', '').replace('-\n', ''), re.S)
        if m:
            t = m.group(2) + ('' if re.search(r'in (Minuten|%|km)', m.group(2)) else ' ' + (s[i + 1] if i + 1 < len(s) else ''))
            lang[m.group(1)] = re.sub(r'\s+', ' ', t.replace('-\r\n', '').replace('-\n', '')).strip()
    return bedingung, lang


def einwohner():
    """Einwohner je Gemeinde aus den Gemeindedaten der Seite (für die gewichteten Mittel)."""
    ew = {}
    for p in sorted((WURZEL / 'public/data/gemeinden').glob('pack-*.bin')):
        for name, b in lesen(p).items():
            for g in json.loads(b)['gemeinden']:
                if g['werte'].get('einwohner'):
                    ew[g['ags']] = g['werte']['einwohner']
    return ew


def mittel(paare):
    s = sum(w for _, w in paare)
    return round(sum(v * w for v, w in paare) / s, 1) if s else None


def main():
    ordner = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    bedingung, lang = beschreibungen(holen(BESCHREIBUNG, ordner))
    dateien = {d: tabelle(holen('Deutschlandatlas_%s_HA26.csv' % d, ordner)) for d in sorted({w[2] for w in WERTE})}
    ew = einwohner()
    gem = {}
    for i, (_, k, d, _, _) in enumerate(WERTE):
        for ags, z in dateien[d].items():
            v = z.get(k)
            if v is not None:
                gem.setdefault(ags, [None] * len(WERTE))[i] = v
    kreise = {}
    for ags, v in gem.items():
        kreise.setdefault(ags[:5], {})[ags] = v
    ziel = WURZEL / 'public/data/fahrzeiten'
    ziel.mkdir(parents=True, exist_ok=True)
    for p in ziel.glob('pack-*.bin'):
        p.unlink()
    bund = []
    for kr, gs in sorted(kreise.items()):
        km = [mittel([(v[i], ew[a]) for a, v in gs.items() if v[i] is not None and a in ew]) for i in range(len(WERTE))]
        (ziel / ('%s.json' % kr)).write_text(json.dumps({'kreis': km, 'gemeinden': gs}, separators=(',', ':')))
        bund += [(a, v) for a, v in gs.items() if a in ew]
    de = [mittel([(v[i], ew[a]) for a, v in bund if v[i] is not None]) for i in range(len(WERTE))]
    meta = {
        'quelle': 'Deutschlandatlas (Statistisches Bundesamt, Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen und weitere Bundesministerien), Downloaddateien Stand 2026',
        'quelle_url': 'https://deutschlandatlas.bund.de/service/daten-herunterladen/aktuelle-downloaddaten/aktuelle-downloaddateien',
        'lizenz': bedingung,
        'abruf': datetime.date.today().isoformat(),
        'hinweis': 'Pkw-Fahrzeiten im Mittel für die ganze Gemeinde, nicht für die einzelne Adresse. Kreis- und Deutschlandwerte sind eigene Berechnungen dieser Seite, gewichtet mit den Einwohnern der Gemeinden (Stand 31.12.2025); der Atlas selbst nennt sie nicht. Gebietsstand je Kennzahl im Feld gebietsstand; Gemeinden, die es damals noch nicht gab, haben dort keinen Wert.',
        'werte': [{'id': w[0], 'kuerzel': w[1], 'ziel': w[3], 'jahr': w[4], 'gebietsstand': STAND[w[2]], 'beschreibung': lang.get(w[1])} for w in WERTE],
        'deutschland': de,
        'gemeinden': len(gem),
    }
    for w in meta['werte']:
        assert w['beschreibung'] and w['jahr'].split(' ')[0] in w['beschreibung'], ('Beschreibung oder Bezugsjahr geändert', w)
    (ziel / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(len(gem), 'Gemeinden,', len(kreise), 'Kreise; Deutschland:', dict(zip([w[0] for w in WERTE], de)))
    buendeln(['/data/fahrzeiten/'])


if __name__ == '__main__':
    main()
