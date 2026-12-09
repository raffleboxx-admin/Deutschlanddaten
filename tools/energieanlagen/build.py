#!/usr/bin/env python3
"""Stromerzeugungsanlagen und Speicher aus dem Marktstammdatenregister (MaStR) der Bundesnetzagentur.

Quelle: öffentliche Einheitenübersicht des MaStR, Datenlizenz Deutschland – Namensnennung – Version 2.0.
Zwei Auszüge:
1. Punkte: alle Einheiten ab 100 kW Bruttoleistung, in Betrieb oder in Planung, mit veröffentlichter Koordinate.
   Ablage als Kacheln von 0,5 Grad in public/data/energie/t/<ix>_<iy>.json.
2. Zählung je Kreis: Solaranlagen in Betrieb, alle und bis 30 kW. Kleine Anlagen natürlicher Personen haben im
   Register keinen veröffentlichten Standort unterhalb der Gemeinde; deshalb nur die Zahl.
Namen von Betreibern werden nicht übernommen.

Aufruf: python3 tools/energieanlagen/build.py [--cache VERZEICHNIS]
"""
import argparse, concurrent.futures as cf, datetime, json, pathlib, re, shutil, time, urllib.parse, urllib.request

API = 'https://www.marktstammdatenregister.de/MaStR/Einheit/EinheitJson/GetErweiterteOeffentlicheEinheitStromerzeugung'
WURZEL = pathlib.Path(__file__).resolve().parents[2]
ZIEL = WURZEL / 'public' / 'data' / 'energie'
MIN_KW, SEITE, KANTE, X0, Y0 = 100, 5000, 0.5, 5.0, 47.0
TRAEGER = ['Solar', 'Wind', 'Biomasse', 'Wasser', 'Erdgas', 'Speicher', 'Kohle', 'Mineralöl', 'Abfall', 'Sonstige']
ZUORDNUNG = {'Solare Strahlungsenergie': 0, 'Wind': 1, 'Biomasse': 2, 'Wasser': 3, 'Erdgas': 4, 'Speicher': 5, 'Steinkohle': 6, 'Braunkohle': 6,
             'Mineralölprodukte': 7, 'nicht biogener Abfall': 8}
STATUS = {'In Betrieb': 0, 'In Planung': 1}
SOLARART = {'Gebäudesolaranlage': 1, 'Freiflächensolaranlage': 2}


def hole(filter_, seite=1, groesse=1, versuche=5):
    q = urllib.parse.urlencode({'sort': 'Id-asc', 'page': seite, 'pageSize': groesse, 'group': '', 'filter': filter_})
    for v in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + '?' + q, headers={'User-Agent': 'opendata-client'}), timeout=300) as r:
                d = json.loads(r.read().decode('utf-8'))
            if d.get('Errors'):
                raise RuntimeError(str(d['Errors'])[:200])
            return d
        except Exception:
            if v == versuche - 1:
                raise
            time.sleep(10 * (v + 1))


