/* ============================================================
   school-sync.js · версия 22
   Замок раздела /school/ + явная публикация правок.
   Пишем в облако ТОЛЬКО по кнопке; приём — без эха и без циклов.
   Слияние построчное и пополевое (справочники: роль/должность, имя, цвет).
   Кнопка публикации: серая без правок, цветная со счётчиком при правках.
   Разделы без адаптера: одна перезагрузка на ревизию, без циклов при входе.
   Исправлено в v22:
   · синтаксис цепочки DOC (из-за него v21 не запускался вообще);
   · надгробия удалений с областью «бандл.путь|id»: последняя строка
     списка и записи справочников-словарей больше не воскрешаются,
     одноимённые id в соседних бандлах (аттестация) не задеваются;
   · пополевое слияние работает и в справочниках-словарях (запись по id);
   · список правок показывает русские названия разделов, не ключи бандлов;
   · возврат версии берёт номер ревизии из облака, а не из локальной памяти;
   · адаптер, зарегистрированный после входа, пересобирает док (attendance);
   · локальный режим не считает «неопубликованные правки»;
   · чистый браузер может получить общее («Получить» и автоприём);
   · первая публикация проставляет отметки времени новым строкам.
   Ключи localStorage прежние (ss16-*): снимки v16–21 подхватываются.
   Подключение в <head>: <script src="school-sync.js?v=22"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SS22__)return; window.__SS22__=true;

var VERSION=22;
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
var DOC=/attest|reestr|630/.test(PAGE)?'attestation'
  :/audit|marks/.test(PAGE)?'audit'
  :/plan/.test(PAGE)?'plan'
  :/diagnost/.test(PAGE)?'diagnostics'
  :/attend|propusk/.test(PAGE)?'attendance'
  :/teachers|pedagog|mcio/.test(PAGE)?'teachers'
  :'events';
var BUNDLES={
  events:['school-events-v4'],
  diagnostics:['diagcal-dashboard-v4'],
  plan:['schoolPlanDashboard.v4'],
  audit:['audit-markov-v9'],
  attestation:['s630sT','s630dT'],
  teachers:['mc_diag_630_v1'],
  attendance:[]
};
var PERSONAL=['pub','settings','ui','view','flags','activity','theme','prefs','personal',
  'colors','legend','palette','geo','blocks','exp','sort','filter','sel','drawer','hint',
  'busy','saved','mem','activeMonth','month'];
var VOLATILE={
  'schoolPlanDashboard.v4':['activeMonth','activity','flags','settings'],
  'audit-markov-v9':['ui','view','sel','drawer','hint','busy','saved'].concat(PERSONAL),
  's630sT':['mem'].concat(PERSONAL),
  's630dT':PERSONAL.slice(),
  'diagcal-dashboard-v4':PERSONAL.slice(),
  'school-events-v4':PERSONAL.slice()
};
var PATHNAME={plans:'Месяц',directory:'Люди',venues:'Места',breaks:'Периоды',views:'Виды',events:'События',categories:'Категории'};
var adapters={};
window.SchoolSync={
  version:VERSION,
  register:function(a){
    if(!a||!a.key)return;
    adapters[a.key]=a;
    /* адаптер мог появиться после входа (attendance) — пересобираем док */
    if(me&&!localMode&&document.body)buildDock();
  },
  adapter:function(k){return adapters[k||DOC]||null;},
  dirty:function(){return dirtyN;},
  sync:function(){publish();},
  pull:function(){pull(true);},
  open:function(){openPanel(true);}
};

