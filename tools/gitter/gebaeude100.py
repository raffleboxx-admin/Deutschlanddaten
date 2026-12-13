#!/usr/bin/env python3
"""Zensus 2022: Gebäude mit Wohnraum im 100-m-Gitter nach Heizungsart, Energieträger, Baujahr und Gebäudetyp.

Aufruf:  python3 tools/gitter/gebaeude100.py [Arbeitsverzeichnis]
Lädt die vier ZIP-Dateien von destatis.de (falls sie im Arbeitsverzeichnis fehlen) und schreibt
  public/data/gebaeude100/meta.json         Spalten (Tabelle, Merkmal, Name), Quelle, Lizenz
  public/data/gebaeude100/b/<bx>_<by>.bin   Blöcke von 100 x 100 Zellen (10 km) wie public/data/gitter100, gzip-gepackt:
      je Zelle mit Gebäuden, nach Zellnummer aufsteigend: uint16 Zellnummer im Block (Zeile * 100 + Spalte), uint8 Anzahl der
      Einträge, dann je Eintrag uint8 Spalte und uint8 Wert (Wert 255: es folgt uint16 mit dem Wert). Nur Werte ungleich null.
Werte sind Anzahlen von Gebäuden mit Wohnraum; „–“ heißt laut Datensatzbeschreibung genau null oder auf null geändert
(Geheimhaltung nach der Cell-Key-Methode, kleine Zahlen sind leicht verändert). Lizenz dl-de/by-2-0.
"""
import collections, csv, gzip, io, json, os, pathlib, shutil, struct, sys, urllib.request, zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import BASIS  # dieselbe Herkunft wie das 1-km-Gitter
from build100 import B, Z  # Blockgröße und Zellgröße wie im 100-m-Gitter

X0, Y0 = 4031000, 2689000  # Ursprung wie gitter100 (EPSG:3035)
TABELLEN = [  # id, ZIP, Name, Spalten (Kopfzeile -> Name)
    ('heizungsart', 'Gebaeude_mit_Wohnraum_nach_ueberwiegender_Heizungsart', 'Überwiegende Heizungsart', [
        ('Insgesamt_Heizungsart', 'Gebäude insgesamt'), ('Fernheizung', 'Fernheizung'), ('Etagenheizung', 'Etagenheizung'), ('Blockheizung', 'Blockheizung'),
        ('Zentralheizung', 'Zentralheizung'), ('Einzel_Mehrraumoefen', 'Einzel- oder Mehrraumöfen'), ('keine_Heizung', 'keine Heizung')]),
    ('energietraeger', 'Gebaeude_mit_Wohnraum_nach_Energietraeger_der_Heizung', 'Energieträger der Heizung', [
        ('Insgesamt_Energietraeger', 'Gebäude insgesamt'), ('Gas', 'Gas'), ('Heizoel', 'Heizöl'), ('Holz_Holzpellets', 'Holz, Holzpellets'), ('Biomasse_Biogas', 'Biomasse (ohne Holz), Biogas'),
        ('Solar_Geothermie_Waermepumpen', 'Solar-/Geothermie, Wärmepumpen'), ('Strom', 'Strom (ohne Wärmepumpen)'), ('Kohle', 'Kohle'), ('Fernwaerme', 'Fernwärme'), ('kein_Energietraeger', 'kein Energieträger')]),
    ('baujahr', 'Gebaeude_nach_Baujahr_in_Mikrozensus_Klassen', 'Baujahr', [
        ('Insgesamt_Gebaeude', 'Gebäude insgesamt'), ('Vor1919', 'vor 1919'), ('a1919bis1948', '1919 bis 1948'), ('a1949bis1978', '1949 bis 1978'), ('a1979bis1990', '1979 bis 1990'),
        ('a1991bis2000', '1991 bis 2000'), ('a2001bis2010', '2001 bis 2010'), ('a2011bis2019', '2011 bis 2019'), ('a2020undspaeter', '2020 und später')]),
    ('gebaeudetyp', 'Gebaeude_mit_Wohnraum_nach_Gebaeudetyp_Groesse', 'Gebäudetyp', [
        ('Insgesamt_Gebaeude', 'Gebäude insgesamt'), ('FreiEFH', 'freistehendes Einfamilienhaus'), ('EFH_DHH', 'Einfamilienhaus als Doppelhaushälfte'), ('EFH_Reihenhaus', 'Einfamilienhaus als Reihenhaus'),
        ('Freist_ZFH', 'freistehendes Zweifamilienhaus'), ('ZFH_DHH', 'Zweifamilienhaus als Doppelhaushälfte'), ('ZFH_Reihenhaus', 'Zweifamilienhaus als Reihenhaus'),
        ('MFH_3bis6Wohnungen', 'Mehrfamilienhaus, 3 bis 6 Wohnungen'), ('MFH_7bis12Wohnungen', 'Mehrfamilienhaus, 7 bis 12 Wohnungen'), ('MFH_13undmehrWohnungen', 'Mehrfamilienhaus, 13 und mehr Wohnungen'), ('AndererGebaeudetyp', 'anderer Gebäudetyp')]),
]


