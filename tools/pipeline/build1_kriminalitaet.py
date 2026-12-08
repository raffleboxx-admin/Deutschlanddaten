import gzip,csv,json,collections,sys
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
D='/home/claude/dl/'; OUT='/home/claude/lagebild/site/api/v1/'; TMP='/home/claude/lagebild/tmp/'
LAND={'01':'Schleswig-Holstein','02':'Hamburg','03':'Niedersachsen','04':'Bremen','05':'Nordrhein-Westfalen','06':'Hessen','07':'Rheinland-Pfalz','08':'Baden-Württemberg','09':'Bayern','10':'Saarland','11':'Berlin','12':'Brandenburg','13':'Mecklenburg-Vorpommern','14':'Sachsen','15':'Sachsen-Anhalt','16':'Thüringen'}
# id, PKS-Schlüssel, Kurzname, Erklärung, Trend vergleichbar?, Hinweis
LAYERS=[
 ('gesamt','890000','Straftaten gesamt','Alle erfassten Straftaten ohne ausländerrechtliche Verstöße',True,'Seit April 2024 zählt der meiste Cannabisbesitz nicht mehr als Straftat. Ein Teil des Rückgangs gegenüber 2019 geht darauf zurück.'),
 ('einbruch','435*00','Wohnungseinbruch','Wohnungseinbruchdiebstahl, Versuche eingeschlossen',True,''),
 ('gewalt','892000','Gewaltkriminalität','Mord, Totschlag, Vergewaltigung, Raub, gefährliche und schwere Körperverletzung',True,''),
 ('strasse','899000','Straßenkriminalität','Delikte im öffentlichen Raum: Raub, Körperverletzung, Diebstahl und Sachbeschädigung auf Straßen und Plätzen',True,''),
 ('kv','222000','Gefährliche Körperverletzung','Gefährliche und schwere Körperverletzung',True,''),
 ('raub','217000','Raub auf der Straße','Raubüberfälle auf Straßen, Wegen oder Plätzen',True,''),
 ('fahrrad','***300','Fahrraddiebstahl','Diebstahl von Fahrrädern',True,''),
 ('auto','***100','Autodiebstahl','Diebstahl von Kraftwagen',True,''),
 ('autoaufbruch','*50*00','Diebstahl aus Autos','Diebstahl an oder aus Kraftfahrzeugen',True,''),
 ('taschen','*90*00','Taschendiebstahl','Taschendiebstahl',True,''),
 ('laden','*26*00','Ladendiebstahl','Ladendiebstahl',False,'Für 2019 liegt dieser Schlüssel auf Kreisebene nicht vor.'),
 ('sachbesch','674000','Sachbeschädigung','Sachbeschädigung, Graffiti eingeschlossen',True,''),
 ('betrug','510000','Betrug','Betrugsdelikte',True,''),
 ('drogen','730000','Rauschgiftdelikte','Rauschgiftdelikte',False,'Nicht mit 2019 vergleichbar: Seit April 2024 zählt der meiste Cannabisbesitz nicht mehr als Straftat.'),
 ('cyber','897000','Cybercrime','Straftaten mit dem Tatmittel Internet oder gegen IT-Systeme',False,'Nicht mit 2019 vergleichbar: Die Abgrenzung des Schlüssels wurde 2021 geändert.'),
]
def load(y):
    d=collections.defaultdict(dict)
    for x in csv.DictReader(gzip.open(f'{D}rel/pks_kreis_{y}_population.csv.gz','rt',encoding='utf-8')):
        d[x['ags']][x['offence_key']]=x
    return d
a25,a19=load(2025),load(2019)
# Geometrie
g=json.load(open(D+'geo/gae.geojson'))
feats={}
for f in g['features']:
    p=f['properties']
    if p['GF']!=4: continue
    ags='16063' if p['AGS']=='16056' else p['AGS']
    feats.setdefault(ags,{'name':p['GEN'],'bez':p['BEZ'],'geoms':[]})
    if p['AGS']!='16056': feats[ags]['name'],feats[ags]['bez']=p['GEN'],p['BEZ']
    feats[ags]['geoms'].append(shape(f['geometry']))
