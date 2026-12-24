/* ============================================================
   school-guard.js · версия 12
   Замок раздела /school/ + облачная синхронизация без циклов
   и без затирания данных новыми устройствами.
   Подключение в <head>: <script src="school-guard.js?v=12"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SG12__)return; window.__SG12__=true;

var VERSION=12;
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
/* личные настройки просмотра: не уходят в облако и не считаются правкой */
var VOLATILE={
  'schoolPlanDashboard.v4':['activeMonth','activity','flags','settings.ro'],
  's630sT':['mem'],
  'audit-markov-v9':['ui','view','sel','drawer','hint','busy','saved'],
  'diagcal-dashboard-v4':['pub'],
  'school-events-v4':['pub']
};
var EXCLUDE=[/^sg\d+-/,/school-sync/,/^school-hub-/,'s630brT'];

var rawSet=Storage.prototype.setItem, rawGet=Storage.prototype.getItem, rawDel=Storage.prototype.removeItem;
function lsSet(k,v){try{rawSet.call(localStorage,k,v);}catch(e){}}
function lsGet(k){try{return rawGet.call(localStorage,k);}catch(e){return null;}}
function lsDel(k){try{rawDel.call(localStorage,k);}catch(e){}}

var me=null,db=null,ref=null,histRef=null,presRef=null,presList=null,infoRef=null;
var ready=false,paused=false,canWrite=true,applying=false,open=false;
var meta={rev:0,ts:0},baseline='',settleUntil=0,settleT=null,pushT=null,watchT=null,beat=null,toastT=null;
var pending=null,idleT=null,lastBy='',lastAt=0,note='',learned=[];
var metaKey='sg12-meta-'+DOCKEY, backKey='sg12-back-'+DOCKEY, reloadKey='sg12-reload-'+DOCKEY;
var device;
try{device=sessionStorage.getItem('sg12-device');if(!device){device='d'+Math.random().toString(36).slice(2,10);sessionStorage.setItem('sg12-device',device);}}
catch(e){device='d'+Math.random().toString(36).slice(2,10);}

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clone(o){return JSON.parse(JSON.stringify(o));}
function now(){return Date.now();}
function hash(s){var h=5381,i=String(s).length;while(i)h=(h*33)^String(s).charCodeAt(--i);return (h>>>0).toString(36)+':'+String(s).length;}
function stable(o){
  if(o===null||typeof o!=='object')return JSON.stringify(o);
  if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
  return '{'+Object.keys(o).sort().map(function(k){return JSON.stringify(k)+':'+stable(o[k]);}).join(',')+'}';
}
function getP(o,p){var t=o,a=p.split('.');for(var i=0;i<a.length;i++){if(t==null||typeof t!=='object')return undefined;t=t[a[i]];}return t;}
function setP(o,p,v){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(typeof t[a[i]]!=='object'||t[a[i]]===null)t[a[i]]={};t=t[a[i]];}t[a[a.length-1]]=v;}
function delP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(t==null||typeof t!=='object')return;t=t[a[i]];}if(t&&typeof t==='object')delete t[a[a.length-1]];}
function keys(){var b=(BUNDLES[DOCKEY]||[]).slice();learned.forEach(function(k){if(b.indexOf(k)<0)b.push(k);});return b;}
function excluded(k){for(var i=0;i<EXCLUDE.length;i++){var x=EXCLUDE[i];if(typeof x==='string'?k===x:x.test(k))return true;}return false;}
function readLocal(){var o={};keys().forEach(function(k){var v=lsGet(k);if(v!=null)o[k]=v;});return o;}
function strip(parsed,key){var c=clone(parsed);(VOLATILE[key]||[]).forEach(function(p){delP(c,p);});return c;}
function payload(local){var o={};Object.keys(local).forEach(function(k){try{o[k]=JSON.stringify(strip(JSON.parse(local[k]),k));}catch(e){o[k]=local[k];}});return o;}
function semantic(local){var p=payload(local),acc='';Object.keys(p).sort().forEach(function(k){var v;try{v=stable(JSON.parse(p[k]));}catch(e){v=p[k];}acc+=k+'\u0000'+v+'\u0001';});return hash(acc);}
function merge(local,remote){
  var out={};
  Object.keys(remote).forEach(function(k){
    var rp,cp;
    try{rp=JSON.parse(remote[k]);}catch(e){out[k]=remote[k];return;}
    try{cp=local[k]?JSON.parse(local[k]):null;}catch(e){cp=null;}
    if(cp)(VOLATILE[k]||[]).forEach(function(p){var v=getP(cp,p);if(v!==undefined)setP(rp,p,v);});
    out[k]=JSON.stringify(rp);
  });
  Object.keys(local).forEach(function(k){if(out[k]===undefined)out[k]=local[k];});
  return out;
}
function writeLocal(map){applying=true;try{Object.keys(map).forEach(function(k){lsSet(k,map[k]);});}finally{applying=false;}}
function stash(){var l=readLocal();if(Object.keys(l).length)lsSet(backKey,JSON.stringify({at:now(),keys:l}));}
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function busyUI(){return !!document.querySelector('#drawer.open,#dr.on,#dw.open,#mdl.on,.gsr.on,#confirmModal.open,#floatLayer.open,.drawer.open');}
function idle(){return !typing()&&!busyUI();}
function loadMeta(){try{var m=JSON.parse(lsGet(metaKey));if(m){meta.rev=m.rev||0;meta.ts=m.ts||0;}}catch(e){}}
function saveMeta(){lsSet(metaKey,JSON.stringify(meta));}
function armSettle(ms){settleUntil=now()+ms;clearTimeout(settleT);settleT=setTimeout(function(){baseline=semantic(readLocal());},ms);}
function softReload(){try{sessionStorage.setItem(reloadKey,String(meta.rev));sessionStorage.setItem('sg12-scroll',String(window.pageYOffset));}catch(e){}location.reload();}

