s=open('/home/claude/lagebild/out/Lagebild-Strassenkarte.html',encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:70],s.count(a)); s=s.replace(a,b)
rep('</style>\n<section class="stage"',""".sunbar{position:absolute;right:16px;bottom:34px;display:flex;align-items:center;gap:10px;padding:8px 12px;background:#0b1020cc;border:1px solid var(--line);border-radius:10px;backdrop-filter:blur(6px);font-size:12.5px;color:var(--mute)}
.sunbar b{font:700 22px/1 var(--disp);color:var(--ink);font-variant-numeric:tabular-nums;min-width:48px}
.sunbar input{width:150px;accent-color:var(--glow)}.sunbar button{padding:4px 9px;border:1px solid var(--line);border-radius:999px;background:none;font-size:12px}
.legend{max-width:min(450px,calc(100% - 40px));bottom:34px}
@media (max-width:900px){.sunbar{right:12px;bottom:auto;top:54px;padding:6px 9px}.sunbar input{width:90px}.sunbar span{display:none}}
</style>
<section class="stage\"""")
rep('<div class="legend" id="legend"></div>','<div class="legend" id="legend"></div>\n    <div class="sunbar" title="Sonnenstand für die Kartenmitte: bestimmt, von wo die Gebäude beleuchtet werden"><button id="snow">Jetzt</button><b id="sclock">--:--</b><input type="range" id="smin" min="0" max="1439" step="5" aria-label="Uhrzeit für den Sonnenstand"><span id="stext"></span></div>')
rep("    try{map.addSource('oim',","""    try{map.addSource('hh',{type:'vector',tiles:[location.origin+location.pathname.replace(/[^/]*$/,'')+'tiles/hh/{z}/{x}/{y}.pbf'],minzoom:13,maxzoom:14,bounds:[9.7,53.38,10.33,53.75],attribution:'Gebäude Hamburg: LGV Hamburg, dl-de/by-2-0'});
      add({id:'hh3d',type:'fill-extrusion',source:'hh','source-layer':'b',minzoom:12.5,layout:{visibility:'none'},paint:{'fill-extrusion-color':['interpolate',['linear'],['get','h'],0,'#33406b',25,'#6475b8',70,'#b7a1c9',140,'#ffd166'],'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':.94,'fill-extrusion-vertical-gradient':true}});
    }catch(e){}
    try{map.addSource('oim',""")