def jahr(s):
    m = re.search(r'-?\d+', s or '')
    return datetime.datetime.fromtimestamp(int(m.group()) / 1000, datetime.timezone.utc).year if m else None


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cache'); a = ap.parse_args()
    cache = pathlib.Path(a.cache) if a.cache else None
    f = f"Bruttoleistung der Einheit~gt~'{MIN_KW - 0.01}'"
    gesamt = hole(f)['Total']; seiten = -(-gesamt // SEITE)
    print(gesamt, 'Einheiten ab', MIN_KW, 'kW,', seiten, 'Seiten', flush=True)

    def seite(n):
        p = cache / f's{n}.json' if cache else None
        if p and p.exists():
            return json.loads(p.read_text())
        d = hole(f, n, SEITE)['Data']
        klein = [{k: x.get(k) for k in ('MaStRNummer', 'Breitengrad', 'Laengengrad', 'EinheitName', 'WindparkName', 'SolarparkName', 'KraftwerkName', 'EnergietraegerName',
                                        'Bruttoleistung', 'BetriebsStatusName', 'InbetriebnahmeDatum', 'GeplantesInbetriebsnahmeDatum', 'ArtDerSolaranlageBezeichnung',
                                        'NabenhoeheWindenergieanlage', 'Gemeinde', 'AnlagenbetreiberPersonenArt')} for x in d]
        if p:
            p.write_text(json.dumps(klein))
        print('Seite', n, len(klein), flush=True)
        return klein
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(3) as ex:
        alle = [x for s in ex.map(seite, range(1, seiten + 1)) for x in s]

    kacheln, gesehen, je, ohne_ort = {}, set(), {}, 0
    for x in alle:
        st = STATUS.get(x['BetriebsStatusName'])
        if st is None or x['MaStRNummer'] in gesehen:
            continue
        gesehen.add(x['MaStRNummer'])
        lon, lat = x['Laengengrad'], x['Breitengrad']
        if lon is None or lat is None or not (X0 <= lon < 16) or not (Y0 <= lat < 56):
            ohne_ort += 1; continue
        t = ZUORDNUNG.get(x['EnergietraegerName'], 9)
        # Namen nur von Parks und Kraftwerken oder von Einheiten, deren Betreiber keine natürliche Person ist
        name = x['WindparkName'] or x['SolarparkName'] or x['KraftwerkName'] or (x['EinheitName'] if x['AnlagenbetreiberPersonenArt'] == 517 else None) or ''
        ix, iy = int((lon - X0) // KANTE), int((lat - Y0) // KANTE)
        kacheln.setdefault(f'{ix}_{iy}', []).append([round((lon - X0 - ix * KANTE) * 1e5), round((lat - Y0 - iy * KANTE) * 1e5), name.strip()[:60], t, round(x['Bruttoleistung']), st,
                                                    jahr(x['GeplantesInbetriebsnahmeDatum'] if st else x['InbetriebnahmeDatum']), SOLARART.get(x['ArtDerSolaranlageBezeichnung'], 0),
                                                    round(x['NabenhoeheWindenergieanlage']) if x['NabenhoeheWindenergieanlage'] else 0, x['Gemeinde'] or ''])
        je.setdefault(TRAEGER[t], [0, 0, 0])[st] += 1
        if not st:
            je[TRAEGER[t]][2] += round(x['Bruttoleistung'])

    kreise = [k['ags'] for k in json.loads((WURZEL / 'public' / 'data' / 'kreise.json').read_text(encoding='utf-8'))]

    def zaehle(ags):
        p = cache / f'k{ags}.json' if cache else None
        if p and p.exists():
            return ags, json.loads(p.read_text())
        b = f"Gemeindeschlüssel~sw~'{ags[:2] if ags in ('02000', '11000') else ags}'~and~Energieträger~eq~'2495'~and~Betriebs-Status~eq~'35'"
        w = [hole(b)['Total'], hole(b + "~and~Bruttoleistung der Einheit~lt~'30.01'")['Total']]
        if p:
            p.write_text(json.dumps(w))
        return ags, w
    with cf.ThreadPoolExecutor(8) as ex:
        solar = dict(ex.map(zaehle, kreise))
    print('Kreise gezählt:', len(solar), 'ohne Treffer:', [k for k, v in solar.items() if not v[0]][:20], flush=True)

    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    (ZIEL / 't').mkdir(parents=True)
    for k, v in kacheln.items():
        (ZIEL / 't' / f'{k}.json').write_text(json.dumps(v, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    heute = datetime.date.today().isoformat()
    meta = {'quelle': 'Marktstammdatenregister, Bundesnetzagentur', 'quelle_url': 'https://www.marktstammdatenregister.de', 'lizenz': 'dl-de/by-2-0', 'stand': 'Abruf vom ' + heute, 'abruf': heute,
            'hinweis': f'Punkte: Einheiten ab {MIN_KW} kW Bruttoleistung, in Betrieb oder in Planung, mit veröffentlichter Koordinate. Die Angaben stammen von den Betreibern; '
                       'Lage und Leistung können falsch gemeldet sein. Eine Einheit ist nicht immer eine ganze Anlage: Ein Park kann aus vielen Einheiten bestehen.'
                       ' Große konventionelle Kraftwerke (Kohle, viele Gaskraftwerke) haben im Register keine veröffentlichte Koordinate und fehlen als Punkt.',
            'hinweis_klein': 'Kleine Anlagen natürlicher Personen (bis 30 kW, das typische Hausdach) haben im Register keinen veröffentlichten Standort unterhalb der Gemeinde. '
                             'Deshalb gibt es für sie nur die Zahl je Kreis.',
            'min_kw': MIN_KW, 'kante_grad': KANTE, 'x0': X0, 'y0': Y0, 'traeger': TRAEGER, 'status': ['in Betrieb', 'in Planung'], 'solarart': ['', 'Dach oder Gebäude', 'Freifläche'],
            'felder': ['x', 'y', 'name', 'traeger', 'kw', 'status', 'jahr', 'solarart', 'nabenhoehe_m', 'gemeinde'],
            'anzahl': sum(len(v) for v in kacheln.values()), 'ohne_koordinate': ohne_ort, 'je_traeger': {k: {'in_betrieb': v[0], 'in_planung': v[1], 'kw_in_betrieb': v[2]} for k, v in je.items()},
            'solar_je_kreis_felder': ['solaranlagen_in_betrieb', 'davon_bis_30_kw'], 'solar_je_kreis': solar, 'kacheln': sorted(kacheln)}
    (ZIEL / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(meta['anzahl'], 'Punkte in', len(kacheln), 'Kacheln; ohne Koordinate', ohne_ort, meta['je_traeger'])


if __name__ == '__main__':
    main()
