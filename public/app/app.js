// Karte und Ortsauskunft: das Skript der Startseite (index.html). Aufbau und Register (LIVE, SCH) siehe CLAUDE.md.
import { $, nf, f1, fmt, esc, SEQ, DIV, AQ } from './hilfen.js';
import { ortAbschnitte } from './ort.js';
import { dachEbene } from './dach.js';
import { bahnEbene } from './bahn.js';
(async function(){
const NODATA='#7d828f', MIN=20;
const file=$('#file');
let meta,K,topo,orte=null;
try{[meta,K,topo]=await Promise.all(['data/ebenen.json','data/kreise.json','data/karte.topo.json'].map(u=>fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u);return r.json()})))}
catch(e){file.innerHTML='<p class="eyebrow">Fehler</p><h2>Keine Daten</h2><p class="plain">Die Daten der Kreise konnten nicht geladen werden. Bitte die Seite neu laden.</p>';return}
const L=meta.ebenen, byId=Object.fromEntries(L.map(l=>[l.id,l])), byAgs=Object.fromEntries(K.map((k,i)=>[k.ags,i]));
const GR=['Wohnen','Verkehr','Kriminalität'].filter(g=>L.some(l=>l.gruppe===g)).concat([...new Set(L.map(l=>l.gruppe))].filter(g=>!['Wohnen','Verkehr','Kriminalität'].includes(g))), LO=GR.flatMap(g=>L.filter(l=>l.gruppe===g)), lastOf={};
const S={live:null,layer:LO[0].id,metric:'hz',sel:null,pin:null};

// Kennzahlen je Kreis und Ebene
const val={hz:(k,l)=>{const v=k.v[l];return v[0]==null?null:(byId[l].art==='wert'?v[0]:v[0]/k.pop*1e5)},
  trend:(k,l)=>{const v=k.v[l];if(!byId[l].trend||v[2]==null||v[2]<MIN||v[0]==null)return null;return ((v[0]/k.pop)/(v[2]/k.pop19)-1)*100},
  aq:(k,l)=>{const v=k.v[l];return !byId[l].aq||v[0]==null||v[0]<MIN?null:v[1]/v[0]*100}};
const EST=new Set(meta.geschaetzt_2019||[]), small=(k,l)=>byId[l].art!=='wert'&&k.v[l][0]!=null&&k.v[l][0]<MIN, est=(k,l)=>!!byId[l].trend&&EST.has(k.ags);
const isW=l=>l.art==='wert', bundHz=l=>isW(l)?l.bund:bund.v[l.id][0]/bund.pop*1e5;
const fv=(l,v)=>isW(l)?v.toLocaleString('de-DE',{minimumFractionDigits:l.dez,maximumFractionDigits:l.dez}):(v<10?f1.format(v):fmt(v));
const unitLine=l=>isW(l)?l.einheit+', '+(l.kuerzel||'Zensus')+' '+l.jahr:l.wort+' je 100.000 Einwohner, '+l.jahr, suffix=l=>isW(l)?' '+l.einheit:' je 100.000';
const bund={pop:d3.sum(K,k=>k.pop),pop19:d3.sum(K,k=>k.pop19),v:{}};
L.forEach(l=>bund.v[l.id]=[0,1,2].map(i=>d3.sum(K,k=>k.v[l.id][i]||0)));
const MLAB={hz:'Fälle je 100.000 Einwohner',trend:'Veränderung der Häufigkeit 2019 bis 2025',aq:'Aufklärungsquote'};
const mlab=l=>S.metric==='hz'?(isW(l)?l.einheit:l.wort+' je 100.000 Einwohner'):MLAB[S.metric], keyTag=l=>'<span class="key">'+(l.schluessel?'PKS '+esc(l.schluessel):l.kuerzel?esc(l.kuerzel):l.gruppe==='Wohnen'?'Zensus 2022':'Unfallatlas')+'</span>';
const show={hz:v=>fv(byId[S.layer],v),trend:v=>(v>0?'+':v<0?'−':'')+fmt(Math.abs(v))+' %',aq:v=>fmt(v)+' %'};

// Karte (Straßenkarte mit 3D)
const fc=topojson.feature(topo,topo.objects.kreise);
fc.features.forEach(f=>{f.i=byAgs[f.properties.ags];f.c=d3.geoCentroid(f);f.bb=d3.geoBounds(f)});
const featOf=[];fc.features.forEach(f=>featOf[f.i]=f);
const SCH=[['unf','Unfälle','▲',['unf','unfr']],['hs','Haltestellen','Ⓗ',['hs','hsl']],['en','Energieanlagen ab 100 kW','☀',['en','enp','eni']],['pegel','Pegel an Flüssen','≈',['pg','pgt']],['baum','Straßenbäume Hamburg','♣',['bmk','bm']],['bahn','Bahnnetz Hamburg','Ⓤ',['hh-rail','hh-tunnel','hh-st','hh-stn']],['zug','Bahnen nach Fahrplan (Hamburg)','➤',['hh-zug','hh-zugn']],['haus','Gebäude in 3D','▦',['b3d','hh3d','hhdach']]];let AUSG=new Set(),AUSL=new Set(),_sp=null;const WUNSCH={};try{AUSG=new Set(JSON.parse(localStorage.getItem('ebAus')||'[]'))}catch(e){}function ausNeu(){AUSL=new Set(SCH.filter(x=>AUSG.has(x[0])).flatMap(x=>x[3]))}ausNeu();
const SMALL=matchMedia('(max-width:900px)').matches;
const HOME={longitude:10.4,latitude:SMALL?50.6:51.0,zoom:SMALL?4.5:5.25,pitch:48,bearing:-12};
let DACH=null,map=null,ready=false,risen=false,flat=false,infra=true,marker=null,H=[],orbit=!matchMedia('(prefers-reduced-motion:reduce)').matches;
const KL=['k3d','kfill','kline','ksel'], INF=[];
const SUBN={gas:'Gas',natural_gas:'Gas',oil:'Öl',fuel:'Kraftstoff',hydrogen:'Wasserstoff',water:'Wasser',drinking_water:'Trinkwasser',hot_water:'Fernwärme',steam:'Fernwärme (Dampf)',heat:'Fernwärme',sewage:'Abwasser',wastewater:'Abwasser',rainwater:'Regenwasser',cooling_water:'Kühlwasser'},SRCN={solar:'Solar',wind:'Wind',gas:'Gas',coal:'Kohle',nuclear:'Kernkraft',hydro:'Wasserkraft',biomass:'Biomasse',biogas:'Biogas',oil:'Öl',waste:'Abfall',geothermal:'Erdwärme',battery:'Batteriespeicher',landfill_gas:'Deponiegas',sewage_gas:'Klärgas',diesel:'Diesel',lignite:'Braunkohle'};
const SUBC=['match',['get','substance'],['gas','natural_gas'],'#d98cff','hydrogen','#7de3c3',['oil','fuel'],'#c9a27a',['hot_water','steam','heat'],'#ff7a59',['sewage','wastewater'],'#8d99ae',['water','drinking_water','rainwater','cooling_water'],'#5aa9ff','#b9c0d8'],SRCC=['match',['get','source'],'solar','#ffe14d','wind','#7de3c3','hydro','#5aa9ff',['biomass','biogas'],'#9bd65a','#ff9d6b'];
let infPop=null,EN=null,enLade={},enSeq=0,ikoP=null;
// Symbole für Punkte in der Karte: farbige Scheibe mit Zeichen, damit man ohne Legende erkennt, was es ist
const FAB='<path d="M4 20V11l5 3v-3l5 3V6h4v14z"/>',IKO=['<circle cx="12" cy="12" r="3.6"/><path d="M12 3v2.8M12 18.2V21M3 12h2.8M18.2 12H21M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/>','<path d="M12 12v9.5M12 12V2.5M12 12l8 4.6M12 12l-8 4.6"/><circle cx="12" cy="12" r="1.2"/>','<path d="M5 19c0-8 5-13 14-13 0 9-5 13-12 13M5 19l7-7"/>','<path d="M12 3.5c3.6 4.6 5.6 7.5 5.6 10.3a5.6 5.6 0 0 1-11.2 0c0-2.8 2-5.7 5.6-10.3z"/>','<path d="M12 3c.5 3.6 5.2 5.6 5.2 10.8a5.2 5.2 0 0 1-10.4 0c0-2 1-3.6 2.1-4.6.3 1.5 1 2.4 2 2.6-.5-3.1.2-6.2 1.1-8.8z"/>','<rect x="3.5" y="7.5" width="15" height="9.5" rx="1.6"/><path d="M21 10.8v3M8.2 12.2h5M10.7 9.8v4.8"/>',FAB,FAB,FAB,FAB];
function ikoSvg(bg,inhalt,plan,px){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+px+'" height="'+px+'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="'+(plan?'#0b1020':bg)+'" stroke="'+(plan?bg:'#0b1020')+'" stroke-width="'+(plan?1.8:1)+'"'+(plan?' stroke-dasharray="3.2 2.2"':'')+'/><g transform="translate(4.2 4.2) scale(.65)" fill="none" stroke="'+(plan?bg:'#0b1020')+'" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">'+inhalt+'</g></svg>'}
const HSV='<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="#ffd400" stroke="#0b1020"/><path d="M8.2 6.5v11M15.8 6.5v11M8.2 12h7.6" fill="none" stroke="#0a6b2d" stroke-width="2.8" stroke-linecap="round"/></svg>',unfSvg=c=>'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24"><path d="M12 2.6L22.4 20.6H1.6z" fill="'+c+'" stroke="#0b1020" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 9v5.4M12 17.3v.4" fill="none" stroke="#0b1020" stroke-width="2.3" stroke-linecap="round"/></svg>';
function ikonen(){if(ikoP)return ikoP;const L=[['hs',HSV]];[1,2,3].forEach(k=>L.push(['unf'+k,unfSvg(UCOL[k])]));ENC.forEach((c,i)=>{L.push(['en'+i,ikoSvg(c,IKO[i],0,48)]);L.push(['en'+i+'p',ikoSvg(c,IKO[i],1,48)])});
  ikoP=Promise.all(L.map(([n,svg])=>new Promise(ok=>{const im=new Image(48,48);im.onload=()=>{try{if(!map.hasImage(n))map.addImage(n,im,{pixelRatio:2})}catch(e){}ok()};im.onerror=ok;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})));return ikoP}
const ENC=['#ffe14d','#7de3c3','#9bd65a','#5aa9ff','#ff9d6b','#f472b6','#9aa3b5','#c9a27a','#b08968','#b9c0d8'];
// Energieanlagen ab 100 kW aus dem Marktstammdatenregister: Kacheln im Kartenausschnitt nachladen
async function drawEn(){if(!ready)return;const an=infra&&map.getZoom()>=8.5;['en','enp','eni'].forEach(id=>{if(map.getLayer(id))map.setLayoutProperty(id,'visibility',an?'visible':'none')});if(!an)return;
  try{if(!EN){if(EN===false)return;EN=false;const r=await fetch('data/energie/meta.json');if(!r.ok)return;EN=await r.json();EN.set=new Set(EN.kacheln);EN.f=[]}if(!EN)return;
    const b=map.getBounds(),k=EN.kante_grad,neu=[];for(let ix=Math.floor((b.getWest()-EN.x0)/k);ix<=Math.floor((b.getEast()-EN.x0)/k);ix++)for(let iy=Math.floor((b.getSouth()-EN.y0)/k);iy<=Math.floor((b.getNorth()-EN.y0)/k);iy++){const key=ix+'_'+iy;if(EN.set.has(key)&&!enLade[key]){enLade[key]=1;neu.push(key)}}
    if(neu.length>12){neu.forEach(key=>delete enLade[key]);return}
    if(neu.length){await Promise.all(neu.map(async key=>{try{const r=await fetch('data/energie/t/'+key+'.json');if(!r.ok)return;const[ix,iy]=key.split('_').map(Number),bx=EN.x0+ix*k,by=EN.y0+iy*k;for(const a of await r.json())EN.f.push({type:'Feature',geometry:{type:'Point',coordinates:[bx+a[0]/1e5,by+a[1]/1e5]},properties:{n:a[2],t:a[3],kw:a[4],s:a[5],j:a[6],a:a[7],h:a[8],g:a[9]}})}catch(e){}}))}
    const d={type:'FeatureCollection',features:EN.f};if(map.getSource('en')){if(neu.length)map.getSource('en').setData(d)}else{map.addSource('en',{type:'geojson',data:d,attribution:'Energieanlagen: Marktstammdatenregister, Bundesnetzagentur, dl-de/by-2-0'});
      const rad=['interpolate',['linear'],['zoom'],8.5,['interpolate',['linear'],['get','kw'],100,1.2,5000,2.6,100000,5],14,['interpolate',['linear'],['get','kw'],100,3.5,5000,7,100000,12]],col=['match',['get','t'],...ENC.flatMap((c,i)=>[i,c]),'#b9c0d8'];
      map.addLayer({id:'en',type:'circle',source:'en',minzoom:8.5,maxzoom:10.5,filter:['==',['get','s'],0],paint:{'circle-color':col,'circle-radius':rad,'circle-opacity':.9,'circle-stroke-color':'#0b1020','circle-stroke-width':.8}});
      map.addLayer({id:'enp',type:'circle',source:'en',minzoom:8.5,maxzoom:10.5,filter:['==',['get','s'],1],paint:{'circle-color':'#0b1020','circle-opacity':.6,'circle-radius':rad,'circle-stroke-color':col,'circle-stroke-width':2}});
      await ikonen();map.addLayer({id:'eni',type:'symbol',source:'en',minzoom:10.5,layout:{'icon-image':['concat','en',['to-string',['get','t']],['case',['==',['get','s'],1],'p','']],'icon-size':['interpolate',['linear'],['zoom'],10.5,['interpolate',['linear'],['get','kw'],100,.5,5000,.68],15,['interpolate',['linear'],['get','kw'],100,.8,5000,1.05]],'icon-allow-overlap':true,'icon-ignore-placement':true,'symbol-sort-key':['get','kw']}})}}catch(e){}}
const MON=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],PKT=['hh-zug','unf','hs','eni','en','enp','bm'];
function punktKlick(e){const da=PKT.filter(id=>map.getLayer(id));if(!da.length)return false;const q=matchMedia('(pointer:coarse)').matches?14:7,f=map.queryRenderedFeatures([[e.point.x-q,e.point.y-q],[e.point.x+q,e.point.y+q]],{layers:da});if(!f.length)return false;
  const seen={},L=f.filter(x=>{const k=x.layer.id+JSON.stringify(x.properties);return!seen[k]&&(seen[k]=1)}),qu={};
  const html=L.slice(0,4).map(x=>{const p=x.properties,id=x.layer.id;
    if(id==='unf'){qu.u=1;let bt=[];try{bt=JSON.parse(p.b||'[]')}catch(e){}return'<div style="margin-bottom:7px"><strong>'+hEsc(p.kn||'Unfall mit Verletzten')+'</strong><br>'+(MON[p.m-1]||'')+' '+hEsc(p.j)+(bt.length?' · beteiligt: '+hEsc(bt.join(', ')):'')+'</div>'}
    if(id==='hs'){qu.h=1;return'<div style="margin-bottom:7px"><strong>'+hEsc(p.name)+'</strong><br>Haltestelle · '+hEsc(p.vm||'')+(p.li?'<br>Linien '+hEsc(p.li):'')+'<br>'+fmt(p.ab)+' Abfahrten am Werktag · '+fmt(p.d)+' m entfernt</div>'}
    if(id==='hh-zug'){qu.z=1;return'<div style="margin-bottom:7px"><strong>'+hEsc(p.n)+' Richtung '+hEsc(p.z)+'</strong><br>'+(p.steht?'hält laut Fahrplan in '+hEsc(p.halt)+', Abfahrt '+p.ab+' Uhr':'nächster Halt '+hEsc(p.halt)+', Ankunft laut Fahrplan '+p.an+' Uhr')+'</div>'}
    if(id==='bm'){qu.b=1;return'<div style="margin-bottom:7px"><strong>'+hEsc(p.a||'Straßenbaum')+'</strong><br>'+[p.a?'Straßenbaum':'Art nicht angegeben',p.j&&'gepflanzt '+p.j,p.k&&'Krone '+p.k+' m',p.u&&'Stammumfang '+fmt(p.u)+' cm'].filter(Boolean).join(' · ')+'</div>'}
    qu.e=1;return'<div style="margin-bottom:7px"><strong>'+hEsc(p.n||EN.traeger[p.t]+'anlage')+'</strong><br>'+hEsc(EN.traeger[p.t])+(p.a?' · '+hEsc(EN.solarart[p.a]):'')+' · '+(p.kw>=1000?f1.format(p.kw/1000)+' MW':fmt(p.kw)+' kW')+(p.h?' · Nabenhöhe '+p.h+' m':'')+'<br>'+(p.s?'<b>in Planung</b>'+(p.j?(p.j<new Date().getFullYear()?', war geplant für '+p.j+' (Meldung nicht aktualisiert)':', Inbetriebnahme geplant '+p.j):''):'in Betrieb'+(p.j?' seit '+p.j:''))+(p.g?' · '+hEsc(p.g):'')+'</div>'}).join('')+(L.length>4?'<div>und '+(L.length-4)+' weitere an dieser Stelle</div>':'');
  if(infPop)infPop.remove();infPop=new maplibregl.Popup({maxWidth:'300px'}).setLngLat(e.lngLat).setHTML('<div style="font:12.5px/1.45 system-ui,sans-serif;color:#111;overflow-wrap:anywhere;padding-right:8px">'+html+'<span style="color:#667">'+[qu.u&&'Unfälle: Unfallatlas der Statistischen Ämter, dl-de/by-2-0',qu.h&&'Haltestellen: DELFI über gtfs.de, CC BY 4.0, Soll-Fahrplan',qu.e&&'Anlagen ab 100 kW, Angaben der Betreiber: Marktstammdatenregister, dl-de/by-2-0',qu.b&&'Bäume: Straßenbaumkataster Hamburg, dl-de/by-2-0',qu.z&&'Soll-Fahrplan des hvv, keine Echtzeit: Verspätungen und Ausfälle fehlen. dl-de/by-2-0'].filter(Boolean).join('. ')+'</span></div>').addTo(map);return true}
function infKlick(e){if(!infra)return false;const da=['i-gp','i-gs','i-wp','i-ww','i-wk','i-pp','i-sub','i-pl','i-dc'].filter(id=>map.getLayer(id));if(!da.length)return false;const q=4,f=map.queryRenderedFeatures([[e.point.x-q,e.point.y-q],[e.point.x+q,e.point.y+q]],{layers:da});if(!f.length)return false;
  const x=f[0],p=x.properties,L=x.sourceLayer,art=L==='petroleum_pipeline'||L==='water_pipeline'?'Leitung'+(SUBN[p.substance]?' · '+SUBN[p.substance]:p.substance?' · '+p.substance:''):L==='petroleum_site'?'Gas- oder Ölanlage':L==='water_treatment_plant_polygon'?'Wasserwerk':L==='wastewater_plant_polygon'?'Klärwerk':L.startsWith('power_plant')?'Kraftwerk'+(p.source?' · '+p.source.split(';').map(s=>SRCN[s]||s).join(', '):''):L==='power_generator'?(p.source==='solar'?'Solaranlage':'Windrad'):L==='power_line'?'Stromleitung'+(p.voltage?' · '+Math.round(+p.voltage)+' kV':'')+(p.location==='underground'?' · unterirdisch':''):L==='power_substation'?'Umspannwerk':'Rechenzentrum oder Vermittlungsstelle';
  const z=[p.operator&&'Betreiber: '+hEsc(p.operator),p.output&&'Leistung: '+f1.format(+p.output)+' MW',p.diameter&&'Durchmesser: '+hEsc(p.diameter)+' mm',p.pressure&&'Druck: '+hEsc(p.pressure)+' bar',p.location==='underground'&&L!=='power_line'&&'unterirdisch',p.start_date&&'seit '+hEsc(p.start_date)].filter(Boolean);
  if(infPop)infPop.remove();infPop=new maplibregl.Popup({maxWidth:'300px'}).setLngLat(e.lngLat).setHTML('<div style="font:12.5px/1.45 system-ui,sans-serif;color:#111;overflow-wrap:anywhere;padding-right:8px"><strong>'+hEsc(p.name||art)+'</strong>'+(p.name?'<br>'+hEsc(art):'')+(z.length?'<br>'+z.join(' · '):'')+'<br><span style="color:#667">Von Freiwilligen erfasst, unvollständig, Lage ungefähr. Keine Leitungsauskunft. Quelle: OpenStreetMap über Open Infrastructure Map, ODbL</span></div>').addTo(map);return true}
