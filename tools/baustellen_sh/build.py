#!/usr/bin/env python3
"""Baustellen an Straßen in Schleswig-Holstein als eine JSON-Datei für /api/live/baustellen.

Quelle: Land Schleswig-Holstein, Landesbetrieb Straßenbau und Verkehr (LBV.SH), Datensatz „Baustellen Schleswig-Holstein“,
CC BY 4.0 (Open-Data-Portal des Landes). Der WFS liefert je Baustelle mehrere Punkte entlang der Strecke und braucht für
den ganzen Bestand mehrere Sekunden; deshalb dieser Abzug statt einer Abfrage bei jedem Aufruf. Der Dienst führt auch
Ebenen anderer Länder, deren Lizenz nicht belegt ist; gelesen wird nur die Ebene Baustellenpunkte_SH.

Aufruf: python3 tools/baustellen_sh/build.py [Datei.json]   -> public/data/baustellen_sh.json   (nur Standardbibliothek)
"""
import collections, datetime, json, pathlib, re, sys, urllib.request

URL = ('https://dienste.gdi-sh.de/WFS_SH_Baustelleninformationen?Service=WFS&Version=2.0.0&Request=GetFeature&srsName=EPSG:4326'
       '&outputFormat=GEOJSON&typeNames=Baustelleninformationen:Baustellenpunkte_SH')
ZIEL = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data' / 'baustellen_sh.json'


def kurz(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return (s[:n - 1] + '…' if len(s) > n else s) or None


def dauer(s):
    """Beginn und Ende als ISO-Datum; bei Tagesbaustellen ohne Jahr (None, None), der Wortlaut steht dann im Text."""
    m = re.match(r'(\d{4}-\d\d-\d\d) [\d:]+ bis (\d{4}-\d\d-\d\d)', s or '')
    if m:
        return m.group(1), m.group(2)
    m = re.match(r'(\d\d)\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d)\b', s or '')
    if m:
        return '20%s-%s-%s' % (m.group(3), m.group(2), m.group(1)), '20%s-%s-%s' % (m.group(6), m.group(5), m.group(4))
    return None, None


def zahl(v):
    return ('%g' % v).replace('.', ',') if isinstance(v, (int, float)) and v > 0 else None


def main():
    roh = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'opendata-build'}), timeout=300).read()
    d = json.loads(roh.decode('utf-8'))
    gruppen = collections.OrderedDict()
    for f in d['features']:
        p, g = f['properties'], f['geometry']
        if not g or g['type'] != 'Point':
            continue
        c = g['coordinates']
        assert 7.8 < c[0] < 11.4 and 53.3 < c[1] < 55.1, c  # muss in Schleswig-Holstein liegen
        gruppen.setdefault((p.get('Straßenname'), p.get('Dauer_der_Bauphase'), p.get('Art_der_Maßnahme'), p.get('VERKEHRSEINSCHRÄNKUNG')), []).append((p, c))
    aus, heute, stand = [], datetime.date.today().isoformat(), ''
    for (strasse, zeit, art, sperre), liste in gruppen.items():
        p = liste[0][0]
        stand = max(stand, max((x[0].get('Letztes_Aktualisierungsdatum') or '')[:10] for x in liste))
        von, bis = dauer(zeit)
        if bis and bis < heute:
            continue
        c = liste[len(liste) // 2][1]
        teile = [art, p.get('Typ_der_Bauphase'),
                 'Länge %s m' % zahl(p.get('LÄNGE_IN_M')) if zahl(p.get('LÄNGE_IN_M')) else None,
                 'Restbreite %s m' % zahl(p.get('Verbleibende_Restbreite_in_m')) if zahl(p.get('Verbleibende_Restbreite_in_m')) else None,
                 'Höhe höchstens %s m' % zahl(p.get('HÖHENBESCHRÄNKUNG_IN_M')) if zahl(p.get('HÖHENBESCHRÄNKUNG_IN_M')) else None,
                 'Gewicht höchstens %s t' % zahl(p.get('GEWICHTSBESCHRÄNKUNG_IN_T')) if zahl(p.get('GEWICHTSBESCHRÄNKUNG_IN_T')) else None,
                 p.get('HINWEISE_ZUR_VERKEHRSFÜHRUNG'), 'Umleitung: ' + p['Umleitungsempfehlung'] if p.get('Umleitungsempfehlung') else None,
                 'Zeit laut Meldung: ' + zeit if zeit and not von else None]
        aus.append({'titel': kurz(strasse, 160), 'art': 'Baustelle', 'sperrung': kurz(sperre, 80), 'von': von, 'bis': bis,
                    'text': kurz('. '.join(x.strip().rstrip('.') for x in teile if x and x.strip()), 600), 'traeger': None,
                    'punkt': [round(c[0], 5), round(c[1], 5)], 'linie': None})
    assert len(aus) > 50, len(aus)
    meta = {'stand': stand, 'abruf': heute, 'quelle': 'Land Schleswig-Holstein, Landesbetrieb Straßenbau und Verkehr (Baustellen Schleswig-Holstein)', 'lizenz': 'CC BY 4.0', 'url': URL, 'in_quelle': len(gruppen)}
    ZIEL.write_text(json.dumps({'meta': meta, 'baustellen': aus}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(aus), 'Baustellen aus', len(d['features']), 'Punkten, Stand', stand, '·', ZIEL.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