def main():
    work = sys.argv[1] if len(sys.argv) > 1 else 'tools/gitter/quelle'
    out = 'public/data/gebaeude100'
    os.makedirs(work, exist_ok=True)
    bloecke = collections.defaultdict(lambda: collections.defaultdict(list))  # (bx, by) -> Zellnummer -> [(Spalte, Wert)]
    spalten, basis = [], 0
    for tid, zname, tname, cols in TABELLEN:
        zp = os.path.join(work, zname + '.zip')
        if not os.path.exists(zp):
            print('lade', zname, flush=True); urllib.request.urlretrieve(BASIS + zname + '.zip', zp)
        z = zipfile.ZipFile(zp); member = next(n for n in z.namelist() if '100m' in n and n.endswith('.csv'))
        r = csv.reader(io.TextIOWrapper(z.open(member), 'utf-8-sig'), delimiter=';')
        kopf = next(r); idx = [kopf.index(c) for c, _ in cols]
        n = 0
        for row in r:
            cx, cy = (int(row[1]) - 50 - X0) // Z, (int(row[2]) - 50 - Y0) // Z
            assert cx >= 0 and cy >= 0, row
            zelle = bloecke[(cx // B, cy // B)][(cy % B) * B + cx % B]
            for j, i in enumerate(idx):
                raw = row[i].strip()
                if raw in ('–', '-', '0', ''): continue
                zelle.append((basis + j, int(raw)))
            n += 1
        for j, (c, name) in enumerate(cols):
            spalten.append({'nr': basis + j, 'tabelle': tid, 'merkmal': c, 'name': name, 'insgesamt': j == 0})
        print(tid, n, 'Zellen', flush=True)
        basis += len(cols)
    assert basis < 255
    if os.path.exists(out): shutil.rmtree(out)
    os.makedirs(out + '/b')
    zellen = groesse = 0
    for (bx, by), zs in bloecke.items():
        teile = []
        for nr in sorted(zs):
            e = sorted(zs[nr]); teile.append(struct.pack('<HB', nr, len(e)))
            for s, v in e:
                teile.append(struct.pack('<BB', s, v) if v < 255 else struct.pack('<BBH', s, 255, v))
        blob = gzip.compress(b''.join(teile), compresslevel=9, mtime=0)
        open(f'{out}/b/{bx}_{by}.bin', 'wb').write(blob); zellen += len(zs); groesse += len(blob)
    json.dump({
        'quelle': 'Statistische Ämter des Bundes und der Länder, Zensus 2022, Gitterdaten 100 m: Gebäude mit Wohnraum nach überwiegender Heizungsart, Energieträger der Heizung, Baujahr (Mikrozensus-Klassen) und Gebäudetyp',
        'stand': 'Stichtag 15. Mai 2022 (veröffentlicht 2024, Fassung vom 08.07.2025)', 'lizenz': 'Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0)', 'herkunft': BASIS,
        'hinweis': 'Anzahl der Gebäude mit Wohnraum je Gitterzelle von 100 m Seitenlänge (ETRS89-LAEA, EPSG:3035). Zur Geheimhaltung sind die Zahlen nach der Cell-Key-Methode leicht verändert; deshalb weichen Summen ab, und „0“ kann auch „auf null geändert“ heißen. Zellen ohne Gebäude mit Wohnraum fehlen. Energieträger und Heizungsart: der, mit dem der größte Teil der Wohnfläche beheizt wird. Sagt nichts über ein einzelnes Gebäude. Die Anteile beziehen sich auf die Summe der genannten Merkmale, damit sie zusammen 100 % ergeben; „gebaeude“ ist die veröffentlichte Gesamtzahl.',
        'raster': {'x0': X0, 'y0': Y0, 'zelle_m': Z, 'block': B}, 'tabellen': [{'id': t, 'name': n} for t, _, n, _ in TABELLEN], 'spalten': spalten,
        'bloecke': len(bloecke), 'zellen': zellen, 'format': 'gzip; je Zelle uint16 Zellnummer, uint8 Anzahl, je Eintrag uint8 Spalte und uint8 Wert (255: dann uint16)',
    }, open(out + '/meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(bloecke), 'Blöcke,', zellen, 'Zellen,', groesse, 'Bytes')


if __name__ == '__main__':
    main()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    from gemeinsam.buendel import buendeln  # viele kleine Blöcke zu Paketen, siehe lib/dateien.js
    buendeln()
