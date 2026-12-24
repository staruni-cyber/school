/* ============================================================
   school-guard.js · версия 13
   Замок раздела /school/ + облачная синхронизация.
   Исправлено: ключи localStorage с точкой кодируются для Firebase
   (ошибка "invalid key schoolPlanDashboard.v4"), сохранены резервы
   прошлых версий, цикл перезагрузок устранён.
   Подключение в <head>: <script src="school-guard.js?v=13"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SG13__)return; window.__SG13__=true;

var VERSION=13;
var CFG={
  apiKey:"AIzaSyDw5h0p_wjurO6e4he6ykJyFaZvtNDp-E4",
  authDomain:"school-calendar-61b64.firebaseapp.com",
  databaseURL:"https://school-calendar-61b64-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:"school-calendar-61b64",
  storageBucket:"school-calendar-61b64.firebasestorage.app",
  messagingSenderId:"475176426554",
  appId:"1:475176426554:web:2017b0ef9220fa37246903"
};
var ROOM="school-2026";

var PAGE=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var IS_HUB=(PAGE===''||PAGE==='index.html'||PAGE==='404.html');
var DOCKEY=/attest|reestr|630/.test(PAGE)?'attestation'
  :/audit|marks/.test(PAGE)?'audit'
  :/plan/.test(PAGE)?'plan'
  :/diagnost/.test(PAGE)?'diagnostics'
  :/attend|propusk/.test(PAGE)?'attendance':'events';
var BUNDLES={
  events:['school-events-v4'],
  diagnostics:['diagcal-dashboard-v4'],
  plan:['schoolPlanDashboard.v4'],
  audit:['audit-markov-v9'],
  attestation:['s630sT','s630dT'],
  attendance:[]
};
var EXCLUDE=[/^sg\d+-/,/school-sync/,/^school-hub-/,'s630brT'];
var DEF={pause:false,auto:true,poll:20,settle:3500,cool:25,share:false,notify:true,theme:'petrol'};
var cfg=Object.assign({},DEF);
try{var c0=JSON.parse(localStorage.getItem('sg13-cfg')||localStorage.getItem('sg12-cfg'));if(c0)cfg=Object.assign(cfg,c0);}catch(e){}
function cfgSave(){try{localStorage.setItem('sg13-cfg',JSON.stringify(cfg));}catch(e){}}

var rawSet=Storage.prototype.setItem,rawGet=Storage.prototype.getItem,rawDel=Storage.prototype.removeItem;
function lsSet(k,v){try{rawSet.call(localStorage,k,v);}catch(e){}}
function lsGet(k){try{return rawGet.call(localStorage,k);}catch(e){return null;}}
function ssSet(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
function ssGet(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
function ssDel(k){try{sessionStorage.removeItem(k);}catch(e){}}

var device=ssGet('sg13-dev')||ssGet('sg12-dev');
if(!device){device='d'+Math.random().toString(36).slice(2,9);}
ssSet('sg13-dev',device);
var MK='sg13-meta-'+DOCKEY, BK='sg13-back-'+DOCKEY, RK='sg13-reload-'+DOCKEY;

var me=null,db=null,ref=null,presRef=null,presList=null,infoRef=null;
var ready=false,applying=false,canWrite=true,paused=false,open=false;
var meta={rev:0,ts:0},baseline='',settleUntil=0,settleT=null,pushT=null,watchT=null,beat=null,pullT=null,toastT=null;
var pending=null,learned=[],lastBy='',lastAt=0,note='',LOG=[];

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function now(){return Date.now();}
function hash(s){var h=5381,i=String(s).length;while(i)h=(h*33)^String(s).charCodeAt(--i);return (h>>>0).toString(36)+':'+String(s).length;}
function stable(o){
  if(o===null||typeof o!=='object')return JSON.stringify(o===undefined?null:o);
  if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
  return '{'+Object.keys(o).sort().map(function(k){return JSON.stringify(k)+':'+stable(o[k]);}).join(',')+'}';
}
function delP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!t||typeof t!=='object')return;t=t[a[i]];}if(t&&typeof t==='object')delete t[a[a.length-1]];}
function getP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length;i++){if(!t||typeof t!=='object')return undefined;t=t[a[i]];}return t;}
function setP(o,p,v){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(typeof t[a[i]]!=='object'||t[a[i]]===null)t[a[i]]={};t=t[a[i]];}t[a[a.length-1]]=v;}

/* Firebase запрещает . # $ / [ ] в ключах — обратимое кодирование */
function encKey(k){return String(k).replace(/[.#$\/\[\]]/g,function(c){return '~'+c.charCodeAt(0).toString(16)+'~';});}
function decKey(k){return String(k).replace(/~([0-9a-f]{1,2})~/g,function(_,h){return String.fromCharCode(parseInt(h,16));});}
function encBundle(b){var o={};Object.keys(b||{}).forEach(function(k){o[encKey(k)]=b[k];});return o;}
function decBundle(b){var o={};Object.keys(b||{}).forEach(function(k){o[decKey(k)]=b[k];});return o;}

function excluded(k){for(var i=0;i<EXCLUDE.length;i++){var x=EXCLUDE[i];if(typeof x==='string'?k===x:x.test(k))return true;}return false;}
function keys(){var b=(BUNDLES[DOCKEY]||[]).slice();learned.forEach(function(k){if(b.indexOf(k)<0)b.push(k);});return b;}
function volatile(key){
  if(key==='schoolPlanDashboard.v4')return cfg.share?['activeMonth','activity','flags']:['activeMonth','activity','flags','settings'];
  if(key==='audit-markov-v9')return ['ui','view','sel','drawer','hint','busy','saved'];
  if(key==='s630sT')return ['mem'];
  return ['pub'];
}
function readLocal(){var o={};keys().forEach(function(k){var v=lsGet(k);if(v!=null)o[k]=v;});return o;}
function payload(map){var o={};Object.keys(map||{}).forEach(function(k){
  try{var p=JSON.parse(map[k]);volatile(k).forEach(function(v){delP(p,v);});o[k]=JSON.stringify(p);}catch(e){o[k]=map[k];}});return o;}
function semantic(map){var p=payload(map),acc='';Object.keys(p).sort().forEach(function(k){
  var v;try{v=stable(JSON.parse(p[k]));}catch(e){v=p[k];}acc+=k+'\u0000'+v+'\u0001';});return hash(acc);}
function merge(local,remote){
  var out={};
  Object.keys(remote||{}).forEach(function(k){
    var rp,lp=null;
    try{rp=JSON.parse(remote[k]);}catch(e){out[k]=remote[k];return;}
    try{lp=local[k]?JSON.parse(local[k]):null;}catch(e){}
    if(lp)volatile(k).forEach(function(p){var v=getP(lp,p);if(v!==undefined)setP(rp,p,v);});
    out[k]=JSON.stringify(rp);
  });
  Object.keys(local).forEach(function(k){if(out[k]===undefined)out[k]=local[k];});
  return out;
}
function writeLocal(map){applying=true;try{Object.keys(map).forEach(function(k){lsSet(k,map[k]);});}finally{applying=false;}}
function loadMeta(){
  try{var m=JSON.parse(lsGet(MK)||lsGet('sg12-meta-'+DOCKEY));if(m){meta.rev=m.rev||0;meta.ts=m.ts||0;}}catch(e){}
}
function saveMeta(){lsSet(MK,JSON.stringify(meta));}
function backups(){
  var out=[];
  [BK,'sg12-back-'+DOCKEY,'sg11-back-'+DOCKEY].forEach(function(k){
    var raw=lsGet(k);if(!raw)return;
    try{var o=JSON.parse(raw);if(o&&o.keys)out.push({at:o.at||0,keys:o.keys});}catch(e){}
  });
  out.sort(function(a,b){return b.at-a.at;});return out;
}
function stash(){var l=readLocal();if(Object.keys(l).length)lsSet(BK,JSON.stringify({at:now(),keys:l}));}
function armSettle(ms){settleUntil=now()+ms;clearTimeout(settleT);settleT=setTimeout(function(){baseline=semantic(readLocal());},ms);}
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function busyUI(){return !!document.querySelector('#drawer.open,#dr.on,#dw.open,#mdl.on,.gsr.on,#confirmModal.open,#floatLayer.open,.drawer.open,#mw.open');}
function idle(){return !typing()&&!busyUI();}
function canReload(){var t=+(ssGet('sg13-rl')||0);return now()-t>=cfg.cool*1000;}
function softReload(force){
  if(!force&&!canReload()){showApply();return false;}
  ssSet('sg13-rl',String(now()));ssSet('sg13-scroll',String(window.pageYOffset||0));ssSet(RK,'1');
  location.reload();return true;
}
function log(t){LOG.unshift({t:t,ts:now()});if(LOG.length>12)LOG.pop();paintLog();}
function toast(m){if(!cfg.notify)return;var t=$('sgToast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},6500);}

/* ---------- палитра замка ---------- */
var THEMES={
 petrol:{dom:'#0B3A3F',dom2:'#072226',sf:'#0F2E33',sf2:'#143C42',ln:'#1E5A61',tx:'#EAF7F5',t2:'#9FC7C4',t3:'#6E9A98',a1:'#2ED3B7',a2:'#F2A93B',a3:'#4C9FFF',a4:'#FF5C8A'},
 indigo:{dom:'#1B1F4B',dom2:'#10132F',sf:'#232858',sf2:'#2C3270',ln:'#3E4590',tx:'#EDEFFB',t2:'#B4B9E8',t3:'#8288C4',a1:'#8B7CFF',a2:'#FFC24D',a3:'#4CC9F0',a4:'#FF6FA5'},
 graphite:{dom:'#20262B',dom2:'#14181C',sf:'#2A3138',sf2:'#333B43',ln:'#465059',tx:'#F0F3F5',t2:'#B6C0C8',t3:'#8A959E',a1:'#7FD1B9',a2:'#E9A23B',a3:'#6FB3F2',a4:'#E4708A'}
};
function vars(){var t=THEMES[cfg.theme]||THEMES.petrol,r=document.documentElement.style;Object.keys(t).forEach(function(k){r.setProperty('--sg-'+k,t[k]);});}
var st=document.createElement('style');
st.textContent=
"html.sg-lock body{overflow:hidden}"+
"html.sg-lock body>*:not(#sgGate):not(#sgDock):not(#sgToast){filter:blur(10px) saturate(.45);pointer-events:none;user-select:none}"+
"#sgGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:var(--sg-f);"+
 "background:radial-gradient(760px 520px at 14% -12%,color-mix(in srgb,var(--sg-a1) 26%,transparent),transparent 62%),radial-gradient(680px 480px at 104% 108%,color-mix(in srgb,var(--sg-a4) 22%,transparent),transparent 62%),color-mix(in srgb,var(--sg-dom2) 92%,transparent)}"+
"#sgGate,#sgDock,#sgToast{--sg-f:'Segoe UI',system-ui,Arial,sans-serif;--sg-m:ui-monospace,Menlo,Consolas,monospace;--sg-g:Georgia,'Times New Roman',serif}"+
"#sgCard{position:relative;width:min(430px,100%);background:linear-gradient(160deg,var(--sg-sf),var(--sg-dom));border:1px solid var(--sg-ln);border-radius:20px;padding:26px 26px 20px;color:var(--sg-tx);box-shadow:0 34px 90px rgba(0,0,0,.55);animation:sgIn .34s cubic-bezier(.2,.85,.25,1)}"+
"@keyframes sgIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}"+
"#sgCard .mk{display:flex;align-items:center;gap:11px;margin-bottom:14px}"+
"#sgCard .mk i{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font:700 15px var(--sg-m);color:var(--sg-dom2);background:linear-gradient(140deg,var(--sg-a1),var(--sg-a3));font-style:normal}"+
"#sgCard h1{margin:0;font:600 20px/1.2 var(--sg-g)}"+
"#sgCard .sub{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--sg-t3);margin-top:3px}"+
"#sgCard p.lead{margin:0 0 16px;font-size:13px;color:var(--sg-t2);line-height:1.55}"+
"#sgCard label{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--sg-t3);margin:12px 0 5px}"+
"#sgCard input{width:100%;font:14px var(--sg-f);padding:11px 13px;border-radius:11px;border:1px solid var(--sg-ln);background:var(--sg-dom2);color:var(--sg-tx);outline:none}"+
"#sgCard input:focus{border-color:var(--sg-a1);box-shadow:0 0 0 3px color-mix(in srgb,var(--sg-a1) 24%,transparent)}"+
"#sgGo{width:100%;margin-top:16px;font:700 14.5px var(--sg-f);padding:12px;border:none;border-radius:12px;cursor:pointer;color:var(--sg-dom2);background:linear-gradient(120deg,var(--sg-a1),var(--sg-a3));box-shadow:0 10px 26px color-mix(in srgb,var(--sg-a1) 30%,transparent)}"+
"#sgGo:disabled{opacity:.6;cursor:wait}"+
"#sgOff{width:100%;margin-top:9px;font:600 12.5px var(--sg-f);padding:10px;border-radius:11px;border:1px solid var(--sg-ln);background:transparent;color:var(--sg-t2);cursor:pointer}"+
"#sgOff:hover{border-color:var(--sg-a2);color:var(--sg-a2)}"+
"#sgErr{display:none;margin-top:12px;background:color-mix(in srgb,var(--sg-bad) 16%,transparent);border:1px solid color-mix(in srgb,var(--sg-bad) 55%,transparent);color:#FFD9D9;border-radius:11px;padding:9px 12px;font-size:12.5px;line-height:1.5}"+
"#sgErr.on{display:block}"+
"#sgSpin{display:flex;align-items:center;gap:12px;font-size:13.5px;color:var(--sg-t2)}"+
"#sgSpin b{width:26px;height:26px;border-radius:50%;border:3px solid var(--sg-ln);border-top-color:var(--sg-a1);animation:sgSp .8s linear infinite}"+
"@keyframes sgSp{to{transform:rotate(360deg)}}"+
"#sgCard .note{margin-top:15px;padding-top:11px;border-top:1px dashed var(--sg-ln);font-size:11px;color:var(--sg-t3);line-height:1.55}"+
"#sgDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:9px;align-items:flex-start;font-family:var(--sg-f);max-width:min(94vw,430px)}"+
"#sgRow{display:flex;gap:7px;align-items:center;flex-wrap:wrap}"+
"#sgHome{display:inline-flex;align-items:center;gap:7px;background:var(--sg-sf);border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:999px;padding:8px 14px;font:600 12.5px var(--sg-f);text-decoration:none;box-shadow:0 10px 26px rgba(0,0,0,.3)}"+
"#sgHome:hover{border-color:var(--sg-a1);color:var(--sg-a1)}"+
"#sgHome svg{width:15px;height:15px}"+
"#sgChip{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(120deg,var(--sg-dom),var(--sg-sf2));border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:999px;padding:8px 13px;font:600 12.5px var(--sg-f);cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.32)}"+
"#sgChip:hover{border-color:var(--sg-a1)}"+
"#sgChip .dot{width:8px;height:8px;border-radius:50%;background:var(--sg-t3);flex:none}"+
"#sgChip .dot.ok{background:var(--sg-ok);box-shadow:0 0 0 3px color-mix(in srgb,var(--sg-ok) 22%,transparent)}"+
"#sgChip .dot.save{background:var(--sg-warn)}#sgChip .dot.bad{background:var(--sg-bad)}"+
"#sgChip b{max-width:132px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}"+
"#sgChip .r{font:700 10px var(--sg-m);padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--sg-a1) 22%,transparent);color:var(--sg-a1)}"+
"#sgChip .r.ro{background:color-mix(in srgb,var(--sg-bad) 22%,transparent);color:#FFB3B3}"+
"#sgChip .v{font:10px var(--sg-m);opacity:.55}"+
".sgQ{width:34px;height:34px;border-radius:999px;border:1px solid var(--sg-ln);background:var(--sg-sf);color:var(--sg-t2);cursor:pointer;display:grid;place-items:center;font-size:14px;box-shadow:0 8px 20px rgba(0,0,0,.28)}"+
".sgQ:hover{border-color:var(--sg-a2);color:var(--sg-a2)}"+
".sgQ.on{background:var(--sg-a2);border-color:transparent;color:#2A1B00}"+
"#sgApply{display:none;align-items:center;gap:7px;background:var(--sg-a2);border:none;color:#2A1B00;border-radius:999px;padding:8px 14px;font:700 12.5px var(--sg-f);cursor:pointer;box-shadow:0 10px 26px color-mix(in srgb,var(--sg-a2) 34%,transparent)}"+
"#sgApply.on{display:inline-flex}"+
"#sgPanel{display:none;width:min(392px,94vw);max-height:min(70vh,600px);overflow:auto;background:linear-gradient(165deg,var(--sg-sf),var(--sg-dom));border:1px solid var(--sg-ln);border-radius:18px;padding:15px 17px 17px;color:var(--sg-tx);box-shadow:0 30px 80px rgba(0,0,0,.5);scrollbar-width:thin;scrollbar-color:var(--sg-a1) var(--sg-dom2)}"+
"#sgPanel.on{display:block;animation:sgIn .22s both}"+
"#sgPanel::-webkit-scrollbar{width:10px}#sgPanel::-webkit-scrollbar-track{background:var(--sg-dom2);border-radius:8px}"+
"#sgPanel::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--sg-a1),var(--sg-a3));border-radius:8px;border:2px solid var(--sg-dom2)}"+
"#sgPanel h2{margin:0 0 10px;font:600 16px var(--sg-g);display:flex;align-items:center;gap:9px}"+
"#sgPanel h2 button{margin-left:auto;border:1px solid var(--sg-ln);background:transparent;color:var(--sg-t3);border-radius:9px;padding:4px 10px;font:600 11.5px var(--sg-f);cursor:pointer}"+
"#sgPanel h2 button:hover{color:var(--sg-a2);border-color:var(--sg-a2)}"+
".sgSec{border-top:1px dashed var(--sg-ln);margin-top:12px;padding-top:11px}"+
".sgSec:first-of-type{border-top:none;margin-top:0;padding-top:0}"+
".sgT{font:700 10px var(--sg-f);letter-spacing:.15em;text-transform:uppercase;color:var(--sg-t3);margin-bottom:8px}"+
".sgKV{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:12px var(--sg-m);color:var(--sg-t2)}"+
".sgPill{font:700 10.5px var(--sg-m);padding:3px 9px;border-radius:999px;background:color-mix(in srgb,var(--sg-a3) 20%,transparent);color:var(--sg-a3)}"+
".sgNote{font-size:11.5px;line-height:1.55;color:var(--sg-t2);background:color-mix(in srgb,var(--sg-a2) 12%,transparent);border:1px solid color-mix(in srgb,var(--sg-a2) 34%,transparent);border-radius:10px;padding:8px 10px;margin-top:8px}"+
".sgNote.bad{background:color-mix(in srgb,var(--sg-bad) 14%,transparent);border-color:color-mix(in srgb,var(--sg-bad) 40%,transparent);color:#FFD5D5}"+
".sgNote.ok{background:color-mix(in srgb,var(--sg-ok) 12%,transparent);border-color:color-mix(in srgb,var(--sg-ok) 34%,transparent);color:#CFF6E2}"+
".sgCtl{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;margin:7px 0;font-size:12.5px;color:var(--sg-t2)}"+
".sgCtl input[type=range]{grid-column:1/-1;width:100%;-webkit-appearance:none;appearance:none;height:6px;border-radius:4px;background:linear-gradient(90deg,var(--sg-a1),var(--sg-a3));outline:none}"+
".sgCtl input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:var(--sg-tx);border:2px solid var(--sg-a1);cursor:pointer}"+
".sgCtl input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--sg-tx);border:2px solid var(--sg-a1);cursor:pointer}"+
".sgCtl s{font:700 12px var(--sg-m);color:var(--sg-a1);text-decoration:none}"+
".sgSw{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--sg-t2);margin:7px 0;cursor:pointer}"+
".sgTg{width:38px;height:21px;border-radius:999px;background:var(--sg-dom2);border:1px solid var(--sg-ln);position:relative;flex:none;transition:.18s}"+
".sgTg::after{content:'';position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:var(--sg-t3);transition:.18s}"+
".sgTg.on{background:linear-gradient(120deg,var(--sg-a1),var(--sg-a3));border-color:transparent}"+
".sgTg.on::after{left:19px;background:#04211C}"+
".sgBtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}"+
".sgB{font:600 12px var(--sg-f);border-radius:9px;padding:7px 11px;cursor:pointer;border:1px solid var(--sg-ln);background:var(--sg-dom2);color:var(--sg-t2)}"+
".sgB:hover{border-color:var(--sg-a1);color:var(--sg-a1)}"+
".sgB.p{background:linear-gradient(120deg,var(--sg-a1),var(--sg-a3));border-color:transparent;color:#04211C;font-weight:700}"+
".sgB.a{background:var(--sg-a2);border-color:transparent;color:#2A1B00;font-weight:700}"+
".sgB.d{border-color:color-mix(in srgb,var(--sg-bad) 45%,transparent);color:#FFB3B3}"+
".sgSel{width:100%;font:12.5px var(--sg-f);padding:7px 9px;border-radius:9px;border:1px solid var(--sg-ln);background:var(--sg-dom2);color:var(--sg-tx)}"+
".sgAv{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#04211C;font:700 10.5px var(--sg-m);margin-right:4px;border:2px solid var(--sg-sf)}"+
".sgLog{font:11px var(--sg-m);color:var(--sg-t3);line-height:1.7;max-height:132px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--sg-ln) transparent}"+
".sgLog b{color:var(--sg-t2);font-weight:600}"+
"#sgPanel pre{background:var(--sg-dom2);border:1px solid var(--sg-ln);border-radius:9px;padding:8px;font:10.5px var(--sg-m);color:var(--sg-t2);overflow:auto}"+
"#sgPanel details summary{cursor:pointer;font:600 12px var(--sg-f);color:var(--sg-a3);margin:8px 0}"+
"body.sg-ro #drawer input,body.sg-ro #drawer select,body.sg-ro #drawer textarea,"+
"body.sg-ro #controlPanel input,body.sg-ro #controlPanel select,body.sg-ro #controlPanel textarea,body.sg-ro #controlPanel button,"+
"body.sg-ro #themePanel input,body.sg-ro #themePanel select,body.sg-ro #themePanel textarea,body.sg-ro #themePanel button,"+
"body.sg-ro #panel input,body.sg-ro #panel select,body.sg-ro #panel textarea,body.sg-ro #panel button,"+
"body.sg-ro table.plan input,body.sg-ro table.plan textarea,body.sg-ro .resp-cell,body.sg-ro .edit-only,"+
"body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro .bulk,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList,"+
"body.sg-ro [data-a='clear'],body.sg-ro [data-a='clear-j'],body.sg-ro [data-a='frm'],body.sg-ro [data-a='year-del'],body.sg-ro [data-a='demo'],"+
"body.sg-ro .rfoot,body.sg-ro .stbtn,body.sg-ro .dw-foot .btn{pointer-events:none;opacity:.45}"+
"#sgToast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,14px);z-index:10000;background:var(--sg-dom);border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:12px;padding:10px 15px;font:13px var(--sg-f);opacity:0;pointer-events:none;transition:.24s;max-width:min(560px,92vw);box-shadow:0 18px 46px rgba(0,0,0,.45)}"+
"#sgToast.on{opacity:1;transform:translate(-50%,0)}"+
"#toasts{bottom:96px !important}.ts{bottom:96px !important}"+
"@media(max-width:720px){#sgDock{left:10px;bottom:10px}#sgChip b{max-width:96px}#sgToast{bottom:120px}}";
document.head.appendChild(st);
vars();
document.documentElement.classList.add('sg-lock');
document.documentElement.style.setProperty('--sg-ok','#35D07F');
document.documentElement.style.setProperty('--sg-warn','#F2A93B');
document.documentElement.style.setProperty('--sg-bad','#FF5C5C');

/* ---------- вход ---------- */
function gate(mode,msg){
  var g=$('sgGate');
  if(!g){g=document.createElement('div');g.id='sgGate';document.body.appendChild(g);}
  document.documentElement.classList.add('sg-lock');
  var head='<div class="mk"><i>26</i><div><h1>Рабочие инструменты школы</h1><div class="sub">защищённый раздел</div></div></div>';
  if(mode==='wait'){
    g.innerHTML='<div id="sgCard">'+head+'<div id="sgSpin"><b></b><span>Проверяем доступ…</span></div>'+
      '<div class="note">Раздел: '+esc(DOCKEY)+' · устройство '+esc(device)+'</div></div>';
    return;
  }
  g.innerHTML='<div id="sgCard">'+head+'<p class="lead">Вход для сотрудников. Одна учётная запись работает на всех страницах раздела и на нескольких устройствах.</p>'+
    '<label>Электронная почта</label><input id="sgEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
    '<label>Пароль</label><input id="sgPass" type="password" autocomplete="current-password">'+
    '<button id="sgGo">Войти</button><div id="sgErr"'+(msg?' class="on"':'')+'>'+(msg?esc(msg):'')+'</div>'+
    '<button id="sgOff" type="button">Работать без синхронизации</button>'+
    '<div class="note">Учётные записи выдаёт администратор. Без входа данные раздела не загружаются.</div></div>';
  $('sgGo').onclick=signIn;
  $('sgOff').onclick=function(){document.documentElement.classList.remove('sg-lock');g.remove();note='Синхронизация не подключена: данные только в этом браузере.';buildDock();setStat('bad','Локальный режим');};
  $('sgPass').addEventListener('keydown',function(e){if(e.key==='Enter')signIn();});
  $('sgEmail').addEventListener('keydown',function(e){if(e.key==='Enter')$('sgPass').focus();});
  setTimeout(function(){var e=$('sgEmail');if(e)e.focus();},60);
}
function gerr(m){var e=$('sgErr');if(e){e.textContent=m;e.classList.add('on');}var o=$('sgOff');if(o)o.style.display='block';}
function ungate(){document.documentElement.classList.remove('sg-lock');var g=$('sgGate');if(g)g.remove();}
function signIn(){
  var e=$('sgEmail').value.trim(),p=$('sgPass').value;
  if(!e||!p){gerr('Введите почту и пароль.');return;}
  var b=$('sgGo');b.disabled=true;b.textContent='Проверяем…';
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||'';
    gerr(c==='auth/too-many-requests'?'Слишком много попыток. Подождите минуту.':
      (c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-credential')?'Неверная почта или пароль.':(err.message||'Ошибка входа'));
    b.disabled=false;b.textContent='Войти';
  });
}

/* ---------- интерфейс ---------- */
function baseUrl(){var s=document.querySelector('script[src*="school-guard.js"]');
  if(s&&s.src)return s.src.replace(/[?#].*$/,'').replace(/[^/]*$/,'');return location.origin+'/school/';}
function buildDock(){
  if($('sgDock'))return;
  var d=document.createElement('div');d.id='sgDock';
  d.innerHTML='<div id="sgPanel"></div><div id="sgRow"></div>';
  document.body.appendChild(d);
  var row=$('sgRow');
  if(!IS_HUB){
    var a=document.createElement('a');a.id='sgHome';a.href=baseUrl();a.title='Вернуться на главную страницу раздела';
    a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/></svg>На главную';
    row.appendChild(a);
  }
  var chip=document.createElement('button');chip.id='sgChip';chip.type='button';chip.title='Панель синхронизации';
  chip.innerHTML='<span class="dot" id="sgDot"></span><b id="sgWho2">—</b><span class="r" id="sgRole">…</span><span class="v">v'+VERSION+'</span>';
  chip.onclick=function(){open=!open;paint();};
  row.appendChild(chip);
  var pz=document.createElement('button');pz.className='sgQ';pz.id='sgPz';pz.type='button';pz.title='Пауза синхронизации';pz.textContent='⏸';
  pz.onclick=function(){cfg.pause=!cfg.pause;paused=cfg.pause;cfgSave();paint();toast(paused?'Синхронизация на паузе':'Синхронизация возобновлена');if(!paused)pull(false);};
  row.appendChild(pz);
  var pl=document.createElement('button');pl.className='sgQ';pl.id='sgPl';pl.type='button';pl.title='Обновить из облака';pl.textContent='⟳';
  pl.onclick=function(){pull(true);};
  row.appendChild(pl);
  var ap=document.createElement('button');ap.id='sgApply';ap.type='button';ap.textContent='Применить обновление';
  ap.onclick=function(){var d2=pending;pending=null;ap.classList.remove('on');if(d2)apply(d2,true);else softReload(true);};
  row.appendChild(ap);
  var t=document.createElement('div');t.id='sgToast';document.body.appendChild(t);
  buildPanel();
}
function buildPanel(){
  var p=$('sgPanel');
  p.innerHTML='<h2>Доступ и синхронизация<button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgSec"><div class="sgKV"><span class="sgPill" id="sgStat">…</span><span id="sgRoom"></span></div>'+
  '<div class="sgKV" style="margin-top:6px"><span id="sgWho"></span></div><div id="sgNote"></div>'+
  '<div class="sgKV" style="margin-top:8px" id="sgPres"></div><div class="sgKV" style="margin-top:6px" id="sgLast"></div></div>'+
  '<div class="sgSec"><div class="sgT">Управление</div>'+
  '<label class="sgSw">Автоприменение правок коллег<span class="sgTg" id="sgAuto"></span></label>'+
  '<label class="sgSw">Оформление общее для всех<span class="sgTg" id="sgShare"></span></label>'+
  '<label class="sgSw">Уведомления<span class="sgTg" id="sgNotify"></span></label>'+
  '<div class="sgCtl"><span>Опрос облака, с</span><s id="sgVpoll"></s><input type="range" id="sgPoll" min="5" max="90" step="5"></div>'+
  '<div class="sgCtl"><span>Задержка после загрузки, мс</span><s id="sgVsettle"></s><input type="range" id="sgSettle" min="1000" max="9000" step="500"></div>'+
  '<div class="sgCtl"><span>Пауза между автообновлениями, с</span><s id="sgVcool"></s><input type="range" id="sgCool" min="5" max="120" step="5"></div>'+
  '<div class="sgCtl"><span>Тема панели</span><s></s><select class="sgSel" id="sgTheme"><option value="petrol">Петроль</option><option value="indigo">Индиго</option><option value="graphite">Графит</option></select></div>'+
  '<div class="sgBtns"><button class="sgB p" id="sgPush" type="button">Отправить сейчас</button>'+
  '<button class="sgB" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgB" id="sgRand" type="button">Случайная тема</button>'+
  '<button class="sgB" id="sgReset" type="button">Сброс настроек</button></div></div>'+
  '<div class="sgSec"><div class="sgT">Резервные копии</div><div class="sgBtns">'+
  '<button class="sgB" id="sgDl" type="button">Скачать данные</button>'+
  '<button class="sgB" id="sgUp" type="button">Загрузить данные</button>'+
  '<button class="sgB d" id="sgBack" type="button">Вернуть копию до синхронизации</button>'+
  '<button class="sgB d" id="sgOut" type="button">Выйти</button>'+
  '<input type="file" id="sgFile" accept=".json,application/json" hidden></div>'+
  '<div class="sgNote" id="sgBackInfo" style="display:none"></div></div>'+
  '<div class="sgSec"><div class="sgT">Журнал событий</div><div class="sgLog" id="sgLog"></div></div>'+
  '<div class="sgSec"><details><summary>Правила базы: кому можно менять</summary><pre id="sgRules"></pre>'+
  '<div class="sgKV">Authentication → Users → Add user. Rules: допишите почту в строку .write через || и нажмите Publish.</div></details></div>';
  $('sgHide').onclick=function(){open=false;paint();};
  $('sgAuto').onclick=function(){cfg.auto=!cfg.auto;cfgSave();paint();if(cfg.auto&&pending){var d=pending;pending=null;apply(d,false);}};
  $('sgShare').onclick=function(){cfg.share=!cfg.share;cfgSave();baseline=semantic(readLocal());paint();toast(cfg.share?'Оформление синхронизируется':'Оформление личное для каждого устройства');};
  $('sgNotify').onclick=function(){cfg.notify=!cfg.notify;cfgSave();paint();};
  $('sgPoll').oninput=function(){cfg.poll=+this.value;cfgSave();paint();restartPoll();};
  $('sgSettle').oninput=function(){cfg.settle=+this.value;cfgSave();paint();};
  $('sgCool').oninput=function(){cfg.cool=+this.value;cfgSave();paint();};
  $('sgTheme').onchange=function(){cfg.theme=this.value;cfgSave();vars();paint();};
  $('sgPush').onclick=function(){meta.ts=now();saveMeta();push(true);};
  $('sgCheck').onclick=function(){check(true);};
  $('sgRand').onclick=function(){var k=Object.keys(THEMES);cfg.theme=k[Math.floor(Math.random()*k.length)];cfgSave();vars();paint();};
  $('sgReset').onclick=function(){cfg=Object.assign({},DEF);paused=false;cfgSave();vars();paint();restartPoll();toast('Настройки синхронизации сброшены');};
  $('sgDl').onclick=function(){
    var b=new Blob([JSON.stringify({doc:DOCKEY,at:new Date().toISOString(),keys:readLocal()},null,1)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rezerv-'+DOCKEY+'.json';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},1200);log('резерв скачан');toast('Резерв скачан');
  };
  $('sgUp').onclick=function(){if(!canWrite){toast('Нет прав на изменение');return;}$('sgFile').click();};
  $('sgFile').onchange=function(){
    var f=this.files[0];this.value='';if(!f)return;
    var r=new FileReader();
    r.onload=function(){
      try{
        var o=JSON.parse(r.result),k=o&&o.keys?o.keys:o;
        if(!k||typeof k!=='object')throw 0;
        restore(k,'загрузка резерва');
      }catch(e){toast('Файл не распознан: нужен резерв этого раздела');}
    };
    r.readAsText(f);
  };
  $('sgBack').onclick=function(){
    var b=backups();if(!b.length){toast('Резервная копия не найдена');return;}
    restore(b[0].keys,'возврат копии до синхронизации');
  };
  $('sgOut').onclick=function(){try{if(presRef)presRef.remove();}catch(e){}if(window.firebase&&firebase.auth)firebase.auth().signOut();else location.reload();};
  $('sgRules').textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" }\n} } } }';
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){open=false;paint();}});
  document.addEventListener('click',function(e){if(open&&!e.target.closest('#sgDock')){open=false;paint();}});
}
function paint(){
  var p=$('sgPanel');if(!p)return;
  p.classList.toggle('on',open);
  var pz=$('sgPz');if(pz){pz.classList.toggle('on',paused);pz.textContent=paused?'▶':'⏸';}
  var w=$('sgWho2');if(w)w.textContent=me?me.email:'—';
  var r=$('sgRole');if(r){r.textContent=canWrite?'редактор':'чтение';r.className='r'+(canWrite?'':' ro');}
  var rm=$('sgRoom');if(rm)rm.textContent=ROOM+' / '+DOCKEY+' · v'+meta.rev;
  var wh=$('sgWho');if(wh)wh.innerHTML=me?('Вы вошли как <b>'+esc(me.email)+'</b>'):'Вход не выполнен';
  var n=$('sgNote');
  if(n){
    if(!canWrite){n.className='sgNote bad';n.innerHTML='<b>Сервер запретил изменение.</b> Rules → нажата <b>Publish</b>; в строке .write стоит именно эта почта; вход выполнен этой почтой. Затем «Проверить права».';}
    else if(note){n.className='sgNote';n.innerHTML=esc(note);}
    else{n.className='sgNote ok';n.innerHTML='Правки уходят в облако автоматически. Открытый месяц и оформление личные — они не вызывают обновлений у коллег.';}
  }
  var l=$('sgLast');if(l)l.textContent=lastBy?('Последняя правка: '+lastBy+' · '+new Date(lastAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'Правок пока не было';
  var bs=backups(),bb=$('sgBack'),bi=$('sgBackInfo');
  if(bb)bb.style.display=bs.length?'':'none';
  if(bi){bi.style.display=bs.length?'':'none';if(bs.length)bi.innerHTML='Доступна копия от <b>'+new Date(bs[0].at).toLocaleString('ru-RU')+'</b> · записей: '+Object.keys(bs[0].keys).length;}
  [['sgAuto','auto'],['sgShare','share'],['sgNotify','notify']].forEach(function(x){var e=$(x[0]);if(e)e.className='sgTg'+(cfg[x[1]]?' on':'');});
  [['sgPoll','poll','sgVpoll'],['sgSettle','settle','sgVsettle'],['sgCool','cool','sgVcool']].forEach(function(x){
    var e=$(x[0]);if(e)e.value=cfg[x[1]];var v=$(x[2]);if(v)v.textContent=cfg[x[1]];});
  var th=$('sgTheme');if(th)th.value=cfg.theme;
  paintLog();
}
function paintLog(){var e=$('sgLog');if(!e)return;
  e.innerHTML=LOG.length?LOG.map(function(x){return '<div><b>'+new Date(x.ts).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</b> · '+esc(x.t)+'</div>';}).join(''):'<div>Событий пока нет</div>';}
function showApply(){var a=$('sgApply');if(a)a.classList.add('on');}
function setStat(kind,text){
  var map={ok:['ok','В сети · синхронно'],save:['save','Отправка…'],wait:['save','Подключение…'],
    off:['','Нет сети · локально'],bad:['bad','Ошибка'],ro:['bad','Только чтение'],pz:['save','Пауза'],empty:['save','Облако пусто']};
  var m=map[kind]||['','…'];
  var d=$('sgDot');if(d)d.className='dot '+m[0];
  var s=$('sgStat');if(s)s.textContent=text||m[1];
}
function ini(n){return (n||'?').split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||'').length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$('sgPres');if(!b)return;var cut=now()-50000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgAv" style="background:hsl('+hue(p.name)+',62%,62%)" title="'+esc(p.name)+'">'+esc(ini(p.name))+'</span>';}).join('')+'<span>в сети: '+l.length+'</span>':'<span>никого в сети</span>';}

/* ---------- данные ---------- */
function apply(doc,force){
  if(!doc||!doc.keys)return;
  var local=readLocal(),h=semantic(doc.keys);
  if(!force&&h===semantic(local)){meta.rev=doc.rev||meta.rev;baseline=h;saveMeta();return;}
  stash();
  writeLocal(merge(local,doc.keys));
  meta.rev=doc.rev||meta.rev;meta.ts=doc.updatedAt||now();saveMeta();
  baseline=semantic(readLocal());lastBy=doc.by||'коллега';lastAt=meta.ts;
  armSettle(cfg.settle);log('применена правка: '+lastBy);paint();
  if(!softReload(force)){toast('Обновление готово. Нажмите «Применить обновление», когда закончите правку.');showApply();}
}
function queueApply(doc){
  if(paused||!cfg.auto||!idle()){pending=doc;showApply();paint();if(cfg.notify&&cfg.auto&&!paused)toast('Правка коллеги ждёт: завершите ввод и нажмите «Применить обновление».');return;}
  apply(doc,false);
}
function restore(remoteKeys,label){
  var local=readLocal(),merged=merge(local,payload(remoteKeys));
  stash();writeLocal(merged);
  baseline=semantic(readLocal());meta.ts=now();saveMeta();
  log(label);toast('Восстановлено: '+label);
  push(true);armSettle(cfg.settle);
  setTimeout(function(){softReload(true);},900);
}
function onLocalWrite(){
  if(!ready||paused||applying||IS_HUB)return;
  if(now()<settleUntil)return;
  var h=semantic(readLocal());
  if(h===baseline)return;
  baseline=h;meta.ts=now();saveMeta();
  if(!canWrite){setStat('ro');return;}
  setStat('save');clearTimeout(pushT);pushT=setTimeout(function(){push(false);},1300);
}
Storage.prototype.setItem=function(k,v){
  rawSet.call(this,k,v);
  try{
    if(IS_HUB||this!==localStorage||excluded(k))return;
    var ks=keys();
    if(ks.indexOf(k)<0){if(typeof v==='string'&&v.length>80&&(v.charAt(0)==='{'||v.charAt(0)==='['))learned.push(k);else return;}
    onLocalWrite();
  }catch(e){}
};
Storage.prototype.removeItem=function(k){
  rawDel.call(this,k);
  try{if(!IS_HUB&&this===localStorage&&!excluded(k)&&keys().indexOf(k)>=0)onLocalWrite();}catch(e){}
};
window.addEventListener('storage',function(e){
  if(IS_HUB||applying||paused||!e.key||keys().indexOf(e.key)<0)return;
  var h=semantic(readLocal());
  if(h===baseline)return;
  baseline=h;log('изменение из другой вкладки');
  if(cfg.auto&&idle()&&canReload())softReload(false);else showApply();
});
function push(force){
  if(IS_HUB||!ref){setStat('bad','Нет подключения к облаку');return;}
  if(paused&&!force){setStat('pz');return;}
  if(!canWrite){setStat('ro');if(force)toast('Нет прав на изменение');return;}
  var raw=readLocal();
  if(!Object.keys(raw).length){setStat('ok');if(force)toast('Локальных данных нет');return;}
  var pay=payload(raw),h=semantic(raw),ts=meta.ts||now();
  setStat('save');
  clearTimeout(watchT);watchT=setTimeout(function(){setStat('bad','Сервер не ответил за 12 секунд');toast('Отправка не завершилась: проверьте сеть');},12000);
  ref.once('value').then(function(snap){
    var doc=snap.val();
    if(doc&&doc.keys){
      var cloud=decBundle(doc.keys);
      if(semantic(cloud)===h){
        clearTimeout(watchT);meta.rev=doc.rev||meta.rev;baseline=h;saveMeta();setStat('ok');paint();
        if(force)toast('В облаке уже эта версия');return;
      }
      if(!force&&(doc.updatedAt||0)>meta.ts&&doc.device!==device){
        clearTimeout(watchT);
        apply({keys:cloud,rev:doc.rev,updatedAt:doc.updatedAt,by:doc.by,device:doc.device},false);
        toast('В облаке данные новее — загружена версия коллеги');return;
      }
    }
    var rev=Math.max((doc&&doc.rev)||0,meta.rev||0)+1;
    return ref.set({keys:encBundle(pay),rev:rev,updatedAt:ts,by:me?me.email:'?',device:device}).then(function(){
      clearTimeout(watchT);
      meta.rev=rev;meta.ts=ts;baseline=h;saveMeta();ssSet(RK,String(rev));
      lastBy=(me?me.email:'вы')+' (вы)';lastAt=ts;note='';
      setStat('ok');paint();log('отправлено, версия '+rev);
      if(force)toast('Отправлено в облако: '+DOCKEY);
    });
  }).catch(function(err){
    clearTimeout(watchT);
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;document.body.classList.add('sg-ro');setStat('ro');toast('Сервер запретил запись: адрес не в списке редакторов');}
    else{note='Ошибка обмена: '+m;setStat('bad');toast('Ошибка отправки: '+m);}
    log('ошибка: '+m);paint();
  });
}
function handleDoc(doc,manual){
  if(IS_HUB)return;
  if(!doc||!doc.keys){
    if(canWrite&&Object.keys(readLocal()).length&&meta.rev>0)push(false);
    else{note='В облаке нет данных этого раздела. На компьютере с полными данными нажмите «Отправить сейчас».';setStat('empty');paint();if(manual)toast('В облаке пока пусто');}
    return;
  }
  var keysDec=decBundle(doc.keys);
  if(doc.device===device){meta.rev=doc.rev||meta.rev;baseline=semantic(readLocal());saveMeta();setStat(canWrite?'ok':'ro');paint();return;}
  if((doc.rev||0)<=(meta.rev||0)&&!manual){setStat(canWrite?'ok':'ro');return;}
  var h=semantic(keysDec);
  if(h===semantic(readLocal())){meta.rev=doc.rev||meta.rev;baseline=h;saveMeta();setStat(canWrite?'ok':'ro');paint();if(manual)toast('У вас уже последняя версия');return;}
  if(manual){apply({keys:keysDec,rev:doc.rev,updatedAt:doc.updatedAt,by:doc.by,device:doc.device},true);return;}
  if(ssGet(RK)===String(doc.rev)){meta.rev=doc.rev;saveMeta();return;}
  if((doc.updatedAt||0)>=meta.ts)queueApply({keys:keysDec,rev:doc.rev,updatedAt:doc.updatedAt,by:doc.by,device:doc.device});
  else push(false);
}
function pull(manual){
  if(IS_HUB||!ref){if(manual)toast('Облако не подключено');return;}
  if(manual)setStat('save');
  ref.once('value').then(function(s){handleDoc(s.val(),manual);}).catch(function(e){setStat('bad');if(manual)toast('Ошибка чтения: '+((e&&e.message)||''));});
}
function restartPoll(){clearInterval(pullT);pullT=setInterval(function(){if(ready&&!paused&&!pending&&!applying)pull(false);},Math.max(5,cfg.poll)*1000);}
function check(manual){
  if(!db||!me){if(manual)toast('База не инициализирована');return Promise.resolve();}
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  return p.set(now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){canWrite=true;document.body.classList.remove('sg-ro');setStat('ok');paint();log('права подтверждены');if(manual)toast('Права подтверждены: режим редактора');})
  .catch(function(err){
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;document.body.classList.add('sg-ro');setStat('ro');log('отказ прав');}
    paint();if(manual)toast(m);
  });
}
function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('Не загрузился '+src));};document.head.appendChild(s);});}
function fb(){
  if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b='https://www.gstatic.com/firebasejs/10.12.2/';
  return load(b+'firebase-app-compat.js').then(function(){return load(b+'firebase-auth-compat.js');}).then(function(){return load(b+'firebase-database-compat.js');});
}
function detach(){
  clearInterval(beat);clearInterval(pullT);clearTimeout(pushT);clearTimeout(watchT);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=presRef=presList=infoRef=null;ready=false;
}
function attach(){
  if(!db||!me||IS_HUB)return;
  detach();
  var root=db.ref('rooms/'+ROOM);
  presList=root.child('presence');presRef=presList.child(device);
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});
  beat=setInterval(function(){if(presRef)presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});},22000);
  presList.on('value',function(s){pres(s.val());},function(){});
  ref=root.child(DOCKEY);
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){if(paused)setStat('pz');else setStat(s.val()?(canWrite?'ok':'ro'):'off');});
  ref.once('value').then(function(s){
    var doc=s.val(),local=readLocal();
    ready=true;
    if(doc&&doc.keys&&semantic(decBundle(doc.keys))!==semantic(local)){
      handleDoc(doc,false);
    }else{
      if(doc){meta.rev=doc.rev||meta.rev;lastBy=doc.by||'';lastAt=doc.updatedAt||0;note='';}
      else note='В облаке нет данных этого раздела. На компьютере с полными данными нажмите «Отправить сейчас».';
      baseline=semantic(readLocal());saveMeta();armSettle(cfg.settle);setStat(canWrite?'ok':'ro');paint();
    }
    ref.on('value',function(x){if(ready&&!applying)handleDoc(x.val(),false);},function(err){note='Нет доступа к данным: '+((err&&err.message)||'отказ');setStat('bad');paint();});
    restartPoll();
  }).catch(function(e){ready=true;baseline=semantic(readLocal());note='Не удалось прочитать облако: '+((e&&e.message)||'');setStat('bad');paint();});
}
function start(){
  paused=!!cfg.pause;
  loadMeta();buildDock();gate('wait');paint();
  baseline=semantic(readLocal());
  armSettle(Math.max(cfg.settle,4000));
  if(ssGet('sg13-reload')||ssGet('sg12-reload')){
    ssDel('sg13-reload');ssDel('sg12-reload');
    var y=parseInt(ssGet('sg13-scroll')||ssGet('sg12-scroll')||'0',10);
    ssDel('sg13-scroll');ssDel('sg12-scroll');
    setTimeout(function(){window.scrollTo(0,y);},140);
  }
  fb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    var to=setTimeout(function(){if(!me)gate('form','Доступ не подтверждён за 10 секунд. Проверьте сеть или работайте без синхронизации.');},10000);
    firebase.auth().onAuthStateChanged(function(u){
      clearTimeout(to);
      if(!u){me=null;ready=false;detach();document.body.classList.remove('sg-ro');gate('form');paint();return;}
      me=u;canWrite=true;note='';document.body.classList.remove('sg-ro');
      ungate();buildDock();paint();setStat('wait');
      attach();check(false);
      document.dispatchEvent(new CustomEvent('sg:ready',{detail:{email:me.email,canWrite:canWrite}}));
    },function(err){clearTimeout(to);gate('form',err.message||'Ошибка доступа');});
  }).catch(function(e){gate('form',e.message||String(e));});
  window.addEventListener('beforeunload',function(){
    if(!IS_HUB&&ready&&!paused&&canWrite&&now()>settleUntil){var h=semantic(readLocal());if(h!==baseline){baseline=h;meta.ts=now();saveMeta();push(false);}}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},
  open:function(){open=true;paint();},pull:function(){pull(true);},push:function(){meta.ts=now();saveMeta();push(true);},
  pause:function(v){cfg.pause=!!v;paused=cfg.pause;cfgSave();paint();}};
})();
