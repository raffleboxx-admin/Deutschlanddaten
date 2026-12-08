import json
s=open('site/index.html',encoding='utf-8').read(); A='site/api/v1/'
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:70],s.count(a)); s=s.replace(a,b)
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
emb=lambda n:open(A+n+'.json',encoding='utf-8').read().replace('</','<\\/')
# Daten einbetten statt nachladen
cut("try{\n  [meta,K,topo]=await Promise.all(","const L=meta.ebenen","const rd=id=>JSON.parse(document.getElementById(id).textContent);\nmeta=rd('d-ebenen');K=rd('d-kreise');topo=rd('d-karte');\n")
rep('<script src="https://unpkg.com/deck.gl@8.9.36/dist.min.js"></script>','<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
    '<script type="application/json" id="d-ebenen">'+emb('ebenen')+'</script>\n<script type="application/json" id="d-kreise">'+emb('kreise')+'</script>\n<script type="application/json" id="d-karte">'+emb('karte')+'</script>\n<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>')
rep('<link rel="preconnect" href="https://fonts.googleapis.com">','<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">\n<link rel="preconnect" href="https://fonts.googleapis.com">')
rep("#map{position:absolute;inset:0;touch-action:none}","#map{position:absolute;inset:0}\n.maplibregl-ctrl-attrib{background:#0b1020cc!important;color:#98a1bd;font:11px var(--body)}.maplibregl-ctrl-attrib a{color:#c9cfe2}\n.maplibregl-ctrl-bottom-right{bottom:0;right:0}")
rep('<button id="zrot" aria-pressed="true" aria-label="Karte langsam drehen" title="Langsam drehen">⟳</button>','<button id="zrot" aria-pressed="true" aria-label="Karte langsam drehen" title="Langsam drehen">⟳</button><button id="zinf" aria-pressed="true" aria-label="Strom- und Datenleitungen zeigen" title="Strom- und Datenleitungen ein- oder ausblenden">⚡</button>')
rep('placeholder="PLZ oder Ort, z. B. 50667 oder Freiburg"','placeholder="Adresse, PLZ oder Ort, z. B. Marienplatz 1 München"')
rep('aria-label="Postleitzahl oder Ort suchen"','aria-label="Adresse, Postleitzahl oder Ort suchen"')
rep("Ziehen verschiebt, Rechtsklick oder zwei Finger drehen.</div>'","Hineinzoomen zeigt Straßen, Häuser in 3D und Leitungen. Rechtsklick oder zwei Finger drehen.</div>'")
rep("Ort oder Postleitzahl oben eingeben oder einen Kreis antippen.","Adresse oben eingeben oder einen Kreis antippen.")
rep("Orte und Postleitzahlen: GeoNames, CC BY 4.0.<br>Alle Daten als JSON: <code>api/v1/ebenen.json</code> · <code>kreise.json</code> · <code>orte.json</code> · <code>karte.json</code>",
    "Straßenkarte und Gebäude: OpenFreeMap, © OpenMapTiles, Daten von OpenStreetMap-Mitwirkenden. Strom- und Datenleitungen: Open Infrastructure Map auf Basis von OpenStreetMap; erfasst ist nur, was Freiwillige kartiert haben. Die Adresssuche schickt die Eingabe an den Dienst Photon von komoot.")
