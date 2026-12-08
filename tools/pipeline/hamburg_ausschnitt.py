import mapbox_vector_tile as mvt, math, json, os
from shapely.geometry import shape, Polygon, box
R='/home/claude/dl/hhu/'; W=(9.945,53.530,10.025,53.572); LON0,LAT0=9.9937,53.5511
KX=111320*math.cos(math.radians(LAT0)); KY=110574
def ll2t(lon,lat,z): n=2**z; return (lon+180)/360*n, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def loc(lon,lat): return (lon-LON0)*KX,(lat-LAT0)*KY
x0,y1=ll2t(W[0],W[1],13); x1,y0=ll2t(W[2],W[3],13)
B=[]; seen=set(); win=box(*loc(W[0],W[1]),*loc(W[2],W[3]))
for tx in range(int(x0),int(x1)+1):
    for ty in range(int(y0),int(y1)+1):
        p=f'{R}bld/13/{tx}/{ty}.pbf'
        if not os.path.exists(p): print('fehlt',tx,ty); continue
        d=mvt.decode(open(p,'rb').read(),default_options={'y_coord_down':True})['b']; E=d['extent']
        def tr(c):
            fx,fy=tx+c[0]/E, ty+c[1]/E; lon=fx/8192*360-180; lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*fy/8192)))); return loc(lon,lat)
        for f in d['features']:
            g=f['geometry']; polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
            for rings in polys:
                try: P=Polygon([tr(c) for c in rings[0]],[[tr(c) for c in r] for r in rings[1:]])
                except Exception: continue
                if not P.is_valid: P=P.buffer(0)
                if P.is_empty or P.area<8 or not win.contains(P.centroid): continue
                P=P.simplify(0.35)
                for Q in (P.geoms if P.geom_type=='MultiPolygon' else [P]):
                    if Q.area<8: continue
                    c=Q.centroid; key=(round(c.x),round(c.y),round(Q.area))
                    if key in seen: continue
                    seen.add(key)
                    ring=lambda r:[int(round(v*10)) for xy in list(r.coords)[:-1] for v in xy]
                    B.append([int(round(f['properties']['h']*10)),int(round(f['properties']['r']*10)),ring(Q.exterior)]+[ring(i) for i in Q.interiors])
net=json.load(open(R+'network.json')); tr_=json.load(open(R+'tracks.json'))
inw=lambda lon,lat: W[0]-.004<=lon<=W[2]+.004 and W[1]-.003<=lat<=W[3]+.003
ways=[]
for w in tr_['ways'].values():
    c=w['c']; pts=[(c[i],c[i+1]) for i in range(0,len(c),2)]
    if not any(inw(*p) for p in pts): continue
    ways.append({'c':[int(round(v*10)) for p in pts for v in loc(*p)],'lv':w['lv'],'est':w['est'],'l':w['lines']})
rail=set(l['name'] for l in net['lines'] if l['mode'] in('U_BAHN','S_BAHN','A_BAHN'))
st=[{'n':s['name'],'p':[round(v,1) for v in loc(s['lon'],s['lat'])],'l':[x for x in s['lines'] if x in rail]} for s in net['stations'] if W[0]<=s['lon']<=W[2] and W[1]<=s['lat']<=W[3] and any(x in rail for x in s['lines'])]
out={'origin':[LON0,LAT0],'window':W,'half':[round(v) for v in (win.bounds[0],win.bounds[1],win.bounds[2],win.bounds[3])],'b':B,'ways':ways,'stations':st,'colors':{k:v for k,v in net['colors'].items() if k in rail},
 'quellen':{'gebaeude':'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung: 3D-Gebäudemodell LoD2-DE, dl-de/by-2-0','gleise':'© OpenStreetMap-Mitwirkende, ODbL','linien':'hvv Fahrplandaten (GTFS), Transparenzportal Hamburg, dl-de/by-2-0, Stand '+net['feed'],'aufbereitung':'Kacheln und Netz aus dem Projekt HamburgUnderground3D (vulevu228)'}}
json.dump(out,open('site/hamburg.json','w'),ensure_ascii=False,separators=(',',':'))
import statistics
print('Gebäudeteile',len(B),'Punkte',sum(len(r)//2 for b in B for r in b[2:]),'Gleisabschnitte',len(ways),'Stationen',len(st),[s['n'] for s in st][:40])
print('höchste',sorted(b[1]/10 for b in B)[-5:],'median h',statistics.median(b[0]/10 for b in B),'Größe MB',os.path.getsize('site/hamburg.json')/1e6, 'Fenster m',out['half'], 'Levels',sorted(set(w['lv'] for w in ways)))
