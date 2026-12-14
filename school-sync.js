/* ============================================================
   school-sync.js v4 — замок + синхронизация + диагностика прав
   Подключение в <head>: <script src="school-sync.js"></script>
   ============================================================ */
(function(){
"use strict";

var SYNC_CONFIG = {
  apiKey: "AIzaSyDw5h0p_wjurO6e4he6ykJyFaZvtNDp-E4",
  authDomain: "school-calendar-61b64.firebaseapp.com",
  databaseURL: "https://school-calendar-61b64-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "school-calendar-61b64",
  storageBucket: "school-calendar-61b64.firebasestorage.app",
  messagingSenderId: "475176426554",
  appId: "1:475176426554:web:2017b0ef9220fa37246903"
};
var SYNC_ROOM = "school-2026";

document.documentElement.classList.add("sg-lock");

var device="d"+Math.random().toString(36).slice(2,10);
var db=null,dataRef=null,presRef=null,presListRef=null;
var connected=false,applyingRemote=false,pendingRemote=null,canWrite=false;
var probeErr="",readErr="";
var meta={rev:0,dirty:false},lastEditTs=0,pushTimer=null,heartbeat=null,me=null;
var docKey=(typeof fillInputs==="function")?"events":(typeof fillSettings==="function")?"diagnostics":"events";
var isDash=false;

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function clone(o){return JSON.parse(JSON.stringify(o));}
function now(){return Date.now();}
function typing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function hasState(){try{return typeof state!=="undefined"&&state&&state.events;}catch(e){return false;}}
function metaKey(){return "school-sync-meta-"+docKey;}
function loadMeta(){try{var m=JSON.parse(localStorage.getItem(metaKey()));if(m)meta=m;}catch(e){}}
function saveMeta(){try{localStorage.setItem(metaKey(),JSON.stringify(meta));}catch(e){}}
function fillAll(){if(typeof fillInputs==="function"){fillInputs();return;}if(typeof fillSettings==="function")fillSettings();if(typeof fillThemeInputs==="function")fillThemeInputs();}
function rerender(){if(typeof refresh==="function")refresh();if(typeof renderDrawer==="function"&&$("drawer")&&$("drawer").classList.contains("open"))renderDrawer();}

function css(){
  var s=document.createElement("style");
  s.textContent=
  "html.sg-lock body{overflow:hidden}"+
  "html.sg-lock body>*:not(#sgGate):not(#sgChip):not(#sgToast){filter:blur(9px) saturate(.5);pointer-events:none;user-select:none}"+
  "#sgGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;"+
   "background:radial-gradient(820px 540px at 16% -10%,rgba(41,128,185,.38),transparent 62%),radial-gradient(720px 520px at 100% 110%,rgba(231,76,60,.22),transparent 62%),rgba(13,26,40,.82);backdrop-filter:blur(4px)}"+
  "#sgCard{width:min(430px,100%);background:#fff;border-radius:18px;padding:26px 26px 20px;box-shadow:0 30px 80px rgba(4,14,26,.55);animation:sgIn .32s cubic-bezier(.2,.8,.2,1)}"+
  "@keyframes sgIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}"+
  "#sgCard h1{margin:0 0 4px;font-family:Georgia,serif;font-size:21px;color:#1f6391}"+
  "#sgCard .sg-sub{font-size:13px;color:#68788a;margin-bottom:16px}"+
  "#sgCard label{display:block;font-size:12px;color:#68788a;margin:11px 0 4px}"+
  "#sgCard input{width:100%;font:inherit;font-size:14px;padding:11px 12px;border:1px solid #dfe6ec;border-radius:10px;background:#fbfcfe;color:#22313f}"+
  "#sgCard input:focus{outline:2px solid #3498db}"+
  "#sgGo{width:100%;margin-top:16px;font:inherit;font-size:15px;font-weight:700;padding:12px;border:none;border-radius:11px;cursor:pointer;background:linear-gradient(120deg,#1f6391,#2980b9);color:#fff}"+
  "#sgGo:disabled{opacity:.6;cursor:wait}"+
  "#sgErr{display:none;margin-top:12px;background:#fdecea;border:1px solid #f5c6cb;color:#c0392b;border-radius:10px;padding:9px 12px;font-size:13px}"+
  "#sgErr.on{display:block}"+
  ".sg-note{margin-top:14px;font-size:11.5px;color:#8a94a0;line-height:1.5;border-top:1px dashed #e5e9ef;padding-top:10px}"+
  "#sgChip{position:fixed;top:10px;right:12px;z-index:99998;display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border-radius:999px;padding:6px 8px 6px 14px;font-size:12.5px;box-shadow:0 8px 24px rgba(8,20,34,.35)}"+
  "#sgChip .sg-role{font-size:11px;padding:2px 8px;border-radius:999px;background:#3fa66b;font-weight:700}"+
  "#sgChip .sg-role.ro{background:#8a94a0}"+
  "#sgChip button{border:none;border-radius:999px;padding:5px 11px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;background:rgba(255,255,255,.16);color:#fff}"+
  "#sgChip button:hover{background:rgba(255,255,255,.3)}"+
  ".sg-card{border:1px solid #dfe6ec;border-radius:14px;background:#fff;padding:14px 16px;box-shadow:0 6px 20px rgba(25,45,65,.08)}"+
  ".sg-card h2{margin:0 0 8px;font-size:15px;color:#1f6391}"+
  ".sg-pill{display:inline-block;color:#fff;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:700;background:#8a94a0}"+
  ".sg-muted{color:#68788a;font-size:12px}"+
  ".sg-why{color:#8a5a12;background:#fff6e8;border:1px solid #f0d9ae;border-radius:8px;padding:8px 10px;font-size:11.5px;line-height:1.5;margin-top:8px}"+
  ".sg-row{display:flex;gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap}"+
  ".sg-btn{font:inherit;font-size:12.5px;border-radius:8px;padding:6px 12px;cursor:pointer;border:1px solid #dfe6ec;background:#fff;color:#22313f}"+
  ".sg-btn.p{background:#2980b9;border-color:#2980b9;color:#fff;font-weight:600}"+
  ".sg-av{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:10.5px;font-weight:700;margin-right:4px;border:2px solid #fff}"+
  ".sg-card details summary{cursor:pointer;font-size:12.5px;color:#1f6391;font-weight:600;margin:6px 0}"+
  ".sg-card pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
  "body.sg-ro #controlPanel,body.sg-ro #drawer,body.sg-ro .jbtns,body.sg-ro .bulkbar,body.sg-ro #btnNew,body.sg-ro #catList,body.sg-ro #rangeList{pointer-events:none;opacity:.55}"+
  "#sgToast{position:fixed;left:50%;bottom:20px;transform:translate(-50%,16px);z-index:100000;background:#20303f;color:#fff;border-radius:12px;padding:10px 14px;font-size:13px;opacity:0;pointer-events:none;transition:all .25s;max-width:min(560px,92vw)}"+
  "#sgToast.on{opacity:1;transform:translate(-50%,0)}";
  document.head.appendChild(s);
}
var tT=null;
function toast(m){var t=$("sgToast");if(!t){t=document.createElement("div");t.id="sgToast";document.body.appendChild(t);}t.textContent=m;t.classList.add("on");clearTimeout(tT);tT=setTimeout(function(){t.classList.remove("on");},8000);}

function gate(){
  if($("sgGate"))return;
  document.documentElement.classList.add("sg-lock");
  var g=document.createElement("div");g.id="sgGate";
  g.innerHTML='<div id="sgCard"><h1>Рабочие инструменты школы</h1>'+
   '<div class="sg-sub">Защищённый раздел · вход для сотрудников</div>'+
   '<label>Электронная почта</label><input id="sgEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
   '<label>Пароль</label><input id="sgPass" type="password" autocomplete="current-password">'+
   '<button id="sgGo">Войти</button><div id="sgErr"></div>'+
   '<div class="sg-note">Учётные записи выдаёт администратор. Вход действует на все страницы раздела. Изменять данные могут только адреса, разрешённые в опубликованных правилах базы.</div></div>';
  document.body.appendChild(g);
  $("sgGo").onclick=signIn;
  $("sgPass").addEventListener("keydown",function(e){if(e.key==="Enter")signIn();});
  $("sgEmail").addEventListener("keydown",function(e){if(e.key==="Enter")$("sgPass").focus();});
  setTimeout(function(){var e=$("sgEmail");if(e)e.focus();},60);
}
function gateErr(m){var e=$("sgErr");if(e){e.textContent=m;e.classList.add("on");}}
function unGate(){document.documentElement.classList.remove("sg-lock");var g=$("sgGate");if(g)g.remove();}
function signIn(){
  var e=$("sgEmail").value.trim(),p=$("sgPass").value;
  if(!e||!p){gateErr("Введите почту и пароль.");return;}
  var b=$("sgGo");b.disabled=true;b.textContent="Проверяем…";
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var c=err.code||"";
    gateErr(c==="auth/too-many-requests"?"Слишком много попыток. Подождите немного.":
      (c==="auth/wrong-password"||c==="auth/user-not-found"||c==="auth/invalid-credential")?"Неверная почта или пароль.":(err.message||"Ошибка входа"));
    b.disabled=false;b.textContent="Войти";
  });
}
function chip(){
  var o=$("sgChip");if(o)o.remove();
  if(!me)return;
  var c=document.createElement("div");c.id="sgChip";
  c.innerHTML='<b>'+esc(me.email)+'</b><span class="sg-role'+(canWrite?"":" ro")+'">'+(canWrite?"редактор":"чтение")+'</span><button id="sgOut">Выйти</button>';
  document.body.appendChild(c);
  $("sgOut").onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
}
function showWhy(){
  var e=$("sgWhy");if(!e||!me)return;
  if(canWrite){e.style.display="none";return;}
  e.style.display="";
  e.innerHTML="Сервер отклонил запись для <b>"+esc(me.email)+"</b>. Причина: "+esc(probeErr||readErr||"permission_denied")+".<br>"+
   "Проверьте по порядку: 1) во вкладке Rules нажата кнопка <b>Publish</b> (Playground проверяет черновик, а не опубликованные правила); "+
   "2) в опубликованной строке .write есть именно эта почта, теми же буквами и в одинарных кавычках; 3) вы вошли этой почтой, а не другой учётной записью.";
}
function panel(){
  if(!isDash||$("sgPanel"))return;
  var card=document.createElement("div");card.className="sg-card";card.id="sgPanel";
  card.innerHTML='<h2>Доступ и синхронизация</h2>'+
   '<div class="sg-row"><span class="sg-pill" id="sgStatus">…</span><span class="sg-muted" id="sgRoom"></span></div>'+
   '<div class="sg-row" id="sgPres"></div><div class="sg-muted" id="sgLast">Правок пока не было</div>'+
   '<div class="sg-why" id="sgWhy" style="display:none"></div>'+
   '<div class="sg-row"><button class="sg-btn" id="sgReprobe">Проверить права</button>'+
   '<button class="sg-btn" id="sgApply" hidden>Применить правку коллеги</button>'+
   '<button class="sg-btn" id="sgPush">Отправить сейчас</button><button class="sg-btn p" id="sgImp">Импорт JSON</button>'+
   '<input type="file" id="sgFile" accept=".json" hidden></div>'+
   '<details><summary>Как разрешить сотруднику менять данные</summary><pre id="sgRules"></pre>'+
   '<div class="sg-muted">Authentication → Users → Add user. Затем Rules: допишите его почту в строку .write через || и обязательно нажмите Publish.</div></details>';
  var side=document.querySelector(".col-side")||document.querySelector("aside");
  if(side)side.insertBefore(card,side.firstChild);else{card.style.cssText="position:fixed;right:14px;top:70px;width:300px;z-index:9000;max-height:70vh;overflow:auto";document.body.appendChild(card);}
  $("sgReprobe").onclick=function(){status("wait");probe().then(function(){chip();showWhy();document.body.classList.toggle("sg-ro",!canWrite);status(canWrite?"ok":"ro");
    toast(canWrite?"Права подтверждены: режим редактора":"Отказ сервера: "+(probeErr||"permission_denied")+". Подробности в карточке.");});};
  $("sgPush").onclick=function(){lastEditTs=now();pushNow();};
  $("sgApply").onclick=function(){if(pendingRemote){var d=pendingRemote;pendingRemote=null;$("sgApply").hidden=true;applyRemote(d);}};
  $("sgImp").onclick=function(){if(!canWrite){toast("Нет прав на изменение");return;}$("sgFile").click();};
  $("sgFile").onchange=function(){if(this.files[0])importJson(this.files[0]);this.value="";};
  $("sgRules").textContent='{ "rules": { "rooms": { "$room": {\n  ".read": "auth != null",\n  ".write": "auth != null && (auth.token.email === \'pochta1@school.ru\' || auth.token.email === \'pochta2@school.ru\')",\n  "presence": { ".write": "auth != null" }\n} } } }';
  var r=$("sgRoom");if(r)r.textContent=SYNC_ROOM+" / "+docKey;
}
function status(kind,text){
  var map={off:["#8a94a0","Не подключено"],wait:["#e0a53a","Подключение…"],ok:["#3fa66b","В сети · сохранено"],save:["#e0a53a","Сохранение…"],offline:["#8a94a0","Нет сети"],err:["#d94f3d","Ошибка"],ro:["#8a94a0","Только чтение"]};
  var m=map[kind]||map.off,p=$("sgStatus");if(p){p.textContent=text||m[1];p.style.background=m[0];}
}
function initials(n){return (n||"?").split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join("").slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||"").length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function presence(v){var b=$("sgPres");if(!b)return;var cut=now()-45000,l=[];if(v)for(var k in v)if(v[k]&&v[k].ts>cut)l.push(v[k]);
  b.innerHTML=l.length?l.map(function(p){return '<span class="sg-av" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(initials(p.name))+'</span>';}).join(""):'<span class="sg-muted">никого в сети</span>';}
function lastEditor(by,ts){var e=$("sgLast");if(e)e.textContent=by?("Последняя правка: "+by+" · "+new Date(ts).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})):"Правок пока не было";}

function applyRemote(doc){
  if(!hasState())return;
  applyingRemote=true;
  try{state=clone(doc.state);meta.rev=doc.rev||0;meta.dirty=false;lastEditTs=doc.updatedAt||now();saveMeta();fillAll();rerender();lastEditor(doc.by,doc.updatedAt);}
  finally{applyingRemote=false;}
  status(canWrite?"ok":"ro");
}
document.addEventListener("focusout",function(){if(pendingRemote&&!typing()){var d=pendingRemote;pendingRemote=null;var b=$("sgApply");if(b)b.hidden=true;applyRemote(d);}});
function pushNow(){
  if(!connected||!dataRef||!hasState()||!canWrite||applyingRemote)return;
  status("save");
  var payload=clone(state),ts=lastEditTs||now();
  dataRef.transaction(function(cur){
    return {state:payload,rev:Math.max(cur?(cur.rev||0):0,meta.rev||0)+1,updatedAt:ts,by:me?me.email:"?",device:device};
  },function(err,committed,snap){
    if(err){
      if(/permission/i.test(err.message||"")){canWrite=false;probeErr=err.message;document.body.classList.add("sg-ro");chip();showWhy();status("ro","Нет прав на изменение");toast("Сервер отклонил запись: адрес не в опубликованных правилах.");}
      else status("err","Ошибка записи");
      return;
    }
    if(committed&&snap.val()){meta.rev=snap.val().rev;meta.dirty=false;saveMeta();lastEditor(me.email,ts);status("ok");}
  });
}
function schedulePush(){if(applyingRemote||!canWrite||!isDash)return;meta.dirty=true;lastEditTs=now();saveMeta();status("save");clearTimeout(pushTimer);pushTimer=setTimeout(pushNow,600);}
function onRemote(doc){
  if(!hasState())return;
  if(!doc){if(canWrite&&state.events.length)pushNow();return;}
  if(doc.device===device){meta.rev=doc.rev||meta.rev;meta.dirty=false;saveMeta();lastEditor(me.email,doc.updatedAt);status("ok");return;}
  if((doc.updatedAt||0)>lastEditTs){if(typing()){pendingRemote=doc;status("wait","Правка коллеги отложена");var b=$("sgApply");if(b)b.hidden=false;}else applyRemote(doc);}
  else if(canWrite)pushNow();
}
function wrapSaves(){["save","persist"].forEach(function(fn){if(typeof window[fn]==="function"){var o=window[fn];window[fn]=function(){var r=o.apply(this,arguments);if(!applyingRemote)schedulePush();return r;};}});}
function deepTrim(o){if(Array.isArray(o))return o.map(deepTrim);if(o&&typeof o==="object"){var r={};for(var k in o)r[String(k).trim()]=deepTrim(o[k]);return r;}return typeof o==="string"?o.trim():o;}
function repair(t){return t.split("\n").map(function(l){var m=l.match(/^(\s*"(?:[^"\\]|\\.)*"\s*:\s*")([\s\S]*)("\s*,?\s*)$/);if(!m)return l;return m[1]+m[2].replace(/\\?"/g,function(x){return x==='"'?'\\"':x;})+m[3];}).join("\n");}
function importJson(f){
  var r=new FileReader();
  r.onload=function(){
    try{var o;try{o=JSON.parse(r.result);}catch(e){o=JSON.parse(repair(r.result));}
      o=deepTrim(o);if(!o.events||!o.cats)throw 0;
      state=o;fillAll();rerender();lastEditTs=now();pushNow();
      toast("Импортировано записей: "+o.events.length);
    }catch(e){toast("Файл не распознан: нужен JSON из «Экспорт JSON»");}
  };
  r.readAsText(f);
}
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("Не загрузился "+src));};document.head.appendChild(s);});}
function loadFb(){if(window.firebase&&firebase.auth&&firebase.database)return Promise.resolve();
  var b="https://www.gstatic.com/firebasejs/10.12.2/";
  return loadScript(b+"firebase-app-compat.js").then(function(){return loadScript(b+"firebase-auth-compat.js");}).then(function(){return loadScript(b+"firebase-database-compat.js");});}