const gj=()=>({type:'FeatureCollection',features:fc.features.map(f=>({type:'Feature',geometry:f.geometry,properties:{i:f.i,c:cur[f.i]==null?(S.live?'#2a3048':NODATA):scale(cur[f.i]),h:risen?H[f.i]:0}}))});
function draw3d(){if(!ready)return;map.getSource('kreise').setData(gj());map.setFilter('ksel',['==',['get','i'],S.sel==null?-1:S.sel]);if(map.getLayer('kest'))map.setLayoutProperty('kest','visibility',!S.live&&S.metric==='trend'&&byId[S.layer].trend?'visible':'none');if(map.getLayer('kwarn'))map.setLayoutProperty('kwarn','visibility',warnOn&&S.live!=='warn'?'visible':'none');if(map.getLayer('luftpt'))map.setLayoutProperty('luftpt','visibility',S.live==='luft'?'visible':'none');if(map.getLayer('hwpt'))map.setLayoutProperty('hwpt','visibility',S.live==='hochwasser'?'visible':'none');if(map.getLayer('regen'))map.setLayoutProperty('regen','visibility',S.live==='regen'?'visible':'none');
  if(marker){marker.remove();marker=null}
  if(S.pin)marker=new maplibregl.Marker({color:'#ffd166'}).setLngLat([S.pin.lon,S.pin.lat]).addTo(map)}
