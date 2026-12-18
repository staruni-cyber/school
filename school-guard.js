/* ============================================================
   school-guard.js  ·  версия 7
   Замок на всех страницах /school/ + синхронизация + кнопка «На главную».
   Подключение в <head> каждой страницы:
   <script src="school-guard.js?v=7"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__SG7__)return; window.__SG7__=true;

var VERSION=7;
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

document.documentElement.classList.add("sg-lock");

var me=null,db=null,ref=null,presRef=null,presList=null,infoRef=null;
var canWrite=true,applying=false,hooked=false,connected=false,open=false;
var rightsMsg="",pending=null,lastEdit=0,timer=null,beat=null,toastT=null;
var device="d"+Math.random().toString(36).slice(2,10);
var KEY=/diagnostics/i.test(location.pathname)?"diagnostics":(/audit|marks/i.test(location.pathname)?"audit":"events");
var rev=0,dirty=false;

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function clone(o){return JSON.parse(JSON.stringify(o));}
function live(){try{return typeof state!=="undefined"&&state?true:false;}catch(e){return false;}}
function metaK(){return "sg7-meta-"+KEY;}
function loadMeta(){try{var m=JSON.parse(localStorage.getItem(metaK()));if(m){rev=m.rev||0;dirty=!!m.dirty;}}catch(e){}}
function saveMeta(){try{localStorage.setItem(metaK(),JSON.stringify({rev:rev,dirty:dirty}));}catch(e){}}
function fillAll(){try{if(typeof fillInputs==="function")fillInputs();if(typeof fillSettings==="function")fillSettings();if(typeof fillThemeInputs==="function")fillThemeInputs();}catch(e){}}
function redraw(){try{if(typeof refresh==="function")refresh();}catch(e){}}

function baseUrl(){
  var s=document.querySelector('script[src*="school-guard.js"]');
  if(s&&s.src)return s.src.replace(/[?#].*$/,"").replace(/[^/]*$/,"");
  return location.origin+"/school/";
}
function isHub(){
  var p=location.pathname.replace(/\/+$/,"");
  return p===""||/\/school$/.test(p)||/\/index\.html$/.test(p);
}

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
"#sgCard input:focus{outline:2px solid #3498db}"+
"#sgGo{width:100%;margin-top:16px;font:inherit;font-size:15px;font-weight:700;padding:12px;border:none;border-radius:11px;cursor:pointer;background:linear-gradient(120deg,#1f6391,#2980b9);color:#fff}"+
"#sgGo:disabled{opacity:.6}"+
"#sgErr{display:none;margin-top:12px;background:#fdecea;border:1px solid #f5c6cb;color:#c0392b;border-radius:10px;padding:9px 12px;font-size:13px}"+
"#sgErr.on{display:block}"+
"#sgCard .note{margin-top:14px;font-size:11.5px;color:#8a94a0;line-height:1.5;border-top:1px dashed #e5e9ef;padding-top:10px}"+
"#sgDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;flex-direction:column;gap:8px;align-items:flex-start;max-width:min(92vw,430px)}"+
"#sgRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}"+
"#sgHome{display:inline-flex;align-items:center;gap:7px;background:#fff;border:1px solid #CBD8E6;color:#22334A;border-radius:999px;"+
 "padding:8px 14px;font:600 12.5px inherit;text-decoration:none;box-shadow:0 8px 22px rgba(8,20,34,.18);transition:.16s;white-space:nowrap}"+
"#sgHome:hover{border-color:#3E8ED0;color:#2F6FB2;transform:translateY(-1px)}"+
"#sgHome svg{width:15px;height:15px;flex:none}"+
"#sgChip{display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border:none;border-radius:999px;padding:8px 14px;"+
 "font:inherit;font-size:12.5px;box-shadow:0 10px 28px rgba(8,20,34,.45);cursor:pointer;max-width:min(92vw,430px)}"+
"#sgChip:hover{background:#2b4055}"+
"#sgChip b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
"#sgChip .r{font-size:11px;padding:2px 9px;border-radius:999px;background:#3fa66b;font-weight:700;flex:none}"+
"#sgChip .r.ro{background:#d94f3d}"+
"#sgChip .v{font-size:10px;opacity:.6;flex:none}"+
"#sgPanel{width:min(370px,92vw);max-height:min(62vh,540px);overflow:auto;background:#fff;border:1px solid #dfe6ec;border-radius:14px;"+
 "padding:15px 17px;box-shadow:0 24px 60px rgba(8,20,34,.34);display:none;scrollbar-width:thin;scrollbar-color:#2980b9 #f4f6f8}"+
"#sgPanel.on{display:block;animation:sgIn .2s both}"+
"#sgPanel::-webkit-scrollbar{width:10px}#sgPanel::-webkit-scrollbar-track{background:#f4f6f8;border-radius:8px}"+
"#sgPanel::-webkit-scrollbar-thumb{background:#2980b9;border-radius:8px;border:2px solid #f4f6f8}"+
"#sgPanel h2{margin:0 0 8px;font-size:15px;color:#1f6391;display:flex;justify-content:space-between;gap:8px;align-items:center}"+
"#sgPanel h2 button{border:none;background:#f4f6f8;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:12px;color:#68788a}"+
".sgp{display:inline-block;color:#fff;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:700;background:#8a94a0}"+
".sgm{color:#68788a;font-size:12px}"+
".sgr{display:flex;gap:6px;align-items:center;margin:8px 0;flex-wrap:wrap}"+
".sgb{font:inherit;font-size:12.5px;border-radius:8px;padding:7px 12px;cursor:pointer;border:1px solid #dfe6ec;background:#fff;color:#22313f}"+
".sgb:hover{background:#f4f8fc}.sgb.p{background:#2980b9;border-color:#2980b9;color:#fff;font-weight:600}.sgb.d{color:#c0392b;border-color:#f0c8c2}"+
".sgok{color:#1c6b45;background:#eaf7f0;border:1px solid #bfe3cf;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgbad{color:#8a3a12;background:#fff6e8;border:1px solid #f0d9ae;border-radius:9px;padding:9px 11px;font-size:11.5px;line-height:1.55;margin-top:8px}"+
".sgav{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:10.5px;font-weight:700;margin-right:4px;border:2px solid #fff}"+
"#sgPanel details summary{cursor:pointer;font-size:12.5px;color:#1f6391;font-weight:600;margin:8px 0}"+
"#sgPanel pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
"body.sg-ro #drawer input,body.sg-ro #drawer select,body.sg-ro #drawer textarea,"+
"body.sg-ro #drawer button:not(#mClose):not(#dClose):not([data-a='dclose']),"+
"body.sg-ro #controlPanel input,body.sg-ro #controlPanel select,body.sg-ro #controlPanel textarea,body.sg-ro #controlPanel button,"+
"body.sg-ro #themePanel input,body.sg-ro #themePanel select,body.sg-ro #themePanel textarea,body.sg-ro #themePanel button,"+
"body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList,"+
"body.sg-ro #sectionsList,body.sg-ro #mEvents,body.sg-ro .drawer-actions,"+
"body.sg-ro [data-a='clear'],body.sg-ro [data-a='clear-j'],body.sg-ro [data-a='frm'],body.sg-ro [data-a='year-del'],"+
"body.sg-ro [data-a='demo'],body.sg-ro .rfoot,body.sg-ro .stb{pointer-events:none;opacity:.45}"+
"#sgToast{position:fixed;left:50%;bottom:20px;transform:translate(-50%,16px);z-index:10000;background:#20303f;color:#fff;border-radius:12px;"+
 "padding:11px 15px;font-size:13px;opacity:0;pointer-events:none;transition:all .25s;max-width:min(560px,92vw);box-shadow:0 14px 40px rgba(8,20,34,.4)}"+
"#sgToast.on{opacity:1;transform:translate(-50%,0)}"+
"@media(max-width:720px){#sgDock{left:10px;bottom:10px}#sgChip b{max-width:130px}}";
document.head.appendChild(st);

function toast(m){var t=$("sgToast");if(!t){t=document.createElement("div");t.id="sgToast";document.body.appendChild(t);}t.textContent=m;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove("on");},7000);}

function gate(){
  if($("sgGate"))return;
  document.documentElement.classList.add("sg-lock");
  var g=document.createElement("div");g.id="sgGate";
  g.innerHTML='<div id="sgCard"><h1>Рабочие инструменты школы</h1><div class="sub">Защищённый раздел · вход для сотрудников</div>'+
  '<label>Электронная почта</label><input id="sgEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
  '<label>Пароль</label><input id="sgPass" type="password" autocomplete="current-password">'+
  '<button id="sgGo">Войти</button><div id="sgErr"></div>'+
  '<div class="note">Учётные записи выдаёт администратор. Вход действует на все страницы раздела. Право изменения проверяется сервером.</div></div>';
  document.body.appendChild(g);
  $("sgGo").onclick=signIn;
  $("sgPass").addEventListener("keydown",function(e){if(e.key==="Enter")signIn();});
  $("sgEmail").addEventListener("keydown",function(e){if(e.key==="Enter")$("sgPass").focus();});
  setTimeout(function(){var e=$("sgEmail");if(e)e.focus();},50);
}
function gerr(m){var e=$("sgErr");if(e){e.textContent=m;e.classList.add("on");}}
function ungate(){document.documentElement.classList.remove("sg-lock");var g=$("sgGate");if(g)g.remove();}
function signIn(){
  var e=$("sgEmail").value.trim(),p=$("sgPass").value;
  if(!e||!p){gerr("Введите почту и пароль.");return;}
  var b=$("sgGo");b.disabled=true;b.textContent="Проверяем…";
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||"";
    gerr(c==="auth/too-many-requests"?"Слишком много попыток. Подождите немного.":
      (c==="auth/wrong-password"||c==="auth/user-not-found"||c==="auth/invalid-credential")?"Неверная почта или пароль.":(err.message||"Ошибка входа"));
    b.disabled=false;b.textContent="Войти";
  });
}

function dock(){
  var d=$("sgDock");
  if(d)return d;
  d=document.createElement("div");d.id="sgDock";
  d.innerHTML='<div id="sgPanel"></div><div id="sgRow"></div>';
  document.body.appendChild(d);
  return d;
}
function homeBtn(){
  dock();
  if(isHub()||$("sgHome"))return;
  var a=document.createElement("a");
  a.id="sgHome";a.href=baseUrl();a.title="Вернуться на главную страницу раздела";
  a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>На главную';
  $("sgRow").appendChild(a);
}
function chip(){
  dock();homeBtn();
  var o=$("sgChip");if(o)o.remove();
  if(!me)return;
  var b=document.createElement("button");b.id="sgChip";b.type="button";
  b.title="Доступ, синхронизация, импорт";
  b.innerHTML='<b>'+esc(me.email)+'</b><span class="r'+(canWrite?"":" ro")+'">'+(canWrite?"редактор":"чтение")+'</span><span class="v">v'+VERSION+'</span><span style="opacity:.7">▴</span>';
  b.onclick=function(){open=!open;paint();};
  $("sgRow").appendChild(b);
}
function panel(){
  dock();
  var p=$("sgPanel");
  if(p.dataset.built)return;
  p.dataset.built="1";
  p.innerHTML='<h2>Доступ и синхронизация <button id="sgHide" type="button">скрыть</button></h2>'+
  '<div class="sgr"><span class="sgp" id="sgStat">…</span><span class="sgm" id="sgRoom"></span></div>'+
  '<div class="sgm" id="sgWho"></div><div id="sgWhy"></div>'+
  '<div class="sgr" id="sgPres"></div><div class="sgm" id="sgLast">Правок пока не было</div>'+
  '<div class="sgr"><button class="sgb p" id="sgCheck" type="button">Проверить права</button>'+
  '<button class="sgb" id="sgSend" type="button">Отправить сейчас</button></div>'+
  '<div class="sgr"><button class="sgb" id="sgImp" type="button">Импорт JSON</button>'+
  '<button class="sgb d" id="sgOut" type="button">Выйти</button><input type="file" id="sgFile" accept=".json,application/json" hidden></div>'+
  '<div class="sgr"><button class="sgb" id="sgApply" type="button" hidden>Применить правку коллеги</button></div>'+
  '<details><summary>Правила базы: кому можно менять</summary><pre id="sgRules"></pre>'+
  '<div class="sgm">Authentication → Users → Add user. Rules: допишите почту в .write через || и нажмите Publish.</div></details>'+
  '<div class="sgm" style="margin-top:8px">Модуль school-guard.js · версия '+VERSION+' · раздел '+KEY+'</div>';
  $("sgHide").onclick=function(){open=false;paint();};
  $("sgCheck").onclick=function(){check(true);};
  $("sgSend").onclick=function(){lastEdit=Date.now();push();};
  $("sgImp").onclick=function(){if(!canWrite){toast("Сервер запретил изменение для этого адреса.");return;}$("sgFile").click();};
  $("sgFile").onchange=function(){if(this.files[0])imp(this.files[0]);this.value="";};
  $("sgOut").onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
  $("sgApply").onclick=function(){if(pending){var d=pending;pending=null;$("sgApply").hidden=true;apply(d);}};
  $("sgRules").textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" }\n} } } }';
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&open){open=false;paint();}});
  document.addEventListener("click",function(e){if(open&&!e.target.closest("#sgDock")){open=false;paint();}});
}
function paint(){
  panel();
  $("sgPanel").classList.toggle("on",open);
  $("sgRoom").textContent=ROOM+" / "+KEY;
  if(me)$("sgWho").innerHTML="Вы вошли как <b>"+esc(me.email)+"</b>. Режим: <b>"+(canWrite?"редактирование":"только чтение")+"</b>.";
  var w=$("sgWhy");
  if(canWrite){w.className="sgok";w.innerHTML=rightsMsg||"Редактирование доступно. Если сервер отклонит запись, здесь появится точная причина.";}
  else{w.className="sgbad";w.innerHTML="<b>Сервер запретил изменение.</b> "+esc(rightsMsg)+"<br>1. Rules → нажата кнопка <b>Publish</b>.<br>2. В строке .write стоит именно эта почта, теми же буквами, в одинарных кавычках.<br>3. Вы вошли этой почтой. После правки правил нажмите «Проверить права».";}
}
function stat(k,t){
  var m={wait:["#e0a53a","Подключение…"],ok:["#3fa66b","В сети · сохранено"],save:["#e0a53a","Сохранение…"],off:["#8a94a0","Нет сети"],err:["#d94f3d","Ошибка"],ro:["#d94f3d","Только чтение"]}[k]||["#8a94a0","…"];
  var e=$("sgStat");if(e){e.textContent=t||m[1];e.style.background=m[0];}
}
function ini(n){return (n||"?").split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join("").slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||"").length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function pres(v){var b=$("sgPres");if(!b)return;var cut=Date.now()-45000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sgav" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(ini(p.name))+'</span>';}).join(""):'<span class="sgm">никого в сети</span>';}
function last(by,ts){var e=$("sgLast");if(e)e.textContent=by?("Последняя правка: "+by+" · "+new Date(ts).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})):"Правок пока не было";}

function lock(msg){canWrite=false;rightsMsg=msg||"permission_denied";document.body.classList.add("sg-ro");chip();paint();stat("ro");toast("Сервер запретил изменение данных для "+me.email+".");}
function unlock(){canWrite=true;document.body.classList.remove("sg-ro");chip();paint();}

function apply(doc){
  if(!live())return;
  applying=true;
  try{state=clone(doc.state);rev=doc.rev||0;dirty=false;lastEdit=doc.updatedAt||Date.now();saveMeta();fillAll();redraw();last(doc.by,doc.updatedAt);}
  finally{applying=false;}
  stat(canWrite?"ok":"ro");
}
document.addEventListener("focusout",function(){
  var a=document.activeElement;
  if(pending&&!(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))){var d=pending;pending=null;var b=$("sgApply");if(b)b.hidden=true;apply(d);}
});
function push(){
  if(!db||!ref||!live()||!canWrite||applying)return;
  stat("save");
  var payload=clone(state),ts=lastEdit||Date.now();
  ref.transaction(function(cur){
    return {state:payload,rev:Math.max(cur?(cur.rev||0):0,rev||0)+1,updatedAt:ts,by:me?me.email:"?",device:device};
  },function(err,ok,snap){
    if(err){
      var m=(err.code?err.code+": ":"")+(err.message||"отказ");
      if(/permission/i.test(m))lock(m);else{rightsMsg="Ошибка записи: "+m;paint();stat("err");}
      return;
    }
    if(ok&&snap.val()){rev=snap.val().rev;dirty=false;saveMeta();last(me.email,ts);rightsMsg="Сервер подтвердил право изменения.";paint();stat("ok");}
  });
}
function queue(){if(applying||!canWrite||!live())return;dirty=true;lastEdit=Date.now();saveMeta();stat("save");clearTimeout(timer);timer=setTimeout(push,600);}
function remote(doc){
  if(!live())return;
  if(!doc){if(canWrite)push();return;}
  if(doc.device===device){rev=doc.rev||rev;dirty=false;saveMeta();last(me.email,doc.updatedAt);stat("ok");return;}
  if((doc.updatedAt||0)>lastEdit){
    var a=document.activeElement;
    if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){pending=doc;stat("wait","Правка коллеги отложена");var b=$("sgApply");if(b)b.hidden=false;}
    else apply(doc);
  }else if(canWrite)push();
}
function hooks(){
  if(hooked)return;hooked=true;
  ["save","persist","refresh"].forEach(function(n){
    if(typeof window[n]==="function"){var o=window[n];window[n]=function(){var r=o.apply(this,arguments);if(!applying)queue();return r;};}
  });
}
function trim(o){if(Array.isArray(o))return o.map(trim);if(o&&typeof o==="object"){var r={};for(var k in o)r[String(k).trim()]=trim(o[k]);return r;}return typeof o==="string"?o.trim():o;}
function repair(t){return t.split("\n").map(function(l){var m=l.match(/^(\s*"(?:[^"\\]|\\.)*"\s*:\s*")([\s\S]*)("\s*,?\s*)$/);if(!m)return l;return m[1]+m[2].replace(/\\?"/g,function(x){return x==='"'?'\\"':x;})+m[3];}).join("\n");}
function imp(f){
  var r=new FileReader();
  r.onload=function(){
    try{
      var o;try{o=JSON.parse(r.result);}catch(e){o=JSON.parse(repair(r.result));}
      o=trim(o);if(!o||!o.events)throw 0;
      state=(typeof defaults==="function")?Object.assign(defaults(),o):o;
      fillAll();redraw();lastEdit=Date.now();push();
      var n=Array.isArray(o.events)?o.events.length:Object.keys(o.events).length;
      toast("Импортировано записей: "+n+". Отправлено в облако.");
    }catch(e){toast("Файл не распознан: нужен JSON из «Экспорт JSON».");}
  };
  r.readAsText(f);
}
function load(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("Не загрузился "+src));};document.head.appendChild(s);});}
function fb(){
  if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b="https://www.gstatic.com/firebasejs/10.12.2/";
  return load(b+"firebase-app-compat.js").then(function(){return load(b+"firebase-auth-compat.js");}).then(function(){return load(b+"firebase-database-compat.js");});
}
function check(manual){
  if(!db||!me){rightsMsg="База не инициализирована.";paint();if(manual)toast(rightsMsg);return Promise.resolve();}
  var p=db.ref("rooms/"+ROOM+"/probe/"+me.uid);
  return p.set(Date.now()).then(function(){return p.remove().catch(function(){});})
  .then(function(){
    rightsMsg="Сервер подтвердил право изменения для "+me.email+".";
    if(!canWrite)unlock();else{chip();paint();}
    stat("ok");if(manual)toast("Права подтверждены: режим редактора.");
  }).catch(function(err){
    var m=(err&&err.code?err.code+": ":"")+((err&&err.message)||"отказ");
    if(/permission/i.test(m))lock(m);
    else{rightsMsg="Проверка не выполнена ("+m+"). Редактирование остаётся доступным.";paint();}
    if(manual)toast(m);
  });
}
function detach(){
  connected=false;clearInterval(beat);clearTimeout(timer);
  try{if(presRef)presRef.remove();}catch(e){}
  try{if(ref)ref.off();}catch(e){}
  try{if(presList)presList.off();}catch(e){}
  try{if(infoRef)infoRef.off();}catch(e){}
  ref=presRef=presList=infoRef=null;
}
function attach(){
  if(!db||!me)return;
  detach();
  var root=db.ref("rooms/"+ROOM);
  presList=root.child("presence");presRef=presList.child(device);connected=true;
  try{presRef.onDisconnect().remove();}catch(e){}
  presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});
  beat=setInterval(function(){if(connected&&presRef)presRef.set({name:me.email,device:device,ts:Date.now()}).catch(function(){});},20000);
  presList.on("value",function(s){pres(s.val());},function(){});
  if(live()){
    ref=root.child(KEY);
    ref.on("value",function(s){remote(s.val());},function(err){
      var m=(err&&err.message)||"отказ чтения";
      if(/permission/i.test(m)){rightsMsg="Нет доступа к данным: "+m;paint();stat("err");}
    });
  }
  infoRef=db.ref(".info/connected");
  infoRef.on("value",function(s){stat(s.val()?(canWrite?(dirty?"save":"ok"):"ro"):"off");});
  hooks();
}
function start(){
  loadMeta();gate();dock();homeBtn();
  fb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(CFG);
    db=firebase.database();
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    firebase.auth().onAuthStateChanged(function(u){
      if(!u){me=null;detach();document.body.classList.remove("sg-ro");
        var c=$("sgChip");if(c)c.remove();var p=$("sgPanel");if(p)p.classList.remove("on");open=false;gate();return;}
      me=u;canWrite=true;rightsMsg="";document.body.classList.remove("sg-ro");
      ungate();panel();chip();paint();stat("wait");
      attach();check(false);
    });
  }).catch(function(e){gate();gerr(e.message||String(e));});
  window.addEventListener("beforeunload",function(){if(dirty&&connected&&canWrite)push();});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
window.SchoolGuard={version:VERSION,user:function(){return me;},canWrite:function(){return canWrite;},home:baseUrl,open:function(){open=true;paint();},check:function(){return check(true);}};
})();
