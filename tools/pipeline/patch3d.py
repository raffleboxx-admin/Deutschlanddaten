p='site/index.html'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:60],s.count(a)); s=s.replace(a,b)
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
cut("#map{display:block;", ".metric{position:absolute", """#map{position:absolute;inset:0;touch-action:none}
#map canvas{outline:none}
.nogl{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;color:var(--mute)}
.grp{flex:none;align-self:center;margin:0 2px 0 8px;font:500 11px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}
.grp:first-child{margin-left:0}
""")
rep(".zoom button{width:34px;height:34px;border:1px solid var(--line);border-radius:8px;background:#0b1020cc;font-size:18px;line-height:1}",
    ".zoom button{width:38px;height:34px;border:1px solid var(--line);border-radius:8px;background:#0b1020cc;font-size:17px;line-height:1}.zoom button[aria-pressed=true]{background:#28315a}.zoom .t{font:600 12px var(--body)}")
cut('<svg id="map"','<div class="metric"','<div id="map" role="application" aria-label="Deutschlandkarte in 3D: Kreise als Säulen, Höhe und Farbe zeigen den gewählten Wert"></div>\n    ')
rep('<div class="zoom"><button id="zin" aria-label="Hineinzoomen">+</button><button id="zout" aria-label="Herauszoomen">−</button><button id="zre" aria-label="Ganz Deutschland zeigen" title="Ganz Deutschland">⌂</button></div>',
    '<div class="zoom"><button id="zin" aria-label="Hineinzoomen">+</button><button id="zout" aria-label="Herauszoomen">−</button><button id="zre" aria-label="Ganz Deutschland zeigen" title="Ganz Deutschland">⌂</button><button id="z3d" class="t" aria-pressed="true" title="Zwischen 3D und flacher Karte wechseln">3D</button><button id="zrot" aria-pressed="true" aria-label="Karte langsam drehen" title="Langsam drehen">⟳</button></div>')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js"></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js"></script>\n<script src="https://unpkg.com/deck.gl@8.9.36/dist.min.js"></script>')
