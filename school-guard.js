/* ============================================================
   school-guard.js · версия 14
   Замок раздела /school/ + построчная синхронизация без потери правок.
   Подключение в <head>: <script src="school-guard.js?v=14"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SG14__)return; window.__SG14__=true;

var VERSION=14;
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
var VOLATILE={
  'schoolPlanDashboard.v4':['activeMonth','activity','flags','settings'],
  'audit-markov-v9':['ui','view','sel','drawer','hint','busy','saved'],
  's630sT':['mem'],
  'diagcal-dashboard-v4':['pub'],
  'school-events-v4':['pub']
};
var EXCLUDE=[/^sg\d+-/,/school-sync/,/^school-hub-/,'s630brT'];

var rawSet=Storage.prototype.setItem,rawGet=Storage.prototype.getItem;
function lsSet(k,v){try{rawSet.call(localStorage,k,v);}catch(e){}}
function lsGet(k){try{return rawGet.call(localStorage,k);}catch(e){return null;}}
function ssSet(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
function ssGet(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
function ssDel(k){try{sessionStorage.removeItem(k);}catch(e){}}

var device=ssGet('sg14-dev');
if(!device){device='d'+Math.random().toString(36).slice(2,9);ssSet('sg14-dev',device);}
var MK='sg14-meta-'+DOCKEY, BK='sg14-base-'+DOCKEY, RK='sg14-reload-'+DOCKEY;

var me=null,db=null,ref=null,histRef=null,presRef=null,presList=null,infoRef=null;
var connected=false,canWrite=true,paused=false,busy=false,applying=false,open=false;
var meta={rev:0,ts:0},base=null,pending=false,timer=null,idleT=null,pullT=null,beat=null,toastT=null;
var lastBy='',lastAt=0,note='',merged=0,learned=[],LOG=[];

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function now(){return Date.now();}
function clone(o){return o===undefined?undefined:JSON.parse(JSON.stringify(o));}
function stable(o){
  if(o===null||typeof o!=='object')return JSON.stringify(o===undefined?null:o);
  if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
  return '{'+Object.keys(o).sort().map(function(k){return JSON.stringify(k)+':'+stable(o[k]);}).join(',')+'}';
}
function eq(a,b){return stable(a)===stable(b);}
function isObj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
function recArr(a){return Array.isArray(a)&&a.length>0&&a.every(function(x){return isObj(x)&&x.id!=null;});}
function stampOf(x,fall){if(isObj(x)){if(typeof x.updated==='number')return x.updated;if(typeof x.created==='number')return x.created;}return fall;}
function getP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length;i++){if(!isObj(t))return undefined;t=t[a[i]];}return t;}
function setP(o,p,v){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t[a[i]]))t[a[i]]={};t=t[a[i]];}t[a[a.length-1]]=v;}
function delP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t))return;t=t[a[i]];}if(isObj(t))delete t[a[a.length-1]];}
function excluded(k){for(var i=0;i<EXCLUDE.length;i++){var x=EXCLUDE[i];if(typeof x==='string'?k===x:x.test(k))return true;}return false;}
function keys(){var b=(BUNDLES[DOCKEY]||[]).slice();learned.forEach(function(k){if(b.indexOf(k)<0)b.push(k);});return b;}
function readLocal(){var o={};keys().forEach(function(k){var v=lsGet(k);if(v!=null)o[k]=v;});return o;}
function parse(s){try{return JSON.parse(s);}catch(e){return null;}}
function payload(map){var o={};Object.keys(map||{}).forEach(function(k){
  var j=parse(map[k]);if(j===null){o[k]=map[k];return;}
  (VOLATILE[k]||[]).forEach(function(p){delP(j,p);});o[k]=j;});return o;}
function attach(stripped,localRaw){
  var out={};
  Object.keys(stripped).forEach(function(k){
    var v=stripped[k];
    if(typeof v==='string'){out[k]=v;return;}
    var j=clone(v),lp=parse(localRaw[k]||'null');
    if(lp)(VOLATILE[k]||[]).forEach(function(p){var x=getP(lp,p);if(x!==undefined)setP(j,p,clone(x));});
    out[k]=JSON.stringify(j);
  });
  Object.keys(localRaw).forEach(function(k){if(out[k]===undefined)out[k]=localRaw[k];});
  return out;
}
function encKey(k){return String(k).replace(/[.#$\/\[\]]/g,function(c){return '~'+c.charCodeAt(0).toString(16)+'~';});}
function decKey(k){return String(k).replace(/~([0-9a-f]{1,2})~/g,function(_,h){return String.fromCharCode(parseInt(h,16));});}
function encBundle(b){var o={};Object.keys(b||{}).forEach(function(k){o[encKey(k)]=b[k];});return o;}
function decBundle(b){var o={};Object.keys(b||{}).forEach(function(k){o[decKey(k)]=b[k];});return o;}
function loadBase(){try{var b=parse(lsGet(BK));return b&&typeof b==='object'?b:null;}catch(e){return null;}}
function saveBase(b){lsSet(BK,JSON.stringify(b));}
function loadMeta(){try{var m=parse(lsGet(MK));if(m){meta.rev=m.rev||0;meta.ts=m.ts||0;}}catch(e){}}
function saveMeta(){lsSet(MK,JSON.stringify(meta));}
function log(t){LOG.unshift({t:t,ts:now()});if(LOG.length>14)LOG.pop();paintLog();}
function toast(m){if(!cfgNotify)return;var t=$('sgToast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},6000);}
var cfgNotify=true;

/* ---------- построчное объединение ---------- */
function merge3(l,r,b,tl,tr){
  if(eq(l,r))return clone(l);
  if(b!==undefined&&eq(l,b))return clone(r);
  if(b!==undefined&&eq(r,b))return clone(l);
  if(recArr(l)||recArr(r)||recArr(b)){
    var L={},R={},B={},out=[],seen={};
    (Array.isArray(l)?l:[]).forEach(function(x){if(isObj(x)&&x.id!=null)L[String(x.id)]=x;});
    (Array.isArray(r)?r:[]).forEach(function(x){if(isObj(x)&&x.id!=null)R[String(x.id)]=x;});
    (Array.isArray(b)?b:[]).forEach(function(x){if(isObj(x)&&x.id!=null)B[String(x.id)]=x;});
    var order=[];
    (Array.isArray(r)?r:[]).forEach(function(x){if(isObj(x)&&x.id!=null)order.push(String(x.id));});
    (Array.isArray(l)?l:[]).forEach(function(x){if(isObj(x)&&x.id!=null&&order.indexOf(String(x.id))<0)order.push(String(x.id));});
    Object.keys(B).forEach(function(id){if(order.indexOf(id)<0)order.push(id);});
    order.forEach(function(id){
      if(seen[id])return;seen[id]=1;
      var a=L[id],c=R[id],bb=B[id];
      if(a&&c){
        if(eq(a,c)){out.push(clone(a));return;}
        if(bb&&eq(a,bb)){out.push(clone(c));return;}
        if(bb&&eq(c,bb)){out.push(clone(a));return;}
        merged++;
        out.push(clone(stampOf(a,tl)>=stampOf(c,tr)?a:c));return;
      }
      if(a&&!c){
        if(bb&&eq(a,bb))return;
        if(bb===undefined){out.push(clone(a));return;}
        merged++;out.push(clone(a));return;
      }
      if(!a&&c){
        if(bb&&eq(c,bb))return;
        if(bb===undefined){out.push(clone(c));return;}
        merged++;out.push(clone(c));return;
      }
    });
    return out;
  }
  if(isObj(l)&&isObj(r)){
    var o={},ks={};
    Object.keys(l).forEach(function(k){ks[k]=1;});
    Object.keys(r).forEach(function(k){ks[k]=1;});
    if(isObj(b))Object.keys(b).forEach(function(k){ks[k]=1;});
    Object.keys(ks).forEach(function(k){
      var a=l[k],c=r[k],bb=isObj(b)?b[k]:undefined;
      if(a===undefined&&c===undefined)return;
      if(a===undefined){if(bb!==undefined&&eq(c,bb))return;o[k]=clone(c);return;}
      if(c===undefined){if(bb!==undefined&&eq(a,bb))return;o[k]=clone(a);return;}
      o[k]=merge3(a,c,bb,tl,tr);
    });
    return o;
  }
  merged++;
  return clone(tl>=tr?l:r);
}
function mergePayload(L,R,B,tl,tr){
  var out={},ks={};
  Object.keys(L||{}).forEach(function(k){ks[k]=1;});
  Object.keys(R||{}).forEach(function(k){ks[k]=1;});
  Object.keys(ks).forEach(function(k){
    var a=(L||{})[k],c=(R||{})[k],bb=(B||{})[k];
    if(a===undefined){out[k]=clone(c);return;}
    if(c===undefined){out[k]=clone(a);return;}
    if(typeof a==='string'||typeof c==='string'){out[k]=tl>=tr?a:c;return;}
    out[k]=merge3(a,c,bb,tl,tr);
  });
  return out;
}