function kreisAt(lon,lat){const p=[lon,lat];for(const f of fc.features){const b=f.bb;if(lon>=b[0][0]&&lon<=b[1][0]&&lat>=b[0][1]&&lat<=b[1][1]&&d3.geoContains(f,p))return f.i}return null}
try{
  map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/dark',center:[HOME.longitude,HOME.latitude],zoom:HOME.zoom,pitch:HOME.pitch,bearing:HOME.bearing,maxPitch:70,minZoom:4,maxBounds:[[-2,43],[23,59]],cooperativeGestures:SMALL,attributionControl:{compact:true}});
  {const _al=map.addLayer.bind(map);_sp=map.setLayoutProperty.bind(map);map.addLayer=(l,b)=>{WUNSCH[l.id]=(l.layout&&l.layout.visibility)||'visible';const r=_al(l,b);if(AUSL.has(l.id))_sp(l.id,'visibility','none');return r};map.setLayoutProperty=(id,k,v,o)=>{if(k==='visibility'){WUNSCH[id]=v;if(AUSL.has(id))v='none'}return _sp(id,k,v,o)}}
  map.on('error',e=>{(window.__maperr=window.__maperr||[]).push(String(e&&e.error&&e.error.message||e))});
  map.on('load',()=>{
    const st=map.getStyle(),sym=st.layers.find(l=>l.type==='symbol'),before=sym?sym.id:undefined,vs=Object.entries(st.sources).find(([k,v])=>v.type==='vector');
    const add=(l,b)=>{try{map.addLayer(l,b);return true}catch(e){return false}};
    st.layers.forEach(l=>{const t=l.type==='symbol'&&l.layout&&l.layout['text-field'];if(t&&/name/.test(JSON.stringify(t))&&!/\bref\b/.test(JSON.stringify(t)))try{map.setLayoutProperty(l.id,'text-field',['coalesce',['get','name:de'],['get','name']])}catch(e){}});
    map.addSource('kreise',{type:'geojson',data:gj()});
    add({id:'k3d',type:'fill-extrusion',source:'kreise',maxzoom:9.2,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-height':['interpolate',['linear'],['zoom'],5,['get','h'],9.2,['*',['get','h'],.05]],'fill-extrusion-opacity':.93,'fill-extrusion-vertical-gradient':true}},before);
    add({id:'kfill',type:'fill',source:'kreise',minzoom:9.2,paint:{'fill-color':['get','c'],'fill-opacity':['interpolate',['linear'],['zoom'],9.2,.55,12,.22,15,.1]}},before);
    add({id:'kline',type:'line',source:'kreise',minzoom:7,paint:{'line-color':'#eef0f7','line-opacity':.35,'line-width':1}},before);
    add({id:'ksel',type:'line',source:'kreise',filter:['==',['get','i'],-1],paint:{'line-color':'#ffffff','line-width':3}});
    add({id:'kest',type:'line',source:'kreise',filter:['in',['get','i'],['literal',K.map((k,i)=>EST.has(k.ags)?i:-1).filter(i=>i>=0)]],layout:{visibility:'none'},paint:{'line-color':'#ffffff','line-width':2,'line-dasharray':[2,2]}});
    if(vs)add({id:'b3d',type:'fill-extrusion',source:vs[0],'source-layer':'building',minzoom:13.5,paint:{'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],6],0,'#2b3558',30,'#55659f',120,'#ffd166'],
      'fill-extrusion-height':['coalesce',['get','render_height'],6],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.9}});
    try{map.addSource('hh',{type:'vector',tiles:[location.origin+location.pathname.replace(/[^/]*$/,'')+'tiles/hh/{z}/{x}/{y}.pbf'],minzoom:13,maxzoom:14,bounds:[9.7,53.38,10.33,53.75],attribution:'Gebäude Hamburg: LGV Hamburg, dl-de/by-2-0'});
      add({id:'hh3d',type:'fill-extrusion',source:'hh','source-layer':'b',minzoom:12.5,layout:{visibility:'none'},paint:{'fill-extrusion-color':['interpolate',['linear'],['get','h'],0,'#33406b',25,'#6475b8',70,'#b7a1c9',140,'#ffd166'],'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':.94,'fill-extrusion-vertical-gradient':true}});
      // Straßenbäume: Krone als Kreis in ihrer wahren Breite am Boden (eine Höhe nennt das Kataster nicht), Stamm als antippbarer Punkt
      map.addSource('hhb',{type:'vector',tiles:[location.origin+location.pathname.replace(/[^/]*$/,'')+'tiles/hhb/{z}/{x}/{y}.pbf'],minzoom:14,maxzoom:14,bounds:[9.7,53.38,10.33,53.75],attribution:'Straßenbäume: Freie und Hansestadt Hamburg, BUKEA, dl-de/by-2-0'});
      const bk=['coalesce',['get','k'],3],bz=SMALL?15:14.5;
      add({id:'bmk',type:'circle',source:'hhb','source-layer':'t',minzoom:bz,paint:{'circle-radius':['interpolate',['exponential',2],['zoom'],14,['*',bk,.176],22,['*',bk,45.1]],'circle-color':'#3f9d5b','circle-opacity':['interpolate',['linear'],['zoom'],bz,.25,16.5,.5],'circle-stroke-color':'#7fd69a','circle-stroke-width':['interpolate',['linear'],['zoom'],15,0,17,1],'circle-stroke-opacity':.6,'circle-pitch-alignment':'map','circle-pitch-scale':'map'}},'hh3d');
      add({id:'bm',type:'circle',source:'hhb','source-layer':'t',minzoom:16,paint:{'circle-radius':['interpolate',['linear'],['zoom'],16,1.5,19,4],'circle-color':'#d9f5e0','circle-opacity':.9,'circle-pitch-alignment':'map'}},'hh3d');
      // Dachflächen als eigene 3D-Ebene; sobald sie läuft, enden die Blöcke ab Zoom 14,6 an der Traufe
      const dz=SMALL?15.2:14.6;DACH=dachEbene('tiles/hh/dach/',dz,!SMALL,()=>setTimeout(()=>{try{map.setPaintProperty('hh3d','fill-extrusion-height',['step',['zoom'],['get','h'],dz,['case',['has','e'],['get','e'],['get','h']]]);map.setPaintProperty('hh3d','fill-extrusion-opacity',['step',['zoom'],.94,dz,1])}catch(e){}},0));DACH.layout={visibility:'none'};add(DACH);
    }catch(e){}
    try{const oa='© OpenStreetMap, Open Infrastructure Map';map.addSource('oimp',{type:'vector',tiles:['https://openinframap.org/map/power/{z}/{x}/{y}.pbf'],maxzoom:17,attribution:oa});map.addSource('oimt',{type:'vector',tiles:['https://openinframap.org/map/telecoms/{z}/{x}/{y}.pbf'],maxzoom:17,attribution:oa});map.addSource('oimg',{type:'vector',tiles:['https://openinframap.org/map/petroleum/{z}/{x}/{y}.pbf'],maxzoom:17,attribution:oa});map.addSource('oimw',{type:'vector',tiles:['https://openinframap.org/map/water/{z}/{x}/{y}.pbf'],maxzoom:17,attribution:oa});
      [{id:'i-sub',type:'fill','source-layer':'power_substation',minzoom:11,paint:{'fill-color':'#ffb347','fill-opacity':.35}},
       {id:'i-pl',type:'line','source-layer':'power_line',minzoom:7,paint:{'line-color':'#ffb347','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],7,.6,14,2.2]}},
       {id:'i-pt',type:'circle','source-layer':'power_tower',minzoom:13,paint:{'circle-color':'#ffb347','circle-radius':2.2}},
       {id:'i-dc',type:'fill','source-layer':'telecoms_data_center',minzoom:9,paint:{'fill-color':'#4dd6ff','fill-opacity':.5}},
       {id:'i-tl',type:'line','source-layer':'telecoms_communication_line',minzoom:7,paint:{'line-color':'#4dd6ff','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],7,.6,14,2],'line-dasharray':[3,2]}},
       {id:'i-tm',type:'circle','source-layer':'telecoms_mast',minzoom:11,paint:{'circle-color':'#4dd6ff','circle-radius':3,'circle-stroke-color':'#0b1020','circle-stroke-width':1}},
       {id:'i-gp',type:'line','source-layer':'petroleum_pipeline',minzoom:6,paint:{'line-color':SUBC,'line-opacity':.9,'line-width':['interpolate',['linear'],['zoom'],6,.8,14,2.6]}},
       {id:'i-gs',type:'circle','source-layer':'petroleum_site',minzoom:10,paint:{'circle-color':'#d98cff','circle-radius':3.5,'circle-stroke-color':'#0b1020','circle-stroke-width':1}},
       {id:'i-wp',type:'line','source-layer':'water_pipeline',minzoom:9,paint:{'line-color':SUBC,'line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],9,.6,14,2]}},
       {id:'i-ww',type:'fill','source-layer':'water_treatment_plant_polygon',minzoom:11,paint:{'fill-color':'#5aa9ff','fill-opacity':.4}},
       {id:'i-wk',type:'fill','source-layer':'wastewater_plant_polygon',minzoom:11,paint:{'fill-color':'#8d99ae','fill-opacity':.45}},
       {id:'i-pp',type:'fill','source-layer':'power_plant',minzoom:9,paint:{'fill-color':SRCC,'fill-opacity':.45,'fill-outline-color':SRCC}}
      ].forEach(l=>{const s=l['source-layer'];if(add({...l,source:s.startsWith('power')?'oimp':s.startsWith('telecoms')?'oimt':s.startsWith('petroleum')?'oimg':'oimw'}))INF.push(l.id)});
    }catch(e){}
    ready=true;draw3d();setTimeout(()=>{risen=true;draw3d()},300);initExtras();drawGrid();
    const hit=e=>{const f=map.queryRenderedFeatures(e.point,{layers:['k3d','kfill'].filter(id=>map.getLayer(id))});return f.length?f[0].properties.i:null};
    map.on('click',e=>{if(punktKlick(e)||bauKlick(e)||infKlick(e))return;const i=hit(e);if(i!=null){stopOrbit();ptNext=map.getZoom()>=9.2?{lon:e.lngLat.lng,lat:e.lngLat.lat}:null;select(i,null,false)}});
    const tip=$('#tip');
    map.on('mousemove',e=>{const i=map.getZoom()<11?hit(e):null;if(i==null){tip.style.opacity=0;map.getCanvas().style.cursor='';return}const v=cur[i];map.getCanvas().style.cursor='pointer';
      tip.innerHTML='<b>'+esc(K[i].name)+'</b>'+(S.live?LIVE[S.live].tip(v):v==null?(byId[S.layer]?.art==='wert'?'kein Wert veröffentlicht':S.metric==='hz'&&small(K[i],S.layer)?'unter '+MIN+' Fälle, nicht eingefärbt':'zu wenige Fälle'):show[S.metric](v)+(S.metric==='hz'?suffix(byId[S.layer]):'')+(S.metric==='trend'&&est(K[i],S.layer)?'<br>Gebiet seit 2019 geändert':''));tip.style.opacity=1;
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
  map.setLayerZoomRange('kfill',flat?0:9.2,24);go(flat?{pitch:0,bearing:0}:{pitch:HOME.pitch,bearing:HOME.bearing},700);swapBuildings()};
$('#zwarn').onclick=()=>{warnOn=!warnOn;$('#zwarn').setAttribute('aria-pressed',warnOn);if(ready&&map.getLayer('kwarn'))map.setLayoutProperty('kwarn','visibility',warnOn&&S.live!=='warn'?'visible':'none');warnLegend()};
// Starkregen: Hinweiskarte des BKG als Kartendienst (WMS), zwei Szenarien, sichtbar ab Zoom 12
let srOn=false,srSz='agw';const SRCOL=['#ccecff','#99ccff','#6e99ff','#3d66ff','#0033cc','#08306b'],SRLAB=['10','30','50','100','200','400'];
const srTiles=()=>['https://sgx.geodatenzentrum.de/wms_starkregen?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=tiefe_'+srSz+'&STYLES=&FORMAT=image/png&TRANSPARENT=true&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}'];
function drawSr(){const box=$('#srbox');box.hidden=!srOn;if(ready){if(map.getLayer('starkregen'))map.removeLayer('starkregen');if(map.getSource('starkregen'))map.removeSource('starkregen');
    if(srOn){map.addSource('starkregen',{type:'raster',tiles:srTiles(),tileSize:256,minzoom:12,maxzoom:17,attribution:'Starkregen: © BKG '+new Date().getFullYear()+', dl-de/by-2-0'});const sym=map.getStyle().layers.find(l=>l.type==='symbol');try{map.addLayer({id:'starkregen',type:'raster',source:'starkregen',minzoom:12,paint:{'raster-opacity':.85}},sym&&sym.id);ueberHaus('starkregen')}catch(e){}}}
  if(!srOn)return;const far=!ready||map.getZoom()<12;
  box.innerHTML='<strong>Starkregen: mögliche Überflutungstiefe in cm</strong><div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">'+[['agw','außergewöhnlich (100-jährlich)'],['extrem','extrem (100 mm je Stunde)']].map(x=>'<button class="chip" data-sz="'+x[0]+'" aria-pressed="'+(srSz===x[0])+'" style="font-size:11px;padding:4px 8px">'+x[1]+'</button>').join('')+'</div>'+
    '<div class="sw">'+SRCOL.map((c,i)=>'<div><i style="background:'+c+'"></i><span>'+(i===5?'ab ':'')+SRLAB[i]+'</span></div>').join('')+'</div>'+
    (far?'<div style="margin-top:6px;color:var(--gold,#ffd166)">Bitte weiter hineinzoomen: Die Karte erscheint ab der Stadtteilansicht.</div>':'')+
    '<div class="kurz" style="margin-top:6px">Simulation ohne Kanalnetz, keine Vorhersage. Nicht für Bayern und Baden-Württemberg. © BKG '+new Date().getFullYear()+', dl-de/by-2-0.</div><div class="lang" style="margin-top:6px">Simulation, keine Messung und keine Vorhersage. Kanalnetz und Versickerung sind nicht berücksichtigt; die Karte ersetzt keine Prüfung vor Ort. Für Bayern und Baden-Württemberg liegt in diesem Dienst nichts vor. Quelle: Hinweiskarte Starkregengefahren, © BKG '+new Date().getFullYear()+', dl-de/by-2-0, abgerufen als Kartendienst.</div>'}
$('#zsr').onclick=()=>{srOn=!srOn;$('#zsr').setAttribute('aria-pressed',srOn);drawSr();drawBau()};
// Bauprojekte. "Im Bau": Klassen "…_construction" in den OpenFreeMap-Kacheln (OpenStreetMap), nur Straßen.
// "Vorhaben": Linien des Bundesverkehrswegeplans 2030 aus data/vorhaben.json (tools/vorhaben/build.py), Planungsstand 2016.
let bauOn=false,bauOsm=true,bauPlan=true,bauBs=true,bs=null,bsP=null,bsT=0,as=null,asP=null,bauZu=matchMedia('(max-width:900px)').matches,vorh=null,vorhP=null,bahn=null,bahnP=null,bauPop=null;
const BAU=[['#ff2e93',['motorway_construction','trunk_construction'],'Autobahn, Schnellstraße',4.2,0],['#ff8fc7',['primary_construction','secondary_construction','tertiary_construction'],'Bundes-, Landes-, Kreisstraße',3,0],['#ffd3ea',['minor_construction'],'Nebenstraße',2,12]];
const VORH=[['strasse','#5fd0ff','Straße'],['schiene','#7dffb0','Schiene']],VLAY=['bs_p','bs_l','as_l','bahnbau','vorh_strasse','vorh_schiene'],BAHNCOL='#ff2e93',BSCOL='#e6ff3d';
const tagDe=t=>t?t.split('-').reverse().join('.'):'';
const DRN={FD:'laufend und fest disponiert',VB:'vordringlicher Bedarf',WB:'weiterer Bedarf','WB*':'weiterer Bedarf mit Planungsrecht'};
const drName=d=>{if(!d)return'';const e=/-E$/.test(d),k=d.replace(/-E$/,'');return DRN[k]?DRN[k]+(e?', Engpassbeseitigung':'')+' ('+d+')':'Kategorie '+d};
const zielName=z=>{const m=/^([NE]) ?(\d+)$/.exec(z||'');return m?(m[1]==='N'?'Neubau, '+m[2]+' Fahrstreifen':'Erweiterung auf '+m[2]+' Fahrstreifen'):(z?'Bauziel '+z:'')};
const hEsc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function getVorh(){return vorhP||(vorhP=fetch('data/vorhaben.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(d=>{vorh=d;return d}).catch(e=>{vorhP=null;vorh={fehler:true};return vorh}))}
function getBs(){if(bsP&&Date.now()-bsT<9e5)return bsP;bsT=Date.now();return bsP=fetch('api/live/baustellen').then(r=>r.json().then(d=>{if(!d.baustellen)throw new Error('leer');const fs=[];d.baustellen.forEach(b=>{const pr={art:'bs',nr:b.id,land:b.land,titel:b.titel||'',typ:b.art,sperrung:b.sperrung||'',von:b.von||'',bis:b.bis||'',text:b.text||'',traeger:b.traeger||'',geplant:b.geplant?1:0};
    fs.push({type:'Feature',geometry:{type:'Point',coordinates:b.punkt},properties:pr});if(b.linie)fs.push({type:'Feature',geometry:{type:'LineString',coordinates:b.linie},properties:pr})});bs={meta:d,geo:{type:'FeatureCollection',features:fs}};return bs})).catch(e=>{bsP=null;if(!bs||!bs.geo)bs={fehler:true};return bs})}
function getAs(){return asP||(asP=fetch('data/arbeitsstellen.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(d=>{as=d;return d}).catch(e=>{asP=null;as={fehler:true};return as}))}
function getBahn(){return bahnP||(bahnP=fetch('data/bahnbau.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(d=>{bahn=d;return d}).catch(e=>{bahnP=null;bahn={fehler:true};return bahn}))}
function drawBau(){const box=$('#baubox');box.hidden=!bauOn;if(ready){BAU.forEach((b,i)=>{['bau'+i,'bauc'+i].forEach(id=>{if(map.getLayer(id))map.removeLayer(id)})});VLAY.concat('bahnbauc').forEach(id=>{if(map.getLayer(id))map.removeLayer(id)});
    const symB=map.getStyle().layers.find(l=>l.type==='symbol');
    if(bauOn&&bauBs){if(!as)getAs().then(()=>{if(bauOn&&bauBs)drawBau()});else if(as.features){if(!map.getSource('arbeitsstellen'))map.addSource('arbeitsstellen',{type:'geojson',data:as,attribution:'Autobahn-Arbeitsstellen: BASt, CC BY 4.0'});
        try{map.addLayer({id:'as_l',type:'line',source:'arbeitsstellen',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':BSCOL,'line-opacity':['case',['==',['get','geplant'],1],.45,.9],'line-width':['interpolate',['linear'],['zoom'],5,2.2,10,5,15,9]}},symB&&symB.id)}catch(e){}}}
    if(bauOn&&bauBs){if(!bs||(bs.geo&&Date.now()-bsT>9e5))getBs().then(()=>{if(bauOn&&bauBs)drawBau()});if(bs&&bs.geo){if(map.getSource('baustellen'))map.getSource('baustellen').setData(bs.geo);else map.addSource('baustellen',{type:'geojson',data:bs.geo,attribution:'Baustellen: FHH (BVM), MobiData BW, VIZ Berlin, dl-de/by-2-0'});
        try{map.addLayer({id:'bs_l',type:'line',source:'baustellen',filter:['==',['geometry-type'],'LineString'],minzoom:9,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':BSCOL,'line-opacity':['case',['==',['get','geplant'],1],.45,.9],'line-width':['interpolate',['linear'],['zoom'],9,2,15,6]}},symB&&symB.id);
          map.addLayer({id:'bs_p',type:'circle',source:'baustellen',filter:['==',['geometry-type'],'Point'],paint:{'circle-color':['case',['==',['get','geplant'],1],'#0b1020',BSCOL],'circle-stroke-color':['case',['==',['get','geplant'],1],BSCOL,'#0b1020'],'circle-stroke-width':1.5,'circle-radius':['interpolate',['linear'],['zoom'],5,2,10,4.5,15,7]}})}catch(e){}}}if(bauPop&&!bauOn){bauPop.remove();bauPop=null}
    const sym=map.getStyle().layers.find(l=>l.type==='symbol'),vor=sym&&sym.id;
    if(bauOn&&bauPlan){if(!vorh)getVorh().then(()=>{if(bauOn&&bauPlan)drawBau()});else if(vorh.features){if(!map.getSource('vorhaben'))map.addSource('vorhaben',{type:'geojson',data:vorh,attribution:'Vorhaben: BMV, PRINS/BVWP 2030, CC BY 4.0'});
        VORH.forEach(v=>{try{map.addLayer({id:'vorh_'+v[0],type:'line',source:'vorhaben',filter:['==',['get','art'],v[0]],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':v[1],'line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],5,1.2,10,2.6,15,5]}},vor)}catch(e){}})}}
    if(bauOn&&bauOsm){if(!bahn)getBahn().then(()=>{if(bauOn&&bauOsm)drawBau()});else if(bahn.features){if(!map.getSource('bahnbau'))map.addSource('bahnbau',{type:'geojson',data:bahn,attribution:'Bahn im Bau: DB InfraGO, CC BY 4.0'});
        try{map.addLayer({id:'bahnbauc',type:'line',source:'bahnbau',layout:{'line-cap':'butt'},paint:{'line-color':'#fff','line-width':['interpolate',['linear'],['zoom'],5,3.5,10,6,15,10],'line-opacity':.9}},vor);
          map.addLayer({id:'bahnbau',type:'line',source:'bahnbau',layout:{'line-cap':'butt'},paint:{'line-color':BAHNCOL,'line-width':['interpolate',['linear'],['zoom'],5,2,10,3.6,15,6.5],'line-dasharray':[.5,.5]}},vor)}catch(e){}}}
    if(bauOn&&bauOsm&&map.getSource('openmaptiles')){BAU.forEach((b,i)=>{const base={source:'openmaptiles','source-layer':'transportation',minzoom:b[4],filter:['in',['get','class'],['literal',b[1]]],layout:{'line-cap':'butt','line-join':'round'}},w=['interpolate',['linear'],['zoom'],5,b[3]*.6,10,b[3],15,b[3]*2.2];
      try{map.addLayer(Object.assign({id:'bauc'+i,type:'line'},base,{paint:{'line-color':'#fff','line-width':['interpolate',['linear'],['zoom'],5,b[3]*.6+2,10,b[3]+2,15,b[3]*2.2+3],'line-opacity':.9}}),vor);
        map.addLayer(Object.assign({id:'bau'+i,type:'line'},base,{paint:{'line-color':b[0],'line-width':w,'line-dasharray':[1.6,.8]}}),vor)}catch(e){}})}}
  if(!bauOn)return;const sb=$('#srbox');box.style.setProperty('--bo',(srOn&&!sb.hidden?sb.offsetHeight+8:0)+'px');const m=vorh&&vorh.meta;
  box.innerHTML='<strong>Bauprojekte im Verkehr</strong><div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">'+[['bs','Baustellen',bauBs],['osm','Im Bau',bauOsm],['plan','Vorhaben des Bundes',bauPlan]].map(x=>'<button class="chip" data-bau="'+x[0]+'" aria-pressed="'+x[2]+'" style="font-size:11px;padding:4px 8px">'+x[1]+'</button>').join('')+'<button class="chip" data-bau="zu" aria-expanded="'+!bauZu+'" style="font-size:11px;padding:4px 8px;margin-left:auto">'+(bauZu?'Legende ▾':'Legende ▴')+'</button></div>'+(bauZu?'':
    (ready&&map.getZoom()<9&&map.getPitch()>5?'<div style="margin-bottom:6px;color:var(--gold,#ffd166)">In der Deutschlandansicht verdecken die Kreissäulen die Linien: bitte hineinzoomen oder 3D ausschalten.</div>':'')+
    (bauBs?'<div style="margin:6px 0 2px;color:var(--ink)">Gemeldete Baustellen und Sperrungen</div><div><b style="display:inline-block;width:10px;height:10px;border-radius:50%;background:'+BSCOL+';margin:0 14px 0 8px;vertical-align:middle"></b>laufend</div><div><b style="display:inline-block;width:7px;height:7px;border-radius:50%;border:1.5px solid '+BSCOL+';margin:0 14px 0 8px;vertical-align:middle"></b>geplant</div>'+
      (bs&&bs.fehler?'<div style="margin-top:4px;color:var(--gold,#ffd166)">Die Baustellen konnten nicht geladen werden.</div>':!bs?'<div style="margin-top:4px">Wird geladen …</div>':
      '<div style="margin-top:4px">'+bs.meta.quellen.map(q=>hEsc(q.land)+': '+(q.fehler?'Dienst antwortet nicht':q.anzahl.toLocaleString('de-DE'))).join(' · ')+'. <span class="lang">Nur diese sechs Länder und die Städte Rostock, München, Ingolstadt, Aachen, Dortmund und Münster bieten ihre Meldungen offen und ohne Anmeldung an; überall sonst bleibt die Karte hier leer. Sachsen, Schleswig-Holstein, München und Ingolstadt werden zweimal täglich abgeholt. Punkt anklicken für Einzelheiten. </span>Quellen: Freie und Hansestadt Hamburg (BVM), MobiData BW, Verkehrsinformationszentrale Berlin, Landesbetrieb Straßenwesen Brandenburg (dl-de/by-2-0); Baustelleninformationssystem Sachsen, LBV Schleswig-Holstein (CC BY 4.0); Hanse- und Universitätsstadt Rostock (CC0); Landeshauptstadt München (dl-de/by-2-0); Stadt Ingolstadt (CC BY 4.0); Stadt Aachen, Stadt Münster (dl-de/by-2-0); Stadt Dortmund (dl-de/zero-2-0); abgerufen '+new Date(bs.meta.abgerufen).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr.</div>')+
      '<div style="margin:8px 0 2px;color:var(--ink)">Arbeitsstellen auf Autobahnen</div><div><i style="border-color:'+BSCOL+';border-top-style:solid"></i>ab vier Tagen Dauer'+(as&&as.meta?' ('+as.meta.anzahl+', davon '+as.meta.laufend+' laufend)':'')+'</div>'+
      (as&&as.fehler?'<div style="margin-top:4px;color:var(--gold,#ffd166)">Die Arbeitsstellen konnten nicht geladen werden.</div>':!as?'<div style="margin-top:4px">Wird geladen …</div>':
      '<div class="kurz" style="margin-top:4px">BASt, Stand '+new Date(as.meta.stand).toLocaleDateString('de-DE')+', CC BY 4.0. Lage auf Anschlussstellen genau.</div><div class="lang" style="margin-top:4px">Bundesweit, gemeldet von der Autobahn GmbH. Die Lage ist auf Anschlussstellen genau, nicht auf den Meter; Tagesbaustellen fehlen, '+as.meta.ohne_lage+' Meldungen ohne verwertbare Ortsangabe sind ausgelassen. Quelle: BASt, Verkehrsanalysesystem und Location Code List, CC BY 4.0, Stand '+new Date(as.meta.stand).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})+' Uhr.</div>'):'')+
    (bauOsm?'<div style="margin:8px 0 2px;color:var(--ink)">Straßen im Bau</div>'+BAU.map(b=>'<div><i style="border-color:'+b[0]+'"></i>'+b[2]+'</div>').join('')+
      '<div class="kurz" style="margin-top:4px">OpenStreetMap, nicht amtlich. © OpenStreetMap-Mitwirkende, ODbL.</div><div class="lang" style="margin-top:4px">Stand der Kartendaten von OpenStreetMap, von Freiwilligen gepflegt. Keine amtliche Auskunft, keine Fertigstellungstermine.<span> Erfasst sind Neubau und Vollsperrungen für Umbau, nicht jede Tagesbaustelle.</span> © OpenStreetMap-Mitwirkende, ODbL; Kacheln: OpenFreeMap.</div>'+
      '<div style="margin:8px 0 2px;color:var(--ink)">Bahnstrecken im Bau</div><div><i style="border-color:'+BAHNCOL+';border-top-style:dotted"></i>Abschnitt'+(bahn&&bahn.meta?' ('+bahn.meta.anzahl+' auf '+bahn.meta.strecken+' Strecken)':'')+'</div>'+
      (bahn&&bahn.fehler?'<div style="margin-top:4px;color:var(--gold,#ffd166)">Die Bahnstrecken konnten nicht geladen werden.</div>':!bahn?'<div style="margin-top:4px">Wird geladen …</div>':
      '<div class="kurz" style="margin-top:4px">Laut DB InfraGO, '+hEsc(bahn.meta.stand)+', CC BY 4.0. Ohne Bauzeiten.</div><div class="lang" style="margin-top:4px">Abschnitte, die DB InfraGO als „im Bau“ führt; ob damit auch Umbau im Bestand gemeint ist, erklärt die Quelle nicht. Keine Bauzeiten, keine geplanten Strecken. Quelle: DB InfraGO, Infrastrukturdaten, '+hEsc(bahn.meta.stand)+', CC BY 4.0.</div>'):'')+
    (bauPlan?'<div style="margin:8px 0 2px;color:var(--ink)">Vorhaben im Bundesverkehrswegeplan 2030</div>'+VORH.map(v=>'<div><i style="border-color:'+v[1]+';border-top-style:solid"></i>'+v[2]+(m?' ('+m.anzahl[v[0]].toLocaleString('de-DE')+')':'')+'</div>').join('')+
      (vorh&&vorh.fehler?'<div style="margin-top:4px;color:var(--gold,#ffd166)">Die Vorhaben konnten nicht geladen werden.</div>':!vorh?'<div style="margin-top:4px">Wird geladen …</div>':
      '<div class="kurz" style="margin-top:4px">Planungsstand 2016, ohne Baufortschritt. Linie antippen. Quelle: BMV (PRINS), CC BY 4.0.</div><div class="lang" style="margin-top:4px">Planungsstand 2016, frühe Planungsphase: Der Verlauf kann sich geändert haben. Ob ein Vorhaben inzwischen im Bau oder fertig ist, steht nicht in den Daten.<span> Linie anklicken für Einzelheiten.</span> Quelle: Bundesministerium für Verkehr (PRINS), CC BY 4.0, abgerufen am '+m.abruf.split('-').reverse().join('.')+'.</div>'):''))}
$('#zbau').onclick=()=>{bauOn=!bauOn;$('#zbau').setAttribute('aria-pressed',bauOn);drawBau()};
$('#baubox').onclick=e=>{const b=e.target.closest('[data-bau]');if(!b)return;if(b.dataset.bau==='zu')bauZu=!bauZu;else if(b.dataset.bau==='bs')bauBs=!bauBs;else if(b.dataset.bau==='osm')bauOsm=!bauOsm;else bauPlan=!bauPlan;drawBau()};
function bauKlick(e){if(!bauOn)return false;const da=VLAY.filter(id=>map.getLayer(id));if(!da.length)return false;const q=3,f=map.queryRenderedFeatures([[e.point.x-q,e.point.y-q],[e.point.x+q,e.point.y+q]],{layers:da});if(!f.length)return false;
  const seen={},list=f.filter(x=>{const k=x.properties.art+x.properties.nr;return!seen[k]&&(seen[k]=1)}).slice(0,4);let nb=0,nv=0,ns=0;
  const html=list.map(x=>{const p=x.properties;if(p.art==='as'){ns++;let ar=[];try{ar=JSON.parse(p.arten||'[]')}catch(e){}return'<div style="margin-bottom:8px"><strong>'+hEsc(p.name||'Arbeitsstelle')+'</strong><br>Autobahn '+hEsc(p.strasse||'')+(p.geplant?' · geplant':'')+(ar.length?' · '+hEsc(ar.join(', ')):'')+'<br>'+(p.von?'von '+tagDe(p.von)+' ':'')+(p.bis?'bis '+tagDe(p.bis):'')+(p.tempo?' · derzeit Tempo '+hEsc(p.tempo):'')+'<br><span style="color:#667">'+hEsc(p.abschnitte)+' Abschnitte oder Bauphasen, '+hEsc(p.laufend)+' laufend. Lage auf Anschlussstellen genau. Quelle: BASt (Verkehrsanalysesystem), CC BY 4.0</span></div>'}if(p.art==='bs'){ns++;const q=bs.meta.quellen.find(y=>y.kuerzel===p.land)||{};return'<div style="margin-bottom:8px"><strong>'+hEsc(p.titel||'Baustelle')+'</strong><br>'+hEsc(q.land||p.land)+' · '+hEsc(p.typ)+(p.sperrung?' · '+hEsc(p.sperrung):'')+(p.geplant?' · geplant':'')+'<br>'+(p.von||p.bis?(p.von?'von '+tagDe(p.von)+' ':'')+(p.bis?'bis '+tagDe(p.bis):'')+'<br>':'')+(p.traeger?hEsc(p.traeger)+'<br>':'')+(p.text?'<span style="color:#334">'+hEsc(p.text)+'</span><br>':'')+'<span style="color:#667">Quelle: '+hEsc(q.quelle||'')+', '+hEsc(q.lizenz||'')+'</span></div>'}if(p.art==='bahn'){nb++;return'<div style="margin-bottom:8px"><strong>Bahnstrecke '+hEsc(p.nr)+': '+hEsc(p.name)+'</strong><br>Im Bau laut DB InfraGO'+[p.gleise,p.strom].filter(y=>y&&!/nicht enthalten|Lücke/.test(y)).map(y=>' · '+hEsc(y)).join('')+'</div>'}nv++;const t=p.art==='schiene'?p.titel:[p.strasse,[p.von,p.nach].filter(Boolean).join(' – ')].filter(Boolean).join(': ');
    return'<div style="margin-bottom:8px"><strong>'+hEsc(t)+'</strong><br>'+(p.art==='schiene'?'Schiene':'Straße')+[zielName(p.ziel),drName(p.dr)].filter(Boolean).map(y=>' · '+hEsc(y)).join('')+'<br>Projekt '+hEsc(p.nr)+(/^https:\/\/(www\.)?bvwp-projekte\.de\//.test(p.dossier||'')?' · <a href="'+hEsc(p.dossier)+'" target="_blank" rel="noopener">Dossier des Ministeriums</a>':'')+'</div>'}).join('')+(f.length&&Object.keys(seen).length>4?'<div>und weitere an dieser Stelle</div>':'')+
    (nb?'<div style="color:#667">Bahn: DB InfraGO, Infrastrukturdaten, '+hEsc(bahn.meta.stand)+', CC BY 4.0; ohne Bauzeiten.</div>':'')+(nv?'<div style="color:#667">Vorhaben im Bundesverkehrswegeplan 2030, Planungsstand 2016; kein Baufortschritt. Quelle: BMV (PRINS), CC BY 4.0.</div>':'');
  if(bauPop)bauPop.remove();bauPop=new maplibregl.Popup({maxWidth:'320px'}).setLngLat(e.lngLat).setHTML('<div style="font:12.5px/1.45 system-ui,sans-serif;color:#111;overflow-wrap:anywhere;padding-right:8px">'+html+'</div>').addTo(map);return true}
let bauFar=null;setInterval(()=>{if(bauOn&&ready){const f=map.getZoom()<9&&map.getPitch()>5;if(f!==bauFar){bauFar=f;drawBau()}}},800);
$('#srbox').onclick=e=>{const b=e.target.closest('[data-sz]');if(b&&b.dataset.sz!==srSz){srSz=b.dataset.sz;drawSr();drawBau()}};
let srFar=null;setInterval(()=>{if(srOn&&ready){const f=map.getZoom()<12;if(f!==srFar){srFar=f;drawSr()}}},800);
$('#zinf').onclick=()=>{infra=!infra;$('#zinf').setAttribute('aria-pressed',infra);if(ready)INF.forEach(id=>map.setLayoutProperty(id,'visibility',infra?'visible':'none'));$('#infleg').hidden=!infra;drawEn()};
function flyTo(f,pin){if(pin)return go({longitude:pin.lon,latitude:pin.lat,zoom:pin.z||16.2,pitch:flat?0:60},2200);
  const [[x0,y0],[x1,y1]]=f.bb,z=Math.max(7.4,Math.min(10.5,Math.log2(360/Math.max(x1-x0,(y1-y0)*1.6))-.6));go({longitude:f.c[0],latitude:f.c[1],zoom:z,pitch:flat?0:50},1600)}

// Sonne, Hamburg-Ebenen und Live-Daten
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
  if(DACH)DACH.sonne(az,alt);
  $('#sclock').textContent=hhmm(sunMin);$('#stext').textContent=alt>0?'Sonne '+f1.format(alt)+'° hoch':alt>-6?'Dämmerung':'Nacht'}
function nowMin(){const n=tparts(Date.now());sunMin=n.hour*60+n.minute;$('#smin').value=sunMin;setSun()}
const HH=byAgs['02000'];
function swapBuildings(){if(!ready)return;const c=map.getCenter(),inHH=map.getZoom()>=12.5&&kreisAt(c.lng,c.lat)===HH,vis=(id,on)=>{if(map.getLayer(id))map.setLayoutProperty(id,'visibility',on&&!flat?'visible':'none')};
  vis('hh3d',inHH&&!!map.getSource('hh'));vis('hhdach',inHH&&!!map.getSource('hh'));vis('b3d',!inHH||!map.getLayer('hh3d'))}
const pegelFC=list=>({type:'FeatureCollection',features:list.map(p=>({type:'Feature',properties:{t:p.name+'\n'+p.wert+' '+p.einheit},geometry:{type:'Point',coordinates:[p.lon,p.lat]}}))});
let pegelP=null, warnP=null, WARN=null, warnOn=true;
const WCOL=['','#ffe14d','#ff9a2e','#ff4d4d','#d84dff'], WNAME=['','Wetterwarnung','markantes Wetter','Unwetter','extremes Unwetter'];
const getWarn=()=>warnP||(warnP=fetch('api/live/warnungen').then(r=>r.ok?r.json():null).then(j=>j&&j.kreise?j:null).catch(()=>null));
const warnFC=()=>({type:'FeatureCollection',features:WARN?fc.features.filter(f=>WARN.kreise[K[f.i].ags]).map(f=>({type:'Feature',geometry:f.geometry,properties:{s:WARN.kreise[K[f.i].ags].stufe}})):[]});
async function drawWarn(){WARN=await getWarn();if(!map||!ready)return;const src=map.getSource('warn');
  if(src)src.setData(warnFC());else{map.addSource('warn',{type:'geojson',data:warnFC(),attribution:'Wetterwarnungen: Deutscher Wetterdienst, CC BY 4.0'});
    try{map.addLayer({id:'kwarn',type:'line',source:'warn',filter:['>=',['get','s'],2],layout:{visibility:warnOn&&S.live!=='warn'?'visible':'none','line-join':'round'},paint:{'line-color':['match',['get','s'],1,WCOL[1],2,WCOL[2],3,WCOL[3],WCOL[4]],'line-width':['interpolate',['linear'],['zoom'],5,['match',['get','s'],1,.8,2,1.6,2.6],10,['match',['get','s'],1,2,2,3,4.5]],'line-opacity':.95}})}catch(e){}}
  warnLegend()}
function warnLegend(){const el=$('#wleg');if(!el)return;const n=WARN?[1,2,3,4].map(s=>Object.values(WARN.kreise).filter(k=>k.stufe===s).length):[];
  el.innerHTML=warnOn&&S.live!=='warn'&&WARN&&n.slice(1).some(x=>x)?'Umrandet: amtliche Wetterwarnung jetzt · '+[2,3,4].filter(s=>n[s-1]).map(s=>'<i style="display:inline-block;width:10px;height:10px;border:2px solid '+WCOL[s]+';vertical-align:-1px"></i> '+WNAME[s]).join(' · '):''} const getPegel=()=>pegelP||(pegelP=fetch('api/live/pegel').then(r=>r.ok?r.json():null).then(j=>j&&j.pegel||null).catch(()=>null));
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
  }).catch(()=>{}).then(()=>{try{bahnEbene(map,font)}catch(e){}});
  getPegel().then(list=>{if(!list||!list.length)return;
    map.addSource('pegel',{type:'geojson',data:pegelFC(list),attribution:'Pegel: Pegelonline (WSV)'});
    add({id:'pg',type:'circle',source:'pegel',minzoom:8,paint:{'circle-radius':4.5,'circle-color':'#4dd6ff','circle-stroke-color':'#0b1020','circle-stroke-width':1.5}});
    if(font)add({id:'pgt',type:'symbol',source:'pegel',minzoom:10.5,layout:{'text-field':['get','t'],'text-font':font,'text-size':11,'text-offset':[0,.8],'text-anchor':'top'},paint:{'text-color':'#bfefff','text-halo-color':'#0b1020','text-halo-width':1.4}})});
  drawWarn();
  setTimeout(()=>{const a=document.querySelector('.maplibregl-ctrl-attrib');if(a){a.classList.remove('maplibregl-compact-show');a.removeAttribute('open')}},5000);$('#inflp').innerHTML=[['Solar',0],['Wind',1],['Biomasse',2],['Wasser',3],['Erdgas',4],['Speicher',5],['Sonstige',9]].map(x=>'<span>'+ikoSvg(ENC[x[1]],IKO[x[1]],0,17)+x[0]+'</span>').join('')+'<span>'+ikoSvg(ENC[0],IKO[0],1,17)+'in Planung</span>';map.on('moveend',()=>{swapBuildings();setSun();drawEn()});map.on('mousemove',e=>{const da=PKT.concat(INF).filter(id=>map.getLayer(id));map.getCanvas().style.cursor=da.length&&map.queryRenderedFeatures([[e.point.x-4,e.point.y-4],[e.point.x+4,e.point.y+4]],{layers:da}).length?'pointer':''});drawEn();swapBuildings();
}
let liveSeq=0;
async function loadLive(quiet){const el=document.getElementById('live');if(!el)return;
  if(S.sel==null){const my=++liveSeq,W=await getWarn();if(my!==liveSeq||!document.getElementById('live'))return;
    if(!W){el.innerHTML='';return}const ks=Object.entries(W.kreise).filter(([a])=>byAgs[a]!=null),u=ks.filter(([,k])=>k.stufe>=3);
    el.innerHTML='<h3>Jetzt in Deutschland</h3><p class="plain" style="font-size:13.5px">Amtliche Wetterwarnungen gelten gerade in '+ks.length+' von '+K.length+' Kreisen'+(u.length?', darunter Unwetterwarnungen oder Vorabinformationen dazu in '+u.length:'')+'. Ab der Stufe „markantes Wetter“ sind die Kreise auf der Karte farbig umrandet.</p>'+
      (u.length?'<ol class="rank">'+u.slice(0,8).map(([a,k])=>'<li><button data-k="'+byAgs[a]+'"><span>'+esc(K[byAgs[a]].name)+'</span><span style="color:'+WCOL[k.stufe]+'">'+esc((k.warnungen[0].ereignis||'').toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()))+'</span></button></li>').join('')+'</ol>':'')+
      '<p class="src" style="margin-top:8px">'+esc(W.quelle)+', '+esc(W.lizenz)+', abgerufen '+esc(zeit(W.abgerufen))+'. '+esc(W.hinweis)+'</p>';return}const my=++liveSeq,f=featOf[S.sel],lon=S.pin?S.pin.lon:f.c[0],lat=S.pin?S.pin.lat:f.c[1];
  if(!quiet)el.innerHTML='<h3>Jetzt vor Ort</h3><p class="src" style="margin:0">Wetter und Wasserstand werden geladen …</p>';
  const [w,pg,W]=await Promise.all([fetch('api/live/wetter?lat='+lat.toFixed(3)+'&lon='+lon.toFixed(3)).then(r=>r.ok?r.json():null).catch(()=>null),getPegel(),getWarn()]);
  if(my!==liveSeq||!document.getElementById('live'))return;
  let h='<h3>Jetzt vor Ort</h3>';
  if(w&&w.temperatur!=null)h+='<div class="tiles" style="margin-top:0"><div class="tile"><b>'+f1.format(w.temperatur)+' °C</b><span>'+esc(w.zustand||'Temperatur')+'</span></div><div class="tile"><b>'+(w.wind==null?'–':fmt(w.wind)+' km/h')+'</b><span>Wind</span></div><div class="tile"><b>'+(w.niederschlag==null?'–':f1.format(w.niederschlag)+' mm')+'</b><span>Regen in der letzten Stunde</span></div></div><p class="src" style="margin-top:8px">'+esc(w.quelle)+(w.station?', Station '+esc(w.station):'')+(w.zeit?', gemessen '+esc(zeit(w.zeit)):'')+'</p>';
  if(pg&&pg.length){const n=pg.map(p=>({p,d:km(lat,lon,p.lat,p.lon)})).sort((a,b)=>a.d-b.d)[0];if(n.d<60)h+='<p class="plain" style="font-size:13.5px">Nächster Pegel: '+esc(n.p.name)+(n.p.gewaesser?' ('+esc(n.p.gewaesser)+')':'')+', '+fmt(n.p.wert)+' '+esc(n.p.einheit)+' um '+esc(zeit(n.p.zeit))+', '+fmt(n.d)+' km entfernt.</p>'}
  if(W&&S.live!=='warn'){const kw=W.kreise[K[S.sel].ags];h+=kw?'<ul class="read" style="margin-top:10px">'+kw.warnungen.map(x=>'<li><b style="color:'+WCOL[x.stufe]+'">'+esc(WNAME[x.stufe])+':</b> '+esc(x.ueberschrift||x.ereignis||'')+(x.bis?', bis '+esc(zeit(x.bis)):'')+'</li>').join('')+'</ul><p class="src" style="margin-top:6px">Wetterwarnungen: '+esc(W.quelle)+', '+esc(W.lizenz)+'. Gilt für mindestens eine Gemeinde des Kreises.</p>':'<p class="plain" style="font-size:13.5px">Keine amtliche Wetterwarnung für diesen Kreis.</p>'}
  if(!(w&&w.temperatur!=null)&&!(pg&&pg.length)&&!W)h+='<p class="src" style="margin:0">Live-Daten sind gerade nicht erreichbar. Sie kommen über die Schnittstelle dieser Seite und stehen erst nach dem Veröffentlichen auf Cloudflare bereit.</p>';
  el.innerHTML=h}

// Live-Ebenen des Reiters "Jetzt": Wert je Kreis aus einem Live-Dienst
const liveData={}, wtime=W=>W&&W.abgerufen?zeit(W.abgerufen):'';
const LIVE={warn:{name:'Wetterwarnungen',text:'Amtliche Warnungen des Deutschen Wetterdienstes, höchste Stufe je Kreis',get:getWarn,
  val:(W,k)=>W.kreise[k.ags]?W.kreise[k.ags].stufe:null, color:v=>WCOL[v], height:v=>.12+.2*v,
  tip:v=>v==null?'keine amtliche Wetterwarnung':WNAME[v],
  legend:W=>'<strong>Amtliche Wetterwarnungen jetzt'+(W?', Stand '+esc(wtime(W)):'')+'</strong>'+(W?'<div class="sw">'+[1,2,3,4].map(s=>'<div><i style="background:'+WCOL[s]+'"></i><span>'+['','Warnung','markant','Unwetter','extrem'][s]+'</span></div>').join('')+'</div><div style="margin-top:6px"><i style="display:inline-block;width:10px;height:10px;background:#2a3048;border:1px solid #3a4470;vertical-align:-1px"></i> keine Warnung</div><div class="hint" style="margin-top:6px">Gefärbt ist die höchste Stufe im Kreis. Warnungen gelten für Gemeinden; ein Kreis ist gefärbt, sobald eine seiner Gemeinden betroffen ist.</div>':'<div>Die Warnungen sind gerade nicht erreichbar.</div>'),
  panel:(W,i)=>{const src=W?'<p class="src" style="margin-top:10px">Quelle: '+esc(W.quelle)+', '+esc(W.lizenz)+', abgerufen '+esc(wtime(W))+'. '+esc(W.hinweis)+' Erneuert sich alle sechs Minuten.</p>':'';
    const item=x=>'<li><b style="color:'+WCOL[x.stufe]+'">'+esc(WNAME[x.stufe])+':</b> '+esc(x.ueberschrift||x.ereignis||'')+(x.bis?', bis '+esc(zeit(x.bis)):'')+'</li>';
    if(i==null){if(!W)return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero"><div class="what"><span>Wetterwarnungen</span><span class="key">DWD</span></div><p class="plain">Die Warnungen werden geladen oder sind gerade nicht erreichbar.</p></div>';
      const ks=Object.entries(W.kreise).filter(([a])=>byAgs[a]!=null).sort((a,b)=>b[1].stufe-a[1].stufe), n=s=>ks.filter(([,k])=>k.stufe===s).length;
      return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero"><div class="what"><span>Wetterwarnungen</span><span class="key">DWD</span></div><p class="big num">'+ks.length+'<small>von '+K.length+' Kreisen mit amtlicher Wetterwarnung, Stand '+esc(wtime(W))+'</small></p>'+
        '<div class="tiles">'+[3,2,1].map(s=>'<div class="tile"><b style="color:'+WCOL[s]+'">'+(s===3?n(3)+n(4):n(s))+'</b><span>'+(s===3?'Unwetter oder Vorabinformation':WNAME[s])+'</span></div>').join('')+'</div></div>'+
        (ks.length?'<h3>Höchste Stufen</h3><ol class="rank">'+ks.slice(0,12).map(([a,k])=>'<li><button data-k="'+byAgs[a]+'"><span>'+esc(K[byAgs[a]].name)+'</span><span style="color:'+WCOL[k.stufe]+'">'+esc((k.warnungen[0].ereignis||'').toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()))+'</span></button></li>').join('')+'</ol>':'<p class="plain">Zurzeit gibt es keine amtlichen Wetterwarnungen.</p>')+src+'<div id="strom"></div>'}
    const k=K[i],kw=W&&W.kreise[k.ags];
    return '<button class="back" id="back">← Deutschland</button><p class="eyebrow">'+esc(k.bez)+' · '+esc(k.land)+(S.pin?' · gesucht: '+esc(S.pin.label):'')+'</p><h2>'+esc(k.name)+'</h2><div class="hero"><div class="what"><span>Wetterwarnungen</span><span class="key">DWD</span></div>'+
      (!W?'<p class="plain">Die Warnungen sind gerade nicht erreichbar.</p>':kw?'<p class="big num" style="font-size:44px;color:'+WCOL[kw.stufe]+'">'+esc(WNAME[kw.stufe])+'<small>höchste Stufe im Kreis, Stand '+esc(wtime(W))+'</small></p><ul class="read">'+kw.warnungen.map(item).join('')+'</ul>':'<p class="big num" style="font-size:44px">Keine Warnung<small>Stand '+esc(wtime(W))+'</small></p>')+src+'</div>'}}};

const LCOL=['#4dd6c1','#8fd16a','#ffd166','#ff8a4c','#e0457b'], LNAME=['sehr gut','gut','mäßig','schlecht','sehr schlecht'], STOFFE=[['pm25','Feinstaub PM2,5'],['pm10','Feinstaub PM10'],['no2','Stickstoffdioxid'],['o3','Ozon'],['so2','Schwefeldioxid']];
let luftP=null; const getLuft=()=>luftP||(luftP=fetch('api/live/luft').then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.stationen)return null;j.byK={};j.stationen.forEach(st=>{const i=kreisAt(st.lon,st.lat);st.k=i;if(i!=null)(j.byK[i]=j.byK[i]||[]).push(st)});return j}).catch(()=>null));
const lstd=D=>D&&D.juengste_stunde_ab?zeit(D.juengste_stunde_ab).replace(' Uhr','')+' bis '+zeit(new Date(+new Date(D.juengste_stunde_ab)+36e5).toISOString()):'';
const lsrc=D=>'<p class="src" style="margin-top:10px">Quelle: '+esc(D.quelle)+', '+esc(D.lizenz)+'. Auf Kreise zugeordnet durch diese Seite. '+esc(D.hinweis)+' Erneuert sich alle sechs Minuten.</p>';
const lstat=st=>'<li><b style="color:'+LCOL[st.index]+'">'+esc(st.name)+': '+LNAME[st.index]+'</b>'+(st.art?' ('+esc(st.art)+')':'')+'<br>'+STOFFE.filter(([k])=>st.werte[k]!=null).map(([k,n])=>n+' '+fmt(st.werte[k])).join(' · ')+' µg/m³</li>';
LIVE.luft={name:'Luftqualität',text:'Luftqualitätsindex der Messstationen des Umweltbundesamts und der Länder, schlechteste Station je Kreis',get:getLuft,
  val:(D,k)=>{const a=D.byK[byAgs[k.ags]];return a?Math.max(...a.map(x=>x.index)):null}, color:v=>LCOL[v], height:v=>.1+.16*v,
  tip:v=>v==null?'keine Messstation im Kreis':'Luft: '+LNAME[v],
  draw:D=>{if(!map||!ready)return;const g={type:'FeatureCollection',features:D.stationen.map(st=>({type:'Feature',properties:{x:st.index},geometry:{type:'Point',coordinates:[st.lon,st.lat]}}))},src=map.getSource('luft');
    if(src)src.setData(g);else{map.addSource('luft',{type:'geojson',data:g,attribution:'Luft: Umweltbundesamt, dl-de/by-2-0'});try{map.addLayer({id:'luftpt',type:'circle',source:'luft',paint:{'circle-radius':['interpolate',['linear'],['zoom'],5,2.5,10,7],'circle-color':['match',['get','x'],0,LCOL[0],1,LCOL[1],2,LCOL[2],3,LCOL[3],LCOL[4]],'circle-stroke-color':'#0b1020','circle-stroke-width':1}})}catch(e){}}},
  legend:D=>'<strong>Luftqualität jetzt'+(D?', Stunde '+esc(lstd(D)):'')+'</strong>'+(D?'<div class="sw">'+LNAME.map((n,i)=>'<div><i style="background:'+LCOL[i]+'"></i><span>'+n+'</span></div>').join('')+'</div><div style="margin-top:6px"><i style="display:inline-block;width:10px;height:10px;background:#2a3048;border:1px solid #3a4470;vertical-align:-1px"></i> keine Messstation im Kreis</div><div class="hint" style="margin-top:6px">Punkte sind die Messstationen. Der Kreis trägt die Farbe seiner schlechtesten Station; sie steht für ihren Standort, nicht für den ganzen Kreis.</div>':'<div>Die Luftdaten sind gerade nicht erreichbar.</div>'),
  panel:(D,i)=>{const head='<div class="what"><span>Luftqualität</span><span class="key">UBA</span></div>';
    if(i==null){if(!D)return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero">'+head+'<p class="plain">Die Luftdaten werden geladen oder sind gerade nicht erreichbar.</p></div><div id="strom"></div>';
      const n=LNAME.map((x,c)=>D.stationen.filter(st=>st.index===c).length), worst=D.stationen.filter(st=>st.k!=null).sort((a,b)=>b.index-a.index||(b.werte.pm25||0)-(a.werte.pm25||0)).slice(0,10);
      return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero">'+head+'<p class="big num">'+D.anzahl+'<small>Messstationen mit Werten, Stunde '+esc(lstd(D))+'</small></p>'+
        '<div class="tiles">'+[[0,1],[2],[3,4]].map(g=>'<div class="tile"><b style="color:'+LCOL[g[g.length-1]]+'">'+g.reduce((s,c)=>s+n[c],0)+'</b><span>'+g.map(c=>LNAME[c]).join(' oder ')+'</span></div>').join('')+'</div></div>'+
        '<h3>Stationen mit der höchsten Klasse</h3><ol class="rank">'+worst.map(st=>'<li><button data-k="'+st.k+'"><span>'+esc(st.name)+' <span style="color:var(--dim)">'+esc(K[st.k].name)+'</span></span><span style="color:'+LCOL[st.index]+'">'+LNAME[st.index]+'</span></button></li>').join('')+'</ol>'+lsrc(D)+'<div id="strom"></div>'}
    const k=K[i],a=D&&D.byK[i];
    return '<button class="back" id="back">← Deutschland</button><p class="eyebrow">'+esc(k.bez)+' · '+esc(k.land)+(S.pin?' · gesucht: '+esc(S.pin.label):'')+'</p><h2>'+esc(k.name)+'</h2><div class="hero">'+head+
      (!D?'<p class="plain">Die Luftdaten sind gerade nicht erreichbar.</p>':a?'<p class="big num" style="font-size:44px;color:'+LCOL[Math.max(...a.map(x=>x.index))]+'">'+LNAME[Math.max(...a.map(x=>x.index))]+'<small>schlechteste von '+a.length+' Station'+(a.length>1?'en':'')+' im Kreis, Stunde '+esc(lstd(D))+'</small></p><ul class="read">'+a.slice().sort((x,y)=>y.index-x.index).map(lstat).join('')+'</ul>':'<p class="big num" style="font-size:44px">Keine Station<small>in diesem Kreis misst niemand für den Luftqualitätsindex</small></p>')+(D?lsrc(D):'')+'</div>'}};

const HCOL=['#7cbd5c','#ffe14d','#ffa500','#de0000','#b03fd0'], HNAME=['kein Hochwasser','kleines Hochwasser','mittleres Hochwasser','großes Hochwasser','sehr großes Hochwasser'];
let hwP=null; const getHw=()=>hwP||(hwP=fetch('api/live/hochwasser').then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.pegel)return null;j.byK={};j.pegel.forEach(st=>{const i=kreisAt(st.lon,st.lat);st.k=i;if(i!=null)(j.byK[i]=j.byK[i]||[]).push(st)});return j}).catch(()=>null));
const hsrc=D=>'<p class="src" style="margin-top:10px">Quelle: '+esc(D.quelle)+', '+esc(D.lizenz)+', Stand '+esc(D.stand?zeit(D.stand):'')+'. Auf Kreise zugeordnet durch diese Seite. '+esc(D.hinweis)+' Erneuert sich alle sechs Minuten.</p>';
LIVE.hochwasser={name:'Hochwasser',text:'Hochwasserlage an den Pegeln der Länder, höchste Klasse je Kreis',get:getHw,
  val:(D,k)=>{const a=D.byK[byAgs[k.ags]];return a?Math.max(...a.map(x=>x.klasse)):null}, color:v=>HCOL[v], height:v=>.08+.2*v,
  tip:v=>v==null?'kein Pegel der Länder im Kreis':HNAME[v],
  draw:D=>{if(!map||!ready)return;const g={type:'FeatureCollection',features:D.pegel.map(st=>({type:'Feature',properties:{x:st.klasse},geometry:{type:'Point',coordinates:[st.lon,st.lat]}}))},src=map.getSource('hw');
    if(src)src.setData(g);else{map.addSource('hw',{type:'geojson',data:g,attribution:'Hochwasser: LHP, CC BY 4.0'});try{map.addLayer({id:'hwpt',type:'circle',source:'hw',paint:{'circle-radius':['interpolate',['linear'],['zoom'],5,['match',['get','x'],0,1.6,3.5],10,6],'circle-color':['match',['get','x'],0,HCOL[0],1,HCOL[1],2,HCOL[2],3,HCOL[3],HCOL[4]],'circle-stroke-color':'#0b1020','circle-stroke-width':.8}})}catch(e){}}},
  legend:D=>'<strong>Hochwasserlage jetzt'+(D&&D.stand?', Stand '+esc(zeit(D.stand)):'')+'</strong>'+(D?'<div class="sw">'+['kein','klein','mittel','groß','sehr groß'].map((n,i)=>'<div><i style="background:'+HCOL[i]+'"></i><span>'+n+'</span></div>').join('')+'</div><div style="margin-top:6px"><i style="display:inline-block;width:10px;height:10px;background:#2a3048;border:1px solid #3a4470;vertical-align:-1px"></i> kein Pegel der Länder im Kreis</div><div class="hint" style="margin-top:6px">Punkte sind die Pegel. Der Kreis trägt die höchste Klasse seiner Pegel.</div>':'<div>Das Hochwasserportal ist gerade nicht erreichbar.</div>'),
  panel:(D,i)=>{const head='<div class="what"><span>Hochwasser</span><span class="key">LHP</span></div>', li=st=>'<li><b style="color:'+HCOL[st.klasse]+'">'+esc(st.name)+(st.gewaesser?' ('+esc(st.gewaesser)+')':'')+': '+HNAME[st.klasse]+'</b></li>';
    if(i==null){if(!D)return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero">'+head+'<p class="plain">Die Hochwasserlage wird geladen oder ist gerade nicht erreichbar.</p></div><div id="strom"></div>';
      const hi=D.pegel.filter(st=>st.klasse>0).sort((a,b)=>b.klasse-a.klasse), n=c=>D.pegel.filter(st=>st.klasse===c).length;
      return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero">'+head+'<p class="big num">'+hi.length+'<small>von '+fmt(D.anzahl)+' Pegeln der Länder melden Hochwasser, Stand '+esc(D.stand?zeit(D.stand):'')+'</small></p>'+
        '<div class="tiles">'+[[1],[2],[3,4]].map(g=>'<div class="tile"><b style="color:'+HCOL[g[g.length-1]]+'">'+g.reduce((s,c)=>s+n(c),0)+'</b><span>'+(g.length>1?'großes oder sehr großes Hochwasser':HNAME[g[0]])+'</span></div>').join('')+'</div></div>'+
        (hi.length?'<h3>Pegel mit Hochwasser</h3><ol class="rank">'+hi.slice(0,12).map(st=>'<li><button'+(st.k!=null?' data-k="'+st.k+'"':'')+'><span>'+esc(st.name)+(st.gewaesser?' <span style="color:var(--dim)">'+esc(st.gewaesser)+'</span>':'')+'</span><span style="color:'+HCOL[st.klasse]+'">'+HNAME[st.klasse]+'</span></button></li>').join('')+'</ol>':'<p class="plain">Zurzeit meldet kein Pegel der Länder Hochwasser.</p>')+hsrc(D)+'<div id="strom"></div>'}
    const k=K[i],a=D&&D.byK[i],mx=a?Math.max(...a.map(x=>x.klasse)):null;
    return '<button class="back" id="back">← Deutschland</button><p class="eyebrow">'+esc(k.bez)+' · '+esc(k.land)+(S.pin?' · gesucht: '+esc(S.pin.label):'')+'</p><h2>'+esc(k.name)+'</h2><div class="hero">'+head+
      (!D?'<p class="plain">Das Hochwasserportal ist gerade nicht erreichbar.</p>':a?'<p class="big num" style="font-size:44px;color:'+HCOL[mx]+'">'+HNAME[mx].replace(/^./,c=>c.toUpperCase())+'<small>höchste Klasse an '+a.length+' Pegel'+(a.length>1?'n':'')+' im Kreis</small></p><ul class="read">'+a.slice().sort((x,y)=>y.klasse-x.klasse).slice(0,12).map(li).join('')+'</ul>':'<p class="big num" style="font-size:44px">Kein Pegel<small>der Länder in diesem Kreis</small></p>')+(D?hsrc(D):'')+'</div>'}};

// Regenradar: gemessenes Radarbild des DWD als Rasterbild, Verlauf am Punkt über /api/live/radar
const RCOL=['#7fd3ff','#3d9bff','#2b5bd7','#ffd166','#ff4d6d'], RTH=[.1,1,2.5,10,25], RB={w:4.6,e:16.4,s:46.6,n:55.7};
const stere=(()=>{const a=6378137,b=6356752.3142451802,e=Math.sqrt(1-b*b/a/a),R=Math.PI/180,t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2),pc=60*R,k=a*Math.cos(pc)/Math.sqrt(1-e*e*Math.sin(pc)*Math.sin(pc))/t(pc);
  return (lon,lat)=>{const rho=k*t(lat*R),dl=(lon-10)*R;return [543196.83521776402+rho*Math.sin(dl),3622588.8619310018-rho*Math.cos(dl)]}})();
let regenP=null; const getRegen=()=>regenP||(regenP=fetch('api/live/radar').then(r=>r.ok?r.json():null).then(async j=>{if(!j||!j.daten)return null;const bin=Uint8Array.from(atob(j.daten),c=>c.charCodeAt(0));
  j.g=new Uint16Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());j.daten=null;return j.g.length===j.raster.spalten*j.raster.zeilen?j:null}).catch(()=>null));
function regenImage(D){const mercY=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360)),unmercY=y=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
  const W=1800,y1=mercY(RB.n),y0=mercY(RB.s),Hh=Math.round(W*(y1-y0)/((RB.e-RB.w)*Math.PI/180)),c=document.createElement('canvas');c.width=W;c.height=Hh;
  const ctx=c.getContext('2d'),img=ctx.createImageData(W,Hh),px=new Uint32Array(img.data.buffer),ST=16,nx=Math.ceil(W/ST)+1,ny=Math.ceil(Hh/ST)+1,mx=new Float64Array(nx*ny),my=new Float64Array(nx*ny),C=D.raster.spalten,Rz=D.raster.zeilen;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=stere(RB.w+(RB.e-RB.w)*(i*ST+.5)/W,unmercY(y1-(y1-y0)*(j*ST+.5)/Hh));mx[j*nx+i]=p[0];my[j*nx+i]=p[1]}
  const col=RCOL.map(h=>{const v=parseInt(h.slice(1),16);return 0xff000000|((v&255)<<16)|(v&0xff00)|(v>>16)}),raw=RTH.map(x=>x/.12);
  for(let y=0;y<Hh;y++){const j=Math.floor(y/ST),fy=(y%ST)/ST;for(let x=0;x<W;x++){const i=Math.floor(x/ST),fx=(x%ST)/ST,a=j*nx+i,b=a+nx;
    const X=(mx[a]*(1-fx)+mx[a+1]*fx)*(1-fy)+(mx[b]*(1-fx)+mx[b+1]*fx)*fy,Y=(my[a]*(1-fx)+my[a+1]*fx)*(1-fy)+(my[b]*(1-fx)+my[b+1]*fx)*fy,cx=Math.floor((X+500)/1000),cy=Math.floor((500-Y)/1000);
    if(cx>=0&&cy>=0&&cx<C&&cy<Rz){const v=D.g[cy*C+cx];if(v>=raw[0]&&v<65000){let k=0;while(k<4&&v>=raw[k+1])k++;px[y*W+x]=col[k]}}}}
  ctx.putImageData(img,0,0);return c.toDataURL('image/png')}
const rsrc=D=>'<p class="src" style="margin-top:10px">Quelle: '+esc(D.quelle)+', '+esc(D.lizenz)+', Messung von '+esc(zeit(D.zeit))+'. '+esc(D.hinweis)+' Erneuert sich alle sechs Minuten.</p>';
let rseq=0;
async function loadRegenPunkt(){const el=$('#regenp'),my=++rseq;if(!el||S.live!=='regen'||S.sel==null)return;const pt=S.pt||(c=>({lon:c[0],lat:c[1]}))(d3.geoCentroid(featOf[S.sel]));
  let j=null;try{const r=await fetch('api/live/radar?lat='+pt.lat.toFixed(3)+'&lon='+pt.lon.toFixed(3));if(r.ok)j=await r.json()}catch(e){}
  if(my!==rseq||!$('#regenp'))return;if(!j||!j.reihe){$('#regenp').innerHTML='<p class="plain">Der Verlauf am Ort ist gerade nicht erreichbar.</p>';return}
  const R=j.reihe,now=R.filter(x=>x.art==='Messung').pop()||R[0],fut=R.filter(x=>x.art==='Vorhersage'),wet=fut.find(x=>x.mm_je_stunde>=.1),dry=fut.find(x=>x.mm_je_stunde<.1),mx=Math.max(.5,...R.map(x=>x.mm_je_stunde)),cl=v=>{let k=-1;RTH.forEach((t,i)=>{if(v>=t)k=i});return k<0?'#3a4470':RCOL[k]};
  $('#regenp').innerHTML='<p class="big num" style="font-size:44px">'+(now.mm_je_stunde>=.1?f1.format(now.mm_je_stunde)+'<small>mm je Stunde um '+esc(zeit(now.zeit))+' '+(S.pt?'am gewählten Punkt':'am Mittelpunkt des Kreises')+'</small>':'Trocken<small>um '+esc(zeit(now.zeit))+' '+(S.pt?'am gewählten Punkt':'am Mittelpunkt des Kreises')+'</small>')+'</p>'+
    '<p class="plain">'+(fut.length?(now.mm_je_stunde>=.1?(dry?'Die Kurzfristvorhersage zeigt eine Pause ab '+esc(zeit(dry.zeit))+'.':'Die Kurzfristvorhersage zeigt bis '+esc(zeit(fut[fut.length-1].zeit))+' durchgehend Niederschlag.'):wet?'Die Kurzfristvorhersage zeigt Niederschlag ab '+esc(zeit(wet.zeit))+'.':'Die Kurzfristvorhersage bis '+esc(zeit(fut[fut.length-1].zeit))+' zeigt keinen Niederschlag.'):'Eine Kurzfristvorhersage liegt gerade nicht vor.')+'</p>'+
    '<div style="display:flex;align-items:flex-end;gap:2px;height:54px;margin:10px 0 4px">'+R.map(x=>'<i title="'+esc(zeit(x.zeit))+': '+f1.format(x.mm_je_stunde)+' mm je Stunde ('+x.art+')" style="flex:1;height:'+Math.max(4,Math.round(x.mm_je_stunde/mx*100))+'%;background:'+cl(x.mm_je_stunde)+';opacity:'+(x.art==='Messung'?1:.6)+'"></i>').join('')+'</div>'+
    '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mute)"><span>'+esc(zeit(R[0].zeit))+'</span><span>blasser: Vorhersage</span><span>'+esc(zeit(R[R.length-1].zeit))+'</span></div>'}
LIVE.regen={name:'Regenradar',text:'Gemessener Niederschlag aus dem Radarverbund des Deutschen Wetterdienstes, 1-km-Raster',get:getRegen,
  val:()=>null, color:()=>'#2a3048', height:()=>0, tip:()=>'antippen für den Verlauf am Ort',
  draw:D=>{if(!map||!ready)return;if(D.shown===true&&map.getSource('regen'))return;const url=regenImage(D),co=[[RB.w,RB.n],[RB.e,RB.n],[RB.e,RB.s],[RB.w,RB.s]],src=map.getSource('regen');D.shown=true;
    if(src)src.updateImage({url:url,coordinates:co});else{map.addSource('regen',{type:'image',url:url,coordinates:co});const sym=map.getStyle().layers.find(l=>l.type==='symbol');
      try{map.addLayer({id:'regen',type:'raster',source:'regen',paint:{'raster-resampling':'nearest','raster-opacity':['interpolate',['linear'],['zoom'],9,.8,13,.55],'raster-fade-duration':0}},sym&&sym.id);ueberHaus('regen')}catch(e){}}},
  legend:D=>'<strong>Niederschlag jetzt'+(D?', Messung von '+esc(zeit(D.zeit)):'')+'</strong>'+(D?'<div class="sw">'+RCOL.map((c,i)=>'<div><i style="background:'+c+'"></i><span>'+(i?'':'ab ')+String(RTH[i]).replace('.',',')+'</span></div>').join('')+'</div><div class="hint" style="margin-top:6px">mm je Stunde. Ohne Farbe: kein Niederschlag gemessen. Kreis oder Ort antippen für den Verlauf.</div>':'<div>Das Regenradar ist gerade nicht erreichbar.</div>'),
  panel:(D,i)=>{const head='<div class="what"><span>Regenradar</span><span class="key">DWD</span></div>';
    if(i==null)return '<p class="eyebrow">Jetzt · bundesweit</p><h2>Deutschland</h2><div class="hero">'+head+(D?'<p class="big num" style="font-size:44px">'+esc(zeit(D.zeit))+'<small>Zeitpunkt der jüngsten Radarmessung</small></p><p class="plain">Die Karte zeigt, wo das Radar gerade Niederschlag misst. Einen Kreis antippen oder eine Adresse suchen zeigt den Verlauf am Ort samt Kurzfristvorhersage bis zwei Stunden.</p>'+rsrc(D):'<p class="plain">Das Regenradar wird geladen oder ist gerade nicht erreichbar.</p>')+'</div><div id="strom"></div>';
    const k=K[i];return '<button class="back" id="back">← Deutschland</button><p class="eyebrow">'+esc(k.bez)+' · '+esc(k.land)+(S.pin?' · gesucht: '+esc(S.pin.label):'')+'</p><h2>'+esc(k.name)+'</h2><div class="hero">'+head+'<div id="regenp"><p class="plain">Der Verlauf am Ort wird geladen.</p></div>'+(D?rsrc(D):'')+'</div>'}};

// Strommix bundesweit
let stromP=null; const getStrom=()=>stromP||(stromP=fetch('api/live/strom').then(r=>r.ok?r.json():null).then(j=>j&&j.traeger?j:null).catch(()=>null));
const SCOL={'Wind an Land':'#58c7ff','Wind auf See':'#2f8fd6','Photovoltaik':'#ffd166','Biomasse':'#7fc97f','Wasserkraft':'#3fb6a8','Sonstige Erneuerbare':'#9ad1b0','Braunkohle':'#8a6a4f','Steinkohle':'#5d5f6b','Erdgas':'#c98a5a','Pumpspeicher':'#7d86b8','Sonstige Konventionelle':'#8b8f9c'};
async function loadStrom(){const el=document.getElementById('strom');if(!el)return;const D=await getStrom(),e2=document.getElementById('strom');if(!e2)return;if(!D){e2.innerHTML='';return}
  const gw=v=>f1.format(v/1000)+' GW', T=D.traeger.filter(t=>t.mw>0);
  e2.innerHTML='<h3>Strom jetzt · '+esc(zeit(D.zeit))+'</h3><p class="plain" style="font-size:13.5px">'+f1.format(D.anteil_erneuerbar_prozent)+' % der Erzeugung kommen aus erneuerbaren Quellen. Erzeugt werden '+gw(D.erzeugung_mw)+', verbraucht '+gw(D.netzlast_mw)+'.</p>'+
    '<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:8px 0" role="img" aria-label="Anteile der Energieträger">'+T.map(t=>'<i title="'+esc(t.name)+' '+gw(t.mw)+'" style="flex:'+t.mw+';background:'+(SCOL[t.name]||'#888')+'"></i>').join('')+'</div>'+
    '<ul class="read" style="margin-top:6px">'+T.slice(0,6).map(t=>'<li><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:'+(SCOL[t.name]||'#888')+';vertical-align:-1px"></i> '+esc(t.name)+': '+gw(t.mw)+' ('+fmt(t.mw/D.erzeugung_mw*100)+' %)</li>').join('')+'</ul>'+
    '<p class="src" style="margin-top:8px">Quelle: '+esc(D.quelle)+', '+esc(D.lizenz)+'. '+esc(D.hinweis)+'</p>'}

// Live-Daten alle sechs Minuten erneuern, solange die Seite sichtbar ist
const LIVE_MS=6*60*1000; let lastLive=Date.now();
async function refreshLive(){if(document.hidden)return;lastLive=Date.now();pegelP=null;warnP=null;luftP=null;hwP=null;regenP=null;stromP=null;loadStrom();drawWarn().then(()=>{if(S.live){const id=S.live;LIVE[id].get().then(d=>{liveData[id]=d;if(S.live===id){paint();render()}})}});const list=await getPegel(),src=map&&ready&&map.getSource('pegel');if(src&&list&&list.length)src.setData(pegelFC(list));loadLive(true)}
setInterval(refreshLive,LIVE_MS);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastLive>LIVE_MS)refreshLive()});

// Zensus-Gitter 1 km: Rasterbild auf der Karte ab der Stadtansicht, Werte der Zelle über /api/v1/gitter
const GRID={miete:1,leerstand:1,alter:1}, GB={w:5.8,e:15.1,s:47.2,n:55.1}, gcache={};
const laea=(()=>{const A=6378137,E2=0.00669438002290,E=Math.sqrt(E2),R=Math.PI/180,q=x=>(1-E2)*(x/(1-E2*x*x)-Math.log((1-E*x)/(1+E*x))/(2*E)),QP=q(1),RQ=A*Math.sqrt(QP/2),S0=Math.sin(52*R),B0=Math.asin(q(S0)/QP),D=A*Math.cos(52*R)/Math.sqrt(1-E2*S0*S0)/(RQ*Math.cos(B0));
  return (lon,lat)=>{const b=Math.asin(q(Math.sin(lat*R))/QP),dl=(lon-10)*R,k=RQ*Math.sqrt(2/(1+Math.sin(B0)*Math.sin(b)+Math.cos(B0)*Math.cos(b)*Math.cos(dl)));return [4321000+k*D*Math.cos(b)*Math.sin(dl),3210000+k/D*(Math.cos(B0)*Math.sin(b)-Math.sin(B0)*Math.cos(b)*Math.cos(dl))]}})();
const unlaea=(x,y,lon,lat)=>{for(let n=0;n<6;n++){const p=laea(lon,lat),a=laea(lon+1e-4,lat),b=laea(lon,lat+1e-4),ax=(a[0]-p[0])/1e-4,ay=(a[1]-p[1])/1e-4,bx=(b[0]-p[0])/1e-4,by=(b[1]-p[1])/1e-4,dx=x-p[0],dy=y-p[1],det=ax*by-bx*ay;lon+=(dx*by-bx*dy)/det;lat+=(ax*dy-dx*ay)/det}return [lon,lat]};
let gmetaP=null; const gmeta=()=>gmetaP||(gmetaP=fetch('data/gitter/meta.json').then(r=>r.ok?r.json():null).catch(()=>null));
const graw=id=>gcache[id]||(gcache[id]=(async()=>{const r=await fetch('data/gitter/'+id+'.u16.gz');if(!r.ok)return null;let buf=await r.arrayBuffer();const h=new Uint8Array(buf,0,2);
  if(h[0]===0x1f&&h[1]===0x8b)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return new Uint16Array(buf)})().catch(()=>null));
// Farbklassen nach Einwohnern gewichtet: in jeder Klasse lebt etwa ein Siebtel der Bevölkerung, sonst wären Städte einfarbig
const gload=async id=>{const [M,g,pop]=await Promise.all([gmeta(),graw(id),graw('einwohner')]);if(!M||!g||!pop)return null;if(g.G)return g.G;const f=M.felder.find(x=>x.id===id),a=[];let sum=0;
  for(let i=0;i<g.length;i++)if(g[i]&&pop[i]){const w=pop[i]-1;a.push([(g[i]&0x7fff)-1,w]);sum+=w}
  a.sort((x,y)=>x[0]-y[0]);const th=[];let acc=0,k=1;for(const [v,w] of a){acc+=w;while(k<SEQ.length&&acc>=sum*k/SEQ.length){th.push(v/f.faktor);k++}}
  return g.G={M:M,g:g,f:f,th:th}};
const mercY=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360)), unmercY=y=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
function gridImage(G){ // ein Bildpunkt je rund 250 m; Projektion auf einem groben Netz gerechnet und dazwischen linear
  const W=2400,y1=mercY(GB.n),y0=mercY(GB.s),Hh=Math.round(W*(y1-y0)/((GB.e-GB.w)*Math.PI/180)),c=document.createElement('canvas');c.width=W;c.height=Hh;
  const ctx=c.getContext('2d'),img=ctx.createImageData(W,Hh),px=new Uint32Array(img.data.buffer),R=G.M.raster,ST=16,nx=Math.ceil(W/ST)+1,ny=Math.ceil(Hh/ST)+1,mx=new Float64Array(nx*ny),my=new Float64Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=laea(GB.w+(GB.e-GB.w)*(i*ST+.5)/W,unmercY(y1-(y1-y0)*(j*ST+.5)/Hh));mx[j*nx+i]=p[0];my[j*nx+i]=p[1]}
  const col=SEQ.map(h=>{const v=parseInt(h.slice(1),16);return 0xff000000|((v&255)<<16)|(v&0xff00)|(v>>16)}),th=G.th,lut=new Uint32Array(32768);
  for(let code=1;code<32768;code++){const v=(code-1)/G.f.faktor;let k=0;while(k<th.length&&v>=th[k])k++;lut[code]=col[k]}
  for(let y=0;y<Hh;y++){const j=Math.floor(y/ST),fy=(y%ST)/ST;for(let x=0;x<W;x++){const i=Math.floor(x/ST),fx=(x%ST)/ST,a=j*nx+i,b=a+nx;
    const X=(mx[a]*(1-fx)+mx[a+1]*fx)*(1-fy)+(mx[b]*(1-fx)+mx[b+1]*fx)*fy,Y=(my[a]*(1-fx)+my[a+1]*fx)*(1-fy)+(my[b]*(1-fx)+my[b+1]*fx)*fy,cx=Math.floor((X-R.x0)/1000),cy=Math.floor((Y-R.y0)/1000);
    if(cx>=0&&cy>=0&&cx<R.spalten&&cy<R.zeilen){const code=G.g[cy*R.spalten+cx]&0x7fff;if(code)px[y*W+x]=lut[code]}}}
  ctx.putImageData(img,0,0);return c.toDataURL('image/png')}
let gridShown=null;
async function drawGrid(){if(!map||!ready)return;const id=!S.live&&GRID[S.layer]?S.layer:null;
  if(map.getLayer('kfill'))map.setPaintProperty('kfill','fill-opacity',id?.01:['interpolate',['linear'],['zoom'],9.2,.55,12,.22,15,.1]);
  if(map.getLayer('gitter'))map.setLayoutProperty('gitter','visibility',id?'visible':'none');
  const leg=$('#gleg');if(!id){gridShown=null;if(leg)leg.innerHTML='';return}
  const G=await gload(id);if(S.layer!==id||S.live)return;
  if(!G){if(leg)leg.innerHTML='Das Zensus-Gitter ist gerade nicht erreichbar.';return}
  if(gridShown!==id){const url=gridImage(G),co=[[GB.w,GB.n],[GB.e,GB.n],[GB.e,GB.s],[GB.w,GB.s]],src=map.getSource('gitter');
    if(src)src.updateImage({url:url,coordinates:co});else{map.addSource('gitter',{type:'image',url:url,coordinates:co});const sym=map.getStyle().layers.find(l=>l.type==='symbol');
      try{map.addLayer({id:'gitter',type:'raster',source:'gitter',minzoom:9.2,paint:{'raster-resampling':'nearest','raster-opacity':['interpolate',['linear'],['zoom'],9.2,.8,13,.6,16,.4],'raster-fade-duration':0}},map.getLayer('kline')?'kline':sym&&sym.id);ueberHaus('gitter')}catch(e){}}
    gridShown=id}
  const th=G.th,nf1=v=>f1.format(v);if($('#gleg'))$('#gleg').innerHTML='<strong>Ab der Stadtansicht: '+esc(G.f.name)+' im 1-km-Gitter, '+esc(G.f.einheit)+'</strong><div class="sw">'+SEQ.map((c,i)=>'<div><i style="background:'+c+'"></i><span>'+(i===0?'< '+nf1(th[0]):nf1(th[i-1]))+'</span></div>').join('')+'</div><div class="hint" style="margin-top:4px">Zensus 2022, Stichtag 15. Mai 2022, dl-de/by-2-0. In jeder Farbklasse lebt etwa ein Siebtel der Bevölkerung. Leere Zellen: kein Wert veröffentlicht. Zelle antippen für die Werte.</div>'}
let ptNext=null,zseq=0;
function drawCell(z){if(!map||!ready)return;let g={type:'FeatureCollection',features:[]};
  if(z&&S.pt){const m=z.zelle.mittelpunkt_epsg3035,h=z.zelle.seitenlaenge_m/2,r=[[-h,-h],[h,-h],[h,h],[-h,h],[-h,-h]].map(d=>unlaea(m[0]+d[0],m[1]+d[1],S.pt.lon,S.pt.lat));g.features.push({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[r]}})}
  const src=map.getSource('zelle');if(src)src.setData(g);else{map.addSource('zelle',{type:'geojson',data:g});try{map.addLayer({id:'zelle',type:'line',source:'zelle',paint:{'line-color':'#ffffff','line-width':2.5}})}catch(e){}}}
async function loadZelle(){const el=$('#zelle'),my=++zseq;if(!el||S.sel==null||!S.pt){drawCell(null);return}
  el.innerHTML='<h3>An dieser Stelle · Gitterzelle 1 km</h3><p class="src">Die Werte der Nachbarschaft werden geladen.</p>';
  let z=null;try{const r=await fetch('api/v1/gitter?lat='+S.pt.lat.toFixed(4)+'&lon='+S.pt.lon.toFixed(4));if(r.ok)z=await r.json()}catch(e){}
  if(my!==zseq||!$('#zelle'))return;
  if(!z){$('#zelle').innerHTML='<h3>An dieser Stelle · Gitterzelle 1 km</h3><p class="src">Die Gitterwerte sind gerade nicht erreichbar.</p>';drawCell(null);return}
  const W=z.werte,one=k=>{const w=W[k];return '<div class="tile" title="'+esc(z.erklaerung[k])+'"><b>'+(w.wert==null?'–':(k==='einwohner'?fmt(w.wert):f1.format(w.wert))+(w.eingeschraenkt?'*':''))+'</b><span>'+esc(w.name)+', '+esc(w.einheit)+(w.wert==null?': kein Wert veröffentlicht':'')+'</span></div>'};
  $('#zelle').innerHTML='<h3>An dieser Stelle · Gitterzelle 1 km</h3><div class="tiles">'+Object.keys(W).map(one).join('')+'</div>'+(Object.values(W).some(w=>w.eingeschraenkt)?'<p class="src">* Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.</p>':'')+
    '<p class="src">Quelle: '+esc(z.quelle)+', '+esc(z.stand)+', '+esc(z.lizenz)+'. Die weiß umrandete Zelle ist 1 km breit; einzelne Werte sind durch die Geheimhaltung leicht verändert. Die Koordinate wird nicht gespeichert.</p>';
  drawCell(z)}

// Ortsauskunft: alles, was an einer Adresse oder einem angetippten Punkt gilt, aus /api/v1/ort
let oseq=0;
function ortPanel(){const k=K[S.sel];
  file.innerHTML='<button class="back" id="back">← Deutschland</button><p class="eyebrow">Ortsauskunft · '+esc(k.name)+' · '+esc(k.land)+'</p><h2>'+esc(S.pin&&S.pin.label?S.pin.label:'Ort in '+k.name)+'</h2>'+
    '<div id="ortb"><p class="plain" style="margin-top:16px">Die Angaben zu diesem Ort werden geladen.</p></div><div id="live"></div>'+
    '<button class="share" id="share">Link zu diesem Ort kopieren</button><details class="fold"><summary>Werte für den ganzen Kreis '+esc(k.name)+'</summary>'+rowsHtml(k,false)+'</details><details class="fold"><summary>So liest man diese Seite</summary>'+READ+'</details>';
  loadOrt();loadLive();loadStrom()}
const UCOL={1:'#ff3b3b',2:'#ff9f1c',3:'#ffe066'};
// Flächige Überlagerungen (Regenradar, Starkregen, Zensus-Gitter) gehören über die 3D-Gebäude, sonst verdecken die Häuser sie in der Stadtansicht.
function ueberHaus(id){try{if(!map.getLayer(id))return;const ls=map.getStyle().layers;let top=-1;ls.forEach((l,i)=>{if(l.id==='b3d'||l.id==='hh3d'||l.id==='hhdach')top=i});if(top<0)return;const me=ls.findIndex(l=>l.id===id);if(me>top)return;const nach=ls[top+1];map.moveLayer(id,nach&&nach.id!==id?nach.id:undefined)}catch(e){}}
let unfN=0,hsN=0; // nur der jüngste Aufruf wird nachgeholt, wenn die Karte noch nicht bereit war
function drawUnf(d,pt){const n=++unfN;if(!ready){if(map)setTimeout(()=>{if(n===unfN)drawUnf(d,pt)},700);return}['unf','unfr'].forEach(id=>{if(map.getLayer(id))map.removeLayer(id)});['unf','unfr'].forEach(id=>{if(map.getSource(id))map.removeSource(id)});if(!d||!pt)return;
  const r=Math.PI/180,ky=6371000*r,kx=ky*Math.cos(pt.lat*r),ring=[];for(let i=0;i<=64;i++){const a=i/64*2*Math.PI;ring.push([pt.lon+Math.cos(a)*d.radius_m/kx,pt.lat+Math.sin(a)*d.radius_m/ky])}
  try{map.addSource('unfr',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:ring},properties:{}}});map.addLayer({id:'unfr',type:'line',source:'unfr',paint:{'line-color':'#fff','line-opacity':.7,'line-width':1.5,'line-dasharray':[2,2]}});
    map.addSource('unf',{type:'geojson',data:{type:'FeatureCollection',features:d.punkte.map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{k:p.kategorie,kn:d.kategorien[p.kategorie],j:p.jahr,m:p.monat,b:p.beteiligt}}))},attribution:'Unfälle: Statistische Ämter des Bundes und der Länder, dl-de/by-2-0'});
    ikonen().then(()=>{if(map.getSource('unf')&&!map.getLayer('unf'))map.addLayer({id:'unf',type:'symbol',source:'unf',minzoom:12,layout:{'icon-image':['concat','unf',['to-string',['get','k']]],'icon-size':['interpolate',['linear'],['zoom'],12,.3,16,.62],'icon-allow-overlap':true,'icon-ignore-placement':true,'symbol-sort-key':['-',4,['get','k']]}})})}catch(e){}}