cut("// Karte (3D)\n","// Farbskala\n","""// Karte (Straßenkarte mit 3D)
const fc=topojson.feature(topo,topo.objects.kreise);
fc.features.forEach(f=>{f.i=byAgs[f.properties.ags];f.c=d3.geoCentroid(f);f.bb=d3.geoBounds(f)});
const featOf=[];fc.features.forEach(f=>featOf[f.i]=f);
const SMALL=matchMedia('(max-width:900px)').matches;
const HOME={longitude:10.4,latitude:SMALL?50.6:51.0,zoom:SMALL?4.5:5.25,pitch:48,bearing:-12};
let map=null,ready=false,risen=false,flat=false,infra=true,marker=null,H=[],orbit=!matchMedia('(prefers-reduced-motion:reduce)').matches;
const KL=['k3d','kfill','kline','ksel'], INF=[];
const gj=()=>({type:'FeatureCollection',features:fc.features.map(f=>({type:'Feature',geometry:f.geometry,properties:{i:f.i,c:cur[f.i]==null?NODATA:scale(cur[f.i]),h:risen?H[f.i]:0}}))});
function draw3d(){if(!ready)return;map.getSource('kreise').setData(gj());map.setFilter('ksel',['==',['get','i'],S.sel==null?-1:S.sel]);
  if(marker){marker.remove();marker=null}
  if(S.pin)marker=new maplibregl.Marker({color:'#ffd166'}).setLngLat([S.pin.lon,S.pin.lat]).addTo(map)}
function kreisAt(lon,lat){const p=[lon,lat];for(const f of fc.features){const b=f.bb;if(lon>=b[0][0]&&lon<=b[1][0]&&lat>=b[0][1]&&lat<=b[1][1]&&d3.geoContains(f,p))return f.i}return null}
try{
  map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/dark',center:[HOME.longitude,HOME.latitude],zoom:HOME.zoom,pitch:HOME.pitch,bearing:HOME.bearing,maxPitch:70,minZoom:4,maxBounds:[[-2,43],[23,59]],cooperativeGestures:SMALL,attributionControl:{compact:true}});
  map.on('error',e=>{(window.__maperr=window.__maperr||[]).push(String(e&&e.error&&e.error.message||e))});
  map.on('load',()=>{
    const st=map.getStyle(),sym=st.layers.find(l=>l.type==='symbol'),before=sym?sym.id:undefined,vs=Object.entries(st.sources).find(([k,v])=>v.type==='vector');
    const add=(l,b)=>{try{map.addLayer(l,b);return true}catch(e){return false}};
    map.addSource('kreise',{type:'geojson',data:gj()});
    add({id:'k3d',type:'fill-extrusion',source:'kreise',maxzoom:9.2,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-height':['interpolate',['linear'],['zoom'],5,['get','h'],9.2,['*',['get','h'],.05]],'fill-extrusion-opacity':.93,'fill-extrusion-vertical-gradient':true}},before);
    add({id:'kfill',type:'fill',source:'kreise',minzoom:9.2,paint:{'fill-color':['get','c'],'fill-opacity':['interpolate',['linear'],['zoom'],9.2,.55,12,.22,15,.1]}},before);
    add({id:'kline',type:'line',source:'kreise',minzoom:7,paint:{'line-color':'#eef0f7','line-opacity':.35,'line-width':1}},before);
    add({id:'ksel',type:'line',source:'kreise',filter:['==',['get','i'],-1],paint:{'line-color':'#ffffff','line-width':3}});
    if(vs)add({id:'b3d',type:'fill-extrusion',source:vs[0],'source-layer':'building',minzoom:13.5,paint:{'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],6],0,'#2b3558',30,'#55659f',120,'#ffd166'],
      'fill-extrusion-height':['coalesce',['get','render_height'],6],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.9}});
    try{map.addSource('oim',{type:'vector',url:'https://openinframap.org/map.json'});
      [{id:'i-sub',type:'fill','source-layer':'power_substation',minzoom:11,paint:{'fill-color':'#ffb347','fill-opacity':.35}},
       {id:'i-pl',type:'line','source-layer':'power_line',minzoom:7,paint:{'line-color':'#ffb347','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],7,.6,14,2.2]}},
       {id:'i-pt',type:'circle','source-layer':'power_tower',minzoom:13,paint:{'circle-color':'#ffb347','circle-radius':2.2}},
       {id:'i-dc',type:'fill','source-layer':'telecoms_data_center',minzoom:9,paint:{'fill-color':'#4dd6ff','fill-opacity':.5}},
       {id:'i-tl',type:'line','source-layer':'telecoms_communication_line',minzoom:7,paint:{'line-color':'#4dd6ff','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],7,.6,14,2],'line-dasharray':[3,2]}},
       {id:'i-tm',type:'circle','source-layer':'telecoms_mast',minzoom:11,paint:{'circle-color':'#4dd6ff','circle-radius':3,'circle-stroke-color':'#0b1020','circle-stroke-width':1}}
      ].forEach(l=>{if(add({...l,source:'oim'}))INF.push(l.id)});
    }catch(e){}
    ready=true;draw3d();setTimeout(()=>{risen=true;draw3d()},300);
    const hit=e=>{const f=map.queryRenderedFeatures(e.point,{layers:['k3d','kfill'].filter(id=>map.getLayer(id))});return f.length?f[0].properties.i:null};
    map.on('click',e=>{const i=hit(e);if(i!=null){stopOrbit();select(i,null,false)}});
    const tip=$('#tip');
    map.on('mousemove',e=>{const i=map.getZoom()<11?hit(e):null;if(i==null){tip.style.opacity=0;map.getCanvas().style.cursor='';return}const v=cur[i];map.getCanvas().style.cursor='pointer';
      tip.innerHTML='<b>'+esc(K[i].name)+'</b>'+(v==null?'zu wenige Fälle':show[S.metric](v)+(S.metric==='hz'?suffix(byId[S.layer]):''));tip.style.opacity=1;
      tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,e.originalEvent.clientX+14)+'px';tip.style.top=(e.originalEvent.clientY+16)+'px'});
    map.on('mouseout',()=>tip.style.opacity=0);
    ['dragstart','zoomstart','rotatestart','pitchstart'].forEach(ev=>map.on(ev,e=>{if(e.originalEvent)stopOrbit()}));
  });
}catch(e){map=null;$('#map').innerHTML='<p class="nogl">Die Karte braucht WebGL, das dieser Browser gerade nicht bereitstellt. Suche und Kreisakte rechts funktionieren trotzdem.</p>'}
function go(t,ms){if(!map)return;const o={duration:ms||900,essential:true};if(t.longitude!=null)o.center=[t.longitude,t.latitude];['zoom','pitch','bearing'].forEach(k=>{if(t[k]!=null)o[k]=t[k]});(o.center?map.flyTo(o):map.easeTo(o))}
function stopOrbit(){if(orbit){orbit=false;$('#zrot').setAttribute('aria-pressed',false)}}
(function spin(){if(orbit&&ready&&risen&&!document.hidden&&!map.isMoving())map.setBearing(map.getBearing()+.05);requestAnimationFrame(spin)})();
$('#zrot').setAttribute('aria-pressed',orbit);
$('#zrot').onclick=()=>{orbit=!orbit;$('#zrot').setAttribute('aria-pressed',orbit)};
$('#zin').onclick=()=>{stopOrbit();if(map)map.zoomIn()};
$('#zout').onclick=()=>{stopOrbit();if(map)map.zoomOut()};
$('#zre').onclick=()=>{stopOrbit();go(flat?{...HOME,pitch:0,bearing:0}:HOME,1400)};
$('#z3d').onclick=()=>{flat=!flat;stopOrbit();$('#z3d').setAttribute('aria-pressed',!flat);if(!ready)return;
  map.setLayoutProperty('k3d','visibility',flat?'none':'visible');if(map.getLayer('b3d'))map.setLayoutProperty('b3d','visibility',flat?'none':'visible');
  map.setLayerZoomRange('kfill',flat?0:9.2,24);go(flat?{pitch:0,bearing:0}:{pitch:HOME.pitch,bearing:HOME.bearing},700)};
$('#zinf').onclick=()=>{infra=!infra;$('#zinf').setAttribute('aria-pressed',infra);if(ready)INF.forEach(id=>map.setLayoutProperty(id,'visibility',infra?'visible':'none'))};
function flyTo(f,pin){if(pin)return go({longitude:pin.lon,latitude:pin.lat,zoom:pin.z||16.2,pitch:flat?0:60},2200);
  const [[x0,y0],[x1,y1]]=f.bb,z=Math.max(7.4,Math.min(10.5,Math.log2(360/Math.max(x1-x0,(y1-y0)*1.6))-.6));go({longitude:f.c[0],latitude:f.c[1],zoom:z,pitch:flat?0:50},1600)}

""")
cut("// Suche\n","// Start\n","""// Suche (Adressen über Photon)
const q=$('#q'),hits=$('#hits'); let res=[],act=0,seq=0,tmr=null,fail=false;
async function search(){
  const raw=q.value.trim(); res=[];act=0;fail=false;
  if(raw.length<3){draw();return}
  const my=++seq;
  try{
    const r=await fetch('https://photon.komoot.io/api/?q='+encodeURIComponent(raw)+'&lang=de&limit=8&bbox=5.8,47.2,15.1,55.1');
    if(!r.ok)throw new Error(r.status); const j=await r.json(); if(my!==seq)return;
    res=j.features.filter(f=>f.properties.countrycode==='DE').map(f=>{const p=f.properties,[lon,lat]=f.geometry.coordinates,str=p.street?p.street+(p.housenumber?' '+p.housenumber:''):'';
      const fine=!!(p.housenumber||p.street||['house','street'].includes(p.type)), a=[p.name,str].filter(Boolean).join(', ')||p.city||p.county||raw;
      return {a:a,b:[p.postcode,p.city&&p.city!==a?p.city:(p.county||''),p.state].filter(Boolean).join(' · '),pin:{lon:lon,lat:lat,label:a,z:fine?16.2:(p.type==='city'||p.type==='county'?10.5:13)}}}).slice(0,7);
  }catch(e){if(my!==seq)return;fail=true}
  draw(true);
}
function draw(tried){
  hits.innerHTML=res.length?res.map((r,j)=>'<li role="option" data-j="'+j+'" aria-selected="'+(j===act)+'"><b>'+esc(r.a)+'</b><i>'+esc(r.b)+'</i></li>').join(''):(tried?'<li class="none">'+(fail?'Die Adresssuche ist gerade nicht erreichbar. Bitte später erneut versuchen oder einen Kreis auf der Karte antippen.':'Nichts gefunden. Schreibweise prüfen oder Ort ergänzen.')+'</li>':'');
  q.parentNode.setAttribute('aria-expanded',!!hits.innerHTML);
}
function pick(j){const r=res[j];if(!r)return;const i=kreisAt(r.pin.lon,r.pin.lat);q.value=r.a;hits.innerHTML='';res=[];q.blur();
  if(i==null){stopOrbit();S.pin=r.pin;draw3d();flyTo(null,r.pin);return}select(i,r.pin,true)}
q.oninput=()=>{clearTimeout(tmr);tmr=setTimeout(search,280)}; q.onfocus=()=>{if(q.value.trim().length>2)search()};
q.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();act=(act+(e.key==='ArrowDown'?1:-1)+res.length)%Math.max(1,res.length);draw()}else if(e.key==='Enter'){e.preventDefault();pick(act)}else if(e.key==='Escape'){hits.innerHTML='';res=[]}};
hits.onmousedown=e=>{const li=e.target.closest('[data-j]');if(li){e.preventDefault();pick(+li.dataset.j)}};
document.addEventListener('click',e=>{if(!e.target.closest('.search')){hits.innerHTML='';res=[]}});

""")
rep("\nsetTimeout(()=>{risen=true;draw3d()},250);","")
rep("  if(f&&fly)flyTo(f,pin); else if(!f)go(flat?{...HOME,pitch:0,bearing:0}:HOME); else draw3d();","  draw3d(); if(f&&fly)flyTo(f,pin); else if(!f)go(flat?{...HOME,pitch:0,bearing:0}:HOME,1400);")
rep('<meta name="claude:search"','<meta name="description"')
open('out/Lagebild-Strassenkarte.html','w',encoding='utf-8').write(s); print(len(s))