/* ---------- стили ---------- */
var st=document.createElement('style');
st.textContent=
"html.sg-lock body{overflow:hidden}"+
"html.sg-lock body>*:not(#sgGate):not(#sgDock):not(#sgToast){filter:blur(10px) saturate(.45);pointer-events:none;user-select:none}"+
"#sgGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:var(--sg-f);"+
 "background:radial-gradient(760px 520px at 14% -12%,color-mix(in srgb,var(--sg-a1) 26%,transparent),transparent 62%),radial-gradient(680px 480px at 104% 108%,color-mix(in srgb,var(--sg-a4) 22%,transparent),transparent 62%),color-mix(in srgb,var(--sg-dom2) 93%,transparent)}"+
"#sgGate,#sgDock,#sgToast{--sg-f:'Segoe UI',system-ui,Arial,sans-serif;--sg-m:ui-monospace,Menlo,Consolas,monospace;--sg-g:Georgia,serif;"+
 "--sg-dom:#0B3A3F;--sg-dom2:#072226;--sg-sf:#0F2E33;--sg-sf2:#143C42;--sg-ln:#1E5A61;--sg-tx:#EAF7F5;--sg-t2:#9FC7C4;--sg-t3:#6E9A98;--sg-a1:#2ED3B7;--sg-a2:#F2A93B;--sg-a3:#4C9FFF;--sg-a4:#FF5C8A;--sg-ok:#35D07F;--sg-bad:#FF5C5C}"+