var me=null,db=null,ref=null,hist=null,infoRef=null;
var connected=false,canWrite=true,localMode=false,busy=false,open=false;
var meta={rev:0,ts:0,seen:0},base=null,tomb={},lastSeen=0,pending=null,pendPull=null;
var timer=null,idleT=null,toastT=null,dirtyT=null;
var cfg={auto:true,every:30};
var dirtyN=0,prevDirty=0,suppressUnload=false,baseTitle='',blockedBase=false;
var LOG=[];
/* Ключи хранилища не меняем: совместимость снимков и ревизий с v16–21. */
var MK='ss16-meta-'+DOC,BK='ss16-base-'+DOC,TK='ss16-tomb-'+DOC,CK='ss16-cfg',RK='ss20-reload-'+DOC;

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clone(o){return o==null?o:JSON.parse(JSON.stringify(o));}
function stable(o){
  if(o===null||typeof o!=='object')return JSON.stringify(o==null?null:o);
  if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
  return '{'+Object.keys(o).sort().map(function(k){return JSON.stringify(k)+':'+stable(o[k]);}).join(',')+'}';
}
function eq(a,b){return stable(a)===stable(b);}
function isObj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
function recArr(a){return Array.isArray(a)&&a.length>0&&a.every(function(x){return isObj(x)&&x.id!=null;});}
function stamp(x){return isObj(x)?(typeof x.updated==='number'?x.updated:(typeof x.created==='number'?x.created:0)):0;}
function norm(o){
  if(Array.isArray(o))return o.map(norm);
  if(isObj(o)){var r={};Object.keys(o).forEach(function(k){if(k==='updated'||k==='created')return;r[k]=norm(o[k]);});return r;}
  return o;
}
function getP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length;i++){if(!isObj(t))return undefined;t=t[a[i]];}return t;}
function setP(o,p,v){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t[a[i]]))t[a[i]]={};t=t[a[i]];}t[a[a.length-1]]=v;}
function delP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t))return;t=t[a[i]];}if(isObj(t))delete t[a[a.length-1]];}
function enc(k){return String(k).replace(/[.#$\/\[\]]/g,function(c){return '~'+c.charCodeAt(0).toString(16)+'~';});}
function dec(k){return String(k).replace(/~([0-9a-f]{1,2})~/g,function(_,h){return String.fromCharCode(parseInt(h,16));});}
function load(k,f){try{var v=JSON.parse(localStorage.getItem(k));return v==null?f:v;}catch(e){return f;}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function now(){return Date.now();}
function saveMeta(){save(MK,meta);}
function log(t){LOG.unshift({t:t,ts:now()});if(LOG.length>14)LOG.pop();paintLog();}
function toast(m){
  var t=$('ssToast');
  if(!t){t=document.createElement('div');t.id='ssToast';document.body.appendChild(t);}
  t.textContent=m;t.classList.add('on');
  clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},5200);
}
function syncable(){return !IS_HUB&&(!!adapters[DOC]||(BUNDLES[DOC]||[]).length>0);}
function bundleKeys(){return (BUNDLES[DOC]||[]).slice();}
function readLocalMap(){
  var o={};
  if(adapters[DOC]){var k=bundleKeys()[0]||(DOC+'-state');o[k]=adapters[DOC].read();return o;}
  bundleKeys().forEach(function(k){var v=load(k,null);if(v!=null)o[k]=v;});
  return o;
}
function stripMap(map){
  var o={};
  Object.keys(map||{}).forEach(function(k){
    var j=clone(map[k]);
    (VOLATILE[k]||[]).forEach(function(p){delP(j,p);});
    o[k]=j;
  });
  return o;
}
function attachVolatile(map,localRaw){
  var o={};
  Object.keys(map||{}).forEach(function(k){
    var j=clone(map[k]),lp=localRaw[k];
    if(lp)(VOLATILE[k]||[]).forEach(function(p){var v=getP(lp,p);if(v!==undefined)setP(j,p,clone(v));});
    o[k]=j;
  });
  return o;
}
function mergeTomb(a,b){var o=clone(a||{});Object.keys(b||{}).forEach(function(k){o[k]=Math.max(o[k]||0,b[k]);});return o;}
/* Надгробия: ключ «бандл.путь|id» — удаления не воскрешаются и не задевают
   одноимённые id в других списках и бандлах. Старые плоские id (v21) читаются
   как запасной вариант только для строк массивов. */
function tombKey(scope,id){return scope+'|'+id;}
function tombAt(tm,scope,id,legacy){
  var t=(tm||{})[tombKey(scope,id)];
  if(t===undefined&&legacy)t=(tm||{})[id];
  return t;
}
function deletedMap(B,L){
  var acc={};
  Object.keys(B||{}).forEach(function(k){if((L||{})[k]!==undefined)walkDel(B[k],L[k],acc,k);});
  return acc;
}
function walkDel(b,l,acc,scope){
  if(recArr(b)&&Array.isArray(l)){
    var ids={};l.forEach(function(x){if(isObj(x)&&x.id!=null)ids[String(x.id)]=1;});
    b.forEach(function(x){var id=String(x.id);if(!ids[id])acc[tombKey(scope,id)]=now();});
    return;
  }
  if(isObj(b)&&isObj(l)){
    Object.keys(b).forEach(function(k){
      if(l[k]===undefined){acc[tombKey(scope,k)]=now();return;}
      walkDel(b[k],l[k],acc,scope+'.'+k);
    });
  }
}
function pick(x,y,sx,sy,tl,tr){
  if(sx&&sy)return sx>=sy?x:y;
  if(sx)return x;
  if(sy)return y;
  if(tl!==tr)return tl>tr?x:y;
  return y;
}
function mergeRow(a,c,bb,tm,tl,tr){
  if(eq(a,c))return clone(a);
  var sa=stamp(a),sc=stamp(c);
  if(!bb)return clone(pick(a,c,sa,sc,tl,tr));
  var o={},ks={};
  Object.keys(a).forEach(function(k){ks[k]=1;});
  Object.keys(c).forEach(function(k){ks[k]=1;});
  Object.keys(bb).forEach(function(k){ks[k]=1;});
  Object.keys(ks).forEach(function(k){
    var va=a[k],vc=c[k],vb=bb[k];
    if(va===undefined&&vc===undefined)return;
    if(va===undefined){o[k]=clone(vc);return;}
    if(vc===undefined){o[k]=clone(va);return;}
    if(eq(va,vc)){o[k]=clone(va);return;}
    if(vb!==undefined&&eq(va,vb)){o[k]=clone(vc);return;}
    if(vb!==undefined&&eq(vc,vb)){o[k]=clone(va);return;}
    o[k]=clone(pick(va,vc,sa,sc,tl,tr));
  });
  var s=Math.max(sa,sc);
  if(s)o.updated=s;
  return o;
}
function mergeRec(l,r,b,tm,tl,tr,scope){
  if(eq(l,r))return clone(l);
  if(recArr(l)||recArr(r)){
    var L={},R={},B={},out=[],seen={};
    (Array.isArray(l)?l:[]).forEach(function(x){if(isObj(x)&&x.id!=null)L[String(x.id)]=x;});
    (Array.isArray(r)?r:[]).forEach(function(x){if(isObj(x)&&x.id!=null)R[String(x.id)]=x;});
    (Array.isArray(b)?b:[]).forEach(function(x){if(isObj(x)&&x.id!=null)B[String(x.id)]=x;});
    var order=(Array.isArray(r)?r:[]).map(function(x){return String(x.id);});
    (Array.isArray(l)?l:[]).forEach(function(x){var id=String(x.id);if(order.indexOf(id)<0)order.push(id);});
    Object.keys(B).forEach(function(id){if(order.indexOf(id)<0)order.push(id);});
    order.forEach(function(id){
      if(seen[id])return;seen[id]=1;
      var a=L[id],c=R[id],bb=B[id];
      var row=a&&c?mergeRow(a,c,bb,tm,tl,tr):(a||c);
      if(!row)return;
      var rs=stamp(row);
      if(a&&!c&&!bb&&!rs)rs=now(); /* новая локальная строка не боится старых надгробий */
      var t=tombAt(tm,scope,id,true);
      if(t!==undefined&&t>=rs)return;
      out.push(clone(row));
    });
    return out;
  }
  if(isObj(l)&&isObj(r)){
    var o={},ks={};
    Object.keys(l).forEach(function(k){ks[k]=1;});
    Object.keys(r).forEach(function(k){ks[k]=1;});
    Object.keys(ks).forEach(function(k){
      if(l[k]===undefined){
        var tR=tombAt(tm,scope,k,false);
        if(tR!==undefined&&tR>=stamp(r[k]))return; /* удалено локально — не воскрешаем */
        o[k]=clone(r[k]);return;
      }
      if(r[k]===undefined){
        var tL=tombAt(tm,scope,k,false);
        var sL=stamp(l[k]);
        if(!sL&&(!isObj(b)||b[k]===undefined))sL=now(); /* новая локальная запись */
        if(tL!==undefined&&tL>=sL)return; /* удалено в облаке */
        o[k]=clone(l[k]);return;
      }
      o[k]=mergeRec(l[k],r[k],isObj(b)?b[k]:undefined,tm,tl,tr,scope+'.'+k);
    });
    return o;
  }
  /* скалярный лист: база решает, чья правка настоящая (пополево и в словарях) */
  if(b!==undefined&&eq(l,b))return clone(r);
  if(b!==undefined&&eq(r,b))return clone(l);
  return clone(pick(l,r,0,0,tl,tr));
}
function mergeMaps(L,R,B,tm,tl,tr){
  var o={},ks={};
  Object.keys(L||{}).forEach(function(k){ks[k]=1;});
  Object.keys(R||{}).forEach(function(k){ks[k]=1;});
  Object.keys(ks).forEach(function(k){
    var a=(L||{})[k],c=(R||{})[k],bb=(B||{})[k];
    if(a===undefined){o[k]=clone(c);return;}
    if(c===undefined){o[k]=clone(a);return;}
    if(isObj(a)&&isObj(c)){o[k]=mergeRec(a,c,bb,tm,tl,tr,k);return;}
    o[k]=clone(tl>=tr?a:c);
  });
  return o;
}
function stampChanged(b,l){
  b=b||{};
  if(recArr(l)){
    var bm={};
    if(recArr(b))b.forEach(function(x){bm[String(x.id)]=x;});
    l.forEach(function(x){
      var id=String(x.id),bb=bm[id];
      if(!bb){if(!stamp(x))x.updated=now();return;}
      if(!eq(x,bb))x.updated=now();
    });
    return;
  }
  if(isObj(l)&&isObj(b)){
    Object.keys(l).forEach(function(k){
      if(b[k]===undefined){
        if(isObj(l[k])&&!stamp(l[k]))l[k].updated=now();
        stampChanged(Array.isArray(l[k])?[]:{},l[k]);
        return;
      }
      stampChanged(b[k],l[k]);
    });
  }
}
function cloudMap(doc){
  var o={};
  Object.keys((doc&&doc.keys)||{}).forEach(function(k){
    var v=doc.keys[k];
    try{o[dec(k)]=typeof v==='string'?JSON.parse(v):v;}catch(e){o[dec(k)]=v;}
  });
  return o;
}
function isTyping(){
  var a=document.activeElement;
  return !!(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable));
}
function idle(){
  if(isTyping())return false;
  return !document.querySelector('.open,#floatLayer.open,#drawer.open,#confirmModal.open,#pcModal.on');
}
function baseUrl(){
  var s=document.querySelector('script[src*="school-sync.js"]');
  if(s&&s.src)return s.src.replace(/[?#].*$/,'').replace(/[^/]*$/,'');
  return location.origin+'/school/';
}

/* ---------- счётчик и список неопубликованных правок (по содержанию) ---------- */
function diffCount(l,b){
  if(eq(l,b))return 0;
  if(b===undefined||b===null){
    if(recArr(l))return l.length;
    if(isObj(l)){var s=0;Object.keys(l).forEach(function(k){s+=diffCount(l[k],undefined);});return s||1;}
    return 1;
  }
  if(recArr(l)&&recArr(b)){
    var B={},L={},n=0;
    b.forEach(function(x){B[String(x.id)]=x;});
    l.forEach(function(x){L[String(x.id)]=x;});
    Object.keys(L).forEach(function(id){
      if(!B[id])n++;
      else if(!eq(norm(L[id]),norm(B[id])))n++;
    });
    Object.keys(B).forEach(function(id){if(!L[id])n++;});
    return n;
  }
  if(isObj(l)&&isObj(b)){
    var ks={},t=0;
    Object.keys(l).forEach(function(k){ks[k]=1;});
    Object.keys(b).forEach(function(k){ks[k]=1;});
    Object.keys(ks).forEach(function(k){t+=diffCount(l[k],b[k]);});
    return t;
  }
  return 1;
}
function prettyPath(p){
  var a=String(p||'').split('.');
  var head=PATHNAME[a[0]]||a[0]||'Данные';
  if(a[0]==='plans'&&a[1])return head+' '+a[1];
  return head;
}
function diffList(L,B){
  var out=[];
  function title(x){return x&&(x.title||x.name)||String(x&&x.id||'');}
  function walk(l,b,path){
    if(eq(l,b))return;
    if(recArr(l)||recArr(b)){
      var lm={},bm={};
      (Array.isArray(l)?l:[]).forEach(function(x){if(isObj(x)&&x.id!=null)lm[String(x.id)]=x;});
      (Array.isArray(b)?b:[]).forEach(function(x){if(isObj(x)&&x.id!=null)bm[String(x.id)]=x;});
      Object.keys(lm).forEach(function(id){
        if(!bm[id])out.push({k:'add',p:path,t:title(lm[id])});
        else if(!eq(norm(lm[id]),norm(bm[id])))out.push({k:'edit',p:path,t:title(lm[id])});
      });
      Object.keys(bm).forEach(function(id){if(!lm[id])out.push({k:'del',p:path,t:title(bm[id])});});
      return;
    }
    if(isObj(l)&&isObj(b)){
      var ks={};
      Object.keys(l).forEach(function(k){ks[k]=1;});
      Object.keys(b).forEach(function(k){ks[k]=1;});
      Object.keys(ks).forEach(function(k){walk(l[k],b[k],path?path+'.'+k:k);});
      return;
    }
    out.push({k:'edit',p:path,t:''});
  }
  var ks={};
  Object.keys(L||{}).forEach(function(k){ks[k]=1;});
  Object.keys(B||{}).forEach(function(k){ks[k]=1;});
  Object.keys(ks).forEach(function(k){walk((L||{})[k],(B||{})[k],'');});
  return out;
}
function computeDirty(){
  if(!syncable()||localMode){setDirty(0);paintDiff([]);return;}
  var L=norm(stripMap(readLocalMap()));
  var B=base?norm(base):null;
  setDirty(diffCount(L,B));
  paintDiff(diffList(L,B));
}
function scheduleDirty(){clearTimeout(dirtyT);dirtyT=setTimeout(computeDirty,350);}
function paintDiff(list){
  var e=$('ssDiffList');if(!e)return;
  if(!list||!list.length){e.innerHTML='<div>Нет неопубликованных правок</div>';return;}
  var icon={add:'＋',edit:'✎',del:'−'};
  e.innerHTML=list.slice(0,10).map(function(x){
    return '<div><b>'+icon[x.k]+'</b> '+esc(prettyPath(x.p))+(x.t?' · '+esc(x.t):'')+'</div>';
  }).join('')+(list.length>10?'<div>… и ещё '+(list.length-10)+'</div>':'');
}
function setDirty(n){
  dirtyN=n;
  var pub=$('ssPub'),ps=$('ssSync'),badge=$('ssPubN'),line=$('ssDirty');
  var active=n>0&&!localMode;
  if(pub){
    pub.disabled=!active;
    pub.classList.toggle('dirty',active);
    pub.classList.toggle('clean',!active);
    pub.title=active?('Неопубликованных правок: '+n+' — нажмите, чтобы передать в общий доступ'):'Нет неопубликованных правок';
  }
  if(ps){ps.disabled=!active;ps.classList.toggle('p',active);}
  if(badge){badge.textContent=n>0?String(n):'';badge.style.display=n>0?'inline-block':'none';}
  if(line)line.innerHTML=localMode
    ?'Локальный режим: правки хранятся только в этом браузере.'
    :(n>0
      ?('Неопубликованных правок: <b>'+n+'</b>. Нажмите «Опубликовать», чтобы коллеги их увидели.')
      :'Все правки опубликованы — облако и этот браузер совпадают.');
  var signed=!!me||localMode;
  if(baseTitle)document.title=(n>0&&signed?'● ':'')+baseTitle;
  if(n>0&&prevDirty===0&&!localMode&&me)toast('Есть неопубликованные правки — нажмите «Опубликовать в общий доступ»');
  prevDirty=n;
}
function rebaseline(){
  base=clone(stripMap(readLocalMap()));
  save(BK,base);blockedBase=false;
  computeDirty();
}
var rawSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){
  rawSet.call(this,k,v);
  try{
    if(this===localStorage&&bundleKeys().indexOf(k)>=0&&!suppressUnload)scheduleDirty();
  }catch(e){}
};
window.addEventListener('beforeunload',function(e){
  if(dirtyN>0&&!suppressUnload&&(me||localMode)){e.preventDefault();e.returnValue='';return '';}
});

/* ---------- визуальный язык ---------- */
var st=document.createElement('style');
st.textContent=
"html.ss-lock body{overflow:hidden}"+
"html.ss-lock body>*:not(#ssGate):not(#ssDock):not(#ssToast){filter:blur(10px) saturate(.45);pointer-events:none;user-select:none}"+
"#ssGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;"+
 "font-family:'Segoe UI',system-ui,Arial,sans-serif;"+
 "background:radial-gradient(760px 520px at 12% -10%,rgba(46,211,183,.26),transparent 62%),"+
 "radial-gradient(680px 520px at 104% 108%,rgba(76,159,255,.22),transparent 62%),"+
 "radial-gradient(520px 380px at 82% 12%,rgba(242,169,59,.12),transparent 60%),rgba(7,34,38,.94)}"+
"#ssGate,#ssDock,#ssToast{--dom:#0B3A3F;--dom2:#072226;--sf:#0F2E33;--sf2:#143C42;--ln:#1E5A61;"+
 "--tx:#EAF7F5;--t2:#9FC7C4;--t3:#6E9A98;--a1:#2ED3B7;--a2:#F2A93B;--a3:#4C9FFF;--a4:#FF5C8A;--ok:#35D07F;--bad:#FF5C5C;"+
 "--f:'Segoe UI',system-ui,Arial,sans-serif;--m:ui-monospace,Menlo,Consolas,monospace;--g:Georgia,serif}"+
"#ssCard{width:min(430px,100%);background:linear-gradient(160deg,var(--sf),var(--dom));border:1px solid var(--ln);"+
 "border-radius:20px;padding:26px;color:var(--tx);box-shadow:0 34px 90px rgba(0,0,0,.55);animation:ssIn .3s cubic-bezier(.2,.85,.25,1)}"+
"@keyframes ssIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}"+
"#ssCard .mk{display:flex;align-items:center;gap:11px;margin-bottom:14px}"+
"#ssCard .mk i{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font:700 15px var(--m);"+
 "color:var(--dom2);background:linear-gradient(140deg,var(--a1),var(--a3));font-style:normal}"+
"#ssCard h1{margin:0;font:600 20px/1.2 var(--g)}"+
"#ssCard .sub{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--t3);margin-top:3px}"+
"#ssCard p.lead{margin:0 0 14px;font-size:13px;color:var(--t2);line-height:1.55}"+
"#ssCard label{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--t3);margin:12px 0 5px}"+
"#ssCard input{width:100%;box-sizing:border-box;font:14px var(--f);padding:11px 13px;border-radius:11px;border:1px solid var(--ln);"+
 "background:var(--dom2);color:var(--tx);outline:none}"+
"#ssCard input:focus{border-color:var(--a1);box-shadow:0 0 0 3px rgba(46,211,183,.24)}"+
"#ssGo{width:100%;margin-top:16px;font:700 14.5px var(--f);padding:12px;border:none;border-radius:12px;cursor:pointer;"+
 "color:var(--dom2);background:linear-gradient(120deg,var(--a1),var(--a3))}"+
"#ssGo:active{transform:scale(.985)}#ssGo:disabled{opacity:.6}"+
"#ssOff{width:100%;margin-top:9px;font:600 12.5px var(--f);padding:10px;border-radius:11px;border:1px solid var(--ln);"+
 "background:transparent;color:var(--t2);cursor:pointer}"+
"#ssOff:hover{border-color:var(--a2);color:var(--a2)}"+
"#ssErr{display:none;margin-top:12px;background:rgba(255,92,92,.16);border:1px solid rgba(255,92,92,.55);color:#FFD9D9;"+
 "border-radius:11px;padding:9px 12px;font-size:12.5px}#ssErr.on{display:block}"+
"#ssSpin{display:flex;align-items:center;gap:12px;font-size:13.5px;color:var(--t2)}"+
"#ssSpin b{width:26px;height:26px;border-radius:50%;border:3px solid var(--ln);border-top-color:var(--a1);animation:ssSp .8s linear infinite}"+
"@keyframes ssSp{to{transform:rotate(360deg)}}"+
"#ssCard .note{margin-top:15px;padding-top:11px;border-top:1px dashed var(--ln);font-size:11px;color:var(--t3);line-height:1.55}"+
"#ssDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:8px;align-items:flex-start;"+
 "font-family:var(--f);max-width:min(94vw,470px)}"+
"#ssRow{display:flex;gap:7px;align-items:center;flex-wrap:wrap}"+
"#ssHome{display:inline-flex;align-items:center;gap:7px;background:var(--sf);border:1px solid var(--ln);color:var(--tx);"+
 "border-radius:999px;padding:8px 14px;font:600 12.5px var(--f);text-decoration:none;box-shadow:0 10px 26px rgba(0,0,0,.3)}"+
"#ssHome:hover{border-color:var(--a1);color:var(--a1)}#ssHome svg{width:15px;height:15px}"+
"#ssChip{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(120deg,var(--dom),var(--sf2));"+
 "border:1px solid var(--ln);color:var(--tx);border-radius:999px;padding:8px 13px;font:600 12.5px var(--f);cursor:pointer;"+
 "box-shadow:0 10px 26px rgba(0,0,0,.32)}"+
"#ssChip:hover{border-color:var(--a1)}"+
"#ssChip .dot{width:8px;height:8px;border-radius:50%;background:var(--t3);flex:none}"+
"#ssChip .dot.ok{background:var(--ok);box-shadow:0 0 0 3px rgba(53,208,127,.22);animation:ssPulse 2.4s ease-in-out infinite}"+
"@keyframes ssPulse{50%{box-shadow:0 0 0 6px rgba(53,208,127,.08)}}"+
"#ssChip .dot.save{background:var(--a2)}#ssChip .dot.bad{background:var(--bad)}"+
"#ssChip b{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
"#ssChip .r{font:700 10px var(--m);padding:2px 8px;border-radius:999px;background:rgba(46,211,183,.22);color:var(--a1)}"+
"#ssChip .r.ro{background:rgba(255,92,92,.22);color:#FFB3B3}"+
"#ssChip .v{font:10px var(--m);opacity:.6}"+
"#ssDock button{font:600 12.5px var(--f);border-radius:999px;padding:8px 14px;border:1px solid var(--ln);"+
 "background:var(--sf);color:var(--t2);cursor:pointer}"+
"#ssDock button:hover{border-color:var(--a1);color:var(--a1)}"+
"#ssDock button:active{transform:scale(.97)}"+
"#ssDock button.pub{border:none;font-weight:700;display:inline-flex;align-items:center;gap:6px}"+
"#ssDock button.pub.clean{background:#374746;color:#7f9291;box-shadow:none;cursor:default;border:1px solid var(--ln)}"+
"#ssDock button.pub.clean:hover{color:#7f9291;border-color:var(--ln)}"+
"#ssDock button.pub.dirty{background:linear-gradient(120deg,var(--a2),var(--a4));color:#2A1B00;"+
 "box-shadow:0 10px 26px rgba(242,169,59,.3);animation:ssPub 1.7s ease-in-out infinite}"+
"#ssDock button.pub.dirty:hover{color:#2A1B00;filter:brightness(1.07)}"+
"@keyframes ssPub{50%{box-shadow:0 0 0 9px rgba(242,169,59,.13)}}"+
"#ssPubN{display:none;font:700 10.5px var(--m);background:rgba(42,27,0,.28);color:#2A1B00;border-radius:999px;padding:2px 8px}"+
"#ssDock button.warn{border-color:rgba(242,169,59,.5);color:var(--a2)}"+
"#ssPanel{display:none;width:min(400px,94vw);max-height:min(72vh,620px);overflow:auto;"+
 "background:linear-gradient(165deg,var(--sf),var(--dom));border:1px solid var(--ln);border-radius:18px;padding:15px 17px;"+
 "color:var(--tx);box-shadow:0 30px 80px rgba(0,0,0,.5);scrollbar-width:thin;scrollbar-color:var(--a1) var(--dom2)}"+
"#ssPanel.on{display:block;animation:ssIn .2s both}"+
"#ssPanel::-webkit-scrollbar{width:10px}"+
"#ssPanel::-webkit-scrollbar-track{background:var(--dom2);border-radius:10px}"+
"#ssPanel::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--a1),var(--a3));border-radius:10px;border:2px solid var(--dom2)}"+
"#ssPanel::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,var(--a2),var(--a4))}"+
"#ssPanel h2{margin:0 0 10px;font:600 16px var(--g);display:flex;align-items:center;gap:9px}"+
"#ssPanel h2 button{margin-left:auto;border:1px solid var(--ln);background:transparent;color:var(--t3);border-radius:9px;"+
 "padding:4px 10px;font:600 11.5px var(--f);cursor:pointer}"+
".ssSec{border-top:1px dashed var(--ln);margin-top:12px;padding-top:11px}"+
".ssSec:first-of-type{border-top:none;margin-top:0;padding-top:0}"+
".ssT{font:700 10px var(--f);letter-spacing:.15em;text-transform:uppercase;color:var(--t3);margin-bottom:8px}"+
".ssKV{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:12px var(--m);color:var(--t2)}"+
".ssPill{font:700 10.5px var(--m);padding:3px 9px;border-radius:999px;background:rgba(76,159,255,.2);color:var(--a3)}"+
".ssNote{font-size:11.5px;line-height:1.55;color:var(--t2);background:rgba(242,169,59,.12);border:1px solid rgba(242,169,59,.34);"+
 "border-radius:10px;padding:8px 10px;margin-top:8px}"+
".ssNote.ok{background:rgba(53,208,127,.12);border-color:rgba(53,208,127,.34);color:#CFF6E2}"+
".ssNote.bad{background:rgba(255,92,92,.14);border-color:rgba(255,92,92,.4);color:#FFD5D5}"+
".ssBtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}"+
".ssB{font:600 12px var(--f);border-radius:9px;padding:7px 11px;cursor:pointer;border:1px solid var(--ln);background:var(--dom2);color:var(--t2)}"+
".ssB:hover{border-color:var(--a1);color:var(--a1)}"+
".ssB:disabled{opacity:.45;cursor:default}"+
".ssB.p{background:linear-gradient(120deg,var(--a1),var(--a3));border-color:transparent;color:#04211C;font-weight:700}"+
".ssB.d{border-color:rgba(255,92,92,.45);color:#FFB3B3}"+
".ssRowCtl{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;font:12.5px var(--f);color:var(--t2)}"+
".ssSw{position:relative;width:40px;height:22px;flex:none;cursor:pointer}"+
".ssSw input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}"+
".ssSw i{position:absolute;inset:0;border-radius:999px;background:var(--dom2);border:1px solid var(--ln);transition:.2s}"+
".ssSw i:after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--t3);transition:.2s}"+
".ssSw input:checked+i{background:rgba(46,211,183,.3);border-color:var(--a1)}"+
".ssSw input:checked+i:after{left:20px;background:var(--a1)}"+
".ssSw input:focus-visible+i{box-shadow:0 0 0 3px rgba(46,211,183,.25)}"+
"#ssEvery{font:12px var(--m);background:var(--dom2);color:var(--tx);border:1px solid var(--ln);border-radius:8px;padding:5px 8px;outline:none}"+
"#ssEvery:focus{border-color:var(--a1)}"+
".ssVer{display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid var(--ln);border-radius:9px;"+
 "padding:6px 9px;margin-top:6px;font:11px var(--m);color:var(--t2)}"+
".ssLog{font:11px var(--m);color:var(--t3);line-height:1.7;max-height:150px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--a1) var(--dom2)}"+
".ssLog b{color:var(--t2)}"+
"#ssToast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,14px);z-index:100000;background:var(--dom);"+
 "border:1px solid var(--ln);color:var(--tx);border-radius:12px;padding:10px 15px;font:13px var(--f);opacity:0;pointer-events:none;"+
 "transition:.24s;max-width:min(560px,92vw);box-shadow:0 18px 50px rgba(0,0,0,.45)}"+
"#ssToast.on{opacity:1;transform:translate(-50%,0)}"+
"body.ss-ro input,body.ss-ro select,body.ss-ro textarea,body.ss-ro button{opacity:.45;pointer-events:none}"+
"body.ss-ro #ssDock button,body.ss-ro #ssDock input,body.ss-ro #ssDock select,body.ss-ro #ssGate input,body.ss-ro #ssGate button{opacity:1;pointer-events:auto}"+
"@media(max-width:720px){#ssDock{left:10px;bottom:10px}#ssChip b{max-width:96px}#ssToast{bottom:130px}}"+
"@media(prefers-reduced-motion:reduce){#ssCard,#ssPanel,#ssToast,.ssSw i,.ssSw i:after{animation:none;transition:none}"+
 "#ssChip .dot.ok,#ssDock button.pub.dirty{animation:none}#ssSpin b{animation-duration:1.6s}}";
document.head.appendChild(st);

/* ---------- замок входа ---------- */
function lock(){document.documentElement.classList.add('ss-lock');}
function unlock(){document.documentElement.classList.remove('ss-lock');}
function gate(mode,msg){
  lock();
  var g=$('ssGate');
  if(!g){g=document.createElement('div');g.id='ssGate';document.body.appendChild(g);}
  var head='<div class="mk"><i>26</i><div><h1>Рабочие инструменты школы</h1><div class="sub">защищённый раздел</div></div></div>';
  if(mode==='wait'){
    g.innerHTML='<div id="ssCard">'+head+'<div id="ssSpin"><b></b><span>Проверяем доступ…</span></div>'+
      '<div class="note">Раздел: '+esc(DOC)+' · вход по почте и паролю сотрудника</div></div>';
    return;
  }
  g.innerHTML='<div id="ssCard">'+head+
    '<p class="lead">Вход для сотрудников. Одна учётная запись работает на всех страницах раздела и на нескольких устройствах.</p>'+
    '<label>Электронная почта</label><input id="ssEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
    '<label>Пароль</label><input id="ssPass" type="password" autocomplete="current-password">'+
    '<button id="ssGo" type="button">Войти</button>'+
    '<div id="ssErr"'+(msg?' class="on"':'')+'>'+(msg?esc(msg):'')+'</div>'+
    '<button id="ssOff" type="button">Работать без синхронизации</button>'+
    '<div class="note">Правки публикуются кнопкой «Опубликовать в общий доступ». Чужие изменения приходят без перезагрузки страницы.</div></div>';
  $('ssGo').onclick=signIn;
  $('ssOff').onclick=function(){
    localMode=true;unlock();g.remove();buildDock();
    setStat('bad','Локальный режим');setDirty(0);
    log('локальный режим');toast('Синхронизация отключена: данные только в этом браузере');
  };
  $('ssPass').addEventListener('keydown',function(e){if(e.key==='Enter')signIn();});
  setTimeout(function(){var e=$('ssEmail');if(e)e.focus();},60);
}
function signIn(){
  var e=$('ssEmail').value.trim(),p=$('ssPass').value;
  if(!e||!p){var x=$('ssErr');x.textContent='Введите почту и пароль.';x.classList.add('on');return;}
  var b=$('ssGo');b.disabled=true;b.textContent='Проверяем…';
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||'',x=$('ssErr');
    x.textContent=(c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-credential')
      ?'Неверная почта или пароль.'
      :(c==='auth/too-many-requests'?'Слишком много попыток, подождите минуту.':(err.message||'Ошибка входа'));
    x.classList.add('on');b.disabled=false;b.textContent='Войти';
  });
}
function ungate(){unlock();var g=$('ssGate');if(g)g.remove();}

/* ---------- док и панель ---------- */
function buildDock(){
  var old=$('ssDock');if(old)old.remove();
  var d=document.createElement('div');d.id='ssDock';
  d.innerHTML='<div id="ssPanel"></div><div id="ssRow"></div>';
  document.body.appendChild(d);
  var row=$('ssRow');
  if(!IS_HUB){
    var a=document.createElement('a');a.id='ssHome';a.href=baseUrl();
    a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/></svg>На главную';
    row.appendChild(a);
  }
  var chip=document.createElement('button');chip.id='ssChip';chip.type='button';
  chip.innerHTML='<span class="dot" id="ssDot"></span><b id="ssWho2">—</b><span class="r" id="ssRole">…</span><span class="v">v'+VERSION+'</span>';
  chip.onclick=function(){openPanel(!open);};
  row.appendChild(chip);
  if(syncable()){
    var pub=document.createElement('button');pub.type='button';pub.className='pub clean';pub.id='ssPub';
    pub.innerHTML='Опубликовать в общий доступ<span id="ssPubN"></span>';
    pub.onclick=function(){publish();};
    row.appendChild(pub);
    var pl=document.createElement('button');pl.type='button';pl.id='ssPull';pl.textContent='Получить';
    pl.onclick=function(){pull(true);};
    row.appendChild(pl);
  }
  if(!me){
    var li=document.createElement('button');li.type='button';li.className='warn';li.textContent='Войти';
    li.onclick=function(){localMode=false;gate('form');};
    row.appendChild(li);
  }
  buildPanel();
  paint();
  computeDirty();
}
function buildPanel(){
  var p=$('ssPanel');if(!p)return;
  p.innerHTML='<h2>Синхронизация<button id="ssHide" type="button">скрыть</button></h2>'+
    '<div class="ssSec"><div class="ssKV"><span class="ssPill" id="ssStat">…</span><span id="ssRoom"></span></div>'+
    '<div class="ssKV" style="margin-top:6px" id="ssWho"></div><div id="ssNote"></div>'+
    '<div class="ssKV" style="margin-top:6px" id="ssDirty"></div>'+
    '<div class="ssKV" style="margin-top:6px" id="ssLast"></div></div>'+
    (syncable()?'<div class="ssSec"><div class="ssT">Неопубликованные правки</div><div class="ssLog" id="ssDiffList"></div>'+
      '<div class="ssBtns"><button class="ssB" id="ssForcePub" type="button">Опубликовать принудительно</button>'+
      '<button class="ssB d" id="ssAccept" type="button">Принять облако как есть</button></div>'+
      '<div class="ssNote">Принудительная публикация передаёт локальный снимок без слияния. «Принять облако» заменяет локальные данные общими (оформление и открытый месяц остаются вашими).</div></div>':'')+
    '<div class="ssSec"><div class="ssT">Управление</div><div class="ssBtns">'+
    (syncable()?'<button class="ssB p" id="ssSync" type="button">Опубликовать</button>'+
      '<button class="ssB" id="ssGet" type="button">Получить</button>':'')+
    '<button class="ssB" id="ssCheck" type="button">Проверить права</button>'+
    (syncable()?'<button class="ssB" id="ssDl" type="button">Резерв моих данных</button>'+
      '<button class="ssB" id="ssDlCloud" type="button">Скачать общий снимок</button>':'')+
    '<button class="ssB d" id="ssOut" type="button">Выйти</button></div>'+
    '<div class="ssRowCtl"><span>Автоприём чужих правок</span><label class="ssSw"><input type="checkbox" id="ssAuto"><i></i></label></div>'+
    '<div class="ssRowCtl"><span>Интервал автоприёма</span><select id="ssEvery">'+
    '<option value="15">15 сек</option><option value="30">30 сек</option><option value="60">60 сек</option><option value="120">2 мин</option></select></div>'+
    '<div class="ssNote ok">Запись в облако — только по кнопке «Опубликовать». Мероприятия сливаются построчно, справочники людей и мест — пополево: роль, имя и цвет, изменённые на разных ПК, сохраняются оба. Удаления не воскрешаются.</div></div>'+
    (syncable()?'<div class="ssSec"><div class="ssT">Версии в облаке</div><div id="ssVers"><span class="ssKV">загрузка…</span></div></div>':'')+
    '<div class="ssSec"><div class="ssT">Журнал</div><div class="ssLog" id="ssLog"></div></div>';
  $('ssHide').onclick=function(){openPanel(false);};
  if($('ssSync'))$('ssSync').onclick=function(){publish();};
  if($('ssGet'))$('ssGet').onclick=function(){pull(true);};
  if($('ssForcePub'))$('ssForcePub').onclick=function(){doPublish(true);};
  if($('ssAccept'))$('ssAccept').onclick=acceptCloud;
  $('ssCheck').onclick=function(){check(true);};
  if($('ssDl'))$('ssDl').onclick=function(){
    var b=new Blob([JSON.stringify({doc:DOC,at:new Date().toISOString(),keys:readLocalMap(),tomb:tomb},null,1)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rezerv-'+DOC+'.json';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},1200);log('резерв скачан');
  };
  if($('ssDlCloud'))$('ssDlCloud').onclick=function(){
    if(!ref)return toast('Нет подключения к облаку');
    ref.once('value').then(function(s){
      var b=new Blob([JSON.stringify({doc:DOC,at:new Date().toISOString(),cloud:s.val()},null,1)],{type:'application/json'});
      var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='obshchiy-'+DOC+'.json';a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);},1200);log('общий снимок скачан');
    }).catch(function(){toast('Не удалось скачать общий снимок');});
  };
  $('ssOut').onclick=function(){firebase.auth().signOut();};
  var au=$('ssAuto');au.checked=!!cfg.auto;
  au.onchange=function(){cfg.auto=au.checked;save(CK,cfg);restartAuto();toast(cfg.auto?'Автоприём включён':'Автоприём выключен');};
  var ev=$('ssEvery');ev.value=String(cfg.every);
  ev.onchange=function(){cfg.every=+ev.value||30;save(CK,cfg);restartAuto();toast('Интервал автоприёма: '+cfg.every+' сек');};
  paintLog();
}
function openPanel(on){
  open=!!on;
  var p=$('ssPanel');if(p)p.classList.toggle('on',open);
  if(open){paint();loadVers();cloudInfo();computeDirty();}
}
function setStat(k,t){
  var m={ok:['ok','В сети · общее принято'],save:['save','Обмен…'],wait:['save','Подключение…'],
    off:['','Нет сети'],bad:['bad','Ошибка'],ro:['bad','Только чтение'],loc:['bad','Локальный режим']}[k]||['','…'];
  var d=$('ssDot');if(d)d.className='dot '+m[0];
  var s=$('ssStat');if(s)s.textContent=t||m[1];
}
function paint(){
  var p=$('ssPanel');if(!p)return;
  $('ssRoom').textContent=ROOM+' / '+DOC+' · ред. '+meta.rev+' · применено '+lastSeen;
  $('ssWho2').textContent=me?me.email:(localMode?'локально':'—');
  var r=$('ssRole');r.textContent=canWrite?'редактор':'чтение';r.className='r'+(canWrite?'':' ro');
  $('ssWho').innerHTML=me?('Вы вошли как <b>'+esc(me.email)+'</b>'):(localMode?'Вход не выполнен · локальный режим':'Вход не выполнен');
  var n=$('ssNote');
  if(localMode){n.className='ssNote bad';n.innerHTML='<b>Синхронизация отключена.</b> Данные только в этом браузере. Нажмите «Войти», чтобы вернуться в общий доступ.';}
  else if(!canWrite){n.className='ssNote bad';n.innerHTML='<b>Сервер запретил изменение.</b> Rules → Publish; в строке .write должна стоять именно эта почта.';}
  else{n.className='ssNote ok';n.innerHTML='Публикация добавляет ваши правки к общим. Приём чужих правок не перезагружает страницу плана.';}
  paintLog();
}
function paintLog(){
  var e=$('ssLog');if(!e)return;
  e.innerHTML=LOG.length?LOG.map(function(x){
    return '<div><b>'+new Date(x.ts).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</b> · '+esc(x.t)+'</div>';
  }).join(''):'<div>Событий пока нет</div>';
}
function cloudInfo(){
  if(!ref)return;
  ref.once('value').then(function(s){
    var d=s.val()||{},e=$('ssLast');
    if(e)e.textContent=d.updatedAt?('Общая ред. '+(d.rev||0)+' · '+(d.by||'—')+' · '+new Date(d.updatedAt).toLocaleString('ru-RU')):'В облаке пока пусто';
  }).catch(function(){});
}
function loadVers(){
  var box=$('ssVers');if(!box||!hist)return;
  hist.limitToLast(10).once('value').then(function(s){
    var v=s.val()||{},ks=Object.keys(v).map(Number).sort(function(a,b){return b-a;});
    if(!ks.length){box.innerHTML='<span class="ssKV">Версий пока нет</span>';return;}
    box.innerHTML=ks.map(function(r){var x=v[r];
      return '<div class="ssVer"><span><b>ред. '+r+'</b> · '+esc(x.by||'—')+'<br>'+new Date(x.at||0).toLocaleString('ru-RU')+'</span>'+
        '<button class="ssB" type="button" data-ver="'+r+'">Вернуть</button></div>';
    }).join('');
    box.querySelectorAll('[data-ver]').forEach(function(b){
      b.onclick=function(){
        var r=+b.getAttribute('data-ver'),x=v[r];
        if(!x||!x.keys)return;
        if(!window.confirm('Вернуть общую ред. '+r+'? Текущие неопубликованные правки останутся в резерве браузера.'))return;
        restore(x,r);
      };
    });
  }).catch(function(){box.innerHTML='<span class="ssKV">Не удалось загрузить версии</span>';});
}

