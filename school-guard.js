/* ============================================================
   school-guard.js · версия 12
   Вход + облачная синхронизация наборов localStorage.
   Исправлено: свежий браузер больше не затирает облако демо-данными;
   убран цикл перезагрузок; добавлен резерв вытесненной копии.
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
  :/attend|propusk/.test(PAGE)?'attendance'
  :'events';
var BUNDLES={
  events:['school-events-v4'],
  diagnostics:['diagcal-dashboard-v4'],
  plan:['schoolPlanDashboard.v4'],
  audit:['audit-markov-v9'],
  attestation:['s630sT','s630dT'],
  attendance:[]
};
var EXCLUDE=[/^sg\d+-/,/school-sync/,/^school-hub-/,'s630brT'];
var learned=[];

document.documentElement.classList.add("sg-lock");

var device;
try{device=sessionStorage.getItem('sg12-device');if(!device){device='d'+Math.random().toString(36).slice(2,10);sessionStorage.setItem('sg12-device',device);}}
catch(e){device='d'+Math.random().toString(36).slice(2,10);}

var me=null,db=null,ref=null,presRef=null,presList=null,infoRef=null,bc=null;
var connected=false,canWrite=true,open=false,applying=false;
var meta={rev:0,ts:0},lastHash='',rightsMsg='',lastBy='',lastAt=0,lastCloudDoc=null;
var pushT=null,beat=null,toastT=null,reloadT=null,idleT=null,pullT=null,watchT=null,pending=null,pendingLocal=false;
var bootAt=Date.now(),graceUntil=bootAt+3500,firstRemote=true,autoBlocked=false;
var metaKey='sg12-meta-'+DOCKEY, backKey='sg12-back-'+DOCKEY, reloadKey='sg12-reloads';

var rawSet=Storage.prototype.setItem;
var rawGet=Storage.prototype.getItem;
var rawDel=Storage.prototype.removeItem;
function lsSet(k,v){try{rawSet.call(localStorage,k,v);}catch(e){}}
function lsGet(k){try{return rawGet.call(localStorage,k);}catch(e){return null;}}
function lsDel(k){try{rawDel.call(localStorage,k);}catch(e){}}

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function hash(s){var h=5381,i=String(s).length;while(i)h=(h*33)^String(s).charCodeAt(--i);return (h>>>0).toString(36)+':'+String(s).length;}
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function overlays(){return !!document.querySelector('#mdl.on,#dr.on,.gsr.on,#drawer.open,.drawer.open,#confirmModal.open,#dw.open,#floatLayer.open');}
function idle(){return !typing()&&!overlays();}
function loadMeta(){try{var m=JSON.parse(lsGet(metaKey));if(m){meta.rev=m.rev||0;meta.ts=m.ts||0;}}catch(e){}}
function saveMeta(){lsSet(metaKey,JSON.stringify(meta));}
function excluded(k){for(var i=0;i<EXCLUDE.length;i++){var x=EXCLUDE[i];if(typeof x==='string'?k===x:x.test(k))return true;}return false;}
function bundleKeys(){var b=(BUNDLES[DOCKEY]||[]).slice();learned.forEach(function(k){if(b.indexOf(k)<0)b.push(k);});return b;}
function readBundle(){var out={};bundleKeys().forEach(function(k){var v=lsGet(k);if(v!=null)out[k]=v;});return out;}
function bundleHash(keys){var ks=Object.keys(keys).sort(),acc='';ks.forEach(function(k){acc+=k+'\u0000'+keys[k]+'\u0001';});return hash(acc);}
function looksLikeState(v){if(typeof v!=='string'||v.length<80)return false;var c=v.charAt(0);return c==='{'||c==='[';}
function fillAll(){try{if(typeof fillInputs==="function")fillInputs();if(typeof fillSettings==="function")fillSettings();if(typeof fillThemeInputs==="function")fillThemeInputs();}catch(e){}}
function redraw(){try{if(typeof refresh==="function")refresh();}catch(e){}}

/* ---------- стили ---------- */
var st=document.createElement("style");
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
"#sgGo{width:100%;margin-top:16px;font:inherit;font-size:15px;font-weight:700;padding:12px;border:none;border-radius:11px;cursor:pointer;background:linear-gradient(120deg,#1f6391,#2980b9);color:#fff}"+
"#sgGo:disabled{opacity:.6}"+
"#sgErr{display:none;margin-top:12px;background:#fdecea;border:1px solid #f5c6cb;color:#c0392b;border-radius:10px;padding:9px 12px;font-size:13px}"+
"#sgErr.on{display:block}"+
"#sgCard .note{margin-top:14px;font-size:11.5px;color:#8a94a0;line-height:1.5;border-top:1px dashed #e5e9ef;padding-top:10px}"+
"#sgDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:8px;align-items:flex-start;max-width:min(92vw,430px)}"+
"#sgRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}"+
"#sgHome{display:inline-flex;align-items:center;gap:7px;background:#fff;border:1px solid #CBD8E6;color:#22334A;border-radius:999px;padding:8px 14px;font:600 12.5px inherit;text-decoration:none;box-shadow:0 8px 22px rgba(8,20,34,.18)}"+
"#sgHome:hover{border-color:#3E8ED0;color:#2F6FB2}"+
"#sgHome svg{width:15px;height:15px}"+
"#sgChip{display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border:none;border-radius:999px;padding:8px 14px;font:inherit;font-size:12.5px;box-shadow:0 10px 28px rgba(8,20,34,.45);cursor:pointer;max-width:min(92vw,430px)}"+
"#sgChip:hover{background:#2b4055}"+
"#sgChip b{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
"#sgChip .r{font-size:11px;padding:2px 9px;border-radius:999px;background:#3fa66b;font-weight:700;flex:none}"+
"#sgChip .r.ro{background:#d94f3d}"+
"#sgChip .v{font-size:10px;opacity:.6}"+
"#sgPanel{width:min(380px,92vw);max-height:min(64vh,560px);overflow:auto;background:#fff;border:1px solid #dfe6ec;border-radius:14px;padding:15px 17px;box-shadow:0 24px 60px rgba(8,20,34,.34);display:none;scrollbar-width:thin;scrollbar-color:#2980b9 #f4f6f8}"+
"#sgPanel.on{display:block;animation:sgIn .2s both}"+
"#sgPanel::-webkit-scrollbar{width:10px}#sgPanel::-webkit-scrollbar-track{background:#f4f6f8;border-radius:8px}"+
"#sgPanel::-webkit-scrollbar-thumb{background:#2980b9;border-radius:8px;border:2px solid #f4f6f8}"+
"#sgPanel h2{margin:0 0 8px;font-size:15px;color:#1f6391;display:flex;justify-content:space-between;gap:8px;align-items:center}"+
"#sgPanel h2 button{border:none;background:#f4f6f8;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:12px;color:#68788a}"+
".sgp{display:inline-block;color:#fff;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:700;background:#8a94a0}"+
".sgm{color:#68788a;font-size:12px;line-height:1.5}"+
".sgr{display:flex;gap:6px;align-items:center;margin:8px 0;flex-wrap:wrap}"+
".sgb{font:inherit;font-size:12.5px;border-radius:8px;padding:7px 12px;cursor:pointer;border:1px solid #dfe6ec;background:#fff;color:#22313f}"+
".sgb:hover{background:#f4f8fc}.sgb.p{background:#2980b9;border-color:#2980b9;color:#fff;font-weight:600}.sgb.d{color:#c0392b;border-color:#f0c8c2}"+
".sgok{color:#1c6b45;background:#eaf7f0;border:1px solid #bfe3cf;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgbad{color:#8a3a12;background:#fff6e8;border:1px solid #f0d9ae;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgav{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:10.5px;font-weight:700;margin-right:4px;border:2px solid #fff}"+
"#sgPanel details summary{cursor:pointer;font-size:12.5px;color:#1f6391;font-weight:600;margin:8px 0}"+
"#sgPanel pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
"body.sg-ro #drawer input,body.sg-ro #drawer select,body.sg-ro #drawer textarea,"+
"body.sg-ro #controlPanel input,body.sg-ro #controlPanel select,body.sg-ro #controlPanel textarea,body.sg-ro #controlPanel button,"+
"body.sg-ro #themePanel input,body.sg-ro #themePanel select,body.sg-ro #themePanel textarea,body.sg-ro #themePanel button,"+
"body.sg-ro #panel input,body.sg-ro #panel select,body.sg-ro #panel button,body.sg-ro #rail input,body.sg-ro #rail select,body.sg-ro #rail button,"+
"body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro .bulk,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList,"+
"body.sg-ro [data-a='clear'],body.sg-ro [data-a='clear-j'],body.sg-ro [data-a='frm'],body.sg-ro [data-a='year-del'],"+
"body.sg-ro [data-a='demo'],body.sg-ro .rfoot,body.sg-ro .stb,body.sg-ro .edit-only,"+
"body.sg-ro table.plan input,body.sg-ro table.plan textarea,body.sg-ro .resp-cell{pointer-events:none;opacity:.45}"+
"#sgToast{position:fixed;left:50%;bottom:20px;transform:translate(-50%,16px);z-index:10000;background:#20303f;color:#fff;border-radius:12px;padding:11px 15px;font-size:13px;opacity:0;pointer-events:none;transition:all .25s;max-width:min(560px,92vw)}"+
"#sgToast.on{opacity:1;transform:translate(-50%,0)}"+
"@media(max-width:720px){#sgDock{left:10px;bottom:10px}#sgChip b{max-width:110px}}";
document.head.appendChild(st);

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
  '<div class="note">Одна учётная запись работает с нескольких устройств. Пустой браузер сначала забирает общие данные из облака и ничего не публикует сам.</div></div>';
  document.body.appendChild(g);
  $('sgGo').onclick=signIn;
  $('sgPass').addEventListener('keydown',function(e){if(e.key==='Enter')signIn();});
  $('sgEmail').addEventListener('keydown',function(e){if(e.key==='Enter')$('sgPass').focus();});
  setTimeout(function(){var e=$('sgEmail');if(e)e.focus();},50);
}
function gerr(m){var e=$('sgErr');if(e){e.textContent=m;e.classList.add('on');}}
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
  var b=document.createElement('button');b.id='sgChip';b.type='button';b.title='Доступ и синхронизация';
  b.innerHTML='<b>'+esc(me.email)+'</b><span class="r'+(canWrite?'':' ro')+'">'+(canWrite?'редактор':'чтение')+'</span><span class="v">v'+VERSION+'</span><span style="opacity:.7">▴</span>';
  b.onclick=function(){open=!open;paint();};
  $('sgRow').appendChild(b);}