/* ---------- стили ---------- */
var st=document.createElement('style');
st.textContent=
"html.sg-lock body{overflow:hidden}"+
"html.sg-lock body>*:not(#sgGate):not(#sgDock):not(#sgToast){filter:blur(9px) saturate(.5);pointer-events:none;user-select:none}"+
"#sgGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(820px 540px at 16% -10%,rgba(41,128,185,.38),transparent 62%),radial-gradient(720px 520px at 100% 110%,rgba(231,76,60,.22),transparent 62%),rgba(13,26,40,.88)}"+
"#sgCard{width:min(430px,100%);background:#fff;border-radius:18px;padding:26px;box-shadow:0 30px 80px rgba(4,14,26,.55);animation:sgIn .3s cubic-bezier(.2,.8,.2,1)}"+
"@keyframes sgIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}"+
"#sgCard h1{margin:0 0 4px;font-family:Georgia,serif;font-size:21px;color:#1f6391}"+
"#sgCard .sub{font-size:13px;color:#68788a;margin-bottom:16px}"+
"#sgCard label{display:block;font-size:12px;color:#68788a;margin:11px 0 4px}"+
"#sgCard input{width:100%;font:inherit;font-size:14px;padding:11px 12px;border:1px solid #dfe6ec;border-radius:10px;background:#fbfcfe;color:#22313f}"+
"#sgCard input:focus{outline:2px solid #3498db}"+
"#sgGo{width:100%;margin-top:16px;font:inherit;font-size:15px;font-weight:700;padding:12px;border:none;border-radius:11px;cursor:pointer;background:linear-gradient(120deg,#1f6391,#2980b9);color:#fff}"+
"#sgGo:disabled{opacity:.6}"+
"#sgErr{display:none;margin-top:12px;background:#fdecea;border:1px solid #f5c6cb;color:#c0392b;border-radius:10px;padding:9px 12px;font-size:13px}"+
"#sgErr.on{display:block}"+
"#sgOff{display:none;width:100%;margin-top:10px;font:inherit;font-size:13px;padding:10px;border:1px solid #dfe6ec;border-radius:10px;background:#fff;cursor:pointer;color:#22313f}"+
"#sgOff.on{display:block}"+
"#sgCard .note{margin-top:14px;font-size:11.5px;color:#8a94a0;line-height:1.5;border-top:1px dashed #e5e9ef;padding-top:10px}"+
"#sgDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:8px;align-items:flex-start;max-width:min(94vw,440px)}"+
"#sgRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}"+
"#sgHome{display:inline-flex;align-items:center;gap:7px;background:#fff;border:1px solid #CBD8E6;color:#22334A;border-radius:999px;padding:8px 14px;font:600 12.5px inherit;text-decoration:none;box-shadow:0 8px 22px rgba(8,20,34,.18)}"+
"#sgHome:hover{border-color:#3E8ED0;color:#2F6FB2}"+
"#sgHome svg{width:15px;height:15px}"+
"#sgChip{display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border:none;border-radius:999px;padding:8px 14px;font:inherit;font-size:12.5px;box-shadow:0 10px 28px rgba(8,20,34,.45);cursor:pointer;max-width:min(94vw,440px)}"+
"#sgChip:hover{background:#2b4055}"+
"#sgChip b{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
"#sgChip .r{font-size:11px;padding:2px 9px;border-radius:999px;background:#3fa66b;font-weight:700;flex:none}"+
"#sgChip .r.ro{background:#d94f3d}"+
"#sgChip .r.pz{background:#e0a53a;color:#3a2a08}"+
"#sgChip .v{font-size:10px;opacity:.6}"+
"#sgPanel{width:min(390px,94vw);max-height:min(66vh,580px);overflow:auto;background:#fff;border:1px solid #dfe6ec;border-radius:14px;padding:15px 17px;box-shadow:0 24px 60px rgba(8,20,34,.34);display:none;scrollbar-width:thin;scrollbar-color:#2980b9 #f4f6f8}"+
"#sgPanel.on{display:block;animation:sgIn .2s both}"+
"#sgPanel::-webkit-scrollbar{width:10px}#sgPanel::-webkit-scrollbar-track{background:#f4f6f8;border-radius:8px}"+
"#sgPanel::-webkit-scrollbar-thumb{background:#2980b9;border-radius:8px;border:2px solid #f4f6f8}"+
"#sgPanel h2{margin:0 0 8px;font-size:15px;color:#1f6391;display:flex;justify-content:space-between;gap:8px;align-items:center}"+
"#sgPanel h2 button{border:none;background:#f4f6f8;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:12px;color:#68788a}"+
".sgp{display:inline-block;color:#fff;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:700;background:#8a94a0}"+
".sgm{color:#68788a;font-size:12px;line-height:1.5}"+
".sgr{display:flex;gap:6px;align-items:center;margin:8px 0;flex-wrap:wrap}"+
".sgb{font:inherit;font-size:12.5px;border-radius:8px;padding:7px 12px;cursor:pointer;border:1px solid #dfe6ec;background:#fff;color:#22313f}"+
".sgb:hover{background:#f4f8fc}.sgb.p{background:#2980b9;border-color:#2980b9;color:#fff;font-weight:600}.sgb.d{color:#c0392b;border-color:#f0c8c2}.sgb.a{background:#e8a33d;border-color:#e8a33d;color:#3a2a08;font-weight:700}"+
".sgok{color:#1c6b45;background:#eaf7f0;border:1px solid #bfe3cf;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgbad{color:#8a3a12;background:#fff6e8;border:1px solid #f0d9ae;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgav{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:10.5px;font-weight:700;margin-right:4px;border:2px solid #fff}"+
"#sgPanel details summary{cursor:pointer;font-size:12.5px;color:#1f6391;font-weight:600;margin:8px 0}"+
"#sgPanel pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
".sgver{display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid #e5e9ef;border-radius:9px;padding:6px 9px;margin-top:6px;font-size:11.5px}"+
".sgver b{color:#1f6391}"+
"body.sg-ro #drawer input,body.sg-ro #drawer select,body.sg-ro #drawer textarea,"+
"body.sg-ro #controlPanel input,body.sg-ro #controlPanel select,body.sg-ro #controlPanel textarea,body.sg-ro #controlPanel button,"+
"body.sg-ro #themePanel input,body.sg-ro #themePanel select,body.sg-ro #themePanel textarea,body.sg-ro #themePanel button,"+
"body.sg-ro #panel input,body.sg-ro #panel select,body.sg-ro #panel button,body.sg-ro #rail input,body.sg-ro #rail select,body.sg-ro #rail button,"+
"body.sg-ro table.plan input,body.sg-ro table.plan textarea,body.sg-ro .resp-cell,body.sg-ro .edit-only,"+
"body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro .bulk,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList,"+
"body.sg-ro [data-a='clear'],body.sg-ro [data-a='clear-j'],body.sg-ro [data-a='frm'],body.sg-ro [data-a='year-del'],body.sg-ro [data-a='demo'],"+
"body.sg-ro .rfoot,body.sg-ro .stbtn,body.sg-ro .dw-foot .btn{pointer-events:none;opacity:.45}"+
"#sgToast{position:fixed;left:50%;bottom:20px;transform:translate(-50%,16px);z-index:10000;background:#20303f;color:#fff;border-radius:12px;padding:11px 15px;font-size:13px;opacity:0;pointer-events:none;transition:all .25s;max-width:min(560px,92vw)}"+
"#sgToast.on{opacity:1;transform:translate(-50%,0)}"+
"@media(max-width:720px){#sgDock{left:10px;bottom:10px}#sgChip b{max-width:110px}}";
document.head.appendChild(st);
document.documentElement.classList.add('sg-lock');

