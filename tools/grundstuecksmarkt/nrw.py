#!/usr/bin/env python3
"""Grundstücksmarktdaten Nordrhein-Westfalen je Gemeinde (Oberer Gutachterausschuss NRW, dl-de/zero-2-0).

Liest GMDNRW_CSV.zip von opengeodata.nrw.de: typische Baulandpreise je Lage (baulandpreise.csv),
Durchschnittspreise für Ein- und Zweifamilienhäuser und Wohnungseigentum je Baujahrsklasse (efh.csv, we.csv).
Bedeutung der Spalten und Klassen steht in allgemein_erlaeuterung.xlsx und wird von dort übernommen,
nicht im Skript geraten. Werte mit weniger als drei Kauffällen gibt der Herausgeber nicht aus („*“).

Aufruf: python3 tools/grundstuecksmarkt/nrw.py [GMDNRW_CSV.zip]
Ergebnis: public/data/grundstuecksmarkt_nrw.json
"""
import csv, datetime, io, json, os, re, sys, urllib.request, zipfile

import openpyxl

INDEX = 'https://www.opengeodata.nrw.de/produkte/infrastruktur_bauen_wohnen/boris/GMD/'
ZIEL = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'grundstuecksmarkt_nrw.json')
ARTEN = {  # Kürzel in efh.csv und we.csv -> (Kennung, Tabelle)
  'efh': ('efh', 'efh'), 'efh350': ('efh_klein', 'efh'), 'rehdhh': ('reihenend_doppelhaus', 'efh'), 'rmh': ('reihenmittelhaus', 'efh'),
  'we': ('wohnung_neubau', 'we'), 'we_w': ('wohnung_weiterverkauf', 'we'), 'we_u': ('wohnung_umwandlung', 'we'),
}
BAULAND = {'efh': 'efh', 'rehdhh': 'reihenend_doppelhaus', 'rmh': 'reihenmittelhaus', 'mfh20': 'mehrfamilienhaus', 'ge': 'gewerbe'}
LAGE = {'gu': 'gut', 'mi': 'mittel', 'ma': 'einfach', 'eb': 'erschliessungsbeitrag'}
GROESSE = {'a': 'anzahl', 'gf': 'grundstueck_m2', 'wf': 'wohnflaeche_m2', 'euqm': 'eur_je_m2_wohnflaeche', 'gp': 'kaufpreis_eur'}


def holen(url):
  q = urllib.request.Request(url, headers={'user-agent': 'opendata-client'})
  with urllib.request.urlopen(q, timeout=120) as r:
    return r.read()


def zahl(s):
  s = (s or '').strip()
  return int(s) if re.fullmatch(r'\d+', s) else None


def lesen(z, name):
  roh = z.read(name)
  try:
    t = roh.decode('utf-8-sig')
  except UnicodeDecodeError:
    t = roh.decode('cp1252')
  return list(csv.DictReader(io.StringIO(t), delimiter=';'))


def main():
  roh = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else holen(INDEX + 'GMDNRW_CSV.zip')
  z = zipfile.ZipFile(io.BytesIO(roh))
  wb = openpyxl.load_workbook(io.BytesIO(z.read('allgemein_erlaeuterung.xlsx')), read_only=True)
  text = {}
  for ws in wb.worksheets:
    for r in ws.iter_rows(values_only=True):
      if r and r[0] and len(r) > 1 and r[1]:
        text[str(r[0]).strip()] = str(r[1]).strip()
  kopf = [' '.join(str(c) for c in r if c is not None) for r in wb.worksheets[0].iter_rows(values_only=True)]
  zeitraum = next((re.search(r'\d{2}\.\d{2}\.\d{4}-\d{2}\.\d{2}\.\d{4}', k).group(0) for k in kopf if k.startswith('Berichtszeitraum') and re.search(r'\d{2}\.\d{2}\.\d{4}', k)), None)
  # Name der Art und der Baujahrsklasse aus der Erläuterung jeder Preisspalte; Spaltenmuster je Art:
  # Häuser {art}_{größe}_{klasse}, Wohnungseigentum we_{größe}_neu sowie we_{größe}_{w|u}_{klasse}
  arten, spalten = {}, []
  for sp, t in text.items():
    m = re.fullmatch(r'(efh350|efh|rehdhh|rmh)_euqm_(\w+)', sp) or re.fullmatch(r'we_euqm_(w|u)_(\w+)', sp) or re.fullmatch(r'we_euqm_(neu)', sp)
    if not m:
      continue
    teile = [x.strip() for x in t.split(',')]
    if sp.startswith('we_'):
      k = 'we' if m.group(1) == 'neu' else 'we_' + m.group(1)
      muster = 'we_{}_neu' if k == 'we' else f'we_{{}}_{m.group(1)}_{m.group(2)}'
    else:
      k, muster = m.group(1), f'{m.group(1)}_{{}}_{m.group(2)}'
    arten[k] = teile[0]
    klasse = teile[-1] if len(teile) > 2 else 'Neubau'
    spalten.append((k, klasse[0].upper() + klasse[1:], muster))
  gemeinden, jahr = {}, None
  for r in lesen(z, 'schluessel.csv'):
    gemeinden[r['ags']] = {'name': r['name'], 'gutachterausschuss': r['gaa_name'], 'bauland': {}, 'kauf': []}
  for r in lesen(z, 'baulandpreise.csv'):
    g = gemeinden.get(r['ags'])
    if not g:
      continue
    jahr = jahr or r['berichtsjahr']
    for k, kenn in BAULAND.items():
      w = {LAGE[l]: zahl(r.get(f'{k}_{l}_euqm')) for l in LAGE}
      if any(v is not None for v in w.values()):
        g['bauland'][kenn] = w
  for datei in ('efh.csv', 'we.csv'):
    for r in lesen(z, datei):
      g = gemeinden.get(r['ags'])
      if not g:
        continue
      for k, klasse, muster in spalten:
        if muster.format('euqm') not in r:
          continue
        eintrag = {'art': ARTEN[k][0], 'art_name': arten[k], 'baujahr': klasse}
        for gr, name in GROESSE.items():
          v = zahl(r.get(muster.format(gr)))
          if v is not None:
            eintrag[name] = v
        if eintrag.get('eur_je_m2_wohnflaeche') and (eintrag.get('anzahl') or 0) >= 3:
          g['kauf'].append(eintrag)
  gemeinden = {a: g for a, g in gemeinden.items() if g['bauland'] or g['kauf']}
  aus = {'quelle': 'Oberer Gutachterausschuss für Grundstückswerte im Land Nordrhein-Westfalen, Grundstücksmarktdaten NRW (BORIS-NRW)',
         'quelle_url': 'https://www.opengeodata.nrw.de/produkte/infrastruktur_bauen_wohnen/boris/GMD/', 'lizenz': 'dl-de/zero-2-0',
         'stand': jahr, 'berichtszeitraum': zeitraum, 'abruf': datetime.date.today().isoformat(),
         'arten': {kenn: arten.get(k) for k, (kenn, _) in ARTEN.items()}, 'gemeinden': gemeinden}
  with open(ZIEL, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
  print(len(gemeinden), 'Gemeinden, Berichtsjahr', jahr, zeitraum, os.path.getsize(ZIEL), 'Bytes')


if __name__ == '__main__':
  main()
