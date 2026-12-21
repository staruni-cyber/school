/* ============================================================
   school-guard.js · версия 8
   Вход + облачная синхронизация ЛЮБОГО дашборда раздела /school/
   + синхронизация между вкладками одного браузера.
   Подключение в <head>: <script src="school-guard.js?v=8"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SG8__)return; window.__SG8__=true;

var VERSION=8;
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
var DOCKEY=/plan/.test(PAGE)?'plan':/diagnost/.test(PAGE)?'diagnostics':/audit|marks/.test(PAGE)?'audit':/attend|propusk/.test(PAGE)?'attendance':'events';
var KNOWN={plan:'schoolPlanDashboard.v4',events:'school-events-v4',diagnostics:'diagcal-dashboard-v4',audit:'audit-markov-v9'};
var dataKey=IS_HUB?null:(KNOWN[DOCKEY]||null);

var device;
try{device=sessionStorage.getItem('sg8-device');if(!device){device='d'+Math.random().toString(36).slice(2,10);sessionStorage.setItem('sg8-device',device);}}
catch(e){device='d'+Math.random().toString(36).slice(2,10);}

var me=null,db=null,ref=null,presRef=null,presList=null,infoRef=null;
var connected=false,canWrite=true,open=false,bridge=null;
var rev=0,lastHash='',localTs=0,suppressUntil=0,pending=null,pushT=null,beat=null,toastT=null;
var rightsMsg='',lastBy='',lastAt=0;

var rawSet=Storage.prototype.setItem;
var rawGet=Storage.prototype.getItem;
var rawDel=Storage.prototype.removeItem;
function lsSet(k,v){try{rawSet.call(localStorage,k,v);}catch(e){}}
function lsGet(k){try{return rawGet.call(localStorage,k);}catch(e){return null;}}

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function hash(s){var h=5381,i=String(s).length;while(i)h=(h*33)^String(s).charCodeAt(--i);return (h>>>0).toString(36)+':'+String(s).length;}
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function drawerOpen(){var d=document.querySelector('#drawer.open,#dw.open,.drawer.open');return !!d;}
function idle(){return !typing()&&!drawerOpen();}
function metaK(){return 'sg8-meta-'+DOCKEY;}
function loadMeta(){try{var m=JSON.parse(lsGet(metaK()));if(m){rev=m.rev||0;localTs=m.ts||0;}}catch(e){}}
function saveMeta(){lsSet(metaK(),JSON.stringify({rev:rev,ts:localTs}));}
function ownKey(k){return /^sg8-/.test(k)||/^sg7-/.test(k)||k.indexOf('school-sync')===0||k.indexOf('school-hub')===0;}

/* ---------- мост от дашборда (необязательно) ---------- */
window.SchoolSync={
  register:function(o){bridge=o;if(o&&o.key)dataKey=KNOWN[o.key]||dataKey;},
  version:VERSION
};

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
"#sgChip{display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border:none;border-radius:999px;padding:8px 14px;font:inherit;font-size:12.5px;box-shadow:0 10px 28px rgba(8,20,34,.45);cursor:pointer}"+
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
"#sgPanel pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
"#sgPanel details summary{cursor:pointer;font-size:12.5px;color:#1f6391;font-weight:600;margin:8px 0}"+
"body.sg-ro table.plan input,body.sg-ro table.plan textarea,body.sg-ro .resp-cell,body.sg-ro .cell-in .caret,"+
"body.sg-ro .edit-only,body.sg-ro #panel input,body.sg-ro #panel select,body.sg-ro #panel button,"+
"body.sg-ro .people-tools,body.sg-ro #peopleGrid input,body.sg-ro #venuesList input,body.sg-ro .brk-form,"+
"body.sg-ro #drawer input,body.sg-ro #drawer textarea,body.sg-ro #drawer select,body.sg-ro .dw-foot .btn,"+
"body.sg-ro #controlPanel,body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro #rail .rfoot{pointer-events:none;opacity:.5}"+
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
  '<div class="note">Учётные записи выдаёт администратор. Вход действует на все страницы раздела, правки синхронизируются между сотрудниками и вкладками.</div></div>';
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
function baseUrl(){var s=document.querySelector('script[src*="school-guard.js"]');
  if(s&&s.src)return s.src.replace(/[?#].*$/,'').replace(/[^/]*$/,'');return location.origin+'/school/';}
function dock(){var d=$('sgDock');if(d)return d;d=document.createElement('div');d.id='sgDock';
  d.innerHTML='<div id="sgPanel"></div><div id="sgRow"></div>';document.body.appendChild(d);return d;}
function homeBtn(){dock();if(IS_HUB||$('sgHome'))return;
  var a=document.createElement('a');a.id='sgHome';a.href=baseUrl();a.title='Вернуться на главную';
  a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>На главную';
  $('sgRow').appendChild(a);}
function chip(){dock();homeBtn();var o=$('sgChip');if(o)o.remove();if(!me)return;
  var b=document.createElement('button');b.id='sgChip';b.type='button';b.title='Доступ и синхронизация';
  b.innerHTML='<b>'+esc(me.email)+'</b><span class="r'+(canWrite?'':' ro')+'">'+(canWrite?'редактор':'чтение')+'</span><span class="v">v'+VERSION+'</span><span style="opacity:.7">▴</span>';
  b.onclick=function(){open=!open;paint();};$('sgRow').appendChild(b);}
function panel(){
  dock();var p=$('sgPanel');if(p.dataset.built)return;p.dataset.built='1';
  p.innerHTML='<h2>Доступ и синхронизация <button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgr"><span class="sgp" id="sgStat">…</span><span class="sgm" id="sgRoom"></span></div>'+
  '<div class="sgm" id="sgWho"></div><div id="sgWhy"></div>'+
  '<div class="sgr" id="sgPres"></div><div class="sgm" id="sgLast">Правок пока не было</div>'+
  '<div class="sgr"><button class="sgb p" id="sgPull" type="button">Обновить из облака</button>'+
  '<button class="sgb" id="sgPush" type="button">Отправить сейчас</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgb d" id="sgOut" type="button">Выйти</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgApply" type="button" hidden>Применить правку коллеги</button></div>'+
  '<details><summary>Как разрешить сотруднику менять данные</summary><pre id="sgRules"></pre>'+
  '<div class="sgm">Authentication → Users → Add user. Rules: допишите почту в строку .write через || и нажмите Publish.</div></details>'+
  '<div class="sgm" style="margin-top:8px">Модуль v'+VERSION+' · раздел '+DOCKEY+' · хранилище '+(dataKey||'определяется')+'</div>';
  $('sgHide').onclick=function(){open=false;paint();};
  $('sgPull').onclick=function(){pull(true);};
  $('sgPush').onclick=function(){localTs=Date.now();push();};
  $('sgCheck').onclick=function(){check(true);};
  $('sgOut').onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
  $('sgApply').onclick=function(){if(pending){var d=pending;pending=null;$('sgApply').hidden=true;apply(d);}};
  $('sgRules').textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" }\n} } } }';
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){open=false;paint();}});
  document.addEventListener('click',function(e){if(open&&!e.target.closest('#sgDock')){open=false;paint();}});
}
function paint(){
  panel();$('sgPanel').classList.toggle('on',open);
  $('sgRoom').textContent=ROOM+' / '+DOCKEY;
  if(me)$('sgWho').innerHTML='Вы вошли как <b>'+esc(me.email)+'</b>. Режим: <b>'+(canWrite?'редактирование':'только чтение')+'</b>.';
  var w=$('sgWhy');
  if(canWrite){w.className='sgok';w.innerHTML=rightsMsg||'Правки уходят в облако автоматически и приходят коллегам. Между вкладками одного браузера данные тоже обновляются.';}
  else{w.className='sgbad';w.innerHTML='<b>Сервер запретил изменение.</b> '+esc(rightsMsg)+'<br>1. Rules → нажата кнопка <b>Publish</b>.<br>2. В строке .write стоит именно эта почта.<br>3. Вы вошли этой почтой. Затем нажмите «Проверить права».';}
  var l=$('sgLast');
  if(l)l.textContent=lastBy?('Последняя правка: '+lastBy+' · '+new Date(lastAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'Правок пока не было';
}
function stat(k,t){
  var m={wait:['#e0a53a','Подключение…'],ok:['#3fa66b','В сети · синхронно'],save:['#e0a53a','Отправка…'],off:['#8a94a0','Нет сети · локально'],err:['#d94f3d','Ошибка'],ro:['#d94f3d','Только чтение'],local:['#3d8bd4','Между вкладками']}[k]||['#8a94a0','…'];
  var e=$('sgStat');if(e){e.textContent=t||m[1];e.style.background=m[0];}
}
function ini(n){return (n||'?').split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||'').length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$('sgPres');if(!b)return;var cut=Date.now()-45000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgav" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(ini(p.name))+'</span>';}).join(''):'<span class="sgm">никого в сети</span>';}

/* ---------- применение и отправка ---------- */
function currentValue(){return dataKey?lsGet(dataKey):null;}
function apply(doc){
  if(!dataKey||!doc||!doc.v)return;
  suppressUntil=Date.now()+1500;
  lsSet(dataKey,doc.v);
  lastHash=hash(doc.v);rev=doc.rev||rev;localTs=doc.updatedAt||Date.now();saveMeta();
  lastBy=doc.by||'коллега';lastAt=localTs;
  var obj=null;try{obj=JSON.parse(doc.v);}catch(e){}
  if(bridge&&obj&&(!bridge.valid||bridge.valid(obj))){
    try{bridge.write(obj);bridge.render();paint();toast('Обновлено: '+(doc.by||'коллега'));return;}catch(e){}
  }
  try{
    if(typeof state!=='undefined'&&obj){state=obj;
      if(typeof fillInputs==='function')fillInputs();
      if(typeof fillSettings==='function')fillSettings();
      if(typeof fillThemeInputs==='function')fillThemeInputs();
      if(typeof refresh==='function')refresh();
      paint();toast('Обновлено: '+(doc.by||'коллега'));return;}
  }catch(e){}
  softReload();
}
function softReload(){
  try{sessionStorage.setItem('sg8-scroll',String(window.pageYOffset));sessionStorage.setItem('sg8-reload','1');}catch(e){}
  location.reload();
}
function queueApply(doc){
  if(idle())apply(doc);
  else{pending=doc;stat('wait','Правка коллеги отложена');var b=$('sgApply');if(b)b.hidden=false;paint();}
}
document.addEventListener('focusout',function(){
  if(pending&&idle()){var d=pending;pending=null;var b=$('sgApply');if(b)b.hidden=true;apply(d);}
});
function push(){
  if(IS_HUB||!connected||!ref||!dataKey||!canWrite)return;
  if(Date.now()<suppressUntil)return;
  var v=currentValue();if(!v)return;
  stat('save');
  var ts=localTs||Date.now();
  ref.transaction(function(cur){
    return {v:v,rev:Math.max(cur?(cur.rev||0):0,rev||0)+1,updatedAt:ts,by:me?me.email:'?',device:device};
  },function(err,ok,snap){
    if(err){
      var m=(err.code?err.code+': ':'')+(err.message||'отказ');
      if(/permission/i.test(m)){canWrite=false;rightsMsg=m;document.body.classList.add('sg-ro');chip();paint();stat('ro');toast('Сервер отклонил запись: адрес не в списке редакторов.');}
      else{rightsMsg='Ошибка записи: '+m;paint();stat('err');}
      return;
    }
    if(ok&&snap.val()){rev=snap.val().rev;saveMeta();lastBy=(me?me.email:'вы')+' (вы)';lastAt=ts;paint();stat('ok');}
  });
}
function onLocalWrite(v){
  var h=hash(v);
  if(h===lastHash)return;
  lastHash=h;
  if(Date.now()<suppressUntil)return;
  localTs=Date.now();saveMeta();
  if(!connected){stat('local');return;}
  clearTimeout(pushT);pushT=setTimeout(push,700);
}
Storage.prototype.setItem=function(k,v){
  rawSet.call(this,k,v);
  try{
    if(this!==localStorage||IS_HUB)return;
    if(ownKey(k))return;
    if(!dataKey){if(typeof v==='string'&&v.length>60&&v.charAt(0)==='{')dataKey=k;else return;}
    if(k!==dataKey)return;
    onLocalWrite(String(v));
  }catch(e){}
};
window.addEventListener('storage',function(e){
  if(IS_HUB||!dataKey||e.key!==dataKey||!e.newValue)return;
  var h=hash(e.newValue);if(h===lastHash)return;
  lastHash=h;suppressUntil=Date.now()+1500;
  queueApply({v:e.newValue,rev:rev,updatedAt:Date.now(),by:'другая вкладка'});
});

/* ---------- Firebase ---------- */
function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('Не загрузился '+src));};document.head.appendChild(s);});}
function fb(){
  if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b='https://www.gstatic.com/firebasejs/10.12.2/';
  return load(b+'firebase-app-compat.js').then(function(){return load(b+'firebase-auth-compat.js');}).then(function(){return load(b+'firebase-database-compat.js');});
}
function check(manual){
  if(!db||!me){rightsMsg='База не инициализирована.';paint();if(manual)toast(rightsMsg);return Promise.resolve();}
  var p=db.ref('rooms/'+ROOM+'/probe/'+me.uid);
  return p.set(Date.now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){
    canWrite=true;rightsMsg='Сервер подтвердил право изменения для '+me.email+'.';
    document.body.classList.remove('sg-ro');chip();paint();stat('ok');
    if(manual)toast('Права подтверждены: режим редактора.');
  }).catch(function(err){
    var m=(err&&err.code?err.code+': ':'')+((err&&err.message)||'отказ');
    if(/permission/i.test(m)){canWrite=false;rightsMsg=m;document.body.classList.add('sg-ro');chip();paint();stat('ro');}
    else{rightsMsg='Проверка не выполнена ('+m+'). Редактирование доступно.';paint();}
    if(manual)toast(m);
  });
}
function remote(doc){
  if(IS_HUB||!dataKey)return;
  if(!doc||!doc.v){if(currentValue())push();return;}
  if(doc.device===device){rev=doc.rev||rev;saveMeta();stat('ok');return;}
  var h=hash(doc.v);
  if(h===lastHash){rev=doc.rev||rev;saveMeta();stat('ok');return;}
  if((doc.updatedAt||0)>localTs)queueApply(doc);
  else push();
}
function pull(manual){
  if(!ref){if(manual)toast('Облако не подключено.');return;}
  ref.once('value').then(function(s){
    var d=s.val();
    if(!d||!d.v){if(manual)toast('В облаке пока пусто — отправьте свои данные кнопкой «Отправить сейчас».');return;}
    if(hash(d.v)===lastHash){if(manual)toast('У вас уже последняя версия.');return;}
    queueApply(d);
  }).catch(function(e){if(manual)toast(e.message||'Ошибка чтения');});
}
function detach(){
  connected=false;clearInterval(beat);clearTimeout(pushT);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=presRef=presList=infoRef=null;
}
function attach(){
  if(!db||!me)return;
  detach();
  var root=db.ref('rooms/'+ROOM);
  presList=root.child('presence');presRef=presList.child(device);connected=true;
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});
  beat=setInterval(function(){if(connected&&presRef)presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});},20000);
  presList.on('value',function(s){pres(s.val());},function(){});
  if(!IS_HUB&&dataKey){
    ref=root.child(DOCKEY);
    ref.on('value',function(s){remote(s.val());},function(err){rightsMsg='Нет доступа к данным: '+((err&&err.message)||'отказ');paint();stat('err');});
  }
  infoRef=db.ref('.info/connected');
  infoRef.on('value',function(s){stat(s.val()?(canWrite?'ok':'ro'):'off');});
}
function start(){
  loadMeta();gate();dock();homeBtn();
  var v=currentValue();lastHash=v?hash(v):'';
  try{
    if(sessionStorage.getItem('sg8-reload')){
      sessionStorage.removeItem('sg8-reload');
      var y=parseInt(sessionStorage.getItem('sg8-scroll')||'0',10);
      sessionStorage.removeItem('sg8-scroll');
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
  window.addEventListener('beforeunload',function(){if(connected&&canWrite&&dataKey&&Date.now()>suppressUntil){var val=currentValue();if(val&&hash(val)!==lastHash)push();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},open:function(){open=true;paint();},pull:function(){pull(true);}};
})();
