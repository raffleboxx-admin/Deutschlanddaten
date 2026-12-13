#!/usr/bin/env python3
"""Lkw-Parkplätze an Bundesautobahnen aus den statischen DATEX-II-Daten der Mobilithek.

Quelle: „Statische Daten zum LKW-Parken auf Autobahnen“, Publikation 110000000002465001
(Herausgeber: Lkw-Parken BAB Deutschland, BMV), Lizenz GeoNutzV. Die Datei ist ohne Anmeldung abrufbar.

Aufruf: python3 tools/lkwparken/build.py [pfad/zur/datei.xml]
Ohne Pfad wird die jüngste Datei laut Metadaten geladen. Ergebnis: public/data/lkwparken.json
"""
import datetime, json, os, sys, urllib.request, xml.etree.ElementTree as ET

PUB = '110000000002465001'
META = f'https://mobilithek.info/mdp-api/mdp-msa-metadata/v2/offers/{PUB}'
DATEI = f'https://mobilithek.info/mdp-api/files/aux/{PUB}/'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'lkwparken.json')
NS = '{http://datex2.eu/schema/2/2_0}'
XSI = '{http://www.w3.org/2001/XMLSchema-instance}type'

AUSSTATTUNG = {
  'toilet': 'WC', 'shower': 'Dusche', 'petrolStation': 'Tankstelle', 'motorwayRestaurant': 'Raststätte',
  'freshWater': 'Frischwasser', 'dumpingStation': 'Entsorgung', 'defibrillator': 'Defibrillator',
  'motel': 'Motel', 'police': 'Polizei', 'tollTerminal': 'Mautterminal', 'docstop': 'DocStop (Arzt)',
}


def holen(url):
  q = urllib.request.Request(url, headers={'user-agent': 'opendata-client'})
  with urllib.request.urlopen(q, timeout=300) as r:
    return r.read()


def text(el, pfad):
  x = el.find(pfad)
  return (x.text or '').strip() if x is not None and x.text else ''


def zahl(s):
  try:
    return int(s)
  except ValueError:
    return None


def main():
  if len(sys.argv) > 1:
    roh, name = open(sys.argv[1], 'rb').read(), os.path.basename(sys.argv[1])
  else:
    meta = json.loads(holen(META))
    name = meta['contentData'][0]['fileName']
    roh = holen(DATEI + name)
  stand = name.rsplit('_', 2)[-2] if name.count('_') >= 2 else ''
  stand = f'{stand[:4]}-{stand[4:6]}-{stand[6:8]}' if len(stand) == 8 and stand.isdigit() else ''
  wurzel = ET.fromstring(roh)
  plaetze = []
  for r in wurzel.iter(NS + 'parkingRecord'):
    lat, lon = text(r, f'.//{NS}parkingLocation//{NS}latitude'), text(r, f'.//{NS}parkingLocation//{NS}longitude')
    if not lat or not lon:
      continue
    lkw = None
    for g in r.findall(f'{NS}groupOfParkingSpaces'):
      if text(g, f'.//{NS}vehicleType') == 'lorry':
        lkw = zahl(text(g, f'.//{NS}parkingNumberOfSpaces'))
    aus = set()
    for e in r.iter(NS + 'equipmentType'):
      if e.text in AUSSTATTUNG:
        aus.add(AUSSTATTUNG[e.text])
    for e in r.iter(NS + 'serviceFacilityType'):
      if e.text in AUSSTATTUNG:
        aus.add(AUSSTATTUNG[e.text])
    strasse = text(r, f'.//{NS}primaryRoad/{NS}roadIdentifier//{NS}value')
    richtung = text(r, f'.//{NS}primaryRoad/{NS}roadDestination//{NS}value')
    if strasse == 'nicht definiert':
      strasse = ''
    if richtung == 'nicht definiert':
      richtung = ''
    plaetze.append({
      'id': r.get('id'), 'name': text(r, f'{NS}parkingName//{NS}value'),
      'lat': round(float(lat), 5), 'lon': round(float(lon), 5),
      'autobahn': strasse, 'richtung': richtung,
      'lkw_stellplaetze': lkw if lkw else None,
      'stellplaetze_gesamt': zahl(text(r, f'{NS}parkingNumberOfSpaces')) or None,
      'gebuehrenfrei': text(r, f'.//{NS}freeOfCharge') == 'true',
      'ausstattung': sorted(aus),
    })
  plaetze.sort(key=lambda p: p['id'])
  aus = {'quelle': 'Lkw-Parken BAB Deutschland (BMV), Statische Daten zum Lkw-Parken auf Autobahnen, über die Mobilithek',
         'lizenz': 'GeoNutzV', 'stand': stand, 'abruf': datetime.date.today().isoformat(), 'datei': name, 'anzahl': len(plaetze), 'plaetze': plaetze}
  with open(ZIEL, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
  print(len(plaetze), 'Plätze, Stand', stand, os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