rep("ready=true;draw3d();setTimeout(()=>{risen=true;draw3d()},300);","ready=true;draw3d();setTimeout(()=>{risen=true;draw3d()},300);initExtras();")
rep("'<h3>Alle Ebenen in diesem Kreis</h3>'","'<div id=\"live\"></div><h3>Alle Ebenen in diesem Kreis</h3>'")
rep("+READ;\n  }\n}\nfile.onclick","+READ;\n  }\n  loadLive();\n}\nfile.onclick")
rep("Die Adresssuche schickt die Eingabe an den Dienst Photon von komoot.","Gebäude in Hamburg: Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung, 3D-Gebäudemodell LoD2-DE, dl-de/by-2-0. Bahnnetz Hamburg: © OpenStreetMap-Mitwirkende (ODbL) und hvv Fahrplandaten (dl-de/by-2-0), aufbereitet im Projekt HamburgUnderground3D. Wetter: Deutscher Wetterdienst über Bright Sky. Wasserstände: Pegelonline der Wasserstraßen- und Schifffahrtsverwaltung des Bundes. Die Adresssuche schickt die Eingabe an den Dienst Photon von komoot.<br>Schnittstelle: <code>/api/v1/punkt?lat=53.55&amp;lon=9.99</code> · <code>/api/v1/kreis/02000</code> · <code>/api/live/wetter?lat=&amp;lon=</code> · <code>/api/live/pegel</code>")
rep("// Farbskala\n","""// Sonne, Hamburg-Ebenen und Live-Daten
const rad=Math.PI/180, hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0');
function sunPos(ms,lat,lon){const E=rad*23.4397,d=ms/864e5-.5+2440588-2451545,M=rad*(357.5291+.98560028*d),C=rad*(1.9148*Math.sin(M)+.02*Math.sin(2*M)+.0003*Math.sin(3*M)),Ls=M+C+rad*102.9372+Math.PI,
  dec=Math.asin(Math.sin(E)*Math.sin(Ls)),ra=Math.atan2(Math.sin(Ls)*Math.cos(E),Math.cos(Ls)),Hh=rad*(280.16+360.9856235*d)+rad*lon-ra,phi=rad*lat;
  return {az:Math.atan2(Math.sin(Hh),Math.cos(Hh)*Math.sin(phi)-Math.tan(dec)*Math.cos(phi)),alt:Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(Hh))}}
const tzf=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
const tparts=ms=>{const o={};tzf.formatToParts(new Date(ms)).forEach(p=>o[p.type]=+p.value);return o};
function berlinMs(y,m,d,min){let g=Date.UTC(y,m-1,d,0,min);for(let k=0;k<2;k++){const p=tparts(g);g-=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-Date.UTC(y,m-1,d,0,min)}return g}
let sunMin=720;
function setSun(){if(!ready)return;const n=tparts(Date.now()),c=map.getCenter(),p=sunPos(berlinMs(n.year,n.month,n.day,sunMin),c.lat,c.lng),alt=p.alt/rad,az=(((p.az/rad+180)%360)+360)%360,dayK=Math.max(0,Math.min(1,(alt+6)/12));
  try{map.setLight({anchor:'map',position:[1.5,az,Math.max(5,Math.min(88,90-alt))],intensity:.12+.45*dayK,color:alt>10?'#ffffff':alt>-2?'#ffc890':'#8fa8ff'})}catch(e){}
  $('#sclock').textContent=hhmm(sunMin);$('#stext').textContent=alt>0?'Sonne '+f1.format(alt)+'° hoch':alt>-6?'Dämmerung':'Nacht'}
function nowMin(){const n=tparts(Date.now());sunMin=n.hour*60+n.minute;$('#smin').value=sunMin;setSun()}
const HH=byAgs['02000'];
function swapBuildings(){if(!ready)return;const c=map.getCenter(),inHH=map.getZoom()>=12.5&&kreisAt(c.lng,c.lat)===HH,vis=(id,on)=>{if(map.getLayer(id))map.setLayoutProperty(id,'visibility',on&&!flat?'visible':'none')};
  vis('hh3d',inHH&&!!map.getSource('hh'));vis('b3d',!inHH||!map.getLayer('hh3d'))}
let pegelP=null; const getPegel=()=>pegelP||(pegelP=fetch('api/live/pegel').then(r=>r.ok?r.json():null).then(j=>j&&j.pegel||null).catch(()=>null));
const km=(a,b,c,d)=>{const x=(d-b)*rad*Math.cos((a+c)/2*rad),y=(c-a)*rad;return Math.hypot(x,y)*6371};
const zeit=iso=>{try{return new Date(iso).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'})+' Uhr'}catch(e){return ''}};
function initExtras(){
  $('#smin').oninput=e=>{sunMin=+e.target.value;setSun()};$('#snow').onclick=nowMin;nowMin();
  const add=l=>{try{map.addLayer(l)}catch(e){}}, font=(map.getStyle().layers.find(l=>l.type==='symbol'&&l.layout&&l.layout['text-font'])||{layout:{}}).layout['text-font'];
  fetch('hh/netz.json').then(r=>r.ok?r.json():Promise.reject()).then(g=>{
    map.addSource('hhnetz',{type:'geojson',data:g,attribution:'Bahnnetz Hamburg: © OpenStreetMap, hvv'});
    const line=['==',['geometry-type'],'LineString'],pt=['==',['geometry-type'],'Point'],w=['interpolate',['linear'],['zoom'],9,1,15,4.5];
    add({id:'hh-rail',type:'line',source:'hhnetz',minzoom:9,filter:['all',line,['>=',['get','lv'],0]],paint:{'line-color':['get','col'],'line-width':w}});
    add({id:'hh-tunnel',type:'line',source:'hhnetz',minzoom:9,filter:['all',line,['<',['get','lv'],0]],paint:{'line-color':['get','col'],'line-width':w,'line-opacity':.75,'line-dasharray':[2,1.5]}});
    add({id:'hh-st',type:'circle',source:'hhnetz',minzoom:11,filter:pt,paint:{'circle-radius':['interpolate',['linear'],['zoom'],11,2.5,15,6],'circle-color':'#ffffff','circle-stroke-color':'#0b1020','circle-stroke-width':1.5}});
    if(font)add({id:'hh-stn',type:'symbol',source:'hhnetz',minzoom:13,filter:pt,layout:{'text-field':['get','name'],'text-font':font,'text-size':11.5,'text-offset':[0,.9],'text-anchor':'top'},paint:{'text-color':'#ffffff','text-halo-color':'#0b1020','text-halo-width':1.4}});
  }).catch(()=>{});
  getPegel().then(list=>{if(!list||!list.length)return;
    map.addSource('pegel',{type:'geojson',data:{type:'FeatureCollection',features:list.map(p=>({type:'Feature',properties:{t:p.name+'\\n'+p.wert+' '+p.einheit},geometry:{type:'Point',coordinates:[p.lon,p.lat]}}))},attribution:'Pegel: Pegelonline (WSV)'});
    add({id:'pg',type:'circle',source:'pegel',minzoom:8,paint:{'circle-radius':4.5,'circle-color':'#4dd6ff','circle-stroke-color':'#0b1020','circle-stroke-width':1.5}});
    if(font)add({id:'pgt',type:'symbol',source:'pegel',minzoom:10.5,layout:{'text-field':['get','t'],'text-font':font,'text-size':11,'text-offset':[0,.8],'text-anchor':'top'},paint:{'text-color':'#bfefff','text-halo-color':'#0b1020','text-halo-width':1.4}})});
  map.on('moveend',()=>{swapBuildings();setSun()});swapBuildings();
}
let liveSeq=0;
async function loadLive(){const el=document.getElementById('live');if(!el||S.sel==null)return;const my=++liveSeq,f=featOf[S.sel],lon=S.pin?S.pin.lon:f.c[0],lat=S.pin?S.pin.lat:f.c[1];
  el.innerHTML='<h3>Jetzt vor Ort</h3><p class="src" style="margin:0">Wetter und Wasserstand werden geladen …</p>';
  const [w,pg]=await Promise.all([fetch('api/live/wetter?lat='+lat.toFixed(3)+'&lon='+lon.toFixed(3)).then(r=>r.ok?r.json():null).catch(()=>null),getPegel()]);
  if(my!==liveSeq||!document.getElementById('live'))return;
  let h='<h3>Jetzt vor Ort</h3>';
  if(w&&w.temperatur!=null)h+='<div class="tiles" style="margin-top:0"><div class="tile"><b>'+f1.format(w.temperatur)+' °C</b><span>'+esc(w.zustand||'Temperatur')+'</span></div><div class="tile"><b>'+(w.wind==null?'–':fmt(w.wind)+' km/h')+'</b><span>Wind</span></div><div class="tile"><b>'+(w.niederschlag==null?'–':f1.format(w.niederschlag)+' mm')+'</b><span>Regen in der letzten Stunde</span></div></div><p class="src" style="margin-top:8px">'+esc(w.quelle)+(w.station?', Station '+esc(w.station):'')+(w.zeit?', gemessen '+esc(zeit(w.zeit)):'')+'</p>';
  if(pg&&pg.length){const n=pg.map(p=>({p,d:km(lat,lon,p.lat,p.lon)})).sort((a,b)=>a.d-b.d)[0];if(n.d<60)h+='<p class="plain" style="font-size:13.5px">Nächster Pegel: '+esc(n.p.name)+(n.p.gewaesser?' ('+esc(n.p.gewaesser)+')':'')+', '+fmt(n.p.wert)+' '+esc(n.p.einheit)+' um '+esc(zeit(n.p.zeit))+', '+fmt(n.d)+' km entfernt.</p>'}
  if(!(w&&w.temperatur!=null)&&!(pg&&pg.length))h+='<p class="src" style="margin:0">Live-Daten sind gerade nicht erreichbar. Sie kommen über die Schnittstelle dieser Seite und stehen erst nach dem Veröffentlichen auf Cloudflare bereit.</p>';
  el.innerHTML=h}

// Farbskala
""")
open('/home/claude/cf/lagebild/public/index.html','w',encoding='utf-8').write(s); print('ok',len(s))