"#sgCard{width:min(430px,100%);background:linear-gradient(160deg,var(--sg-sf),var(--sg-dom));border:1px solid var(--sg-ln);border-radius:20px;padding:26px;color:var(--sg-tx);box-shadow:0 34px 90px rgba(0,0,0,.55);animation:sgIn .3s cubic-bezier(.2,.85,.25,1)}"+
"@keyframes sgIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}"+
"#sgCard .mk{display:flex;align-items:center;gap:11px;margin-bottom:14px}"+
"#sgCard .mk i{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font:700 15px var(--sg-m);color:var(--sg-dom2);background:linear-gradient(140deg,var(--sg-a1),var(--sg-a3));font-style:normal}"+
"#sgCard h1{margin:0;font:600 20px/1.2 var(--sg-g)}"+
"#sgCard .sub{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--sg-t3);margin-top:3px}"+
"#sgCard p.lead{margin:0 0 14px;font-size:13px;color:var(--sg-t2);line-height:1.55}"+
"#sgCard label{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--sg-t3);margin:12px 0 5px}"+
"#sgCard input{width:100%;font:14px var(--sg-f);padding:11px 13px;border-radius:11px;border:1px solid var(--sg-ln);background:var(--sg-dom2);color:var(--sg-tx);outline:none}"+
"#sgCard input:focus{border-color:var(--sg-a1);box-shadow:0 0 0 3px color-mix(in srgb,var(--sg-a1) 24%,transparent)}"+
"#sgGo{width:100%;margin-top:16px;font:700 14.5px var(--sg-f);padding:12px;border:none;border-radius:12px;cursor:pointer;color:var(--sg-dom2);background:linear-gradient(120deg,var(--sg-a1),var(--sg-a3))}"+
"#sgGo:disabled{opacity:.6}"+
"#sgOff{width:100%;margin-top:9px;font:600 12.5px var(--sg-f);padding:10px;border-radius:11px;border:1px solid var(--sg-ln);background:transparent;color:var(--sg-t2);cursor:pointer}"+
"#sgErr{display:none;margin-top:12px;background:color-mix(in srgb,var(--sg-bad) 16%,transparent);border:1px solid color-mix(in srgb,var(--sg-bad) 55%,transparent);color:#FFD9D9;border-radius:11px;padding:9px 12px;font-size:12.5px}"+
"#sgErr.on{display:block}"+
"#sgSpin{display:flex;align-items:center;gap:12px;font-size:13.5px;color:var(--sg-t2)}"+
"#sgSpin b{width:26px;height:26px;border-radius:50%;border:3px solid var(--sg-ln);border-top-color:var(--sg-a1);animation:sgSp .8s linear infinite}"+
"@keyframes sgSp{to{transform:rotate(360deg)}}"+
"#sgCard .note{margin-top:15px;padding-top:11px;border-top:1px dashed var(--sg-ln);font-size:11px;color:var(--sg-t3);line-height:1.55}"+
"#sgDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:8px;align-items:flex-start;font-family:var(--sg-f);max-width:min(94vw,430px)}"+
"#sgRow{display:flex;gap:7px;align-items:center;flex-wrap:wrap}"+
"#sgHome{display:inline-flex;align-items:center;gap:7px;background:var(--sg-sf);border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:999px;padding:8px 14px;font:600 12.5px var(--sg-f);text-decoration:none;box-shadow:0 10px 26px rgba(0,0,0,.3)}"+
"#sgHome:hover{border-color:var(--sg-a1);color:var(--sg-a1)}"+
"#sgHome svg{width:15px;height:15px}"+
"#sgChip{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(120deg,var(--sg-dom),var(--sg-sf2));border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:999px;padding:8px 13px;font:600 12.5px var(--sg-f);cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.32)}"+
"#sgChip:hover{border-color:var(--sg-a1)}"+
"#sgChip .dot{width:8px;height:8px;border-radius:50%;background:var(--sg-t3);flex:none}"+
"#sgChip .dot.ok{background:var(--sg-ok);box-shadow:0 0 0 3px color-mix(in srgb,var(--sg-ok) 22%,transparent)}"+
"#sgChip .dot.save{background:var(--sg-a2)}#sgChip .dot.bad{background:var(--sg-bad)}"+
"#sgChip b{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
"#sgChip .r{font:700 10px var(--sg-m);padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--sg-a1) 22%,transparent);color:var(--sg-a1)}"+
"#sgChip .r.ro{background:color-mix(in srgb,var(--sg-bad) 22%,transparent);color:#FFB3B3}"+
"#sgChip .v{font:10px var(--sg-m);opacity:.6}"+
".sgQ{width:34px;height:34px;border-radius:999px;border:1px solid var(--sg-ln);background:var(--sg-sf);color:var(--sg-t2);cursor:pointer;display:grid;place-items:center;font-size:14px}"+
".sgQ:hover{border-color:var(--sg-a2);color:var(--sg-a2)}"+
".sgQ.on{background:var(--sg-a2);border-color:transparent;color:#2A1B00}"+
"#sgApply{display:none;align-items:center;background:var(--sg-a2);border:none;color:#2A1B00;border-radius:999px;padding:8px 14px;font:700 12.5px var(--sg-f);cursor:pointer}"+
"#sgApply.on{display:inline-flex}"+
"#sgPanel{display:none;width:min(390px,94vw);max-height:min(70vh,600px);overflow:auto;background:linear-gradient(165deg,var(--sg-sf),var(--sg-dom));border:1px solid var(--sg-ln);border-radius:18px;padding:15px 17px;color:var(--sg-tx);box-shadow:0 30px 80px rgba(0,0,0,.5);scrollbar-width:thin;scrollbar-color:var(--sg-a1) var(--sg-dom2)}"+
"#sgPanel.on{display:block;animation:sgIn .2s both}"+
"#sgPanel::-webkit-scrollbar{width:10px}#sgPanel::-webkit-scrollbar-track{background:var(--sg-dom2);border-radius:8px}"+
"#sgPanel::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--sg-a1),var(--sg-a3));border-radius:8px;border:2px solid var(--sg-dom2)}"+
"#sgPanel h2{margin:0 0 10px;font:600 16px var(--sg-g);display:flex;align-items:center;gap:9px}"+
"#sgPanel h2 button{margin-left:auto;border:1px solid var(--sg-ln);background:transparent;color:var(--sg-t3);border-radius:9px;padding:4px 10px;font:600 11.5px var(--sg-f);cursor:pointer}"+
".sgSec{border-top:1px dashed var(--sg-ln);margin-top:12px;padding-top:11px}"+
".sgSec:first-of-type{border-top:none;margin-top:0;padding-top:0}"+
".sgT{font:700 10px var(--sg-f);letter-spacing:.15em;text-transform:uppercase;color:var(--sg-t3);margin-bottom:8px}"+
".sgKV{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:12px var(--sg-m);color:var(--sg-t2)}"+
".sgPill{font:700 10.5px var(--sg-m);padding:3px 9px;border-radius:999px;background:color-mix(in srgb,var(--sg-a3) 20%,transparent);color:var(--sg-a3)}"+
".sgNote{font-size:11.5px;line-height:1.55;color:var(--sg-t2);background:color-mix(in srgb,var(--sg-a2) 12%,transparent);border:1px solid color-mix(in srgb,var(--sg-a2) 34%,transparent);border-radius:10px;padding:8px 10px;margin-top:8px}"+
".sgNote.ok{background:color-mix(in srgb,var(--sg-ok) 12%,transparent);border-color:color-mix(in srgb,var(--sg-ok) 34%,transparent);color:#CFF6E2}"+
".sgNote.bad{background:color-mix(in srgb,var(--sg-bad) 14%,transparent);border-color:color-mix(in srgb,var(--sg-bad) 40%,transparent);color:#FFD5D5}"+
".sgBtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}"+
".sgB{font:600 12px var(--sg-f);border-radius:9px;padding:7px 11px;cursor:pointer;border:1px solid var(--sg-ln);background:var(--sg-dom2);color:var(--sg-t2)}"+
".sgB:hover{border-color:var(--sg-a1);color:var(--sg-a1)}"+
".sgB.p{background:linear-gradient(120deg,var(--sg-a1),var(--sg-a3));border-color:transparent;color:#04211C;font-weight:700}"+
".sgB.d{border-color:color-mix(in srgb,var(--sg-bad) 45%,transparent);color:#FFB3B3}"+
".sgAv{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#04211C;font:700 10.5px var(--sg-m);margin-right:4px;border:2px solid var(--sg-sf)}"+
".sgLog{font:11px var(--sg-m);color:var(--sg-t3);line-height:1.7;max-height:150px;overflow:auto}"+
".sgLog b{color:var(--sg-t2)}"+
".sgVer{display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid var(--sg-ln);border-radius:9px;padding:6px 9px;margin-top:6px;font:11px var(--sg-m);color:var(--sg-t2)}"+
"#sgToast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,14px);z-index:10000;background:var(--sg-dom);border:1px solid var(--sg-ln);color:var(--sg-tx);border-radius:12px;padding:10px 15px;font:13px var(--sg-f);opacity:0;pointer-events:none;transition:.24s;max-width:min(560px,92vw)}"+
"#sgToast.on{opacity:1;transform:translate(-50%,0)}"+
"#toasts{bottom:96px !important}.ts{bottom:96px !important}"+
"body.sg-ro #drawer input,body.sg-ro #drawer select,body.sg-ro #drawer textarea,"+
"body.sg-ro #controlPanel input,body.sg-ro #controlPanel select,body.sg-ro #controlPanel textarea,body.sg-ro #controlPanel button,"+
"body.sg-ro #themePanel input,body.sg-ro #themePanel select,body.sg-ro #themePanel textarea,body.sg-ro #themePanel button,"+
"body.sg-ro #panel input,body.sg-ro #panel select,body.sg-ro #panel textarea,body.sg-ro #panel button,"+
"body.sg-ro table.plan input,body.sg-ro table.plan textarea,body.sg-ro .resp-cell,body.sg-ro .edit-only,"+
"body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro .bulk,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList,"+
"body.sg-ro [data-a='clear'],body.sg-ro [data-a='clear-j'],body.sg-ro [data-a='frm'],body.sg-ro [data-a='year-del'],body.sg-ro [data-a='demo'],"+
"body.sg-ro .rfoot,body.sg-ro .stbtn,body.sg-ro .dw-foot .btn{pointer-events:none;opacity:.45}"+
"@media(max-width:720px){#sgDock{left:10px;bottom:10px}#sgChip b{max-width:96px}#sgToast{bottom:120px}}";
document.head.appendChild(st);
document.documentElement.classList.add('sg-lock');

