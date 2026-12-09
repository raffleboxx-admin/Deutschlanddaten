import json, numpy as np, pyarrow.parquet as pq, shapely
from shapely.geometry import shape
from shapely.ops import unary_union
from pyproj import Transformer
Z='/home/claude/dl/z22/'; A='/home/claude/lagebild/site/api/v1/'
K=json.load(open(A+'kreise.json')); meta=json.load(open(A+'ebenen.json'))
g=json.load(open('/home/claude/dl/geo/gae.geojson')); geoms={}
for f in g['features']:
    p=f['properties']
    if p['GF']!=4: continue
    geoms.setdefault('16063' if p['AGS']=='16056' else p['AGS'],[]).append(shape(f['geometry']))
order=[k['ags'] for k in K]; polys=np.array([unary_union(geoms[a]) for a in order]); tree=shapely.STRtree(polys)
tr=Transformer.from_crs(3035,4326,always_xy=True); cache={}
def load(n):
    t=pq.read_table(Z+n+'.parquet').to_pydict(); x=np.array(t['x']); y=np.array(t['y']); v=np.array([np.nan if a is None else a for a in t['value']],float)
    return x,y,v
def kreis_of(x,y):
    key=x.astype(np.int64)*10_000_000+y.astype(np.int64); out=np.full(len(x),-1)
    new=[i for i,k in enumerate(key) if k not in cache]
    if new:
        lon,lat=tr.transform(x[new],y[new]); pts=shapely.points(lon,lat)
        a,b=tree.query(pts,predicate='within'); res=np.full(len(new),-1); res[a]=b
        miss=np.where(res<0)[0]
        if len(miss): res[miss]=tree.nearest(pts[miss])
        for i,r in zip(new,res): cache[key[i]]=int(r)
    return np.array([cache[k] for k in key])
def agg(n):  # Summe je Kreis
    x,y,v=load(n); k=kreis_of(x,y); ok=~np.isnan(v); return np.bincount(k[ok],weights=v[ok],minlength=len(K))
def wmean(n,wn):
    x,y,v=load(n); xw,yw,w=load(wn); kv=x.astype(np.int64)*10_000_000+y; kw=dict(zip(xw.astype(np.int64)*10_000_000+yw,w))
    ww=np.array([kw.get(k,np.nan) for k in kv]); ok=~np.isnan(v)&~np.isnan(ww); k=kreis_of(x,y)
    return np.bincount(k[ok],weights=(v*ww)[ok],minlength=len(K)), np.bincount(k[ok],weights=ww[ok],minlength=len(K))
heat=[agg(f'dwelling_heat_src_{i}') for i in range(1,10)]; tot=sum(heat)
pop=agg('population_0')
cell={}
for i in range(1,10):
    x,y,v=load(f'dwelling_heat_src_{i}')
    for k,val in zip(x.astype(np.int64)*10_000_000+y,v):
        if not np.isnan(val): cell[k]=cell.get(k,0)+val
x,y,v=load('vacancies_0'); ww=np.array([cell.get(k,np.nan) for k in x.astype(np.int64)*10_000_000+y]); ok=~np.isnan(v)&~np.isnan(ww); kk=kreis_of(x,y)
vac=np.bincount(kk[ok],weights=(v*ww/100)[ok],minlength=len(K)); vtot=np.bincount(kk[ok],weights=ww[ok],minlength=len(K)); print('Abdeckung Leerstand',vtot.sum()/tot.sum())
rs,rw=wmean('rent_avg_0','dwellings_0'); as_,aw=wmean('age_avg_0','population_0'); os_,ow=wmean('owner_occupier_0','population_0')
x,y,v=load('vacancies_0'); print('Leerstand Zellenwerte: max',np.nanmax(v),'median',np.nanmedian(v),'Summe',np.nansum(v))
print('Wohnungen (Summe Heizung)',tot.sum(),'| Leerstand %',vac.sum()/vtot.sum()*100,'| Miete Bund',rs.sum()/rw.sum(),'| Gas+Öl %',(heat[0]+heat[1]).sum()/tot.sum()*100,'| Fernwärme %',heat[7].sum()/tot.sum()*100,'| WP %',heat[4].sum()/tot.sum()*100,'| Alter',as_.sum()/aw.sum(),'| Bev. Gitter',pop.sum())
L={'miete':(rs/rw, rs.sum()/rw.sum()), 'leerstand':(vac/vtot*100, vac.sum()/vtot.sum()*100), 'fossil':((heat[0]+heat[1])/tot*100,(heat[0]+heat[1]).sum()/tot.sum()*100),
   'fernwaerme':(heat[7]/tot*100, heat[7].sum()/tot.sum()*100), 'waermepumpe':(heat[4]/tot*100, heat[4].sum()/tot.sum()*100), 'alter':(as_/aw, as_.sum()/aw.sum())}
name={k['name']+'|'+k['bez']:i for i,k in enumerate(K)}
for n in ['Berlin|Kreisfreie Stadt','Potsdam|Kreisfreie Stadt','München|Kreisfreie Stadt','Frankfurt am Main|Kreisfreie Stadt','Görlitz|Landkreis']:
    i=name[n]; print(n,'Miete',round(L['miete'][0][i],2),'Leerstand',round(L['leerstand'][0][i],1),'fossil',round(L['fossil'][0][i]),'FW',round(L['fernwaerme'][0][i]),'Alter',round(L['alter'][0][i],1),'PopGitter/INKAR',round(pop[i]/K[i]['pop'],3))
H='Quelle: Zensus 2022 (Stichtag 15. Mai 2022), aus dem 1-km-Gitter auf Kreise hochgerechnet. Zellen, die der Zensus zur Geheimhaltung unterdrückt, fehlen; die Werte können deshalb leicht von den amtlichen Kreisergebnissen abweichen.'
defs=[('miete','Miete','Durchschnittliche Nettokaltmiete vermieteter Wohnungen','€ je m²',2),('leerstand','Leerstand','Anteil leerstehender Wohnungen','%',1),('fossil','Heizen mit Gas oder Öl','Anteil der Wohnungen, die überwiegend mit Gas oder Heizöl beheizt werden','%',0),
      ('fernwaerme','Fernwärme','Anteil der Wohnungen mit Fernwärme','%',0),('waermepumpe','Wärmepumpe und Solar','Anteil der Wohnungen mit Wärmepumpe, Solar- oder Geothermie','%',1),('alter','Durchschnittsalter','Durchschnittsalter der Bevölkerung','Jahre',1)]
meta['ebenen']=[l for l in meta['ebenen'] if l.get('gruppe')!='Wohnen']
for l in meta['ebenen']: l.setdefault('art','rate')
for i,nm,tx,un,dz in defs:
    meta['ebenen'].append(dict(id=i,schluessel='',name=nm,text=tx,trend=False,hinweis=H,gruppe='Wohnen',jahr=2022,wort='',aq=False,art='wert',einheit=un,dez=dz,bund=round(float(L[i][1]),3)))
    for j,k in enumerate(K): k['v'][i]=[None if np.isnan(L[i][0][j]) else round(float(L[i][0][j]),3),None,None]
meta['quelle']=meta['quelle'].split('; Zensus')[0]+'; Zensus 2022, Statistische Ämter des Bundes und der Länder, 1-km-Gitter über z22data (J. Lieth)'
json.dump(meta,open(A+'ebenen.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(K,open(A+'kreise.json','w'),ensure_ascii=False,separators=(',',':'))
print('fehlende Werte',{i:sum(k['v'][i][0] is None for k in K) for i,*_ in defs})
