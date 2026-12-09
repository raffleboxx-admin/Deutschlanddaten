p='site/index.html'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:70],s.count(a)); s=s.replace(a,b)
rep("const val={hz:(k,l)=>{const v=k.v[l];return v[0]==null?null:v[0]/k.pop*1e5},","const val={hz:(k,l)=>{const v=k.v[l];return v[0]==null?null:(byId[l].art==='wert'?v[0]:v[0]/k.pop*1e5)},")
rep("aq:(k,l)=>{const v=k.v[l];return v[0]==null||v[0]<MIN?null:v[1]/v[0]*100}};","aq:(k,l)=>{const v=k.v[l];return !byId[l].aq||v[0]==null||v[0]<MIN?null:v[1]/v[0]*100}};\nconst isW=l=>l.art==='wert', bundHz=l=>isW(l)?l.bund:bund.v[l.id][0]/bund.pop*1e5;\nconst fv=(l,v)=>isW(l)?v.toLocaleString('de-DE',{minimumFractionDigits:l.dez,maximumFractionDigits:l.dez}):(v<10?f1.format(v):fmt(v));\nconst unitLine=l=>isW(l)?l.einheit+', Zensus '+l.jahr:l.wort+' je 100.000 Einwohner, '+l.jahr, suffix=l=>isW(l)?' '+l.einheit:' je 100.000';")
rep("const show={hz:v=>fmt(v),","const show={hz:v=>fv(byId[S.layer],v),")
rep("const mlab=l=>S.metric==='hz'?l.wort+' je 100.000 Einwohner':MLAB[S.metric], keyTag=l=>l.schluessel?'<span class=\"key\">PKS '+esc(l.schluessel)+'</span>':'<span class=\"key\">Unfallatlas</span>';",
    "const mlab=l=>S.metric==='hz'?(isW(l)?l.einheit:l.wort+' je 100.000 Einwohner'):MLAB[S.metric], keyTag=l=>'<span class=\"key\">'+(l.schluessel?'PKS '+esc(l.schluessel):l.gruppe==='Wohnen'?'Zensus 2022':'Unfallatlas')+'</span>';")
rep("(v==null?'zu wenige Fälle':show[S.metric](v)+(S.metric==='hz'?' je 100.000':''))","(v==null?'zu wenige Fälle':show[S.metric](v)+(S.metric==='hz'?suffix(byId[S.layer]):''))")
rep("const cap=d3.quantile(ok.slice().sort(d3.ascending),.98)||1,H0=62000;\n  H=cur.map(v=>v==null?600:Math.max(600,S.metric==='trend'?Math.min(Math.abs(v),60)/60*H0*.85:S.metric==='aq'?Math.min(v,100)/100*H0*.7:Math.min(v/cap,1.3)*H0));",
    "const cap=d3.quantile(ok.slice().sort(d3.ascending),.98)||1,H0=62000,lo0=isW(byId[S.layer])?d3.min(ok):0;\n  H=cur.map(v=>v==null?600:Math.max(600,S.metric==='trend'?Math.min(Math.abs(v),60)/60*H0*.85:S.metric==='aq'?Math.min(v,100)/100*H0*.7:(lo0?.1+.9*Math.min((v-lo0)/(cap-lo0),1.25):Math.min(v/cap,1.3))*H0));")
rep("if(S.metric==='trend'){lo=-60;hi=60}else if(S.metric==='aq'){lo=0;hi=100}else{lo=0;hi=d3.quantile(vals.slice().sort(d3.ascending),.985)}","if(S.metric==='trend'){lo=-60;hi=60}else if(S.metric==='aq'){lo=0;hi=100}else{lo=isW(byId[S.layer])?d3.min(vals):0;hi=d3.quantile(vals.slice().sort(d3.ascending),.985)}")
rep("<span>je 100.000</span>","<span>Wert</span>")
rep("const hz=val.hz(k,l.id), b=bund.v[l.id][0]/bund.pop*1e5, r=hz/b,","const b=bundHz(l), hz=isBund?b:val.hz(k,l.id), r=hz/b,")
rep("<span class=\"v\">'+(hz<10?f1.format(hz):fmt(hz))+'</span>'","<span class=\"v\">'+fv(l,hz)+'</span>'")
rep("<p class=\"big num\">'+fmt(b[0]/bund.pop*1e5)+'<small>'+l.wort+' je 100.000 Einwohner, '+l.jahr+'</small></p>'+","<p class=\"big num\">'+fv(l,bundHz(l))+'<small>'+unitLine(l)+'</small></p>'+")
rep("'. '+fmt(b[0])+' '+l.wort+' in den Kreistabellen'+(l.aq?', '+fmt(b[1]/b[0]*100)+' % davon aufgeklärt':'')+'. Ort","'. '+(isW(l)?'':fmt(b[0])+' '+l.wort+' in den Kreistabellen'+(l.aq?', '+fmt(b[1]/b[0]*100)+' % davon aufgeklärt':'')+'. ')+'Ort")
rep("r=hz/(bund.v[l.id][0]/bund.pop*1e5),","r=hz/bundHz(l),")
rep("per=v[0]?k.pop/v[0]:null;","per=v[0]&&!isW(l)?k.pop/v[0]:null;")
rep("<p class=\"big num\">'+(hz<10?f1.format(hz):fmt(hz))+'<small>'+l.wort+' je 100.000 Einwohner, '+l.jahr+'</small></p>'+","<p class=\"big num\">'+fv(l,hz)+'<small>'+unitLine(l)+'</small></p>'+")
rep("'<p class=\"plain\">'+fmt(v[0])+' erfasste '+l.wort+' bei '+fmt(k.pop)+' Einwohnern'+(per?', rechnerisch einer je '+fmt(per)+' Einwohner im Jahr':'')+'.</p>'+",
    "'<p class=\"plain\">'+(isW(l)?esc(l.text)+'. Bundesweit: '+fv(l,l.bund)+' '+esc(l.einheit)+'.':fmt(v[0])+' erfasste '+l.wort+' bei '+fmt(k.pop)+' Einwohnern'+(per?', rechnerisch einer je '+fmt(per)+' Einwohner im Jahr':'')+'.')+'</p>'+")
rep("<li>Verkehrsunfälle stammen aus dem Unfallatlas 2024 und zählen nur Unfälle mit Verletzten oder Getöteten.</li>","<li>Verkehrsunfälle stammen aus dem Unfallatlas 2024 und zählen nur Unfälle mit Verletzten oder Getöteten.</li><li>Miete, Leerstand, Heizung und Alter stammen aus dem Zensus vom Mai 2022. Mieten sind Bestandsmieten, keine Angebotspreise von heute.</li>")
rep("Kreisgrenzen: © GeoBasis-DE / BKG (VG250).","Wohnen: Zensus 2022, Statistische Ämter des Bundes und der Länder, dl-de/by-2-0, aus dem 1-km-Gitter (z22data, J. Lieth) auf Kreise hochgerechnet; unterdrückte Zellen fehlen, daher leichte Abweichungen von amtlichen Kreiswerten möglich. Kreisgrenzen: © GeoBasis-DE / BKG (VG250).")
rep("Kriminalität und Verkehrsunfälle in allen 400 Kreisen","Kriminalität, Verkehr und Wohnen in allen 400 Kreisen")
rep("Zusätzlich Verkehrsunfälle mit Personenschaden 2024.","Zusätzlich Verkehrsunfälle 2024 sowie Miete, Leerstand, Heizungsart und Durchschnittsalter aus dem Zensus 2022.")
open(p,'w',encoding='utf-8').write(s)