function drawHs(h){const n=++hsN;if(!ready){if(map)setTimeout(()=>{if(n===hsN)drawHs(h)},700);return}['hsl','hs'].forEach(id=>{if(map.getLayer(id))map.removeLayer(id)});if(map.getSource('hs'))map.removeSource('hs');if(!h||!h.length)return;
  try{map.addSource('hs',{type:'geojson',data:{type:'FeatureCollection',features:h.map(x=>({type:'Feature',geometry:{type:'Point',coordinates:[x.lon,x.lat]},properties:{name:x.name,vm:x.verkehrsmittel.join(', '),li:x.linien.join(', ')+(x.linien_anzahl>x.linien.length?' und weitere':''),ab:x.abfahrten.werktag,d:x.entfernung_m}}))},attribution:'Haltestellen: DELFI e. V. über gtfs.de, CC BY 4.0'});
    ikonen().then(()=>{if(map.getSource('hs')&&!map.getLayer('hs'))map.addLayer({id:'hs',type:'symbol',source:'hs',minzoom:12,layout:{'icon-image':'hs','icon-size':['interpolate',['linear'],['zoom'],12,.42,16,.8],'icon-allow-overlap':true,'icon-ignore-placement':true}},map.getLayer('hsl')?'hsl':undefined)});
    map.addLayer({id:'hsl',type:'symbol',source:'hs',minzoom:14,layout:{'text-field':['get','name'],'text-font':(map.getStyle().layers.find(l=>l.type==='symbol'&&l.layout&&l.layout['text-font'])||{layout:{}}).layout['text-font'],'text-size':11.5,'text-offset':[0,.9],'text-anchor':'top','text-optional':true},paint:{'text-color':'#c9ffe0','text-halo-color':'#0b1020','text-halo-width':1.4}})}catch(e){}}