/* ---------- обмен ---------- */
function applyMap(M,localRaw,rev){
  var merged=attachVolatile(M,localRaw);
  var changed=!eq(stripMap(merged),stripMap(localRaw));
  if(changed){
    if(adapters[DOC]){
      var k=bundleKeys()[0]||(DOC+'-state'),s=merged[k],a=adapters[DOC];
      if(a.valid&&!a.valid(s)){toast('Общие данные не подошли к этой странице');return 'blocked';}
      try{localStorage.setItem(k,JSON.stringify(s));}catch(e){}
      a.write(s);a.render();
    }else{
      Object.keys(merged).forEach(function(k){try{localStorage.setItem(k,JSON.stringify(merged[k]));}catch(e){}});
      var guard=null;
      try{guard=sessionStorage.getItem(RK);}catch(e){}
      if(idle()&&guard!==String(rev)){
        try{sessionStorage.setItem(RK,String(rev));}catch(e){}
        suppressUnload=true;
        try{sessionStorage.setItem('ss16-scroll',String(window.pageYOffset||0));}catch(e){}
        location.reload();
      }else if(guard===String(rev)){
        base=clone(stripMap(readLocalMap()));
        save(BK,base);
        computeDirty();
      }else{
        pending=function(){applyMap(M,localRaw,rev);};
      }
    }
  }
  return changed;
}
function publish(){doPublish(false);}
function doPublish(force){
  if(localMode||!me||!ref)return toast('Сначала войдите в общий доступ');
  if(!canWrite)return toast('Сервер запретил запись: почта не в списке редакторов');
  if(busy)return;
  if(!force&&dirtyN===0)return toast('Нечего публиковать: правок нет');
  if(isTyping()){try{document.activeElement.blur();}catch(e){}}
  busy=true;setStat('save');paint();
  setTimeout(function(){
    var localRaw=readLocalMap();
    if(!Object.keys(localRaw).length){busy=false;setStat('ok');return toast('Нет данных для публикации');}
    var L=stripMap(localRaw),at=now();
    stampChanged(base||{},L);
    ref.once('value').then(function(s){
      var doc=s.val()||{},R=cloudMap(doc);
      var del=blockedBase?{}:deletedMap(base,L); /* после отказа адаптера удаления не вычисляем */
      var tm=mergeTomb(mergeTomb(tomb,doc.tomb||{}),del);
      var M=force?L:mergeMaps(L,R,base||{},tm,at,doc.updatedAt||0);
      var nr=(doc.rev||0)+1,keys={};
      Object.keys(M).forEach(function(k){keys[enc(k)]=JSON.stringify(M[k]);});
      return ref.set({keys:keys,tomb:tm,rev:nr,updatedAt:at,by:me.email}).then(function(){
        if(hist)hist.child(String(nr)).set({keys:keys,tomb:tm,by:me.email,at:at}).then(function(){
          hist.once('value').then(function(hs){
            var vv=hs.val()||{},kk=Object.keys(vv).map(Number).sort(function(a,b){return a-b;});
            while(kk.length>12)hist.child(String(kk.shift())).remove();
          }).catch(function(){});
        }).catch(function(){});
        meta={rev:nr,ts:at,seen:nr};saveMeta();
        tomb=tm;save(TK,tomb);lastSeen=nr;
        var res=applyMap(M,localRaw,nr);
        if(res!=='blocked')rebaseline();else{base=clone(M);save(BK,base);blockedBase=true;computeDirty();}
        busy=false;setStat(canWrite?'ok':'ro');paint();
        log((force?'принудительно опубликовано':'опубликовано')+', ред. '+nr);
        toast((force?'Опубликовано принудительно':'Опубликовано в общий доступ')+' · ред. '+nr);
        cloudInfo();
      });
    }).catch(function(e){
      busy=false;
      var m=(e&&e.code?e.code+': ':'')+((e&&e.message)||'отказ');
      if(/permission/i.test(m)){canWrite=false;document.body.classList.add('ss-ro');setStat('ro');toast('Сервер запретил запись: адрес не в списке редакторов');}
      else{setStat('bad');toast('Ошибка публикации: '+m);}
      log('ошибка: '+m);paint();
    });
  },90);
}
function acceptCloud(){
  if(localMode||!me||!ref)return toast('Сначала войдите в общий доступ');
  if(busy)return;
  if(!window.confirm('Заменить локальные данные общими из облака? Неопубликованные правки будут потеряны (резерв можно скачать заранее).'))return;
  busy=true;setStat('save');
  ref.once('value').then(function(s){
    var doc=s.val();
    if(!doc||!doc.keys){busy=false;setStat('ok');return toast('В облаке пока пусто');}
    var localRaw=readLocalMap(),R=cloudMap(doc);
    var res=applyMap(R,localRaw,doc.rev);
    tomb=mergeTomb(tomb,doc.tomb||{});save(TK,tomb);
    meta.rev=Math.max(meta.rev,doc.rev||0);meta.seen=doc.rev||0;saveMeta();lastSeen=doc.rev||0;
    if(res!=='blocked')rebaseline();else computeDirty();
    busy=false;setStat(canWrite?'ok':'ro');paint();
    log('принято облако как есть, ред. '+doc.rev);
    toast('Локальные данные заменены общими · ред. '+doc.rev);
    cloudInfo();
  }).catch(function(e){busy=false;setStat('bad');toast('Ошибка получения: '+((e&&e.message)||'сеть'));});
}
function pull(manual){
  if(localMode||!me||!ref||busy)return;
  ref.once('value').then(function(s){
    var doc=s.val();
    if(!doc||!doc.keys){if(manual)toast('В облаке пока пусто');return;}
    if(!manual&&(doc.rev||0)<=lastSeen)return;
    if(!idle()){pendPull=doc;return;}
    applyDoc(doc,manual);
  }).catch(function(e){if(manual)toast('Ошибка получения: '+((e&&e.message)||'сеть'));});
}
function applyDoc(doc,manual){
  var localRaw=readLocalMap();
  if(!Object.keys(localRaw).length&&!syncable())return; /* чистый браузер принимает общее */
  var R=cloudMap(doc),tm=mergeTomb(tomb,doc.tomb||{});
  var M=mergeMaps(stripMap(localRaw),R,base||{},tm,meta.ts||0,doc.updatedAt||0);
  base=clone(M);save(BK,base);tomb=tm;save(TK,tomb);
  meta.rev=Math.max(meta.rev,doc.rev||0);meta.seen=doc.rev||0;saveMeta();lastSeen=doc.rev||0;
  var changed=applyMap(M,localRaw,doc.rev);
  setStat(canWrite?'ok':'ro');paint();computeDirty();
  log((manual?'получено':'принято из общего')+', ред. '+doc.rev);
  toast((manual?'Получено из общего доступа':'Обновлено из общего доступа')+' · ред. '+doc.rev+(changed?'':' · без изменений'));
  cloudInfo();
}
function restore(x,r){
  if(!canWrite)return toast('Нет прав на изменение');
  if(busy||!ref)return;
  busy=true;setStat('save');
  /* номер новой ревизии берём из облака: чужая публикация не должна быть затёрта */
  ref.once('value').then(function(s){
    var doc=s.val()||{};
    var localRaw=readLocalMap(),R=cloudMap(x);
    var tm=mergeTomb(mergeTomb(tomb,x.tomb||{}),doc.tomb||{});
    var M=mergeMaps(stripMap(localRaw),R,base||{},tm,0,x.at||0);
    var at=now(),nr=(doc.rev||0)+1,keys={};
    Object.keys(M).forEach(function(k){keys[enc(k)]=JSON.stringify(M[k]);});
    return ref.set({keys:keys,tomb:tm,rev:nr,updatedAt:at,by:me.email}).then(function(){
      if(hist)hist.child(String(nr)).set({keys:keys,tomb:tm,by:me.email,at:at}).catch(function(){});
      meta={rev:nr,ts:at,seen:nr};saveMeta();tomb=tm;save(TK,tomb);lastSeen=nr;
      var res=applyMap(M,localRaw,nr);
      if(res!=='blocked')rebaseline();else{base=clone(M);save(BK,base);blockedBase=true;computeDirty();}
      busy=false;setStat('ok');paint();
      log('возврат версии '+r+', ред. '+nr);toast('Возвращена ред. '+r+' · новая ред. '+nr);
      loadVers();cloudInfo();
    });
  }).catch(function(e){busy=false;setStat('bad');toast('Не удалось вернуть версию');});
}
function check(manual){
  if(!db||!me)return;
  /* Проба записи: Rules должны разрешать rooms/{ROOM}/probe/{uid} редакторам. */
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  p.set(now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){
    canWrite=true;document.body.classList.remove('ss-ro');setStat('ok');paint();
    log('права подтверждены');if(manual)toast('Права подтверждены: редактор');
  }).catch(function(err){
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;document.body.classList.add('ss-ro');setStat('ro');log('отказ прав');}
    paint();if(manual)toast(m);
  });
}
function restartAuto(){
  clearInterval(timer);
  if(cfg.auto&&me&&ref&&!localMode){
    timer=setInterval(function(){if(!busy)pull(false);},Math.max(10,cfg.every)*1000);
  }
}
function detach(){
  clearInterval(timer);clearInterval(idleT);
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=null;hist=null;infoRef=null;connected=false;
}
function attachCloud(){
  detach();
  var root=db.ref('rooms/'+ROOM);
  ref=root.child(DOC);hist=root.child('history').child(DOC);
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){
    connected=!!s.val();
    if(!busy)setStat(localMode?'loc':(connected?(canWrite?'ok':'ro'):'off'));
  });
  restartAuto();
  idleT=setInterval(function(){
    if(pending&&idle()){var f=pending;pending=null;f();}
    if(pendPull&&idle()){var d=pendPull;pendPull=null;applyDoc(d,false);}
    computeDirty();
  },2000);
  pull(false);
}
function loadScript(src){
  return new Promise(function(res,rej){
    var s=document.createElement('script');s.src=src;s.onload=res;
    s.onerror=function(){rej(new Error('Не загрузился '+src));};
    document.head.appendChild(s);
  });
}
function start(){
  baseTitle=document.title;
  meta=load(MK,{rev:0,ts:0,seen:0});
  if(typeof meta.seen!=='number')meta.seen=meta.rev||0;
  lastSeen=meta.seen||meta.rev||0;
  base=load(BK,null);tomb=load(TK,{});cfg=load(CK,{auto:true,every:30});
  try{
    var y=parseInt(sessionStorage.getItem('ss16-scroll')||'0',10);
    sessionStorage.removeItem('ss16-scroll');
    if(y)setTimeout(function(){window.scrollTo(0,y);},150);
  }catch(e){}
  gate('wait');
  var b='https://www.gstatic.com/firebasejs/10.12.2/';
  loadScript(b+'firebase-app-compat.js')
  .then(function(){return loadScript(b+'firebase-auth-compat.js');})
  .then(function(){return loadScript(b+'firebase-database-compat.js');})
  .then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    var to=setTimeout(function(){if(!me)gate('form','Доступ не подтверждён за 10 секунд. Проверьте сеть или работайте без синхронизации.');},10000);
    firebase.auth().onAuthStateChanged(function(u){
      clearTimeout(to);
      if(!u){
        me=null;detach();document.body.classList.remove('ss-ro');
        var d=$('ssDock');if(d)d.remove();open=false;
        gate('form');return;
      }
      me=u;localMode=false;canWrite=true;
      ungate();buildDock();setStat('wait');
      attachCloud();check(false);
      log('вход: '+me.email);
      document.dispatchEvent(new CustomEvent('ss:ready',{detail:{email:me.email,canWrite:canWrite}}));
    },function(err){clearTimeout(to);gate('form',err.message||'Ошибка доступа');});
  }).catch(function(e){gate('form',(e&&e.message)||String(e));});
}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open)openPanel(false);});
document.addEventListener('click',function(e){if(open&&!e.target.closest('#ssDock'))openPanel(false);});
document.addEventListener('visibilitychange',function(){if(!document.hidden&&me&&ref&&!localMode&&!busy)pull(false);});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},
  sync:function(){publish();},open:function(){openPanel(true);}};
})();