function panel(){
  dock();var p=$('sgPanel');if(p.dataset.built)return;p.dataset.built='1';
  p.innerHTML='<h2>Доступ и синхронизация <button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgr"><span class="sgp" id="sgStat">…</span><span class="sgm" id="sgRoom"></span></div>'+
  '<div class="sgm" id="sgWho"></div><div id="sgWhy"></div>'+
  '<div class="sgr" id="sgPres"></div><div class="sgm" id="sgLast">Правок пока не было</div>'+
  '<div class="sgm" id="sgKeys" style="margin-top:6px"></div>'+
  '<div class="sgr"><button class="sgb p" id="sgPull" type="button">Обновить из облака</button>'+
  '<button class="sgb" id="sgPush" type="button">Отправить сейчас</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgb" id="sgBack" type="button" hidden>Восстановить резерв</button>'+
  '<button class="sgb d" id="sgOut" type="button">Выйти</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgApply" type="button" hidden>Применить правку коллеги</button></div>'+
  '<details><summary>Правила базы: кому можно менять</summary><pre id="sgRules"></pre>'+
  '<div class="sgm">Authentication → Users → Add user. Rules: допишите почту в строку .write через || и нажмите Publish.</div></details>'+
  '<div class="sgm" style="margin-top:8px">Модуль v'+VERSION+' · раздел '+DOCKEY+'</div>';
  $('sgHide').onclick=function(){open=false;paint();};
  $('sgPull').onclick=function(){pull(true);};
  $('sgPush').onclick=function(){meta.ts=Date.now();saveMeta();push(true);};
  $('sgCheck').onclick=function(){check(true);};
  $('sgBack').onclick=restoreBackup;
  $('sgOut').onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
  $('sgApply').onclick=function(){if(pending){var d=pending;pending=null;$('sgApply').hidden=true;apply(d,false);}};
  $('sgRules').textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" }\n} } } }';
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){open=false;paint();}});
  document.addEventListener('click',function(e){if(open&&!e.target.closest('#sgDock')){open=false;paint();}});
}
function paint(){
  panel();$('sgPanel').classList.toggle('on',open);
  $('sgRoom').textContent=ROOM+' / '+DOCKEY;
  if(me)$('sgWho').innerHTML='Вы вошли как <b>'+esc(me.email)+'</b>. Режим: <b>'+(canWrite?'редактирование':'только чтение')+'</b>.';
  var kk=$('sgKeys');if(kk)kk.innerHTML='Ключи: '+bundleKeys().map(function(k){return '<b>'+esc(k)+'</b>';}).join(', ');
  var bb=$('sgBack');if(bb)bb.hidden=!lsGet(backKey);
  var w=$('sgWhy');
  if(canWrite){w.className='sgok';w.innerHTML=rightsMsg||'Правки уходят в облако автоматически.Browser без истории сначала забирает общие данные и ничего не публикует сам.';}
  else{w.className='sgbad';w.innerHTML='<b>Сервер запретил изменение.</b> '+esc(rightsMsg)+'<br>1. Rules → нажата кнопка <b>Publish</b>.<br>2. В строке .write стоит именно эта почта.<br>3. Вы вошли этой почтой. Затем «Проверить права».';}
  var l=$('sgLast');if(l)l.textContent=lastBy?('Последняя правка: '+lastBy+' · '+new Date(lastAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'Правок пока не было';
}
function stat(k,t){
  var m={wait:['#e0a53a','Подключение…'],ok:['#3fa66b','В сети · синхронно'],save:['#e0a53a','Отправка…'],off:['#8a94a0','Нет сети · локально'],err:['#d94f3d','Ошибка'],ro:['#d94f3d','Только чтение']}[k]||['#8a94a0','…'];
  var e=$('sgStat');if(e){e.textContent=t||m[1];e.style.background=m[0];}
}
function ini(n){return (n||'?').split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||'').length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$('sgPres');if(!b)return;var cut=Date.now()-45000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgav" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(ini(p.name))+'</span>';}).join(''):'<span class="sgm">никого в сети</span>';}

/* ---------- применение данных ---------- */
function tryHot(keys){
  var ks=Object.keys(keys);
  if(window.SchoolSync&&window.SchoolSync.__bridge&&ks.length){
    try{var v=JSON.parse(keys[ks[0]]);var br=window.SchoolSync.__bridge;
      if(br.valid&&!br.valid(v))return false;br.write(v);br.render();return true;}catch(e){return false;}
  }
  if(ks.length===1){
    try{if(typeof state!=="undefined"){state=JSON.parse(keys[ks[0]]);fillAll();redraw();return true;}}catch(e){}
  }
  return false;
}
function stash(local){
  if(!local)local=readBundle();
  if(Object.keys(local).length)lsSet(backKey,JSON.stringify(local));
}
function restoreBackup(){
  var b=lsGet(backKey);if(!b){toast('Резерв не найден');return;}
  try{
    var keys=JSON.parse(b);
    applying=true;
    Object.keys(keys).forEach(function(k){lsSet(k,keys[k]);});
    lastHash=bundleHash(keys);meta.ts=Date.now();saveMeta();
    applying=false;
    lsDel(backKey);
    push(true);
    toast('Резерв восстановлен и отправлен в облако');
    setTimeout(function(){location.reload();},600);
  }catch(e){applying=false;toast('Не удалось восстановить резерв');}
}
function reloadCount(){try{var o=JSON.parse(sessionStorage.getItem(reloadKey)||'{"n":0,"t":0}');if(Date.now()-o.t>20000)o.n=0;return o;}catch(e){return{n:0,t:0};}}
function softReload(){
  var o=reloadCount();o.n++;o.t=Date.now();
  try{sessionStorage.setItem(reloadKey,JSON.stringify(o));}catch(e){}
  if(o.n>3){
    autoBlocked=true;
    toast('Частые перезагрузки остановлены. Нажмите «Обновить из облака», когда будете готовы.');
    stat('ok');paint();
    return false;
  }
  try{sessionStorage.setItem('sg12-scroll',String(window.pageYOffset));sessionStorage.setItem('sg12-reload','1');}catch(e){}
  location.reload();
  return true;
}
function apply(doc,force){
  var keys=doc.keys||{},h=bundleHash(keys);
  if(!force&&h===lastHash){meta.rev=doc.rev||meta.rev;saveMeta();return true;}
  var local=readBundle();
  if(Object.keys(local).length&&bundleHash(local)!==h)stash(local);
  applying=true;
  try{
    Object.keys(keys).forEach(function(k){lsSet(k,keys[k]);});
    bundleKeys().forEach(function(k){if(keys[k]===undefined&&(BUNDLES[DOCKEY]||[]).indexOf(k)>=0)lsDel(k);});
    lastHash=h;lastCloudDoc=doc;meta.rev=doc.rev||0;meta.ts=doc.updatedAt||Date.now();saveMeta();
    lastBy=doc.by||'коллега';lastAt=meta.ts;
    if(tryHot(keys)){stat('ok');paint();toast('Обновлено: '+(doc.by||'коллега'));return true;}
    return softReload();
  }finally{applying=false;}
}
function queueApply(doc){
  if(autoBlocked){lastCloudDoc=doc;paint();return;}
  if(idle())apply(doc,false);
  else{
    pending=doc;stat('wait','Правка коллеги отложена');var b=$('sgApply');if(b)b.hidden=false;paint();
    clearInterval(idleT);idleT=setInterval(function(){
      if(idle()&&pending){var d=pending;pending=null;var b2=$('sgApply');if(b2)b2.hidden=true;clearInterval(idleT);apply(d,false);}
    },1500);
  }
}
document.addEventListener('focusout',function(){
  if(pending&&idle()){var d=pending;pending=null;var b=$('sgApply');if(b)b.hidden=true;apply(d,false);}
});
document.addEventListener('visibilitychange',function(){
  if(!document.hidden&&pending&&idle()){var d=pending;pending=null;var b=$('sgApply');if(b)b.hidden=true;apply(d,false);}
  if(!document.hidden&&pendingLocal&&idle())adoptLocal();
});

/* ---------- отправка ---------- */
function push(force){
  if(IS_HUB||!connected||!ref)return;
  if(!canWrite){stat('ro');return;}
  if(Date.now()<graceUntil){clearTimeout(pushT);pushT=setTimeout(function(){push(force);},graceUntil-Date.now()+250);return;}
  var keys=readBundle();
  if(!Object.keys(keys).length){stat('ok');return;}
  var myHash=bundleHash(keys);
  stat('save');
  clearTimeout(watchT);
  watchT=setTimeout(function(){stat('err','Сервер не ответил за 12 секунд');toast('Отправка не завершилась: проверьте сеть и повторите.');},12000);
  ref.once('value').then(function(snap){
    var doc=snap.val();
    if(doc&&doc.keys){
      var ch=bundleHash(doc.keys);
      if(ch===myHash){clearTimeout(watchT);meta.rev=doc.rev||meta.rev;lastHash=myHash;saveMeta();stat('ok');paint();return;}
      if(!force&&meta.rev===0){clearTimeout(watchT);stash();apply(doc,true);toast('Загружены общие данные; прежняя локальная копия в резерве');return;}
      if(!force&&(doc.updatedAt||0)>meta.ts&&doc.device!==device){clearTimeout(watchT);apply(doc,false);toast('В облаке данные новее: загружена версия коллеги');return;}
    }
    var rev=Math.max((doc&&doc.rev)||0,meta.rev||0)+1,ts=Math.max(meta.ts||0,Date.now());
    return ref.set({keys:keys,rev:rev,updatedAt:ts,by:me?me.email:'?',device:device}).then(function(){
      clearTimeout(watchT);
      meta.rev=rev;meta.ts=ts;lastHash=myHash;saveMeta();
      lastBy=(me?me.email:'')+' (вы)';lastAt=ts;
      stat('ok');paint();toast('Отправлено в облако: '+DOCKEY);
      if(bc)try{bc.postMessage({h:myHash});}catch(e){}
    });
  }).catch(function(err){
    clearTimeout(watchT);
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;rightsMsg=m;document.body.classList.add('sg-ro');chip();paint();stat('ro');toast('Сервер запретил запись: адрес не в списке редакторов');}
    else{rightsMsg='Ошибка отправки: '+m;paint();stat('err');toast('Ошибка отправки: '+m);}
  });
}
function onLocalWrite(){
  if(applying)return;
  var h=bundleHash(readBundle());
  if(h===lastHash)return;
  lastHash=h;
  if(Date.now()<graceUntil)return;
  meta.ts=Date.now();saveMeta();
  if(!connected){stat('off');return;}
  stat('save');clearTimeout(pushT);pushT=setTimeout(function(){push(false);},1000);
}
Storage.prototype.setItem=function(k,v){
  rawSet.call(this,k,v);
  try{
    if(IS_HUB||this!==localStorage||excluded(k)||applying)return;
    var ks=bundleKeys();
    if(ks.indexOf(k)<0){if(looksLikeState(v))learned.push(k);else return;}
    onLocalWrite();
  }catch(e){}
};
Storage.prototype.removeItem=function(k){
  rawDel.call(this,k);
  try{if(!IS_HUB&&this===localStorage&&!excluded(k)&&bundleKeys().indexOf(k)>=0)onLocalWrite();}catch(e){}
};

/* ---------- приём ---------- */
function reconcile(doc){
  var local=readBundle(),localEmpty=Object.keys(local).length===0;
  if(!doc||!doc.keys||!Object.keys(doc.keys).length){
    if(!localEmpty&&meta.rev===0)setTimeout(function(){push(false);},4200);
    else if(!localEmpty)push(false);
    return;
  }
  lastCloudDoc=doc;
  var h=bundleHash(doc.keys);
  if(h===lastHash){meta.rev=doc.rev||meta.rev;saveMeta();stat(canWrite?'ok':'ro');return;}
  if(localEmpty||meta.rev===0){apply(doc,true);return;}
  if((doc.updatedAt||0)>=meta.ts)queueApply(doc);else push(false);
}
function onRemote(doc){
  if(IS_HUB)return;
  if(firstRemote){firstRemote=false;reconcile(doc);return;}
  if(!doc||!doc.keys)return;
  if(doc.device===device){meta.rev=doc.rev||meta.rev;lastHash=bundleHash(doc.keys);saveMeta();stat('ok');paint();return;}
  lastCloudDoc=doc;
  var h=bundleHash(doc.keys);
  if(h===lastHash){meta.rev=doc.rev||meta.rev;saveMeta();stat(canWrite?'ok':'ro');return;}
  if((doc.updatedAt||0)>=meta.ts)queueApply(doc);else push(false);
}
function adoptLocal(){
  pendingLocal=false;
  var h=bundleHash(readBundle());
  if(h===lastHash)return;
  lastHash=h;
  if(tryHot(readBundle())){paint();toast('Обновлено из соседней вкладки');return;}
  softReload();
}
window.addEventListener('storage',function(e){
  if(IS_HUB||applying||autoBlocked)return;
  if(!e.key||bundleKeys().indexOf(e.key)<0)return;
  var h=bundleHash(readBundle());
  if(h===lastHash)return;
  lastHash=h;
  if(idle())adoptLocal();
  else{pendingLocal=true;clearInterval(idleT);idleT=setInterval(function(){if(idle()&&pendingLocal){clearInterval(idleT);adoptLocal();}},1200);}
});
function pull(manual){
  if(!ref){if(manual)toast('Облако не подключено');return;}
  if(manual)stat('save');
  ref.once('value').then(function(s){
    var doc=s.val();
    if(!doc||!doc.keys){if(manual){stat('ok');toast('В облаке пока пусто. Нажмите «Отправить сейчас» на компьютере с полными данными.');}return;}
    var h=bundleHash(doc.keys);
    if(h===lastHash){meta.rev=doc.rev||meta.rev;saveMeta();stat('ok');if(manual)toast('У вас уже последняя версия');return;}
    lastCloudDoc=doc;
    apply(doc,true);
    if(manual)toast('Загружено из облака');
  }).catch(function(e){stat('err');if(manual)toast('Ошибка чтения облака: '+((e&&e.message)||''));});
}

/* ---------- Firebase ---------- */
function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('Не загрузился '+src));};document.head.appendChild(s);});}
function fb(){
  if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b='https://www.gstatic.com/firebasejs/10.12.2/';
  return load(b+'firebase-app-compat.js').then(function(){return load(b+'firebase-auth-compat.js');}).then(function(){return load(b+'firebase-database-compat.js');});
}
function check(manual){
  if(!db||!me){rightsMsg='База не инициализирована';paint();if(manual)toast(rightsMsg);return Promise.resolve();}
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  return p.set(Date.now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){canWrite=true;rightsMsg='Сервер подтвердил право изменения для '+me.email+'.';document.body.classList.remove('sg-ro');chip();paint();stat('ok');if(manual)toast('Права подтверждены: режим редактора');})
  .catch(function(err){
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;rightsMsg=m;document.body.classList.add('sg-ro');chip();paint();stat('ro');}
    else{rightsMsg='Проверка не выполнена ('+m+'). Редактирование доступно.';paint();}
    if(manual)toast(m);
  });
}
function detach(){
  connected=false;clearInterval(beat);clearInterval(pullT);clearTimeout(pushT);clearTimeout(watchT);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  try{if(bc)bc.close();}catch(e){}
  ref=presRef=presList=infoRef=null;bc=null;
}
function attach(){
  if(!db||!me||IS_HUB)return;
  detach();
  var root=db.ref('rooms/'+ROOM);
  presList=root.child('presence');presRef=presList.child(device);connected=true;
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});
  beat=setInterval(function(){if(connected&&presRef)presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});},20000);
  presList.on('value',function(s){pres(s.val());},function(){});
  ref=root.child(DOCKEY);
  ref.on('value',function(s){onRemote(s.val());},function(err){rightsMsg='Нет доступа к данным: '+((err&&err.message)||'отказ');paint();stat('err');});
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){stat(s.val()?(canWrite?(pushT?'save':'ok'):'ro'):'off');});
  pullT=setInterval(function(){if(connected&&!pending&&!applying&&!autoBlocked)pull(false);},25000);
  try{
    bc=new BroadcastChannel('sg12-'+DOCKEY);
    bc.onmessage=function(e){
      var h=e.data&&e.data.h;if(!h||h===lastHash)return;
      lastHash=h;
      if(idle())adoptLocal();else pendingLocal=true;
    };
  }catch(e){bc=null;}
}