const {loadBau,loadLB,loadUnf,setzeOrt}=ortAbschnitte({drawUnf,seq:()=>oseq});
async function loadOrt(){const my=++oseq,pt=S.pt;let o=null;try{const r=await fetch('api/v1/ort?lat='+pt.lat.toFixed(4)+'&lon='+pt.lon.toFixed(4));if(r.ok)o=await r.json()}catch(e){}
  if(my!==oseq||!$('#ortb'))return;drawUnf(null);drawHs(o&&o.haltestellen&&!o.haltestellen.fehler?o.haltestellen.haltestellen:null);if(o&&o.unfaelle&&!o.unfaelle.fehler&&o.unfaelle.anzahl)loadUnf(my,pt);if(!o){$('#ortb').innerHTML='<p class="note">Die Ortsauskunft ist gerade nicht erreichbar. Die Werte für den Kreis stehen unten.</p>';drawCell(null);return}
  const J=o.jetzt,src=b=>'<p class="src" style="margin-top:6px">'+esc(b.gilt_fuer?'Gilt für: '+b.gilt_fuer+'. ':'')+'Quelle: '+esc(b.quelle||'')+(b.lizenz?', '+esc(b.lizenz):'')+'.</p>',aus=(t,b)=>'<h3>'+t+'</h3><p class="src">'+esc(b.fehler)+'</p>',sec=(t,b,html)=>b.fehler?aus(t,b):'<h3>'+t+'</h3>'+html+src(b);
  const wa=J.warnungen,ni=J.niederschlag,lu=J.luft,hw=J.hochwasser,G=o.nachbarschaft_1km,G1=o.nachbarschaft_100m;
  const bars=R=>{const mx=Math.max(.5,...R.map(x=>x.mm_je_stunde)),cl=v=>{let q=-1;RTH.forEach((t,i)=>{if(v>=t)q=i});return q<0?'#3a4470':RCOL[q]};return '<div style="display:flex;align-items:flex-end;gap:2px;height:40px;margin:8px 0 4px">'+R.map(x=>'<i title="'+esc(zeit(x.zeit))+': '+f1.format(x.mm_je_stunde)+' mm je Stunde ('+x.art+')" style="flex:1;height:'+Math.max(6,Math.round(x.mm_je_stunde/mx*100))+'%;background:'+cl(x.mm_je_stunde)+';opacity:'+(x.art==='Messung'?1:.6)+'"></i>').join('')+'</div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mute)"><span>'+esc(zeit(R[0].zeit))+'</span><span>blasser: Vorhersage</span><span>'+esc(zeit(R[R.length-1].zeit))+'</span></div>'};
  const g100=()=>{if(!G1||G1.fehler)return '';const k='<h3>Näher dran · Gitterzelle 100 m</h3>';if(!G1.in_den_daten)return k+'<p class="src">Für diese Zelle ist nichts veröffentlicht: Dort wohnt niemand, oder die Werte sind geheim gehalten.</p>';
    const z=q=>{const w=G1.werte[q];return '<div class="tile"><b>'+(w.wert==null?'–':(q==='einwohner'?fmt(w.wert):f1.format(w.wert))+(w.eingeschraenkt?'*':''))+'</b><span>'+esc(w.name)+', '+esc(w.einheit)+(w.wert==null?': kein Wert veröffentlicht':'')+'</span></div>'};
    return k+'<div class="tiles">'+['einwohner','miete','leerstand'].map(z).join('')+'</div>'+(['einwohner','miete','leerstand'].some(q=>G1.werte[q].eingeschraenkt)?'<p class="src">* Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.</p>':'')+'<p class="src" style="margin-top:6px">Gilt für die Gitterzelle von 100 Metern Seitenlänge, in der der Punkt liegt, nicht für ein einzelnes Haus. Kleine Werte sind von der Statistik zur Geheimhaltung verändert. Zensus 2022 · <a href="/quellen.html#gitter100">Quelle</a></p>'};
  const one=q=>{const w=G.werte[q];return '<div class="tile" title="'+esc(G.erklaerung[q])+'"><b>'+(w.wert==null?'–':(q==='einwohner'?fmt(w.wert):f1.format(w.wert))+(w.eingeschraenkt?'*':''))+'</b><span>'+esc(w.name)+', '+esc(w.einheit)+(w.wert==null?': kein Wert veröffentlicht':'')+'</span></div>'};
  const OK='#4ade80',NEU='#7aa2ff',GR='#5b668c',row=(c,html,q)=>'<div><i style="background:'+c+'"></i><span>'+html+'</span><small>'+q+'</small></div>',B=o.baustellen||{},bl=B.land||{},ba=B.autobahn||{},bm=(bl.meldungen||[]),am=(ba.meldungen||[]),bn=bm.filter(x=>!x.geplant).length,an=am.filter(x=>!x.geplant).length,HS=o.haltestellen,h0=HS&&!HS.fehler&&(HS.haltestellen.find(x=>x.abfahrten.werktag>0)||HS.haltestellen[0]),hmehr=h0?HS.verkehrsmittel.filter(v=>!h0.verkehrsmittel.includes(v)):[],U=o.unfaelle,us=U&&!U.fehler?U.je_kategorie[1]+U.je_kategorie[2]:0;
  const dz=t=>t?t.split('-').reverse().join('.'):'';
  const UM=o.umfeld&&!o.umfeld.fehler?o.umfeld:null,umA=UM?Object.fromEntries(UM.arten.map(a=>[a.id,a])):{},weg=m=>m<1000?fmt(m)+' m':f1.format(m/1000).replace(',0','')+' km',
    umK=ids=>ids.map(i=>umA[i]).filter(a=>a&&a.naechste.length).map(a=>esc(a.name)+' <b>'+weg(a.naechste[0].entfernung_m)+'</b>').join(' · '),
    umL=ids=>ids.map(i=>umA[i]).filter(Boolean).map(a=>'<li><b>'+esc(a.mehrzahl)+'</b>: '+(a.naechste.length?(a.gesucht_bis_m===UM.radius_m?a.anzahl_im_umkreis+' im Umkreis von '+weg(UM.radius_m)+'. ':'')+(a.naechste.length>1?'Die nächsten: ':'Am nächsten: ')+a.naechste.map(x=>x.name?esc(x.name)+' ('+weg(x.entfernung_m)+')':'in '+weg(x.entfernung_m)).join(', '):'im Umkreis von '+weg(a.gesucht_bis_m)+' nichts eingetragen')+'</li>').join(''),
    umSec=!o.umfeld?'':o.umfeld.fehler?aus('In der Nähe',o.umfeld):'<h3>In der Nähe</h3><ul class="read">'+umL(['supermarkt','apotheke','arzt','zahnarzt','krankenhaus','kita','schule'])+'</ul><p class="src">Luftlinie. Aus OpenStreetMap, von Freiwilligen gepflegt und nicht vollständig; besonders Arztpraxen fehlen häufig. Praxen ohne Namen. © OpenStreetMap-Mitwirkende, ODbL, Stand '+esc(UM.stand)+' · <a href="quellen.html#umfeld" style="color:var(--glow)">Quelle</a></p>';
  const sum='<div class="otabs" role="tablist" aria-label="Ansicht der Ortsauskunft"><button role="tab" data-ot="ort">Vor Ort</button><button role="tab" data-ot="bau">Für den Bau</button></div><div class="sum" data-op="bau"><div id="rbw"><i style="background:#5b668c"></i><span>Bauwetter wird geladen …</span><small>DWD</small></div><div id="rvg"><i style="background:#5b668c"></i><span>Bauausschreibungen werden geladen …</span><small>Bund</small></div><div id="rst"><i style="background:#5b668c"></i><span>Baugrund und Hochwassergefahr werden geladen …</span><small>BGR, BfG</small></div><div id="ran"><i style="background:#5b668c"></i><span>Anfahrt mit Lkw wird geladen …</span><small>OSM</small></div>'+(UM&&umK(['wertstoffhof','baumarkt','tankstelle'])?row(NEU,'Für die Baustelle: '+umK(['wertstoffhof','baumarkt','tankstelle'])+' (Luftlinie)','OSM'):'')+'</div><div class="sum" data-op="ort">'+
    (wa.fehler?row(GR,'Wetterwarnungen: gerade nicht abrufbar','DWD'):wa.stufe?row(WCOL[wa.stufe],(wa.warnungen[0]?'<b>'+esc(wa.warnungen[0].ueberschrift.replace(/^Amtliche /,''))+'</b>'+(wa.warnungen[0].bis?', bis '+esc(zeit(wa.warnungen[0].bis)):''):'<b>'+WNAME[wa.stufe]+'</b> im Kreis')+(wa.warnungen.length>1?' und '+(wa.warnungen.length-1)+' weitere':''),'DWD'):row(OK,'<b>Keine Wetterwarnung</b> im Kreis','DWD'))+
    (ni.fehler?row(GR,'Regen: gerade nicht abrufbar','DWD'):row(ni.jetzt_mm_je_stunde>=.1||(ni.vorhersage_hoechstwert_mm_je_stunde||0)>=.1?'#5aa9ff':OK,(ni.jetzt_mm_je_stunde>=.1?'<b>Es regnet</b> ('+f1.format(ni.jetzt_mm_je_stunde)+' mm je Stunde)':'<b>Trocken</b>')+(ni.vorhersage_bis?(ni.vorhersage_hoechstwert_mm_je_stunde>=.1?'; bis '+esc(zeit(ni.vorhersage_bis))+' bis zu '+f1.format(ni.vorhersage_hoechstwert_mm_je_stunde)+' mm je Stunde':'; bis '+esc(zeit(ni.vorhersage_bis))+' kein Regen erwartet'):''),'DWD-Radar'))+
    (hw.fehler?row(GR,'Hochwasser: gerade nicht abrufbar','LHP'):row(HCOL[hw.klasse]||OK,'<b>'+esc(hw.klassenname.replace(/^./,c=>c.toUpperCase()))+'</b> am nächsten Pegel ('+esc(hw.pegel)+', '+f1.format(hw.entfernung_km)+' km)','LHP'))+
    (lu.fehler?row(GR,'Luft: gerade nicht abrufbar','UBA'):row(LCOL[lu.index]||GR,'Luft: <b>'+esc(lu.klasse)+'</b> an der nächsten Station ('+f1.format(lu.entfernung_km)+' km)','UBA'))+
    (G.fehler?'':(()=>{const w=G.werte,t=[];if(w.miete&&w.miete.wert!=null)t.push('Miete <b>'+f1.format(w.miete.wert)+' € je m²</b>');if(w.leerstand&&w.leerstand.wert!=null)t.push('Leerstand '+f1.format(w.leerstand.wert)+' %');if(w.einwohner&&w.einwohner.wert!=null)t.push(fmt(w.einwohner.wert)+' Einwohner');return t.length?row(NEU,'Im Umfeld (1 km): '+t.join(' · '),'Zensus 2022'):''})())+
    (()=>{const b=o.breitband,w=b&&!b.fehler&&b.in_den_daten?b.werte:null,x=w&&(w.hh_1000.wert!=null?['hh','der Haushalte']:w.gew_1000.wert!=null?['gew','der Gewerbestandorte']:null);if(!x)return'';const g=w[x[0]+'_1000'].wert,f=w[x[0]+'_glasfaser_1000'].wert;return row(NEU,'Internet: Gigabit für <b>'+g+' %</b> '+x[1]+(f!=null?', Glasfaser bis ins Haus für '+f+' %':'')+' (Zelle 100 m)','BNetzA')})()+
    (()=>{const m=o.mobilfunk;if(!m||m.fehler||!m.in_den_daten)return'';const n=m.netze,g=m.netzbetreiber_gesamt,a=n['4g'].anzahl,b=n['5g'].anzahl;return row(a?NEU:'#e6ff3d','Mobilfunk: '+(a?'4G in <b>'+a+' von '+g+'</b> Netzen':'<b>kein 4G</b>')+', '+(b?'5G in '+b:'kein 5G')+(a||b?'':'; 2G in '+n['2g'].anzahl)+' (im Freien, Zelle 100 m)','BNetzA')})()+
    (UM&&umK(['supermarkt','apotheke','kita','schule'])?row(NEU,'In der Nähe: '+umK(['supermarkt','apotheke','kita','schule']),'OSM'):'')+
    '<div id="rbr" hidden></div><div id="rsl" hidden></div><div id="rla" hidden></div>'+
    (!HS||HS.fehler?'':row(NEU,h0?'Nächste Haltestelle: <b>'+esc(h0.name)+'</b> ('+fmt(h0.entfernung_m)+' m) · '+esc(h0.verkehrsmittel.join(', '))+' · '+fmt(h0.abfahrten.werktag)+' Abfahrten am Werktag'+(hmehr.length?'; in 1 km auch '+esc(hmehr.join(', ')):''):'<b>Keine Haltestelle</b> mit Fahrplan im Umkreis von 1 km','DELFI'))+
    (!o.baustellen?'':row(bn+an?'#e6ff3d':bl.abgedeckt&&!bl.fehler?OK:GR,(bl.fehler?'Baustellen des Landes gerade nicht abrufbar':bl.abgedeckt?(bn?'<b>'+bn+' Baustelle'+(bn>1?'n':'')+'</b> im Umkreis von 1 km'+(bm.length>bn?', '+(bm.length-bn)+' geplant':''):'<b>Keine gemeldete Baustelle</b> im Umkreis von 1 km'+(bm.length?' ('+bm.length+' geplant)':'')):'Baustellen: für '+esc(o.kreis.land)+' gibt es keine offenen Daten')+(an?'; <b>'+an+' Arbeitsstelle'+(an>1?'n':'')+' auf der Autobahn</b> in 3 km':''),bl.abgedeckt?'Land, BASt':'BASt'))+
    (!U||U.fehler?'':row(NEU,U.anzahl?'<b>'+fmt(U.anzahl)+' '+(U.anzahl===1?'Unfall':'Unfälle')+' mit Verletzten</b> im Umkreis von '+U.radius_m+' m ('+U.jahre[0]+' bis '+U.jahre[U.jahre.length-1]+')'+(us?', davon '+us+' mit Schwerverletzten oder Getöteten':'')+(U.beteiligung.Fahrrad||U.beteiligung['zu Fuß']?'; '+[U.beteiligung.Fahrrad?U.beteiligung.Fahrrad+' mit Fahrrad':'',U.beteiligung['zu Fuß']?U.beteiligung['zu Fuß']+' mit Fußgängern':''].filter(Boolean).join(', '):''):'<b>Kein Unfall mit Verletzten</b> im Umkreis von '+U.radius_m+' m erfasst ('+U.jahre[0]+' bis '+U.jahre[U.jahre.length-1]+')','Unfallatlas'))+
    '</div><p class="src">Einzelheiten stehen darunter, alle Quellen mit Stand, Lizenz und Grenzen auf der Seite <a href="quellen.html" style="color:var(--glow)">Quellen</a>. <a id="berl" href="bericht.html?lat='+pt.lat.toFixed(5)+'&lon='+pt.lon.toFixed(5)+(pt.label?'&ort='+encodeURIComponent(pt.label):'')+'" style="color:var(--glow)">Bericht drucken oder als PDF</a></p>';
  const unfSec=!U?'':U.fehler?aus('Unfälle im Umkreis',U):'<h3>Unfälle im Umkreis</h3><p class="plain">'+(U.anzahl?'<b>'+fmt(U.anzahl)+'</b> Unfälle mit Personenschaden im Umkreis von '+U.radius_m+' m: '+U.jahre.map(j=>j+': '+U.je_jahr[j]).join(', ')+'.':'Im Umkreis von '+U.radius_m+' m ist für '+U.jahre[0]+' bis '+U.jahre[U.jahre.length-1]+' kein Unfall mit Personenschaden erfasst.')+'</p>'+
    (U.anzahl?'<ul class="read">'+[1,2,3].map(k=>'<li><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:'+UCOL[k]+';margin-right:6px"></i>'+esc(U.kategorien[k])+': '+U.je_kategorie[k]+'</li>').join('')+'<li>Beteiligt (ein Unfall kann mehrfach zählen): '+Object.keys(U.beteiligung).filter(b=>U.beteiligung[b]).map(b=>esc(b)+' '+U.beteiligung[b]).join(', ')+'</li></ul><p class="src">Die Punkte stehen in der Karte, der gestrichelte Kreis zeigt den Umkreis.</p>':'')+
    '<p class="src" style="margin-top:6px">Nur Unfälle mit Personenschaden; die Zahl sagt nichts über Ursache oder Verkehrsmenge. Quelle: Unfallatlas der Statistischen Ämter, '+esc(U.lizenz)+'. <a href="quellen.html#unfaelle" style="color:var(--glow)">Stand und Grenzen</a></p>';
  const hsSec=!HS?'':HS.fehler?aus('Haltestellen im Umkreis',HS):'<h3>Haltestellen im Umkreis</h3>'+(HS.anzahl?'<p class="plain"><b>'+HS.anzahl+'</b> Haltestelle'+(HS.anzahl>1?'n':'')+' im Umkreis von 1 km, zusammen '+fmt(HS.abfahrten.werktag)+' Abfahrten am Werktag ('+esc(HS.verkehrsmittel.join(', '))+').'+(HS.anzahl>HS.haltestellen.length?' Die '+HS.haltestellen.length+' nächsten:':'')+'</p><ul class="read">'+HS.haltestellen.map(x=>'<li><b>'+esc(x.name)+'</b> · '+fmt(x.entfernung_m)+' m · '+esc(x.verkehrsmittel.join(', '))+(x.linien.length?'<br>Linien '+x.linien.map(esc).join(', ')+(x.linien_anzahl>x.linien.length?' und '+(x.linien_anzahl-x.linien.length)+' weitere':''):'')+'<br>Abfahrten: Werktag '+fmt(x.abfahrten.werktag)+', Samstag '+fmt(x.abfahrten.samstag)+', Sonntag '+fmt(x.abfahrten.sonntag)+'</li>').join('')+'</ul><p class="src">Die Haltestellen stehen als grüne Ringe in der Karte.</p>':'<p class="plain">Im Umkreis von 1 km liegt keine Haltestelle mit Abfahrten an den Stichtagen.</p>')+
    '<p class="src" style="margin-top:6px">Soll-Fahrplan, keine Echtzeit; Entfernung in Luftlinie. Quelle: DELFI e. V. über gtfs.de, '+esc(HS.lizenz)+'. <a href="quellen.html#haltestellen" style="color:var(--glow)">Stand und Grenzen</a></p>';
  const bauSec='<h3>Baustellen im Umkreis</h3>'+(bl.fehler?'<p class="src">'+esc(bl.fehler)+'</p>':!bl.abgedeckt?'<p class="plain">'+esc(bl.hinweis||'')+'</p>':bm.length?'<ul class="read">'+bm.map(x=>'<li><b>'+esc(x.titel||'Baustelle')+'</b>'+(x.geplant?' (geplant)':'')+(x.sperrung?' · '+esc(x.sperrung):'')+' · '+f1.format(x.entfernung_km)+' km'+(x.von||x.bis?' · '+(x.von?dz(x.von):'')+(x.bis?' bis '+dz(x.bis):''):'')+'</li>').join('')+'</ul><p class="src" style="margin-top:6px">Gilt für: Umkreis 1 km. Quelle: '+esc(bl.quelle)+', '+esc(bl.lizenz)+'.</p>':'<p class="plain">Keine gemeldete Baustelle im Umkreis von 1 km.</p><p class="src" style="margin-top:6px">Quelle: '+esc(bl.quelle)+', '+esc(bl.lizenz)+'.</p>')+
    (ba.fehler?'<p class="src">'+esc(ba.fehler)+'</p>':am.length?'<ul class="read">'+am.map(x=>'<li><b>'+esc(x.name||'Arbeitsstelle')+'</b>'+(x.geplant?' (geplant)':'')+' · Autobahn '+esc(x.strasse||'')+' · '+f1.format(x.entfernung_km)+' km'+(x.von?' · '+dz(x.von)+(x.bis?' bis '+dz(x.bis):''):'')+'</li>').join('')+'</ul><p class="src" style="margin-top:6px">Gilt für: Umkreis 3 km, Lage auf Anschlussstellen genau. Quelle: BASt (Verkehrsanalysesystem), '+esc(ba.lizenz)+'.</p>':'<p class="src" style="margin-top:6px">Keine Arbeitsstelle auf Autobahnen im Umkreis von 3 km (BASt, '+esc(ba.lizenz||'')+').</p>')+
    '<button class="share" id="ortbau" style="margin-top:8px">Baustellen in der Karte zeigen</button>';
  $('#ortb').innerHTML=sum+'<div id="baub" data-op="bau"></div><details data-op="ort" class="fold"><summary>Bodenrichtwert, Lärm, Internet, Mobilfunk, Gemeinde</summary><div id="lbb"><p class="src">Wird geladen …</p></div></details><details data-op="ort" class="fold"'+(matchMedia('(max-width:900px)').matches?'':' open')+'><summary>Einzelheiten</summary>'+
    sec('Amtliche Wetterwarnungen',wa,wa.fehler?'':(wa.stufe?'<p class="plain"><b style="color:'+WCOL[wa.stufe]+'">'+WNAME[wa.stufe]+'</b> im Kreis.</p><ul class="read">'+wa.warnungen.slice(0,5).map(w=>'<li><span style="color:'+WCOL[w.stufe]+'">'+esc(w.ueberschrift)+'</span>'+(w.bis?', bis '+esc(zeit(w.bis)):'')+'</li>').join('')+'</ul>':'<p class="plain">Zurzeit keine amtliche Wetterwarnung im Kreis.</p>'))+
    sec('Niederschlag jetzt',ni,ni.fehler?'':'<p class="plain">'+(ni.jetzt_mm_je_stunde>=.1?'<b>'+f1.format(ni.jetzt_mm_je_stunde)+' mm je Stunde</b> um '+esc(zeit(ni.zeit))+'.':'<b>Trocken</b> um '+esc(zeit(ni.zeit))+'.')+(ni.vorhersage_bis?' Kurzfristvorhersage bis '+esc(zeit(ni.vorhersage_bis))+': höchstens '+f1.format(ni.vorhersage_hoechstwert_mm_je_stunde)+' mm je Stunde.':'')+'</p>'+bars(ni.reihe))+
    sec('Luft',lu,lu.fehler?'':'<p class="plain"><b style="color:'+LCOL[lu.index]+'">'+esc(lu.klasse)+'</b> an der Station '+esc(lu.station)+', '+f1.format(lu.entfernung_km)+' km entfernt.'+(lu.entfernung_km>15?' Bei dieser Entfernung sagt der Wert wenig über diesen Ort.':'')+'</p>')+
    sec('Hochwasserlage',hw,hw.fehler?'':'<p class="plain"><b style="color:'+HCOL[hw.klasse]+'">'+esc(hw.klassenname.replace(/^./,c=>c.toUpperCase()))+'</b> am Pegel '+esc(hw.pegel)+(hw.gewaesser?' ('+esc(hw.gewaesser)+')':'')+', '+f1.format(hw.entfernung_km)+' km entfernt. Der nächste Pegel muss nicht an dem Gewässer liegen, das diesen Ort betrifft.</p>')+
    '<h3>Starkregen</h3><p class="plain">Die Hinweiskarte des BKG zeigt, wie tief Wasser bei Starkregen rechnerisch stehen könnte. Es ist eine Simulation ohne Kanalnetz, kein Urteil über ein einzelnes Haus; für Bayern und Baden-Württemberg liegt nichts vor.</p><button class="share" id="ortsr" style="margin-top:8px">Starkregenkarte an diesem Ort zeigen</button><p class="src" style="margin-top:6px">Quelle: '+esc(o.starkregen.quelle)+', '+esc(o.starkregen.lizenz)+'.</p>'+
    (G.fehler?aus('Nachbarschaft · Gitterzelle 1 km',G):'<h3>Nachbarschaft · Gitterzelle 1 km</h3><div class="tiles">'+Object.keys(G.werte).map(one).join('')+'</div>'+(Object.values(G.werte).some(w=>w.eingeschraenkt)?'<p class="src">* Aussagewert eingeschränkt, da der Zahlenwert statistisch relativ unsicher ist.</p>':'')+'<p class="src" style="margin-top:6px">Gilt für: die weiß umrandete Zelle. Quelle: '+esc(G.quelle)+', '+esc(G.stand)+', '+esc(G.lizenz)+'.</p>')+g100()+umSec+hsSec+(o.baustellen?bauSec:'')+unfSec+
    '<p class="note">'+esc(o.hinweis)+' <a href="quellen.html" style="color:var(--glow)">Alle Quellen</a> · <a href="impressum.html" style="color:var(--glow)">Impressum</a> · <a href="datenschutz.html" style="color:var(--glow)">Datenschutz</a>. Dieselbe Auskunft als Daten: <code>/api/v1/ort?lat='+pt.lat.toFixed(4)+'&amp;lon='+pt.lon.toFixed(4)+'</code></p></details>';
  setzeOrt(o);ortTab();loadBau(my,pt);loadLB(my,pt);drawCell(G.fehler?null:G)}
