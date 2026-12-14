#!/usr/bin/env python3
"""Lärmschutzbereiche nach dem Fluglärmgesetz für Flughäfen ohne punktgenau abfragbaren Dienst (Hamburg fragt lib/laerm.js live ab).

- BER: Landesamt für Umwelt Brandenburg, INSPIRE-WFS am_fluglaermschutz_wfs (EPSG:25833), dl-de/by-2-0
- Münster/Osnabrück: Land NRW, opengeodata.nrw.de „Fluglärmbereiche NRW“ (Shape, EPSG:25832), dl-de/zero-2-0
Flächen vereinfacht auf 5 m, Lage in WGS84 auf fünf Nachkommastellen.

Aufruf: python3 tools/fluglaerm/build.py
Ergebnis: public/data/fluglaerm.json
"""
import datetime, io, json, os, re, struct, sys, urllib.request, zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from gemeinsam.geo import utm, vereinfache  # noqa: E402

ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'fluglaerm.json')
BB = 'https://inspire.brandenburg.de/services/am_fluglaermschutz_wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=am:ManagementRestrictionOrRegulationZone'
NRW = 'https://www.opengeodata.nrw.de/produkte/umwelt_klima/laerm/fluglaermbereiche/'


def holen(url):
  q = urllib.request.Request(url, headers={'user-agent': 'opendata-client'})
  with urllib.request.urlopen(q, timeout=180) as r:
    return r.read()


def ring(punkte, zone):
  p = vereinfache(punkte, 5.0)
  return [list(utm(x, y, zone)) for x, y in p]


def zone_name(t):
  t = t.lower()
  return 'Nacht-Schutzzone' if 'nacht' in t else 'Tag-Schutzzone 1' if re.search(r'(zone|zone_| )1', t) else 'Tag-Schutzzone 2' if re.search(r'(zone|zone_| )2', t) else None


def ber():
  t = holen(BB).decode('utf-8')
  aus = []
  for m in re.finditer(r'gml:id="ManagementRestrictionOrRegulationZone_MAir_(\w+?)_(tag_schutzzone1|tag_schutzzone2|nacht_schutzzone)">(.*?)</am:ManagementRestrictionOrRegulationZone>', t, re.S):
    teil, zone = m.group(3), {'tag_schutzzone1': 'Tag-Schutzzone 1', 'tag_schutzzone2': 'Tag-Schutzzone 2', 'nacht_schutzzone': 'Nacht-Schutzzone'}[m.group(2)]
    beschr = re.search(r'<gml:description>([^<]*)', teil)
    polys = []
    for poly in re.findall(r'<gml:Polygon.*?</gml:Polygon>', teil, re.S):
      ringe = []
      for pl in re.findall(r'<gml:posList[^>]*>([^<]*)</gml:posList>', poly):
        z = [float(v) for v in pl.split()]
        ringe.append(ring(list(zip(z[0::2], z[1::2])), 33))
      polys.append(ringe)
    aus.append({'flughafen': 'Berlin Brandenburg (BER)', 'kennung': m.group(1).upper(), 'zone': zone, 'kriterium': beschr.group(1).strip() if beschr else None, 'land': 'Brandenburg und Berlin',
                'quelle': 'Landesamt für Umwelt Brandenburg: Lärmschutzbereiche am Flughafen Berlin Brandenburg (INSPIRE-WFS)', 'lizenz': 'dl-de/by-2-0', 'polygone': polys})
  return aus


def shp_polygone(roh):
  o, aus = 100, []
  while o < len(roh):
    _, laenge = struct.unpack('>ii', roh[o:o + 8])
    typ, = struct.unpack('<i', roh[o + 8:o + 12])
    if typ in (5, 15):
      n_teile, n_punkte = struct.unpack('<ii', roh[o + 44:o + 52])
      teile = list(struct.unpack(f'<{n_teile}i', roh[o + 52:o + 52 + 4 * n_teile])) + [n_punkte]
      a = o + 52 + 4 * n_teile
      pkt = [struct.unpack('<dd', roh[a + 16 * i:a + 16 * i + 16]) for i in range(n_punkte)]
      aus.append([pkt[teile[i]:teile[i + 1]] for i in range(n_teile)])
    o += 8 + 2 * laenge
  return aus


def flaeche(r):
  return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2


def nrw():
  idx = json.loads(holen(NRW + 'index.json'))
  aus = []
  for ds in idx['datasets']:
    for f in ds['files']:
      m = re.match(r'Fluglaermbereiche-NRW_(.+?)_EPSG(\d+)_Shape\.zip$', f['name'])
      if not m:
        continue
      platz, epsg = m.group(1).replace('-', '/').replace('ue', 'ü'), int(m.group(2))
      z = zipfile.ZipFile(io.BytesIO(holen(NRW + f['name'])))
      for n in z.namelist():
        if not n.lower().endswith('.shp'):
          continue
        zone = zone_name(os.path.basename(n))
        if not zone:
          continue
        polys = []
        for teile in shp_polygone(z.read(n)):
          # Shapefile: äußere Ringe im Uhrzeigersinn, Löcher dagegen
          aussen = [t for t in teile if flaeche(t) < 0]
          for a in aussen:
            polys.append([ring(a, epsg - 25800)] + [ring(t, epsg - 25800) for t in teile if flaeche(t) > 0])
        aus.append({'flughafen': platz, 'kennung': os.path.basename(n).split('_')[0], 'zone': zone, 'kriterium': None, 'land': 'Nordrhein-Westfalen',
                    'quelle': 'Land NRW: Fluglärmbereiche NRW (opengeodata.nrw.de), Stand ' + f['timestamp'][:10], 'lizenz': 'dl-de/zero-2-0', 'polygone': polys})
  return aus


def main():
  zonen = ber() + nrw()
  if len([z for z in zonen if z['flughafen'].startswith('Berlin')]) != 3:
    raise SystemExit('BER: nicht drei Zonen gefunden, die alte Datei bleibt')
  for z in zonen:
    xs = [p[0] for poly in z['polygone'] for p in poly[0]]; ys = [p[1] for poly in z['polygone'] for p in poly[0]]
    z['rahmen'] = [min(xs), min(ys), max(xs), max(ys)]
  aus = {'stand': datetime.date.today().isoformat(), 'abruf': datetime.date.today().isoformat(), 'lizenz': 'je Zone, siehe zonen[].lizenz', 'zonen': zonen}
  with open(ZIEL, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
  for z in zonen:
    print(z['flughafen'], z['zone'], len(z['polygone']), 'Flächen', sum(len(r) for p in z['polygone'] for r in p), 'Punkte')
  print(os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