function toast(m){var t=$('sgToast');if(!t){t=document.createElement('div');t.id='sgToast';document.body.appendChild(t);}t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},7000);}

/* ---------- вход ---------- */
function gate(){
  if($('sgGate'))return;
  document.documentElement.classList.add('sg-lock');
  var g=document.createElement('div');g.id='sgGate';
  g.innerHTML='<div id="sgCard"><h1>Рабочие инструменты школы</h1><div class="sub">Защищённый раздел · вход для сотрудников</div>'+
  '<label>Электронная почта</label><input id="sgEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
  '<label>Пароль</label><input id="sgPass" type="password" autocomplete="current-password">'+
  '<button id="sgGo">Войти</button><div id="sgErr"></div>'+
  '<button id="sgOff" type="button">Работать без синхронизации</button>'+
  '<div class="note">Учётные записи выдаёт администратор. Вход действует на все страницы раздела. Правки уходят в облако и приходят коллегам.</div></div>';
  document.body.appendChild(g);
  $('sgGo').onclick=signIn;
  $('sgOff').onclick=function(){document.documentElement.classList.remove('sg-lock');g.remove();note='Синхронизация не подключена: данные только в этом браузере.';dock();homeBtn();};
  $('sgPass').addEventListener('keydown',function(e){if(e.key==='Enter')signIn();});
  $('sgEmail').addEventListener('keydown',function(e){if(e.key==='Enter')$('sgPass').focus();});
  setTimeout(function(){var e=$('sgEmail');if(e)e.focus();},50);
}
function gerr(m){var e=$('sgErr');if(e){e.textContent=m;e.classList.add('on');}var o=$('sgOff');if(o)o.classList.add('on');}
function ungate(){document.documentElement.classList.remove('sg-lock');var g=$('sgGate');if(g)g.remove();}
function signIn(){
  var e=$('sgEmail').value.trim(),p=$('sgPass').value;
  if(!e||!p){gerr('Введите почту и пароль.');return;}
  var b=$('sgGo');b.disabled=true;b.textContent='Проверяем…';
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||'';
    gerr(c==='auth/too-many-requests'?'Слишком много попыток. Подождите немного.':
      (c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-credential')?'Неверная почта или пароль.':(err.message||'Ошибка входа'));
    b.disabled=false;b.textContent='Войти';
  });
}