cut("// Karte\n","// Farbskala\n","""// Karte (3D)
const fc=topojson.feature(topo,topo.objects.kreise);
fc.features.forEach(f=>{f.i=byAgs[f.properties.ags];f.c=d3.geoCentroid(f)});
const featOf=[];fc.features.forEach(f=>featOf[f.i]=f);
const laender=topojson.mesh(topo,topo.objects.laender,(a,b)=>a!==b);
const rgb=h=>[1,3,5].map(o=>parseInt(h.slice(o,o+2),16));
const HOME={longitude:10.4,latitude:50.75,zoom:matchMedia('(max-width:900px)').matches?4.75:5.35,pitch:50,bearing:-14};
const LIM={minZoom:4,maxZoom:10.5,maxPitch:68};
let vs={...HOME,...LIM},dk=null,risen=false,flat=false,orbit=!matchMedia('(prefers-reduced-motion:reduce)').matches,H=[];
const CITY=[['Berlin'],['Hamburg'],['München'],['Köln'],['Frankfurt am Main','Frankfurt'],['Stuttgart'],['Leipzig'],['Dresden'],['Region Hannover','Hannover'],['Nürnberg'],['Bremen'],['Dortmund'],['Rostock'],['Kiel'],['Erfurt'],['Saarbrücken'],['Freiburg im Breisgau','Freiburg'],['Magdeburg'],['Kassel'],['Münster']]
  .map(([n,t])=>{const i=K.findIndex(k=>k.name===n&&(k.bez.includes('Stadt')||n.startsWith('Region'))),j=i<0?K.findIndex(k=>k.name===n):i;return j<0?null:{t:t||n,p:featOf[j].c}}).filter(Boolean);
const zs=()=>Math.pow(2,5.35-vs.zoom);
function layers(){
  const D=deck,sel=S.sel;
  const fill=f=>{if(f.i===sel)return [255,255,255];const v=cur[f.i];return rgb(v==null?NODATA:scale(v))};
  const out=[new D.GeoJsonLayer({id:'k',data:fc.features,pickable:true,extruded:!flat,stroked:flat,filled:true,getFillColor:fill,getElevation:f=>risen?H[f.i]:0,elevationScale:zs(),
      getLineColor:[11,16,32],lineWidthMinPixels:.7,autoHighlight:true,highlightColor:[255,255,255,70],
      material:{ambient:.5,diffuse:.65,shininess:24,specularColor:[70,74,110]},
      transitions:{getElevation:{duration:900,easing:d3.easeCubicOut},getFillColor:450},
      updateTriggers:{getFillColor:[S.layer,S.metric,sel],getElevation:[S.layer,S.metric,risen]},
      onClick:o=>{if(o.object){stopOrbit();select(o.object.i,null,false)}}})];
  if(flat){out.push(new D.GeoJsonLayer({id:'l',data:laender,stroked:true,filled:false,getLineColor:[11,16,32],lineWidthMinPixels:1.8}));
    if(sel!=null)out.push(new D.GeoJsonLayer({id:'s',data:[featOf[sel]],stroked:true,filled:false,getLineColor:[255,255,255],lineWidthMinPixels:2.5}))}
  if(S.pin)out.push(new D.ColumnLayer({id:'p',data:[S.pin],getPosition:d=>[d.lon,d.lat],diskResolution:16,radius:1700*zs(),extruded:true,getElevation:flat?2000:150000*zs(),getFillColor:[255,255,255,235],material:false}));
  out.push(new D.TextLayer({id:'t',data:CITY,getPosition:d=>d.p,getText:d=>d.t,getSize:12.5,getColor:[238,240,247,vs.zoom>7.6?0:215],fontFamily:'Albert Sans, system-ui, sans-serif',fontWeight:600,characterSet:'auto',
      fontSettings:{sdf:true,radius:12,cutoff:.18},outlineWidth:4,outlineColor:[11,16,32,255],getPixelOffset:[0,-10],parameters:{depthTest:false},updateTriggers:{getColor:[vs.zoom>7.6]}}));
  return out;
}
const draw3d=()=>{if(dk)dk.setProps({layers:layers()})};
try{
  const D=deck;
  dk=new D.DeckGL({container:'map',map:false,viewState:vs,controller:{dragRotate:true,touchRotate:true,doubleClickZoom:true},
    effects:[new D.LightingEffect({a:new D.AmbientLight({color:[255,255,255],intensity:1.5}),d:new D.DirectionalLight({color:[255,244,228],intensity:1.7,direction:[-3,-5,-4]})})],
    onViewStateChange:({viewState,interactionState:st})=>{if(st&&(st.isDragging||st.isZooming||st.isPanning||st.isRotating))stopOrbit();vs={...viewState,...LIM};dk.setProps({viewState:vs,layers:layers()})},
    getTooltip:({object})=>{if(!object||object.i==null)return null;const v=cur[object.i];return {html:'<b style="display:block">'+esc(K[object.i].name)+'</b>'+(v==null?'zu wenige Fälle':show[S.metric](v)+(S.metric==='hz'?' je 100.000':'')),
      style:{background:'#fff',color:'#11172b',borderRadius:'7px',padding:'7px 10px',fontSize:'13px',lineHeight:'1.3',fontFamily:'inherit',boxShadow:'0 8px 24px #0008'}}},
    onError:()=>{}});
}catch(e){dk=null;$('#map').innerHTML='<p class="nogl">Die 3D-Karte braucht WebGL, das dieser Browser gerade nicht bereitstellt. Suche, Rangliste und Kreisakte rechts funktionieren trotzdem.</p>'}
function go(t,ms){vs={...vs,...t,...LIM,transitionDuration:ms||900,transitionInterpolator:new deck.FlyToInterpolator({speed:1.4}),transitionEasing:d3.easeCubicInOut};if(dk)dk.setProps({viewState:vs,layers:layers()})}
function stopOrbit(){if(orbit){orbit=false;$('#zrot').setAttribute('aria-pressed',false)}}
(function spin(){if(orbit&&dk&&risen&&!document.hidden){vs={...vs,bearing:vs.bearing+.05,transitionDuration:0};dk.setProps({viewState:vs})}requestAnimationFrame(spin)})();
$('#zrot').setAttribute('aria-pressed',orbit);
$('#zrot').onclick=()=>{orbit=!orbit;$('#zrot').setAttribute('aria-pressed',orbit)};
$('#zin').onclick=()=>{stopOrbit();go({zoom:Math.min(LIM.maxZoom,vs.zoom+.8)},350)};
$('#zout').onclick=()=>{stopOrbit();go({zoom:Math.max(LIM.minZoom,vs.zoom-.8)},350)};
$('#zre').onclick=()=>{stopOrbit();go(flat?{...HOME,pitch:0,bearing:0}:HOME)};
$('#z3d').onclick=()=>{flat=!flat;stopOrbit();$('#z3d').setAttribute('aria-pressed',!flat);go(flat?{pitch:0,bearing:0}:{pitch:HOME.pitch,bearing:HOME.bearing},700)};
function flyTo(f,pin){const [[x0,y0],[x1,y1]]=d3.geoBounds(f),z=Math.max(6.6,Math.min(8.8,Math.log2(360/Math.max(x1-x0,(y1-y0)*1.6))-1.5));
  go({longitude:pin?pin.lon:f.c[0],latitude:pin?pin.lat:f.c[1],zoom:z,pitch:flat?0:52},1300)}

""")
rep("  else scale=d3.scaleQuantile(ok,S.metric==='aq'?AQ:SEQ);\n}",
    "  else scale=d3.scaleQuantile(ok,S.metric==='aq'?AQ:SEQ);\n  const cap=d3.quantile(ok.slice().sort(d3.ascending),.98)||1,H0=62000;\n  H=cur.map(v=>v==null?600:Math.max(600,S.metric==='trend'?Math.min(Math.abs(v),60)/60*H0*.85:S.metric==='aq'?Math.min(v,100)/100*H0*.7:Math.min(v/cap,1.3)*H0));\n}")
