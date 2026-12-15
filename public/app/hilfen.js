// Kleine Helfer und Farbreihen, von app.js eingebunden.
export const $=s=>document.querySelector(s), nf=new Intl.NumberFormat('de-DE'), f1=new Intl.NumberFormat('de-DE',{maximumFractionDigits:1,minimumFractionDigits:1});
export const fmt=n=>nf.format(Math.round(n));
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const SEQ=['#1e2a52','#3d2f73','#6c2f84','#a8327c','#de4d62','#f7873f','#ffd166'];
export const DIV=['#39c0ae','#218a84','#1f5560','#2a3252','#7a3d42','#cf5a3f','#ff8a4c'];
export const AQ=['#1b2444','#1f3b60','#1f5878','#1d778a','#289890','#62bb8c','#bfe58a'];

// Vorab-Abrufe (Bürgersicht E, 15. Dezember 2026): Die Einzelabfragen der Ortsauskunft starten zusammen mit v1/ort statt erst danach.
// vorab() legt die Abrufe an, holJ() nimmt einen vorab gestarteten Abruf derselben Adresse und holt sonst neu (JSON oder null).
const VORAB=new Map(),FRIST=5*60*1000;
const holen_=u=>fetch(u).then(r=>r.ok?r.json():null).catch(()=>null);
const frisch=u=>{const e=VORAB.get(u);return e&&Date.now()-e.t<FRIST?e.p:null};
// Derselbe Ort zweimal hintereinander (die Seite ruft loadOrt beim Aufbau mehrfach) nutzt dieselben laufenden Abrufe; ein anderer Ort beginnt neu.
export const vorab=urls=>{if(urls.every(frisch))return;VORAB.clear();const t=Date.now();urls.forEach(u=>VORAB.set(u,{t,p:holen_(u)}))};
export const holJ=u=>frisch(u)||holen_(u);