/* ---------- старт ---------- */
function start(){
  loadMeta();gate();dock();homeBtn();
  lastHash=bundleHash(readBundle());
  try{
    if(sessionStorage.getItem('sg12-reload')){
      sessionStorage.removeItem('sg12-reload');
      var y=parseInt(sessionStorage.getItem('sg12-scroll')||'0',10);
      sessionStorage.removeItem('sg12-scroll');
      setTimeout(function(){window.scrollTo(0,y);},120);
    }
  }catch(e){}
  fb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    firebase.auth().onAuthStateChanged(function(u){
      if(!u){me=null;detach();document.body.classList.remove('sg-ro');
        var c=$('sgChip');if(c)c.remove();var p=$('sgPanel');if(p)p.classList.remove('on');open=false;gate();return;}
      me=u;canWrite=true;rightsMsg='';document.body.classList.remove('sg-ro');
      ungate();panel();chip();paint();stat('wait');
      attach();check(false);
      document.dispatchEvent(new CustomEvent('sg:ready',{detail:{email:me.email,canWrite:canWrite}}));
    });
  }).catch(function(e){gate();gerr(e.message||String(e));});
  window.addEventListener('beforeunload',function(){
    if(IS_HUB||!connected||!canWrite)return;
    if(Date.now()<graceUntil)return;
    var h=bundleHash(readBundle());
    if(h!==lastHash){lastHash=h;meta.ts=Date.now();saveMeta();push(true);}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},open:function(){open=true;paint();},pull:function(){pull(true);},push:function(){meta.ts=Date.now();saveMeta();push(true);},check:function(){return check(true);},restore:restoreBackup};
window.SchoolSync={version:VERSION,register:function(o){window.SchoolSync.__bridge=o;}};
})();
