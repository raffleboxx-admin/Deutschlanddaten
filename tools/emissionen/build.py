#!/usr/bin/env python3
"""Industriebetriebe mit gemeldeten Schadstofffreisetzungen aus dem deutschen PRTR (thru.de, Umweltbundesamt).

Liest den CSV-Export „E-PRTR_Deutschland_Freisetzung_…“ aus CSV_PRTR-Exprot_2007-…zip von https://thru.de/downloads/
und behält je Betrieb die Freisetzungen in Luft, Wasser und Boden des jüngsten Berichtsjahres, unverändert
(Nutzungsbedingungen thru.de: Nutzung erlaubt mit Hinweis auf thru.de als Quelle, Inhalte nicht verändern).
Abfall und Abwasser bleiben weg.

Aufruf: python3 tools/emissionen/build.py pfad/zu/CSV_PRTR-Exprot_….zip
Ergebnis: public/data/emissionen.json
"""
import csv, datetime, io, json, os, re, sys, zipfile

ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'emissionen.json')


def zahl(s):
  s = (s or '').strip().replace(',', '.')
  try:
    v = float(s)
  except ValueError:
    return None
  return int(v) if v == int(v) else v


def main():
  pfad = sys.argv[1]
  z = zipfile.ZipFile(pfad)
  name = next(n for n in z.namelist() if re.search(r'Freisetzung.*\.csv$', n))
  stand = re.search(r'(\d{4}-\d{2}-\d{2})\.csv$', name).group(1)
  zeilen = list(csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig'), delimiter=';'))
  jahr = max(int(r['Berichtsjahr']) for r in zeilen)
  betriebe = {}
  for r in zeilen:
    if int(r['Berichtsjahr']) != jahr:
      continue
    lat, lon, kg = zahl(r['Koordinaten_geo_lat_ETRS89']), zahl(r['Koordinaten_geo_long_ETRS89']), zahl(r['Schadstoffmenge_(kg/Jahr)'])
    if lat is None or lon is None or kg is None:
      continue
    b = betriebe.setdefault(r['InspireID_Betrieb'], {
      'name': r['Name_Betrieb'].strip() or None, 'ort': r['Adresse_Ort'].strip() or None, 'branche': r['Branche'].strip() or None,
      'taetigkeit': r['Taetigkeit'].strip() or None, 'lat': round(lat, 5), 'lon': round(lon, 5), 'f': []})
    b['f'].append([r['Kompartiment'].strip(), r['Schadstoff'].strip(), kg, r['Bestimmungsmethode'].strip() or None])
  for b in betriebe.values():
    b['f'].sort(key=lambda x: -x[2])
  aus = {'quelle': 'Umweltbundesamt, Schadstofffreisetzungs- und -verbringungsregister PRTR (thru.de)', 'quelle_url': 'https://thru.de/downloads/',
         'lizenz': 'Nutzungsbedingungen thru.de (Nutzung mit Hinweis auf thru.de als Quelle, Inhalte unverändert)',
         'stand': stand, 'abruf': datetime.date.today().isoformat(), 'berichtsjahr': jahr, 'datei': name,
         'felder_freisetzung': ['kompartiment', 'schadstoff', 'kg_je_jahr', 'bestimmungsmethode'],
         'betriebe': sorted(betriebe.values(), key=lambda b: (b['lat'], b['lon']))}
  with open(ZIEL, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
  print(len(betriebe), 'Betriebe, Berichtsjahr', jahr, 'Stand', stand, os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