rep("  rescale(); paths.attr('fill',d=>cur[d.i]==null?NODATA:scale(cur[d.i]));","  rescale(); draw3d();")
rep("$('#legend').innerHTML='<strong>'+esc(l.name)+': '+MLAB[S.metric]+(S.metric!=='hz'?' in %':'')+'</strong>","$('#legend').innerHTML='<strong>'+esc(l.name)+' '+l.jahr+': '+mlab(l)+(S.metric!=='hz'?' in %':'')+'</strong>")
rep("zu wenige Fälle für eine Aussage</div>':'');","zu wenige Fälle für eine Aussage</div>':'')+'<div style=\"margin-top:6px\">Höhe und Farbe zeigen denselben Wert'+(S.metric==='trend'?' (Höhe: Stärke der Veränderung)':'')+'. Ziehen verschiebt, Rechtsklick oder zwei Finger drehen.</div>';")
rep("$('#layers').innerHTML=L.map(l=>'<button class=\"chip\"","$('#layers').innerHTML=L.map((l,j)=>(j===0||L[j-1].gruppe!==l.gruppe?'<span class=\"grp\">'+esc(l.gruppe)+'</span>':'')+'<button class=\"chip\"")
rep("function setLayer(id){S.layer=id; if(S.metric==='trend'&&!byId[id].trend)S.metric='hz'; sync()}","function setLayer(id){S.layer=id; if((S.metric==='trend'&&!byId[id].trend)||(S.metric==='aq'&&!byId[id].aq))S.metric='hz'; sync()}")
rep("if(b.dataset.m==='trend'){b.disabled=!byId[S.layer].trend;b.title=b.disabled?byId[S.layer].hinweis:''}","if(b.dataset.m==='trend'){b.disabled=!byId[S.layer].trend;b.title=b.disabled?byId[S.layer].hinweis:''}if(b.dataset.m==='aq')b.disabled=!byId[S.layer].aq")
rep("const MLAB={hz:'Fälle je 100.000 Einwohner',trend:'Veränderung der Häufigkeit 2019 bis 2025',aq:'Aufklärungsquote'};","const MLAB={hz:'Fälle je 100.000 Einwohner',trend:'Veränderung der Häufigkeit 2019 bis 2025',aq:'Aufklärungsquote'};\nconst mlab=l=>S.metric==='hz'?l.wort+' je 100.000 Einwohner':MLAB[S.metric], keyTag=l=>l.schluessel?'<span class=\"key\">PKS '+esc(l.schluessel)+'</span>':'<span class=\"key\">Unfallatlas</span>';")
rep("<span class=\"key\">PKS '+esc(l.schluessel)+'</span></div><p class=\"big num\">'+fmt(b[0]/bund.pop*1e5)+'<small>Fälle je 100.000 Einwohner, 2025</small></p>'+",
    "'+keyTag(l)+'</div><p class=\"big num\">'+fmt(b[0]/bund.pop*1e5)+'<small>'+l.wort+' je 100.000 Einwohner, '+l.jahr+'</small></p>'+")