function ortTab(t){if(t)localStorage.setItem('ortTab',t);const a=localStorage.getItem('ortTab')==='bau'?'bau':'ort',b=$('#ortb');if(!b)return;b.dataset.tab=a;b.querySelectorAll('[data-ot]').forEach(x=>x.setAttribute('aria-selected',x.dataset.ot===a))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ot]');if(b)ortTab(b.dataset.ot)});

// Farbskala
let scale,cur=[];
function rescale(){
  if(S.live){const X=LIVE[S.live],D=liveData[S.live];cur=K.map(k=>D?X.val(D,k):null);scale=X.color;H=cur.map(v=>v==null?600:Math.max(600,X.height(v)*62000));return}
  const f=val[S.metric]; cur=K.map(k=>S.metric==='hz'&&small(k,S.layer)?null:f(k,S.layer)); const ok=cur.filter(v=>v!=null);
  if(S.metric==='trend') scale=d3.scaleThreshold([-30,-15,-5,5,15,30],DIV);
  else scale=d3.scaleQuantile(ok,S.metric==='aq'?AQ:SEQ);
  const cap=d3.quantile(ok.slice().sort(d3.ascending),.98)||1,H0=62000,lo0=isW(byId[S.layer])?d3.min(ok):0;
  H=cur.map(v=>v==null?600:Math.max(600,S.metric==='trend'?Math.min(Math.abs(v),60)/60*H0*.85:S.metric==='aq'?Math.min(v,100)/100*H0*.7:(lo0?.1+.9*Math.min((v-lo0)/(cap-lo0),1.25):Math.min(v/cap,1.3))*H0));
}
function paint(){
  rescale(); draw3d(); setTimeout(warnLegend,0); setTimeout(drawGrid,0);
  if(S.live){const X=LIVE[S.live];if(X.draw&&liveData[S.live])X.draw(liveData[S.live]);$('#legend').innerHTML=X.legend(liveData[S.live]);return}
  const l=byId[S.layer], cols=scale.range(), th=S.metric==='trend'?scale.domain():scale.quantiles();
  const lab=cols.map((c,i)=>i===0?'< '+show[S.metric](th[0]).replace(' %',''):(S.metric==='trend'&&i===3?'±5':show[S.metric](th[i-1]).replace(' %','')));
  $('#legend').innerHTML='<strong>'+esc(l.name)+' '+l.jahr+': '+mlab(l)+(S.metric!=='hz'?' in %':'')+'</strong><div class="sw">'+cols.map((c,i)=>'<div><i style="background:'+c+'"></i><span>'+lab[i]+'</span></div>').join('')+'</div>'+
    (cur.some(v=>v==null)?'<div style="margin-top:6px"><i style="display:inline-block;width:10px;height:10px;background:'+NODATA+';border:1px solid #3a4470;vertical-align:-1px"></i> '+(byId[S.layer]?.art==='wert'?'kein Wert veröffentlicht':S.metric==='hz'?'unter '+MIN+' Fälle: nicht eingefärbt':'zu wenige Fälle für eine Aussage')+'</div>':'')+(S.metric==='trend'?'<div style="margin-top:6px"><i style="display:inline-block;width:10px;height:10px;border:1.5px dashed #fff;vertical-align:-1px"></i> gestrichelt umrandet: Wert für 2019 geschätzt</div>':'')+'<div id="gleg" style="margin-top:8px"></div><div id="wleg" style="margin-top:6px"></div><div class="hint" style="margin-top:6px">Höhe und Farbe zeigen denselben Wert'+(S.metric==='trend'?' (Höhe: Stärke der Veränderung)':'')+'. Hineinzoomen zeigt Straßen, Häuser in 3D und Leitungen. Rechtsklick oder zwei Finger drehen.</div>';
}