function probe(){
  probeErr="";
  return db.ref("rooms/"+SYNC_ROOM+"/probe/"+me.uid).set(now())
    .then(function(){canWrite=true;return db.ref("rooms/"+SYNC_ROOM+"/probe/"+me.uid).remove().catch(function(){});})
    .catch(function(err){canWrite=false;probeErr=((err&&err.code)?err.code+": ":"")+(err&&err.message||"отказ сервера");});
}
function connect(){
  var rr=db.ref("rooms/"+SYNC_ROOM);
  presListRef=rr.child("presence");presRef=presListRef.child(device);connected=true;
  presRef.onDisconnect().remove();presRef.set({name:me.email,device:device,ts:now()});
  clearInterval(heartbeat);heartbeat=setInterval(function(){if(connected)presRef.set({name:me.email,device:device,ts:now()});},20000);
  presListRef.on("value",function(s){presence(s.val());});
  if(isDash){
    dataRef=rr.child(docKey);
    dataRef.on("value",function(s){onRemote(s.val());},function(err){readErr=(err&&err.message)||"отказ чтения";status("err","Нет доступа к данным");showWhy();});
  }
  db.ref(".info/connected").on("value",function(s){if(!s.val())status("offline");else status(canWrite?(meta.dirty?"save":"ok"):"ro");});
  document.body.classList.toggle("sg-ro",!canWrite);
  showWhy();
  status(canWrite?"ok":"ro");
}
function disconnect(){connected=false;clearInterval(heartbeat);clearTimeout(pushTimer);
  try{if(presRef)presRef.remove();if(dataRef)dataRef.off();if(presListRef)presListRef.off();}catch(e){}
  dataRef=presRef=presListRef=null;}