rep("'. '+fmt(b[0])+' Fälle in den Kreistabellen, '+fmt(b[1]/b[0]*100)+' % davon aufgeklärt. Ort","'. '+fmt(b[0])+' '+l.wort+' in den Kreistabellen'+(l.aq?', '+fmt(b[1]/b[0]*100)+' % davon aufgeklärt':'')+'. Ort")
rep("'<h3>Höchste Werte · '+MLAB[S.metric]+'</h3>'","'<h3>Höchste Werte · '+mlab(l)+'</h3>'")
rep("<span class=\"key\">PKS '+esc(l.schluessel)+'</span></div><p class=\"big num\">'+(hz<10?f1.format(hz):fmt(hz))+'<small>Fälle je 100.000 Einwohner, 2025</small></p>'+",
    "'+keyTag(l)+'</div><p class=\"big num\">'+(hz<10?f1.format(hz):fmt(hz))+'<small>'+l.wort+' je 100.000 Einwohner, '+l.jahr+'</small></p>'+")
rep("'<p class=\"plain\">'+fmt(v[0])+' erfasste Fälle bei '+fmt(k.pop)+' Einwohnern'+(per?', rechnerisch ein Fall je '+fmt(per)+' Einwohner im Jahr':'')+'.</p>'+",
    "'<p class=\"plain\">'+fmt(v[0])+' erfasste '+l.wort+' bei '+fmt(k.pop)+' Einwohnern'+(per?', rechnerisch einer je '+fmt(per)+' Einwohner im Jahr':'')+'.</p>'+")
rep("(t==null?(l.trend?'zu wenige Fälle für Trend':'Trend nicht vergleichbar'):'Häufigkeit seit 2019')","(t==null?(l.trend?'zu wenige Fälle für Trend':'kein Vergleich mit 2019'):'Häufigkeit seit 2019')")
rep("'<p class=\"plain\" style=\"font-size:13.5px;color:var(--mute)\">Aufgeklärt: '+(aq==null?'bei so wenigen Fällen nicht aussagekräftig':fmt(aq)+' % der Fälle')+'.</p>'+","(l.aq?'<p class=\"plain\" style=\"font-size:13.5px;color:var(--mute)\">Aufgeklärt: '+(aq==null?'bei so wenigen Fällen nicht aussagekräftig':fmt(aq)+' % der Fälle')+'.</p>':'')+")
rep("<h3>Alle Delikte bundesweit</h3>","<h3>Alle Ebenen bundesweit</h3>")
rep("<h3>Alle Delikte in diesem Kreis</h3>","<h3>Alle Ebenen in diesem Kreis</h3>")
rep("<span>Delikt</span>","<span>Ebene</span>")
rep("<li>Gezählt wird, was die Polizei erfasst hat. Taten, die niemand anzeigt, fehlen.</li>","<li>Gezählt wird, was die Polizei erfasst hat. Taten, die niemand anzeigt, fehlen.</li><li>Verkehrsunfälle stammen aus dem Unfallatlas 2024 und zählen nur Unfälle mit Verletzten oder Getöteten.</li>")
rep("Kreisgrenzen: © GeoBasis-DE / BKG (VG250).","Verkehrsunfälle: Unfallatlas, Statistische Ämter des Bundes und der Länder, 2024, dl-de/by-2-0, Kreissummen aus dem Projekt germany-accident-blackspots (R. Rana); bezogen auf dieselbe Einwohnerzahl wie die Kriminalitätswerte. Kreisgrenzen: © GeoBasis-DE / BKG (VG250).")
cut("  const f=i==null?null:fc.features.find(f=>f.i===i);","  try{history.replaceState","""  const f=i==null?null:featOf[i];
  if(fly||pin)stopOrbit();
  if(f&&fly)flyTo(f,pin); else if(!f)go(flat?{...HOME,pitch:0,bearing:0}:HOME); else draw3d();
""")
cut("paths.on('click'","// Suche","")
rep("sync(); fromHash(); addEventListener('hashchange',fromHash);","sync(); if(fromHash())stopOrbit(); addEventListener('hashchange',fromHash);\nsetTimeout(()=>{risen=true;draw3d()},250);")
rep("Dunkle Nachtkarte mit leuchtender Farbskala.","Dunkle, drehbare 3D-Karte: jeder Kreis ist eine leuchtende Säule, deren Höhe den Wert zeigt. Zusätzlich Verkehrsunfälle mit Personenschaden 2024.")
open('site/index2.html','w',encoding='utf-8').write(s)