from shapely.ops import unary_union
from shapely.geometry import mapping
order=sorted(feats); assert set(order)==set(a25), 'AGS mismatch'
polys=[unary_union(feats[a]['geoms']) for a in order]
json.dump({'type':'FeatureCollection','features':[{'type':'Feature','properties':{'ags':a},'geometry':mapping(p)} for a,p in zip(order,polys)]},open(TMP+'kreise.geojson','w'))
# Kennzahlen
def num(v): return int(float(v)) if v not in ('',None,'NA') else None
kreise=[]
for a in order:
    r25=a25[a]; pop25=num(r25['890000']['population_corrected']); pop19=num(a19[a]['890000']['population_corrected']) if a in a19 else None
    vals={}
    for lid,key,*_ in LAYERS:
        x=r25.get(key); y=a19.get(a,{}).get(key)
        vals[lid]=[num(x['cases']),num(x['cleared']), num(y['cases']) if y else None]
    f=feats[a]
    kreise.append({'ags':a,'name':f['name'],'bez':f['bez'],'land':LAND[a[:2]],'pop':pop25,'pop19':pop19,'v':vals})
meta={'api':'v1','stand':'Berichtsjahr 2025, Vergleichsjahr 2019','einheit':'Fälle je 100.000 Einwohner',
 'quelle':'Polizeiliche Kriminalstatistik, Bundeskriminalamt; Kreistabellen aufbereitet mit pksR-data 2026.2; Bevölkerung: INKAR, BBSR Bonn 2026','lizenz':'dl-de/by-2-0',
 'hinweis':'Keine amtlichen Zahlen des BKA. Werte gelten für den ganzen Kreis.',
 'felder':{'v':'je Ebene: [Fälle 2025, aufgeklärte Fälle 2025, Fälle 2019]'},
 'ebenen':[{'id':l[0],'schluessel':l[1],'name':l[2],'text':l[3],'trend':l[4],'hinweis':l[5]} for l in LAYERS]}
json.dump(meta,open(OUT+'ebenen.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(kreise,open(OUT+'kreise.json','w'),ensure_ascii=False,separators=(',',':'))
# Orte: PLZ, Ort, Kreisindex, lon, lat  (Kreis per Punkt-in-Polygon, Fallback Code)
tree=STRtree(polys); idx={a:i for i,a in enumerate(order)}
seen=set(); orte=[]; pip=code=near=0
for x in csv.DictReader(open(D+'plz/x/zipcodes.de.csv',encoding='utf-8')):
    k=(x['zipcode'],x['place'])
    if k in seen: continue
    seen.add(k)
    try: lon,lat=float(x['longitude']),float(x['latitude'])
    except: continue
    c=x['community_code']
    if c in idx: i=idx[c]; code+=1
    else:
        pt=Point(lon,lat); hit=[j for j in tree.query(pt) if polys[j].contains(pt)]
        if hit: i=int(hit[0]); pip+=1
        else: i=int(tree.nearest(pt)); near+=1
    orte.append([x['zipcode'],x['place'],i,round(lon,3),round(lat,3)])
orte.sort(key=lambda o:(o[0],o[1]))
json.dump(orte,open(OUT+'orte.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(kreise),len(orte),'code',code,'pip',pip,'near',near)
# Plausibilität
tot=sum(k['v']['gesamt'][0] for k in kreise); pop=sum(k['pop'] for k in kreise)
print('Bund gesamt',tot,'pop',pop,'HZ',round(tot/pop*1e5))
for n in ('Frankfurt am Main','Berlin','München','Eifelkreis Bitburg-Prüm'):
    k=[k for k in kreise if k['name']==n][0]; print(n,k['pop'],k['pop19'],k['v']['gesamt'],k['v']['einbruch'])
print('fehlend 2019',[(k['name'],l) for k in kreise for l,v in k['v'].items() if v[2] is None and l!='laden'][:5], 'pop19 None',sum(k['pop19'] is None for k in kreise))