/* ---------- панель ---------- */
function baseUrl(){var s=document.querySelector('script[src*="school-guard.js"]');if(s&&s.src)return s.src.replace(/[?#].*$/,'').replace(/[^/]*$/,'');return location.origin+'/school/';}
function dock(){var d=$('sgDock');if(d)return d;d=document.createElement('div');d.id='sgDock';d.innerHTML='<div id="sgPanel"></div><div id="sgRow"></div>';document.body.appendChild(d);return d;}
function homeBtn(){dock();if(IS_HUB||$('sgHome'))return;
  var a=document.createElement('a');a.id='sgHome';a.href=baseUrl();a.title='Вернуться на главную';
  a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/></svg>На главную';
  $('sgRow').appendChild(a);}
function chip(){dock();homeBtn();var o=$('sgChip');if(o)o.remove();if(!me)return;
  var b=document.createElement('button');b.id='sgChip';b.type='button';b.title='Доступ, синхронизация, версии';
  var r=paused?'pz':(canWrite?'':'ro'),t=paused?'пауза':(canWrite?'редактор':'чтение');
  b.innerHTML='<b>'+esc(me.email)+'</b><span class="r '+r+'">'+t+'</span><span class="v">v'+VERSION+'</span><span style="opacity:.7">▴</span>';
  b.onclick=function(){open=!open;paint();if(open)loadVersions();};
  $('sgRow').appendChild(b);}
function panel(){
  dock();var p=$('sgPanel');if(p.dataset.built)return;p.dataset.built='1';
  p.innerHTML='<h2>Доступ и синхронизация <button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgr"><span class="sgp" id="sgStat">…</span><span class="sgm" id="sgRoom"></span></div>'+
  '<div class="sgm" id="sgWho"></div><div id="sgWhy"></div>'+
  '<div class="sgr" id="sgPres"></div><div class="sgm" id="sgLast">Правок пока не было</div>'+
  '<div class="sgr"><button class="sgb p" id="sgPull" type="button">Обновить из облака</button>'+
  '<button class="sgb" id="sgPush" type="button">Отправить сейчас</button></div>'+
  '<div class="sgr"><button class="sgb a" id="sgPause" type="button">Пауза синхронизации</button>'+
  '<button class="sgb" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgb d" id="sgOut" type="button">Выйти</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgApply" type="button" hidden>Применить правку коллеги</button></div>'+
  '<details open><summary>Резерв и версии</summary>'+
  '<div class="sgr"><button class="sgb" id="sgDl" type="button">Скачать данные</button>'+
  '<button class="sgb" id="sgUp" type="button">Загрузить данные</button>'+
  '<button class="sgb d" id="sgBack" type="button" hidden>Вернуть копию до синхронизации</button>'+
  '<input type="file" id="sgFile" accept=".json,application/json" hidden></div>'+
  '<div class="sgm">Версии в облаке (последние 10):</div><div id="sgVers"><span class="sgm">загрузка…</span></div></details>'+
  '<details><summary>Правила базы: кому можно менять</summary><pre id="sgRules"></pre>'+
  '<div class="sgm">Authentication → Users → Add user. Rules: допишите почту в строку .write через || и нажмите Publish.</div></details>'+
  '<div class="sgm" style="margin-top:8px">Модуль v'+VERSION+' · раздел '+DOCKEY+'</div>';
  $('sgHide').onclick=function(){open=false;paint();};
  $('sgPull').onclick=function(){pull(true);};
  $('sgPush').onclick=function(){push(true);};
  $('sgCheck').onclick=function(){check(true);};
  $('sgPause').onclick=function(){paused=!paused;chip();paint();toast(paused?'Синхронизация на паузе: данные не отправляются и не принимаются':'Синхронизация возобновлена');if(!paused)pull(false);};
  $('sgOut').onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
  $('sgApply').onclick=function(){if(pending){var d=pending;pending=null;$('sgApply').hidden=true;apply(d);}};
  $('sgDl').onclick=function(){
    var blob=new Blob([JSON.stringify({doc:DOCKEY,at:new Date().toISOString(),keys:readLocal()},null,1)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rezerv-'+DOCKEY+'.json';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},1200);toast('Резерв скачан');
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
    var b=lsGet(backKey);if(!b){toast('Резервная копия не найдена');return;}
    try{restore(JSON.parse(b).keys,'возврат копии до синхронизации');}catch(e){toast('Резерв повреждён');}
  };
  $('sgRules').textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" },\n  "history": { "$doc": { ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')" } }\n} } } }';
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){open=false;paint();}});
  document.addEventListener('click',function(e){if(open&&!e.target.closest('#sgDock')){open=false;paint();}});
}
function paint(){
  panel();$('sgPanel').classList.toggle('on',open);
  $('sgRoom').textContent=ROOM+' / '+DOCKEY;
  if(me)$('sgWho').innerHTML='Вы вошли как <b>'+esc(me.email)+'</b>. Режим: <b>'+(paused?'пауза':(canWrite?'редактирование':'только чтение'))+'</b>.';
  $('sgPause').textContent=paused?'Возобновить синхронизацию':'Пауза синхронизации';
  $('sgBack').hidden=!lsGet(backKey);
  var w=$('sgWhy');
  if(!canWrite){w.className='sgbad';w.innerHTML='<b>Сервер запретил изменение.</b> Проверьте: Rules → нажата <b>Publish</b>; в строке .write стоит именно эта почта; вы вошли этой почтой. Затем «Проверить права».';}
  else if(note){w.className='sgbad';w.innerHTML=esc(note);}
  else{w.className='sgok';w.innerHTML='Правки уходят в облако автоматически. Личные настройки просмотра (месяц, фильтры, журнал действий) не синхронизируются и не вызывают обновление у коллег.';}
  var l=$('sgLast');if(l)l.textContent=lastBy?('Последняя правка: '+lastBy+' · '+new Date(lastAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'Правок пока не было';
}
function stat(k,t){
  var m={wait:['#e0a53a','Подключение…'],ok:['#3fa66b','В сети · синхронно'],save:['#e0a53a','Отправка…'],off:['#8a94a0','Нет сети · локально'],err:['#d94f3d','Ошибка'],ro:['#d94f3d','Только чтение'],pz:['#e0a53a','Пауза'],empty:['#3d8bd4','Облако пусто']}[k]||['#8a94a0','…'];
  var e=$('sgStat');if(e){e.textContent=t||m[1];e.style.background=m[0];}
}
function ini(n){return (n||'?').split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||'').length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$('sgPres');if(!b)return;var cut=now()-45000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgav" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(ini(p.name))+'</span>';}).join(''):'<span class="sgm">никого в сети</span>';}

function loadVersions(){
  if(!histRef)return;
  histRef.once('value').then(function(s){
    var v=s.val()||{},ks=Object.keys(v).map(Number).sort(function(a,b){return b-a;}).slice(0,10),box=$('sgVers');
    if(!box)return;
    if(!ks.length){box.innerHTML='<span class="sgm">Версий пока нет.</span>';return;}
    box.innerHTML=ks.map(function(r){var x=v[r];
      return '<div class="sgver"><span><b>v'+r+'</b> · '+esc(x.by||'—')+'<br>'+new Date(x.at||0).toLocaleString('ru-RU')+'</span><button class="sgb" data-ver="'+r+'">Вернуть</button></div>';}).join('');
    box.querySelectorAll('[data-ver]').forEach(function(b){
      b.onclick=function(){var x=v[b.getAttribute('data-ver')];if(x&&x.keys)restore(x.keys,'возврат версии '+b.getAttribute('data-ver'));};
    });
  }).catch(function(){});
}

/* ---------- отправка и приём ---------- */
function push(force){
  if(IS_HUB||!ref)return;
  if(paused){stat('pz');if(force)toast('Синхронизация на паузе');return;}
  if(!canWrite){stat('ro');if(force)toast('Нет прав на изменение');return;}
  if(!ready&&!force){return;}
  var local=readLocal();
  if(!Object.keys(local).length){stat('ok');if(force)toast('Локальных данных нет');return;}
  var pay=payload(local),h=semantic(local),ts=now();
  stat('save');
  clearTimeout(watchT);watchT=setTimeout(function(){stat('err','Сервер не ответил за 12 секунд');toast('Отправка не завершилась: проверьте сеть');},12000);
  ref.once('value').then(function(snap){
    var doc=snap.val();
    if(doc&&doc.keys&&!force){
      var rh=semantic(doc.keys);
      if(rh===h){clearTimeout(watchT);meta.rev=doc.rev||meta.rev;baseline=h;saveMeta();stat('ok');paint();return;}
      if((doc.updatedAt||0)>meta.ts){clearTimeout(watchT);queueApply(doc);toast('В облаке данные новее — загружена версия коллеги');return;}
    }
    var rev=Math.max((doc&&doc.rev)||0,meta.rev||0)+1;
    return ref.set({keys:pay,rev:rev,updatedAt:ts,by:me?me.email:'?',device:device}).then(function(){
      clearTimeout(watchT);
      meta.rev=rev;meta.ts=ts;baseline=h;saveMeta();
      lastBy=(me?me.email:'вы')+' (вы)';lastAt=ts;note='';
      try{sessionStorage.setItem(reloadKey,String(rev));}catch(e){}
      if(histRef){histRef.child(String(rev)).set({keys:pay,by:me?me.email:'?',at:ts}).then(function(){
        histRef.once('value').then(function(hs){var vv=hs.val()||{},kk=Object.keys(vv).map(Number).sort(function(a,b){return a-b;});
          while(kk.length>10){histRef.child(String(kk.shift())).remove();}});
      }).catch(function(){});}
      stat('ok');paint();toast('Отправлено в облако: '+DOCKEY+' · версия '+rev);
      if(open)loadVersions();
    });
  }).catch(function(err){
    clearTimeout(watchT);
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;document.body.classList.add('sg-ro');chip();paint();stat('ro');toast('Сервер запретил запись: адрес не в списке редакторов');}
    else{note='Ошибка обмена: '+m;paint();stat('err');toast('Ошибка обмена: '+m);}
  });
}
function apply(doc){
  if(paused){pending=doc;return;}
  var local=readLocal(),merged=merge(local,doc.keys||{});
  stash();
  writeLocal(merged);
  meta.rev=doc.rev||meta.rev;meta.ts=doc.updatedAt||now();saveMeta();
  baseline=semantic(readLocal());
  lastBy=doc.by||'коллега';lastAt=meta.ts;
  armSettle(4500);
  toast('Обновлено: '+(doc.by||'коллега'));
  softReload();
}
function queueApply(doc){
  if(paused){pending=doc;stat('pz');return;}
  if(idle())apply(doc);
  else{
    pending=doc;stat('wait','Правка коллеги отложена');var b=$('sgApply');if(b)b.hidden=false;paint();
    clearInterval(idleT);idleT=setInterval(function(){if(pending&&idle()&&!paused){var d=pending;pending=null;var b2=$('sgApply');if(b2)b2.hidden=true;clearInterval(idleT);apply(d);}},1500);
  }
}
function restore(remoteKeys,label){
  var local=readLocal(),merged=merge(local,payload(remoteKeys));
  stash();writeLocal(merged);
  baseline=semantic(readLocal());meta.ts=now();saveMeta();
  toast('Восстановлено: '+label);
  push(true);
  armSettle(4500);
  setTimeout(softReload,900);
}
function onLocalWrite(){
  if(applying||IS_HUB||paused||!ready)return;
  if(now()<settleUntil)return;
  var h=semantic(readLocal());
  if(h===baseline)return;
  baseline=h;meta.ts=now();saveMeta();
  stat('save');clearTimeout(pushT);pushT=setTimeout(function(){push(false);},1400);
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
  if(IS_HUB||applying||!e.key||keys().indexOf(e.key)<0)return;
  var h=semantic(readLocal());
  if(h===baseline)return;
  baseline=h;onLocalWrite();
});
function onRemote(doc){
  if(IS_HUB||paused)return;
  if(!doc||!doc.keys)return;
  if((doc.rev||0)<=(meta.rev||0))return;
  var h=semantic(doc.keys);
  if(h===semantic(readLocal())){meta.rev=doc.rev;baseline=h;saveMeta();stat(canWrite?'ok':'ro');return;}
  var reloaded='';try{reloaded=sessionStorage.getItem(reloadKey)||'';}catch(e){}
  if(reloaded===String(doc.rev)){meta.rev=doc.rev;saveMeta();return;}
  queueApply(doc);
}
function pull(manual){
  if(!ref){if(manual)toast('Облако не подключено');return;}
  if(manual)stat('save');
  ref.once('value').then(function(s){
    var doc=s.val();
    if(!doc||!doc.keys){stat('empty');note='В облаке нет данных этого раздела. Откройте компьютер, где данные полные, и нажмите «Отправить сейчас».';paint();if(manual)toast('В облаке пока пусто');return;}
    var h=semantic(doc.keys);
    if(h===semantic(readLocal())){meta.rev=doc.rev||meta.rev;baseline=h;saveMeta();stat('ok');note='';paint();if(manual)toast('У вас уже последняя версия');return;}
    if(manual){apply(doc);return;}
    if((doc.updatedAt||0)>=meta.ts)queueApply(doc);else push(false);
  }).catch(function(e){stat('err');if(manual)toast('Ошибка чтения: '+((e&&e.message)||''));});
}
function firstSync(){
  ref.once('value').then(function(s){
    var doc=s.val(),local=readLocal();
    if(doc&&doc.keys){
      var same=semantic(doc.keys)===semantic(local);
      if(!same){
        stash();
        writeLocal(merge(local,doc.keys));
        meta.rev=doc.rev||0;meta.ts=doc.updatedAt||now();saveMeta();
        baseline=semantic(readLocal());
        lastBy=doc.by||'коллега';lastAt=meta.ts;
        armSettle(4500);ready=true;
        try{sessionStorage.setItem(reloadKey,String(meta.rev));}catch(e){}
        softReload();return;
      }
      meta.rev=doc.rev||meta.rev;saveMeta();lastBy=doc.by||'';lastAt=doc.updatedAt||0;note='';
    }else{
      meta.rev=0;saveMeta();
      note='В облаке нет данных этого раздела. Откройте компьютер, где данные полные, и нажмите «Отправить сейчас». Новые устройства сами ничего не отправляют.';
    }
    baseline=semantic(readLocal());
    ready=true;armSettle(3500);
    stat(canWrite?'ok':'ro');paint();
    ref.on('value',function(x){onRemote(x.val());},function(err){note='Нет доступа к данным: '+((err&&err.message)||'отказ');paint();stat('err');});
  }).catch(function(e){ready=true;baseline=semantic(readLocal());note='Не удалось прочитать облако: '+((e&&e.message)||'');paint();stat('err');});
}
function check(manual){
  if(!db||!me){if(manual)toast('База не инициализирована');return Promise.resolve();}
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  return p.set(now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){canWrite=true;document.body.classList.remove('sg-ro');chip();paint();stat('ok');if(manual)toast('Права подтверждены: режим редактора');})
  .catch(function(err){
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;document.body.classList.add('sg-ro');chip();paint();stat('ro');}
    if(manual)toast(m);
  });
}
function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('Не загрузился '+src));};document.head.appendChild(s);});}
function fb(){
  if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b='https://www.gstatic.com/firebasejs/10.12.2/';
  return load(b+'firebase-app-compat.js').then(function(){return load(b+'firebase-auth-compat.js');}).then(function(){return load(b+'firebase-database-compat.js');});
}
function detach(){
  clearInterval(beat);clearTimeout(pushT);clearTimeout(watchT);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=histRef=presRef=presList=infoRef=null;ready=false;
}
function attach(){
  if(!db||!me||IS_HUB)return;
  detach();
  var root=db.ref('rooms/'+ROOM);
  presList=root.child('presence');presRef=presList.child(device);
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});
  beat=setInterval(function(){if(presRef)presRef.set({name:me.email,device:device,ts:now()}).catch(function(){});},20000);
  presList.on('value',function(s){pres(s.val());},function(){});
  ref=root.child(DOCKEY);histRef=root.child('history').child(DOCKEY);
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){if(paused)stat('pz');else stat(s.val()?(canWrite?'ok':'ro'):'off');});
  firstSync();
}
function start(){
  loadMeta();gate();dock();homeBtn();
  baseline=semantic(readLocal());
  try{
    var y=parseInt(sessionStorage.getItem('sg12-scroll')||'0',10);
    if(sessionStorage.getItem(reloadKey)){sessionStorage.removeItem('sg12-scroll');setTimeout(function(){window.scrollTo(0,y);},120);}
  }catch(e){}
  if(IS_HUB){
    fb().then(function(){if(!firebase.apps.length)firebase.initializeApp(CFG);db=firebase.database();return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);})
    .then(function(){firebase.auth().onAuthStateChanged(function(u){if(!u){me=null;gate();return;}me=u;ungate();panel();chip();paint();stat('ok');
      var pl=db.ref('rooms/'+ROOM+'/presence');pl.on('value',function(s){pres(s.val());});
      var pr=pl.child(device);try{pr.onDisconnect().remove();}catch(e){}pr.set({name:me.email,device:device,ts:now()});
      setInterval(function(){pr.set({name:me.email,device:device,ts:now()}).catch(function(){});},20000);
      document.dispatchEvent(new CustomEvent('sg:ready',{detail:{email:me.email,canWrite:true}}));});})
    .catch(function(e){gate();gerr(e.message||String(e));});
    return;
  }
  armSettle(6000);
  fb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    firebase.auth().onAuthStateChanged(function(u){
      if(!u){me=null;ready=false;detach();document.body.classList.remove('sg-ro');
        var c=$('sgChip');if(c)c.remove();var p=$('sgPanel');if(p)p.classList.remove('on');open=false;gate();return;}
      me=u;canWrite=true;note='';document.body.classList.remove('sg-ro');
      ungate();panel();chip();paint();stat('wait');
      attach();check(false);
      document.dispatchEvent(new CustomEvent('sg:ready',{detail:{email:me.email,canWrite:canWrite}}));
    });
  }).catch(function(e){gate();gerr(e.message||String(e));});
  window.addEventListener('beforeunload',function(){
    if(!IS_HUB&&ready&&!paused&&canWrite&&now()>settleUntil){var h=semantic(readLocal());if(h!==baseline){baseline=h;meta.ts=now();saveMeta();push(false);}}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},open:function(){open=true;paint();loadVersions();},pull:function(){pull(true);},push:function(){push(true);},pause:function(v){paused=!!v;chip();paint();}};
})();