// Ebenen- und Kennzahlwahl
function drawLayers(){const g=S.live?'Jetzt':byId[S.layer].gruppe;if(!S.live)lastOf[g]=S.layer;
  $('#layers').innerHTML='<span class="tabs">'+['Jetzt'].concat(GR).map(x=>'<button class="tab" data-g="'+esc(x)+'" aria-pressed="'+(x===g)+'">'+esc(x)+'</button>').join('')+'</span>'+
    (()=>{const items=S.live?Object.keys(LIVE).map(id=>({v:'live:'+id,n:LIVE[id].name,t:LIVE[id].text,on:id===S.live})):L.filter(l=>l.gruppe===g).map(l=>({v:l.id,n:l.name,t:l.text,on:l.id===S.layer}));
      return items.map(x=>'<button class="chip" data-v="'+x.v+'" title="'+esc(x.t)+'" aria-pressed="'+x.on+'">'+esc(x.n)+'</button>').join('')+'<select class="lsel" aria-label="Ebene wählen">'+items.map(x=>'<option value="'+x.v+'"'+(x.on?' selected':'')+'>'+esc(x.n)+'</option>').join('')+'</select>'})()}
function setLayer(id){S.live=null;S.layer=id; if((S.metric==='trend'&&!byId[id].trend)||(S.metric==='aq'&&!byId[id].aq))S.metric='hz'; sync()}
function setLive(id){S.live=id;lastOf.Jetzt=id;S.metric='hz';sync();LIVE[id].get().then(d=>{liveData[id]=d;if(S.live===id){paint();render()}})}
$('#layers').onclick=e=>{const t=e.target.closest('.tab');if(t){if(t.dataset.g==='Jetzt')setLive(lastOf.Jetzt||Object.keys(LIVE)[0]);else setLayer(lastOf[t.dataset.g]||L.find(l=>l.gruppe===t.dataset.g).id);return}const b=e.target.closest('.chip');if(b)pickL(b.dataset.v)};
const pickL=v=>v.startsWith('live:')?setLive(v.slice(5)):setLayer(v);
$('#layers').onchange=e=>{if(e.target.classList.contains("lsel"))pickL(e.target.value)};
document.querySelectorAll('.metric button').forEach(b=>b.onclick=()=>{S.metric=b.dataset.m;sync()});
function sync(){
  drawLayers(); $('.metric').hidden=!!S.live||!(byId[S.layer].trend||byId[S.layer].aq);
  document.querySelectorAll('.metric button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.m===S.metric);if(b.dataset.m==='trend'){b.disabled=!byId[S.layer].trend;b.title=b.disabled?byId[S.layer].hinweis:''}if(b.dataset.m==='aq')b.disabled=!byId[S.layer].aq});
  paint(); render();
}

// Akte
const rankOf=(i,l)=>{const me=val.hz(K[i],l);return 1+K.filter(k=>!small(k,l)&&val.hz(k,l)>me).length}, ranked=l=>K.filter(k=>val.hz(k,l)!=null&&!small(k,l)).length;
const ESTMARK='<abbr title="Kreisgebiet seit 2019 geändert, Vergleich nur Näherung" style="text-decoration:none;cursor:help">*</abbr>';
const trendHtml=(t,e)=>t==null?'<span style="color:var(--dim)">–</span>':'<span class="'+(t>=5?'up':t<=-5?'down':'')+'">'+(t>=5?'▲ ':t<=-5?'▼ ':'')+show.trend(t)+(e?ESTMARK:'')+'</span>';
function hist(sel){
  const vals=cur.filter(v=>v!=null); if(!vals.length)return '';
  let lo,hi; if(S.metric==='trend'){lo=-60;hi=60}else if(S.metric==='aq'){lo=0;hi=100}else{lo=isW(byId[S.layer])?d3.min(vals):0;hi=d3.quantile(vals.slice().sort(d3.ascending),.985)}
  const n=46,bins=new Array(n).fill(0),ix=v=>Math.max(0,Math.min(n-1,Math.floor((v-lo)/(hi-lo)*n)));
  vals.forEach(v=>bins[ix(v)]++); const mx=d3.max(bins),bw=400/n;
  let s='<svg viewBox="0 0 400 64" preserveAspectRatio="none" role="img" aria-label="Verteilung über alle 400 Kreise">';
  bins.forEach((c,i)=>{const h=c/mx*50;s+='<rect x="'+(i*bw+.6)+'" y="'+(56-h)+'" width="'+(bw-1.2)+'" height="'+Math.max(h,c?1.5:0)+'" fill="'+scale(lo+(i+.5)*(hi-lo)/n)+'"/>'});
  if(sel!=null&&cur[sel]!=null){const x=(ix(cur[sel])+.5)*bw;s+='<path d="M'+x+' 0V58" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/><circle cx="'+x+'" cy="4" r="4" fill="#fff"/>'}
  return '<div class="dist">'+s+'</svg><p><span>'+show[S.metric](lo)+'</span><span>'+(sel!=null&&cur[sel]!=null?'weißer Strich: dieser Kreis unter '+vals.length+' Kreisen':'so verteilen sich '+(vals.length<K.length?vals.length+' Kreise mit genug Fällen':'die '+K.length+' Kreise'))+'</span><span>'+show[S.metric](hi)+(S.metric==='hz'?' +':'')+'</span></p></div>';
}
function rowsHtml(k,isBund){
  return '<div class="rowhead"><span>Ebene</span><span>Wert</span><span>'+(isBund?'':'zum Bund')+'</span><span>seit 2019</span></div><ul class="rows">'+LO.map((l,j)=>{const head=j===0||LO[j-1].gruppe!==l.gruppe?'<li style="padding:10px 8px 4px;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)">'+esc(l.gruppe)+'</li>':'';
    const b=bundHz(l), hz=isBund?b:val.hz(k,l.id), r=hz/b, pos=50+Math.max(-2,Math.min(2,Math.log2(r||.01)))*25;
    const t=isBund?(l.trend?((bund.v[l.id][0]/bund.pop)/(bund.v[l.id][2]/bund.pop19)-1)*100:null):val.trend(k,l.id), sm=!isBund&&small(k,l.id);
    return head+'<li><button class="row" data-l="'+l.id+'" aria-current="'+(l.id===S.layer)+'" title="'+esc(l.text)+'"><span class="n">'+esc(l.name)+'</span><span class="v"'+(sm?' style="color:var(--dim)"':'')+'>'+fv(l,hz)+'</span>'+
      (isBund?'<span></span>':sm?'<span style="color:var(--dim);font-size:11px">unter '+MIN+' Fälle</span>':'<span class="track" title="'+f1.format(r)+'-facher Bundeswert"><i style="left:'+pos+'%"></i></span>')+'<span class="t">'+trendHtml(t,!isBund&&est(k,l.id))+'</span></button></li>'}).join('')+'</ul>';
}
const READ='<h3>So liest man die Karte</h3><ul class="read"><li>Gezählt wird, was die Polizei erfasst hat. Taten, die niemand anzeigt, fehlen.</li><li>Verkehrsunfälle stammen aus dem Unfallatlas 2024 und zählen nur Unfälle mit Verletzten oder Getöteten.</li><li>Miete, Leerstand und Heizung stammen aus dem Zensus vom Mai 2022, das Durchschnittsalter je Kreis aus der Bevölkerungsfortschreibung zum 31. Dezember 2025. Mieten sind Bestandsmieten, keine Angebotspreise von heute.</li><li>Fälle zählen am Tatort, Einwohner am Wohnort. Städte mit vielen Pendlern, Touristen, Bahnhöfen oder Flughäfen liegen deshalb höher.</li><li>Der Knopf ≋ blendet die Hinweiskarte Starkregengefahren des BKG ein: eine Simulation möglicher Überflutungstiefen bei zwei Regenszenarien, ohne Kanalnetz und Versickerung, nicht für Bayern und Baden-Württemberg. Sie ist ein Hinweis, kein Urteil über ein einzelnes Haus.</li><li>Ein Wert gilt für den ganzen Kreis. Über eine einzelne Straße oder ein Viertel sagt er nichts. Ausnahme: Miete, Leerstand und Alter gibt es ab der Stadtansicht zusätzlich im 1-km-Gitter des Zensus.</li><li>Der Trend vergleicht Fälle je Einwohner 2019 und 2025 auf gleicher Bevölkerungsbasis. Bei weniger als '+MIN+' Fällen im Ausgangsjahr wird kein Trend gezeigt.</li><li>Kreise mit weniger als '+MIN+' Fällen im Berichtsjahr sind auf der Karte grau und haben keinen Rang.</li><li>In '+EST.size+' Kreisen ist der Wert für 2019 wegen Gebietsänderungen geschätzt. Ihr Trend trägt einen Stern, auf der Trendkarte sind sie gestrichelt umrandet.</li></ul>'+
  '<p class="src">Quelle: PKS Bundeskriminalamt, Berichtsjahre 2025 (V1.1) und 2019 (V1.0), Tabelle 01 Kreise; Einwohner wie in der Häufigkeitszahl des BKA. Lizenz dl-de/by-2-0. Die Summe der Kreise liegt leicht unter der Bundeszahl. Verkehrsunfälle: Unfallatlas, Statistische Ämter des Bundes und der Länder, 2024, dl-de/by-2-0, Kreissummen selbst aus den Unfallorten gezählt; bezogen auf dieselbe Einwohnerzahl wie die Kriminalitätswerte. Wohnen: Zensus 2022, Statistische Ämter des Bundes und der Länder, dl-de/by-2-0, Regionaltabelle Gebäude und Wohnungen (Miete, Leerstand, Heizenergie je Kreis). Durchschnittsalter je Kreis: Statistische Ämter des Bundes und der Länder, Regionalstatistik, Tabelle 12411-07-01-4, Stichtag 31.12.2025, dl-de/by-2-0. Einkommen: Arbeitskreis Volkswirtschaftliche Gesamtrechnungen der Länder, Kreisergebnisse Band 3, verfügbares Einkommen je Einwohner 2024 (vorläufig). Gitterwerte 1 km: Statistische Ämter des Bundes und der Länder, Zensus 2022, Gitterdaten direkt von destatis.de, dl-de/by-2-0. Kreisgrenzen: © GeoBasis-DE / BKG (VG250). Straßenkarte und Gebäude: OpenFreeMap, © OpenMapTiles, Daten von OpenStreetMap-Mitwirkenden. Strom- und Datenleitungen: Open Infrastructure Map auf Basis von OpenStreetMap; erfasst ist nur, was Freiwillige kartiert haben. Gebäude in Hamburg: Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung, 3D-Gebäudemodell LoD2-DE, dl-de/by-2-0. Bahnnetz Hamburg: © OpenStreetMap-Mitwirkende (ODbL) und hvv Fahrplandaten (dl-de/by-2-0), aufbereitet im Projekt HamburgUnderground3D. Wetter: Deutscher Wetterdienst über Bright Sky. Wetterwarnungen: Deutscher Wetterdienst über Bright Sky, CC BY 4.0. Luftqualität: Umweltbundesamt mit Daten der Messnetze der Länder und des Bundes, dl-de/by-2-0, durch diese Seite auf Kreise zugeordnet. Hochwasser: Länderübergreifendes Hochwasserportal (LHP), CC BY 4.0, durch diese Seite auf Kreise zugeordnet. Starkregen: Hinweiskarte Starkregengefahren, © BKG, dl-de/by-2-0, als Kartendienst eingebunden. Regenradar: Deutscher Wetterdienst, Radarkomposit RV, über Bright Sky, CC BY 4.0. Strom: Bundesnetzagentur | SMARD.de, CC BY 4.0. Wasserstände: Pegelonline der Wasserstraßen- und Schifffahrtsverwaltung des Bundes. Wetter, Warnungen und Wasserstände erneuern sich alle sechs Minuten von selbst. Die Adresssuche schickt die Eingabe an den Dienst Photon von komoot.<br>Schnittstelle: <code>/api/v1/punkt?lat=53.55&amp;lon=9.99</code> · <code>/api/v1/kreis/02000</code> · <code>/api/live/wetter?lat=&amp;lon=</code> · <code>/api/live/pegel</code> · <code>/api/live/warnungen</code> · <code>/api/v1/ort</code> · <code>/api/live/luft</code> · <code>/api/live/hochwasser</code> · <code>/api/live/radar</code> · <code>/api/live/strom</code></p>';
function render(){
  if(!(S.sel!=null&&S.pt)&&typeof drawUnf==='function'){drawUnf(null);drawHs(null)}
  const l=byId[S.layer], i=S.sel;
  if(i!=null&&S.pt){ortPanel();return}
  if(S.live){file.innerHTML=LIVE[S.live].panel(liveData[S.live],i)+(i==null?READ:'<div id="zelle"></div><div id="live"></div><h3>Alle Ebenen in diesem Kreis</h3>'+rowsHtml(K[i],false)+'<button class="share" id="share">Link zu diesem Kreis kopieren</button>'+READ);loadLive();loadStrom();loadZelle();loadRegenPunkt();return}
  if(i==null){
    const order=d3.range(K.length).filter(j=>cur[j]!=null).sort((a,b)=>cur[b]-cur[a]), b=bund.v[l.id];
    const list=a=>'<ol class="rank">'+a.map(j=>'<li><button data-k="'+j+'"><span>'+esc(K[j].name)+(K[j].bez.includes('Stadt')?'':' <span style="color:var(--dim)">'+esc(K[j].bez)+'</span>')+'</span><span>'+show[S.metric](cur[j])+'</span></button></li>').join('')+'</ol>';
    file.innerHTML='<p class="eyebrow">Bundesweit · 400 Kreise und kreisfreie Städte</p><h2>Deutschland</h2>'+
      '<div class="hero"><div class="what"><span>'+esc(l.name)+'</span>'+keyTag(l)+'</div><p class="big num">'+fv(l,bundHz(l))+'<small>'+unitLine(l)+'</small></p>'+
      '<p class="plain">'+esc(l.text)+'. '+(isW(l)?'':fmt(b[0])+' '+l.wort+' in den Kreistabellen'+(l.aq?', '+fmt(b[1]/b[0]*100)+' % davon aufgeklärt':'')+'. ')+'Adresse oben eingeben oder einen Kreis antippen.</p>'+(l.hinweis?'<p class="note">'+esc(l.hinweis)+'</p>':'')+hist(null)+'</div><div id="live"></div><div id="strom"></div>'+
      '<h3>Höchste Werte · '+mlab(l)+'</h3>'+list(order.slice(0,6))+'<h3>Niedrigste Werte</h3>'+list(order.slice(-6).reverse())+
      '<h3>Alle Ebenen bundesweit</h3>'+rowsHtml({pop:bund.pop,v:bund.v},true)+READ;
  }else{
    const k=K[i],v=k.v[l.id],hz=val.hz(k,l.id),r=hz/bundHz(l),t=val.trend(k,l.id),aq=val.aq(k,l.id),sm=small(k,l.id),e19=est(k,l.id),rk=rankOf(i,l.id),per=v[0]&&!isW(l)?k.pop/v[0]:null;
    file.innerHTML='<button class="back" id="back">← Deutschland</button><p class="eyebrow">'+esc(k.bez)+' · '+esc(k.land)+(S.pin?' · gesucht: '+esc(S.pin.label):'')+'</p><h2>'+esc(k.name)+'</h2>'+
      '<div class="hero"><div class="what"><span>'+esc(l.name)+'</span>'+keyTag(l)+'</div><p class="big num">'+fv(l,hz)+'<small>'+unitLine(l)+'</small></p>'+
      '<p class="plain">'+(isW(l)?esc(l.text)+'. Bundesweit: '+fv(l,l.bund)+' '+esc(l.einheit)+'.':fmt(v[0])+' erfasste '+l.wort+' bei '+fmt(k.pop)+' Einwohnern'+(per?', rechnerisch einer je '+fmt(per)+' Einwohner im Jahr':'')+'.')+'</p>'+
      (sm?'<p class="note">Unter '+MIN+' Fälle: Bei so kleinen Zahlen schwankt die Häufigkeit stark von Jahr zu Jahr. Der Kreis ist auf der Karte grau und bekommt keinen Rang.</p>':'')+
      '<div class="tiles"><div class="tile"><b>'+(sm?'–':rk+'<span style="display:inline;font:400 13px var(--body);color:var(--mute)"> / '+ranked(l.id)+'</span>')+'</b><span>'+(sm?'kein Rang bei unter '+MIN+' Fällen':'Rang, 1 ist der höchste Wert')+'</span></div>'+
      '<div class="tile"><b>'+(sm?'–':f1.format(r)+'×')+'</b><span>des Bundeswerts</span></div>'+
      '<div class="tile"><b class="'+(t>=5?'up':t<=-5?'down':'')+'">'+(t==null?'–':show.trend(t))+'</b><span>'+(t==null?(l.trend?'zu wenige Fälle für Trend':'kein Vergleich mit 2019'):'Häufigkeit seit 2019'+(e19?', Gebiet seit 2019 geändert':''))+'</span></div></div>'+
      (l.aq?'<p class="plain" style="font-size:13.5px;color:var(--mute)">Aufgeklärt: '+(aq==null?'bei so wenigen Fällen nicht aussagekräftig':fmt(aq)+' % der Fälle')+'.</p>':'')+(l.hinweis?'<p class="note">'+esc(l.hinweis)+'</p>':'')+hist(i)+'</div>'+
      '<div id="zelle"></div><div id="live"></div><h3>Alle Ebenen in diesem Kreis</h3>'+rowsHtml(k,false)+'<button class="share" id="share">Link zu diesem Kreis kopieren</button>'+READ;
  }
  loadLive();loadStrom();loadZelle();loadRegenPunkt();
}
file.onclick=e=>{
  const r=e.target.closest('.row'); if(r)return setLayer(r.dataset.l);
  const b=e.target.closest('[data-k]'); if(b)return select(+b.dataset.k,null,true);
  if(e.target.id==='back')return select(null);
  if(e.target.id==='ortbau'){if(!bauOn)$('#zbau').click();if(matchMedia('(max-width:900px)').matches)$('#map').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(e.target.id==='ortsr'){if(!srOn)$('#zsr').click();go({longitude:S.pt.lon,latitude:S.pt.lat,zoom:Math.max(map?map.getZoom():0,15.5),pitch:0},1200);if(matchMedia('(max-width:900px)').matches)$('#map').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(e.target.id==='share'){const u=location.href.split('#')[0]+(S.pt?'#o-'+S.pt.lat.toFixed(4)+','+S.pt.lon.toFixed(4):'#k-'+K[S.sel].ags);(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>e.target.textContent='Link kopiert',()=>e.target.textContent=u)}
};
function select(i,pin,fly){
  if(i!=null&&typeof heroZu==='function')heroZu();
  S.sel=i; S.pin=pin||null; S.pt=i==null?null:pin?{lon:pin.lon,lat:pin.lat}:ptNext; ptNext=null;
  const f=i==null?null:featOf[i];
  if(fly||pin)stopOrbit();
  draw3d(); if(f&&fly)flyTo(f,pin); else if(!f)go(flat?{...HOME,pitch:0,bearing:0}:HOME,1400);
  try{history.replaceState(null,'',i==null?location.pathname+location.search:S.pt?'#o-'+S.pt.lat.toFixed(4)+','+S.pt.lon.toFixed(4):'#k-'+K[i].ags)}catch(e){}
  render(); if(i!=null&&matchMedia('(max-width:900px)').matches&&fly)file.scrollIntoView({behavior:'smooth',block:'start'});
}
// Suche (Adressen über Photon)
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

// Start
function fromHash(){const o=/^#o-(-?\d+\.\d+),(-?\d+\.\d+)$/.exec(location.hash);if(o){const lat=+o[1],lon=+o[2],i=kreisAt(lon,lat);if(i!=null){if(S.pt&&S.pt.lat.toFixed(4)===lat.toFixed(4)&&S.pt.lon.toFixed(4)===lon.toFixed(4))return true;select(i,{lon:lon,lat:lat,label:'',z:14.5},true);return true}}
  const m=/^#k-(\d{5})$/.exec(location.hash);if(m&&byAgs[m[1]]!=null){select(byAgs[m[1]],null,true);return true}return false}
const hero=$('#hero'),sbox=document.querySelector('.search'),shome=sbox.parentNode;
const appEl=document.querySelector('.app'),groesse=()=>{try{if(map)map.resize()}catch(e){}};
function heroZu(){if(hero.hidden)return;hero.hidden=true;appEl.classList.remove('start');shome.appendChild(sbox);groesse()}
function heroAuf(){hero.hidden=false;appEl.classList.add('start');$('#hsearch').appendChild(sbox);groesse()}
function zumOrt(lon,lat,label){const i=kreisAt(lon,lat);if(i==null){$('#hmsg').textContent='Dieser Ort liegt außerhalb Deutschlands.';return}select(i,{lon:lon,lat:lat,label:label,z:15},true)}
hero.onclick=e=>{const b=e.target.closest('[data-ex]');if(b){const a=b.dataset.ex.split(',');zumOrt(+a[0],+a[1],a[2]);return}
  if(e.target.id==='hgo'){heroZu();return}
  if(e.target.id==='hgeo'){if(!navigator.geolocation){$('#hmsg').textContent='Dieser Browser gibt keinen Standort heraus. Bitte eine Adresse eingeben.';return}$('#hmsg').textContent='Standort wird ermittelt …';
    navigator.geolocation.getCurrentPosition(p=>zumOrt(p.coords.longitude,p.coords.latitude,'Mein Standort'),()=>{$('#hmsg').textContent='Der Standort wurde nicht freigegeben. Bitte eine Adresse eingeben.'},{timeout:10000,maximumAge:60000})}};
// Einzeln schaltbare Punkte und Ebenen: Kennung, Beschriftung, Zeichen, Kartenebenen. Die Wahl bleibt im Browser gespeichert (ebAus).
function ebSchalter(){const m=$('#ebm'),vor=$('#infleg');SCH.forEach(([id,name,z])=>{const b=document.createElement('button');b.dataset.l=name;b.dataset.sch=id;b.textContent=z;b.title=name+' ein- oder ausblenden';b.setAttribute('aria-label',name+' zeigen');b.setAttribute('aria-pressed',!AUSG.has(id));m.insertBefore(b,vor)});
  m.addEventListener('click',e=>{const b=e.target.closest('[data-sch]');if(!b)return;const id=b.dataset.sch,an=AUSG.has(id);an?AUSG.delete(id):AUSG.add(id);b.setAttribute('aria-pressed',an);try{localStorage.setItem('ebAus',JSON.stringify([...AUSG]))}catch(e){}ausNeu();
    if(ready&&_sp)SCH.find(x=>x[0]===id)[3].forEach(l=>{if(map.getLayer(l))_sp(l,'visibility',an?(WUNSCH[l]||'visible'):'none')})});
  $('#ebzu').onclick=()=>{m.hidden=true;$('#zeb').setAttribute('aria-expanded',false)}}
ebSchalter();window.karte=()=>map; // für Prüfungen von außen
$('#legend').onclick=()=>$('#legend').classList.toggle('zu');if(SMALL)$('#legend').classList.add('zu');
$('#zeb').onclick=()=>{const m=$('#ebm');m.hidden=!m.hidden;$('#zeb').setAttribute('aria-expanded',!m.hidden)};
document.addEventListener('click',e=>{if(!e.target.closest('#ebm')&&e.target.id!=='zeb'&&!$('#ebm').hidden){$('#ebm').hidden=true;$('#zeb').setAttribute('aria-expanded',false)}});
setInterval(()=>{const sb=document.querySelector('.sunbar');if(sb)sb.style.display=ready&&map.getZoom()>=12?'':'none'},800);document.querySelector('.sunbar').style.display='none';
const EMB=new URLSearchParams(location.search).has('einbetten');if(EMB){appEl.classList.add('emb');const l=document.getElementById('embl');l.href=location.pathname+location.hash;addEventListener('hashchange',()=>{l.href=location.pathname+location.hash})}
setLive('warn'); if(fromHash())stopOrbit();else if(EMB)heroZu();else heroAuf(); addEventListener('hashchange',fromHash);
})();