function start(){
  css();isDash=hasState()||typeof fillInputs==="function"||typeof fillSettings==="function";
  docKey=(typeof fillSettings==="function")?"diagnostics":"events";loadMeta();gate();
  if(!SYNC_CONFIG.apiKey){gateErr("Не заполнен SYNC_CONFIG");return;}
  loadFb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(SYNC_CONFIG);
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    firebase.auth().onAuthStateChanged(function(u){
      if(!u){me=null;canWrite=false;disconnect();document.body.classList.add("sg-ro");var c=$("sgChip");if(c)c.remove();gate();return;}
      me=u;unGate();chip();panel();status("wait");
      probe().then(function(){chip();connect();wrapSaves();showWhy();
        if(!canWrite)toast("Вход выполнен, но сервер не дал право изменения. Причина — в карточке «Доступ и синхронизация».");
        document.dispatchEvent(new CustomEvent("sg:ready",{detail:{email:me.email,canWrite:canWrite}}));});
    });
  }).catch(function(e){gateErr(e.message||String(e));});
  window.addEventListener("beforeunload",function(){if(meta.dirty&&connected&&canWrite)pushNow();});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
window.SchoolGuard={user:function(){return me;},canWrite:function(){return canWrite;},signOut:function(){firebase.auth().signOut();}};
})();
