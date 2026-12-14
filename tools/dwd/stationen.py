#!/usr/bin/env python3
"""Stationen des DWD für den Rückfall von Wetter und Bauwetter, wenn Bright Sky nicht antwortet.

Liest den MOSMIX-Stationskatalog des DWD (Lage in Grad und Minuten, hier in Dezimalgrad umgerechnet) und gleicht ihn mit den Dateien auf opendata.dwd.de ab:
- MOSMIX_L je Station (Vorhersage, …/local_forecasts/mos/MOSMIX_L/single_stations/<id>/),
- Beobachtungen je Station (…/weather/weather_reports/poi/<id>-BEOB.csv).
Behalten werden Stationen in Deutschland und einem Rand von etwa 50 km. Lizenz der DWD-Daten: CC BY 4.0.
Ergebnis: public/data/dwd_stationen.json; läuft wöchentlich im Daten-Workflow.
"""
import datetime, json, os, re, urllib.request

KATALOG = 'https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication&nn=16102'
MOSMIX = 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/'
POI = 'https://opendata.dwd.de/weather/weather_reports/poi/'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'dwd_stationen.json')


def holen(url):
  q = urllib.request.Request(url, headers={'user-agent': 'opendata-client'})
  with urllib.request.urlopen(q, timeout=120) as r:
    return r.read().decode('latin-1')


def grad(s):
  # Der Katalog schreibt Grad und Minuten: 53.38 heißt 53° 38'
  v = abs(float(s)); g = int(v); m = round((v - g) * 100, 4)
  return round((g + m / 60) * (-1 if s.strip().startswith('-') else 1), 4)


def main():
  mos = set(re.findall(r'href="([A-Z0-9]{4,5})/"', holen(MOSMIX)))
  poi = set(re.findall(r'href="([A-Z0-9]{4,5})-BEOB\.csv"', holen(POI)))
  stationen = []
  for z in holen(KATALOG).splitlines():
    m = re.match(r'^(\S{4,5})\s+(\S{4})\s+(.{20})\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+)', z)
    if not m:
      continue
    sid, name, lat, lon, hoehe = m.group(1), m.group(3).strip(), grad(m.group(4)), grad(m.group(5)), int(m.group(6))
    if sid not in mos or not (46.8 <= lat <= 55.5 and 5.2 <= lon <= 15.6):
      continue
    stationen.append([sid, name.title(), lat, lon, hoehe, 1 if sid in poi else 0])
  if len(stationen) < 300:
    raise SystemExit(f'zu wenige Stationen ({len(stationen)}), die alte Datei bleibt')
  aus = {'quelle': 'Deutscher Wetterdienst, MOSMIX-Stationskatalog und Open-Data-Server', 'lizenz': 'CC BY 4.0', 'stand': datetime.date.today().isoformat(),
         'abruf': datetime.date.today().isoformat(), 'felder': ['id', 'name', 'lat', 'lon', 'hoehe_m', 'beobachtung'], 'stationen': stationen}
  with open(ZIEL, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
  print(len(stationen), 'Stationen, davon', sum(s[5] for s in stationen), 'mit Beobachtung', os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
