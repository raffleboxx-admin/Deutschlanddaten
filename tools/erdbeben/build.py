#!/usr/bin/env python3
"""Erdbeben in Deutschland und den Grenzgebieten aus dem Katalog GEOFON des GFZ (CC BY 4.0).

Ein Abruf über den FDSN-Ereignisdienst (Magnitude ab 2, seit 2000, Rahmen 4,5 bis 16 °O und 46,5 bis 55,5 °N).
GEOFON bittet, den Dienst höchstens etwa einmal je Minute abzufragen; deshalb wird der Katalog hier
als Datei abgelegt und nicht bei jeder Anfrage am Punkt abgerufen.
Ergebnis: public/data/erdbeben.json; läuft wöchentlich im Daten-Workflow.
"""
import datetime, json, os, urllib.request

URL = ('https://geofon.gfz.de/fdsnws/event/1/query?starttime=2000-01-01&minlatitude=46.5&maxlatitude=55.5'
       '&minlongitude=4.5&maxlongitude=16&minmagnitude=2&format=text')
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'erdbeben.json')


def main():
  q = urllib.request.Request(URL, headers={'user-agent': 'opendata-client'})
  with urllib.request.urlopen(q, timeout=120) as r:
    text = r.read().decode('utf-8')
  zeilen = [z for z in text.splitlines() if z and not z.startswith('#')]
  beben = []
  for z in zeilen:
    f = z.split('|')
    if len(f) < 13:
      continue
    art = f[13].strip() if len(f) > 13 else ''
    if art and art != 'earthquake':
      continue  # Sprengungen und andere Ereignisse weglassen, nur Beben oder ohne Angabe
    try:
      beben.append([f[1][:19], round(float(f[2]), 3), round(float(f[3]), 3), round(float(f[4]), 1), round(float(f[10]), 1), f[12].strip(), f[0]])
    except ValueError:
      continue
  if len(beben) < 100:
    raise SystemExit(f'zu wenige Beben ({len(beben)}), die alte Datei bleibt')
  beben.sort()
  aus = {'quelle': 'GFZ Helmholtz-Zentrum für Geoforschung, GEOFON (Erdbebenkatalog)', 'quelle_url': 'https://geofon.gfz.de/eqinfo/',
         'lizenz': 'CC BY 4.0', 'namensnennung': f'© GFZ (GEOFON) {datetime.date.today().year}', 'stand': datetime.date.today().isoformat(),
         'abruf': datetime.date.today().isoformat(), 'ab': '2000-01-01', 'magnitude_ab': 2,
         'felder': ['zeit_utc', 'lat', 'lon', 'tiefe_km', 'magnitude', 'region', 'id'], 'beben': beben}
  with open(ZIEL, 'w', encoding='utf-8') as fh:
    json.dump(aus, fh, ensure_ascii=False, separators=(',', ':'))
  print(len(beben), 'Beben', os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
