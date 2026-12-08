import json,csv,collections
A='/home/claude/lagebild/site/api/v1/'
meta=json.load(open(A+'ebenen.json')); K=json.load(open(A+'kreise.json'))
meta['ebenen']=[l for l in meta['ebenen'] if not l['id'].startswith('unfall')]
for l in meta['ebenen']: l.update(gruppe='Kriminalität',jahr=2025,wort='Fälle',aq=True)
acc=collections.defaultdict(lambda:[0,0])
for x in csv.DictReader(open('/home/claude/dl/germany-accident-blackspots/dashboard/powerbi/data/FactKreisYear.csv',encoding='utf-8-sig')):
    if x['Year']!='2024': continue
    a='16063' if x['KreisAGS']=='16056' else x['KreisAGS']; n=int(x['AccidentCount'])
    acc[a][0]+=n
    if x['SeverityCode'] in ('1','2'): acc[a][1]+=n
print('Unfälle 2024',sum(v[0] for v in acc.values()),'erwartet 268519; schwer',sum(v[1] for v in acc.values()),'Kreise',len(acc), 'fehlend',[k['name'] for k in K if k['ags'] not in acc], 'fremd',set(acc)-{k['ags'] for k in K})
H='Quelle: Unfallatlas der Statistischen Ämter, Unfälle mit Personenschaden 2024. Ein Vergleichsjahr ist nicht hinterlegt.'
meta['ebenen']+=[
 dict(id='unfall',schluessel='',name='Verkehrsunfälle',text='Polizeilich erfasste Straßenverkehrsunfälle mit Personenschaden',trend=False,hinweis=H,gruppe='Verkehr',jahr=2024,wort='Unfälle',aq=False),
 dict(id='unfall_schwer',schluessel='',name='Schwere Unfälle',text='Unfälle mit Getöteten oder Schwerverletzten',trend=False,hinweis=H,gruppe='Verkehr',jahr=2024,wort='Unfälle',aq=False)]
for k in K:
    v=acc.get(k['ags'],[None,None]); k['v']['unfall']=[v[0],None,None]; k['v']['unfall_schwer']=[v[1],None,None]
meta['quelle']+='; Unfallatlas, Statistische Ämter des Bundes und der Länder, 2024, aufbereitet von R. Rana (germany-accident-blackspots)'
json.dump(meta,open(A+'ebenen.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(K,open(A+'kreise.json','w'),ensure_ascii=False,separators=(',',':'))
b=[k for k in K if k['name']=='Berlin'][0]; print('Berlin',b['v']['unfall'],round(b['v']['unfall'][0]/b['pop']*1e5))