/* ---------- вход ---------- */
function gate(mode,msg){
  var g=$('sgGate');
  if(!g){g=document.createElement('div');g.id='sgGate';document.body.appendChild(g);}
  document.documentElement.classList.add('sg-lock');
  var head='<div class="mk"><i>26</i><div><h1>Рабочие инструменты школы</h1><div class="sub">защищённый раздел</div></div></div>';
  if(mode==='wait'){g.innerHTML='<div id="sgCard">'+head+'<div id="sgSpin"><b></b><span>Проверяем доступ…</span></div><div class="note">Раздел: '+esc(DOCKEY)+' · устройство '+esc(device)+'</div></div>';return;}
  g.innerHTML='<div id="sgCard">'+head+'<p class="lead">Вход для сотрудников. Одна учётная запись работает на всех страницах раздела и на нескольких устройствах.</p>'+
  '<label>Электронная почта</label><input id="sgEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
  '<label>Пароль</label><input id="sgPass" type="password" autocomplete="current-password">'+
  '<button id="sgGo">Войти</button><div id="sgErr"'+(msg?' class="on"':'')+'>'+(msg?esc(msg):'')+'</div>'+
  '<button id="sgOff" type="button">Работать без синхронизации</button>'+
  '<div class="note">Правки разных сотрудников объединяются построчно, а не заменяют друг друга.</div></div>';
  $('sgGo').onclick=signIn;
  $('sgOff').onclick=function(){document.documentElement.classList.remove('sg-lock');g.remove();note='Синхронизация отключена: данные только в этом браузере.';buildDock();setStat('bad','Локальный режим');};
  $('sgPass').addEventListener('keydown',function(e){if(e.key==='Enter')signIn();});
  setTimeout(function(){var e=$('sgEmail');if(e)e.focus();},60);
}
function signIn(){
  var e=$('sgEmail').value.trim(),p=$('sgPass').value;
  if(!e||!p){var x=$('sgErr');x.textContent='Введите почту и пароль.';x.classList.add('on');return;}
  var b=$('sgGo');b.disabled=true;b.textContent='Проверяем…';
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||'',x=$('sgErr');
    x.textContent=(c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-credential')?'Неверная почта или пароль.':(c==='auth/too-many-requests'?'Слишком много попыток, подождите минуту.':(err.message||'Ошибка входа'));
    x.classList.add('on');b.disabled=false;b.textContent='Войти';
  });
}
function ungate(){document.documentElement.classList.remove('sg-lock');var g=$('sgGate');if(g)g.remove();}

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
    var a=document.createElement('a');a.id='sgHome';a.href=baseUrl();
    a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/></svg>На главную';
    row.appendChild(a);
  }
  var chip=document.createElement('button');chip.id='sgChip';chip.type='button';
  chip.innerHTML='<span class="dot" id="sgDot"></span><b id="sgWho2">—</b><span class="r" id="sgRole">…</span><span class="v">v'+VERSION+'</span>';
  chip.onclick=function(){open=!open;paint();if(open)loadVers();};
  row.appendChild(chip);
  var pz=document.createElement('button');pz.className='sgQ';pz.id='sgPz';pz.type='button';pz.title='Пауза синхронизации';pz.textContent='⏸';
  pz.onclick=function(){paused=!paused;pz.classList.toggle('on',paused);pz.textContent=paused?'▶':'⏸';paint();toast(paused?'Синхронизация на паузе':'Синхронизация возобновлена');if(!paused)doSync('resume');};
  row.appendChild(pz);
  var pl=document.createElement('button');pl.className='sgQ';pl.type='button';pl.title='Объединить с облаком сейчас';pl.textContent='⟳';
  pl.onclick=function(){doSync('manual');};
  row.appendChild(pl);
  var ap=document.createElement('button');ap.id='sgApply';ap.type='button';ap.textContent='Применить обновление';
  ap.onclick=function(){forceApply();};
  row.appendChild(ap);
  var t=document.createElement('div');t.id='sgToast';document.body.appendChild(t);
  buildPanel();
}
function buildPanel(){
  var p=$('sgPanel');
  p.innerHTML='<h2>Синхронизация<button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgSec"><div class="sgKV"><span class="sgPill" id="sgStat">…</span><span id="sgRoom"></span></div>'+
  '<div class="sgKV" style="margin-top:6px" id="sgWho"></div><div id="sgNote"></div>'+
  '<div class="sgKV" style="margin-top:8px" id="sgPres"></div>'+
  '<div class="sgKV" style="margin-top:6px" id="sgLast"></div></div>'+
  '<div class="sgSec"><div class="sgT">Управление</div><div class="sgBtns">'+
  '<button class="sgB p" id="sgSync" type="button">Объединить с облаком</button>'+
  '<button class="sgB" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgB" id="sgDl" type="button">Скачать данные</button>'+
  '<button class="sgB d" id="sgOut" type="button">Выйти</button></div>'+
  '<div class="sgNote ok">Правки объединяются по отдельным записям. Одновременные добавления разных людей сохраняются, удаление не воскрешается, спор по одной строке решает время её изменения.</div></div>'+
  '<div class="sgSec"><div class="sgT">Версии в облаке</div><div id="sgVers"><span class="sgKV">загрузка…</span></div></div>'+
  '<div class="sgSec"><div class="sgT">Журнал</div><div class="sgLog" id="sgLog"></div></div>';
  $('sgHide').onclick=function(){open=false;paint();};
  $('sgSync').onclick=function(){doSync('manual');};
  $('sgCheck').onclick=function(){check(true);};
  $('sgDl').onclick=function(){
    var b=new Blob([JSON.stringify({doc:DOCKEY,at:new Date().toISOString(),keys:readLocal()},null,1)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rezerv-'+DOCKEY+'.json';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},1200);log('резерв скачан');
  };
  $('sgOut').onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){open=false;paint();}});
  document.addEventListener('click',function(e){if(open&&!e.target.closest('#sgDock')){open=false;paint();}});
}
function paint(){
  var p=$('sgPanel');if(!p)return;
  p.classList.toggle('on',open);
  $('sgRoom').textContent=ROOM+' / '+DOCKEY+' · ред. '+meta.rev;
  $('sgWho2').textContent=me?me.email:'—';
  var r=$('sgRole');r.textContent=canWrite?'редактор':'чтение';r.className='r'+(canWrite?'':' ro');
  $('sgWho').innerHTML=me?('Вы вошли как <b>'+esc(me.email)+'</b>'):'Вход не выполнен';
  var n=$('sgNote');
  if(!canWrite){n.className='sgNote bad';n.innerHTML='<b>Сервер запретил изменение.</b> Rules → Publish; в строке .write стоит именно эта почта; вход этой почтой.';}
  else if(note){n.className='sgNote';n.innerHTML=esc(note);}
  else{n.className='sgNote ok';n.innerHTML='Объединено спорных записей за сеанс: <b>'+merged+'</b>. Данные объединяются, а не заменяются.';}
  $('sgLast').textContent=lastBy?('Последняя правка: '+lastBy+' · '+new Date(lastAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'Правок пока не было';
  paintLog();
}
function paintLog(){var e=$('sgLog');if(!e)return;
  e.innerHTML=LOG.length?LOG.map(function(x){return '<div><b>'+new Date(x.ts).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</b> · '+esc(x.t)+'</div>';}).join(''):'<div>Событий пока нет</div>';}
function setStat(k,t){
  var m={ok:['ok','В сети · объединено'],save:['save','Обмен…'],wait:['save','Подключение…'],off:['','Нет сети'],bad:['bad','Ошибка'],ro:['bad','Только чтение'],pz:['save','Пауза']}[k]||['','…'];
  var d=$('sgDot');if(d)d.className='dot '+m[0];
  var s=$('sgStat');if(s)s.textContent=t||m[1];
}
function showApply(on){var a=$('sgApply');if(a)a.classList.toggle('on',!!on);}
function ini(n){return (n||'?').split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||'').length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$('sgPres');if(!b)return;var cut=now()-50000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgAv" style="background:hsl('+hue(p.name)+',62%,62%)" title="'+esc(p.name)+' · '+esc(p.device||'')+'">'+esc(ini(p.name))+'</span>';}).join('')+'<span>в сети: '+l.length+'</span>':'<span>никого в сети</span>';}
function loadVers(){
  if(!histRef)return;
  histRef.limitToLast(12).once('value').then(function(s){
    var v=s.val()||{},ks=Object.keys(v).map(Number).sort(function(a,b){return b-a;}),box=$('sgVers');
    if(!ks.length){box.innerHTML='<span class="sgKV">Версий пока нет</span>';return;}
    box.innerHTML=ks.map(function(r){var x=v[r];
      return '<div class="sgVer"><span><b>ред. '+r+'</b> · '+esc(x.by||'—')+'<br>'+new Date(x.at||0).toLocaleString('ru-RU')+'</span><button class="sgB" data-ver="'+r+'">Вернуть</button></div>';}).join('');
    box.querySelectorAll('[data-ver]').forEach(function(b){
      b.onclick=function(){var x=v[b.getAttribute('data-ver')];if(x&&x.keys)restore(decBundle(x.keys));};
    });
  }).catch(function(){});
}

/* ---------- обмен ---------- */
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function overlay(){return !!document.querySelector('#drawer.open,#dr.on,#dw.open,#mdl.on,.gsr.on,#confirmModal.open,#floatLayer.open,.drawer.open,#mw.open');}
function idle(){return !typing()&&!overlay();}
function forceApply(){
  showApply(false);pending=false;
  var a=document.activeElement;
  if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){try{a.blur();}catch(e){}}
  setTimeout(function(){doSync('force');},420);
}
function schedule(){
  if(IS_HUB||paused||!connected||busy)return;
  clearTimeout(timer);timer=setTimeout(function(){doSync('edit');},900);
}
function doSync(reason){
  if(IS_HUB||!connected||!ref||busy)return;
  if(paused&&reason!=='force'&&reason!=='manual'){return;}
  if(!canWrite&&reason==='edit')return;
  if((reason==='edit'||reason==='remote')&&!idle()){pending=true;showApply(true);setStat('wait','Правка ждёт завершения ввода');return;}
  busy=true;setStat('save');
  var localRaw=readLocal(),L=payload(localRaw),B=loadBase();
  ref.once('value').then(function(s){
    var doc=s.val(),R=doc&&doc.keys?payload(decBundle(doc.keys)):null;
    var tl=meta.ts||now(),tr=doc?(doc.updatedAt||0):0;
    var M;
    if(!R)M=L;
    else M=mergePayload(L,R,B||{},tl,tr);
    var changedLocal=!eq(M,L);
    var changedCloud=!R||!eq(M,R);
    var raw=attach(M,localRaw);
    applying=true;
    Object.keys(raw).forEach(function(k){if(lsGet(k)!==raw[k])lsSet(k,raw[k]);});
    applying=false;
    var rev=Math.max(doc?(doc.rev||0):0,meta.rev||0);
    var finish=function(newRev){
      meta.rev=newRev;meta.ts=now();saveMeta();saveBase(M);
      base=M;busy=false;pending=false;showApply(false);
      lastBy=(me?me.email:'вы');lastAt=meta.ts;note='';
      setStat(canWrite?'ok':'ro');paint();
      if(changedLocal){
        log('приняты правки, перезагрузка');
        ssSet(RK,'1');ssSet('sg14-scroll',String(window.pageYOffset||0));
        location.reload();
      }else{
        log(reason==='edit'?'отправлено, ред. '+newRev:'объединено, ред. '+newRev);
      }
    };
    if(changedCloud&&canWrite){
      var nr=rev+1,at=now();
      ref.set({keys:encBundle(raw),rev:nr,updatedAt:at,by:me?me.email:'?',device:device}).then(function(){
        if(histRef){histRef.child(String(nr)).set({keys:encBundle(raw),by:me?me.email:'?',at:at}).then(function(){
          histRef.once('value').then(function(hs){var vv=hs.val()||{},kk=Object.keys(vv).map(Number).sort(function(a,b){return a-b;});
            while(kk.length>20)histRef.child(String(kk.shift())).remove();});
        }).catch(function(){});}
        finish(nr);
      }).catch(function(err){
        busy=false;
        var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
        if(/permission/i.test(m)){canWrite=false;document.body.classList.add('sg-ro');setStat('ro');toast('Сервер запретил запись: адрес не в списке редакторов');}
        else{note='Ошибка обмена: '+m;setStat('bad');}
        log('ошибка: '+m);paint();
      });
    }else{
      finish(rev);
    }
  }).catch(function(e){
    busy=false;setStat('bad');note='Не удалось прочитать облако: '+((e&&e.message)||'');paint();
  });
}
function restore(keys){
  if(!canWrite){toast('Нет прав на изменение');return;}
  var raw=attach(payload(keys),readLocal());
  applying=true;Object.keys(raw).forEach(function(k){lsSet(k,raw[k]);});applying=false;
  var M=payload(raw);saveBase(M);base=M;
  var nr=(meta.rev||0)+1,at=now();
  ref.set({keys:encBundle(raw),rev:nr,updatedAt:at,by:me?me.email:'?',device:device}).then(function(){
    meta.rev=nr;meta.ts=at;saveMeta();
    if(histRef)histRef.child(String(nr)).set({keys:encBundle(raw),by:me?me.email:'?',at:at}).catch(function(){});
    log('возврат версии, ред. '+nr);
    ssSet(RK,'1');ssSet('sg14-scroll','0');location.reload();
  }).catch(function(e){toast('Не удалось вернуть версию');});
}
Storage.prototype.setItem=function(k,v){
  rawSet.call(this,k,v);
  try{
    if(IS_HUB||this!==localStorage||excluded(k)||applying)return;
    var ks=keys();
    if(ks.indexOf(k)<0){if(typeof v==='string'&&v.length>80&&(v.charAt(0)==='{'||v.charAt(0)==='['))learned.push(k);else return;}
    var B=loadBase();
    if(B&&eq(payload(readLocal()),B))return;
    schedule();
  }catch(e){}
};
window.addEventListener('storage',function(e){
  if(IS_HUB||applying||!e.key||keys().indexOf(e.key)<0)return;
  schedule();
});
document.addEventListener('visibilitychange',function(){
  if(document.hidden)return;
  if(pending&&idle())forceApply();else doSync('visible');
});
function check(manual){
  if(!db||!me)return Promise.resolve();
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  return p.set(now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){canWrite=true;document.body.classList.remove('sg-ro');setStat('ok');paint();log('права подтверждены');if(manual)toast('Права подтверждены: редактор');})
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
  connected=false;clearInterval(beat);clearInterval(pullT);clearInterval(idleT);clearTimeout(timer);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=histRef=presRef=presList=infoRef=null;
}
function attachCloud(){
  if(!db||!me||IS_HUB)return;
  detach();
  var root=db.ref('rooms/'+ROOM);
  presList=root.child('presence');presRef=presList.child(device);connected=true;
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});
  beat=setInterval(function(){if(presRef)presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});},22000);
  presList.on('value',function(s){pres(s.val());},function(){});
  ref=root.child(DOCKEY);histRef=root.child('history').child(DOCKEY);
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){setStat(s.val()?(paused?'pz':(canWrite?'ok':'ro')):'off');});
  ref.on('value',function(s){
    var d=s.val();if(!d)return;
    if(d.device===device&&(d.rev||0)<=(meta.rev||0))return;
    doSync('remote');
  },function(err){note='Нет доступа к данным: '+((err&&err.message)||'отказ');setStat('bad');paint();});
  pullT=setInterval(function(){if(!busy&&!paused)doSync('poll');},25000);
  idleT=setInterval(function(){if(pending&&idle())forceApply();},2500);
  doSync('init');
}
function start(){
  loadMeta();base=loadBase();buildDock();gate('wait');paint();
  if(ssGet(RK)){ssDel(RK);var y=parseInt(ssGet('sg14-scroll')||'0',10);ssDel('sg14-scroll');
    setTimeout(function(){window.scrollTo(0,y);},150);}
  fb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    var to=setTimeout(function(){if(!me)gate('form','Доступ не подтверждён за 10 секунд. Проверьте сеть или работайте без синхронизации.');},10000);
    firebase.auth().onAuthStateChanged(function(u){
      clearTimeout(to);
      if(!u){me=null;detach();document.body.classList.remove('sg-ro');
        var c=$('sgChip');if(c)c.remove();var p=$('sgPanel');if(p)p.classList.remove('on');open=false;gate('form');return;}
      me=u;canWrite=true;note='';document.body.classList.remove('sg-ro');
      ungate();buildDock();paint();setStat('wait');
      attachCloud();check(false);
      document.dispatchEvent(new CustomEvent('sg:ready',{detail:{email:me.email,canWrite:canWrite}}));
    },function(err){clearTimeout(to);gate('form',err.message||'Ошибка доступа');});
  }).catch(function(e){gate('form',e.message||String(e));});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},
  sync:function(){doSync('manual');},open:function(){open=true;paint();loadVers();}};
})();
