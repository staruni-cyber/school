/* ============================================================
   school-sync.js  v2  — вход по логину/паролю + ЗАЩИТА ЗАПИСИ
   Хостинг остаётся GitHub Pages. Данные живут в Firebase,
   а не в HTML: посторонний не может ни прочитать, ни изменить.
   Подключение (уже есть в events.html / diagnostics.html):
   <script src="school-sync.js"></script>  перед </body>
   ============================================================ */
(function(){
"use strict";

/* ====== НАСТРОЙКИ (заполните один раз) ====== */
var SYNC_CONFIG = {
  apiKey: "AIzaSyDw5h0p_wjurO6e4he6ykJyFaZvtNDp-E4",
  authDomain: "school-calendar-61b64.firebaseapp.com",
  databaseURL: "https://school-calendar-61b64-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "school-calendar-61b64",
  storageBucket: "school-calendar-61b64.firebasestorage.app",
  messagingSenderId: "475176426554",
  appId: "1:475176426554:web:2017b0ef9220fa37246903"
};
var SYNC_ROOM = "school-2026";   // код команды (одинаковый у всех)
var READ_REQUIRES_LOGIN = true;  // true — без входа данные не видны вообще
/* =========================================== */

var device="d"+Math.random().toString(36).slice(2,10);
var db=null,dataRef=null,presRef=null,presListRef=null,probeRef=null;
var connected=false,applyingRemote=false,pendingRemote=null,canWrite=false;
var meta={rev:0,dirty:false},lastEditTs=0,pushTimer=null,heartbeat=null;
var me=null,room=SYNC_ROOM,docKey="events",booted=false;

function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function clone(o){return JSON.parse(JSON.stringify(o));}
function now(){return Date.now();}
function editing(){var a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);}
function hasState(){return typeof state!=="undefined"&&state&&state.events;}
function metaKey(){return "school-sync-meta-"+docKey;}
function loadMeta(){try{var m=JSON.parse(localStorage.getItem(metaKey()));if(m)meta=m;}catch(e){}}
function saveMeta(){try{localStorage.setItem(metaKey(),JSON.stringify(meta));}catch(e){}}
function detectKey(){if(typeof fillInputs==="function")return "events";if(typeof fillSettings==="function")return "diagnostics";return "events";}
function fillAll(){if(typeof fillInputs==="function"){fillInputs();return;}if(typeof fillSettings==="function")fillSettings();if(typeof fillThemeInputs==="function")fillThemeInputs();}
function rerender(){if(typeof refresh==="function")refresh();if(typeof renderDrawer==="function"&&$("drawer")&&$("drawer").classList.contains("open"))renderDrawer();}
function say(m){if(typeof toast==="function")toast(m);}

/* ---------- стили ---------- */
function css(){
  var s=document.createElement("style");
  s.textContent=
  "html.sy-lock body{overflow:hidden}"+
  "html.sy-lock body>*:not(#syGate):not(#syChip):not(#syToast){filter:blur(8px) saturate(.5);pointer-events:none;user-select:none}"+
  "#syGate{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(800px 520px at 18% -10%,rgba(41,128,185,.35),transparent 60%),radial-gradient(700px 500px at 100% 110%,rgba(231,76,60,.2),transparent 60%),rgba(14,28,42,.78);backdrop-filter:blur(3px)}"+
  "#syGateCard{width:min(420px,100%);background:#fff;border-radius:18px;padding:26px;box-shadow:0 30px 80px rgba(4,14,26,.5);animation:syIn .32s cubic-bezier(.2,.8,.2,1)}"+
  "@keyframes syIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}"+
  "#syGateCard h1{margin:0 0 4px;font-family:Georgia,serif;font-size:21px;color:#1f6391}"+
  "#syGateCard .sy-sub{font-size:13px;color:#68788a;margin-bottom:16px}"+
  "#syGateCard label{display:block;font-size:12px;color:#68788a;margin:11px 0 4px}"+
  "#syGateCard input{width:100%;font:inherit;font-size:14px;padding:11px 12px;border:1px solid #dfe6ec;border-radius:10px;background:#fbfcfe;color:#22313f}"+
  "#syGateCard input:focus{outline:2px solid #3498db}"+
  "#syGo{width:100%;margin-top:16px;font:inherit;font-size:15px;font-weight:700;padding:12px;border:none;border-radius:11px;cursor:pointer;background:linear-gradient(120deg,#1f6391,#2980b9);color:#fff}"+
  "#syGo:disabled{opacity:.6;cursor:wait}"+
  "#syErr{display:none;margin-top:12px;background:#fdecea;border:1px solid #f5c6cb;color:#c0392b;border-radius:10px;padding:9px 12px;font-size:13px}"+
  "#syErr.on{display:block}"+
  ".sy-note{margin-top:14px;font-size:11.5px;color:#8a94a0;line-height:1.5;border-top:1px dashed #e5e9ef;padding-top:10px}"+
  "#syChip{position:fixed;top:12px;right:14px;z-index:9998;display:flex;gap:8px;align-items:center;background:#20303f;color:#fff;border-radius:999px;padding:6px 8px 6px 14px;font-size:12.5px;box-shadow:0 8px 24px rgba(8,20,34,.35)}"+
  "#syChip .sy-role{font-size:11px;padding:2px 8px;border-radius:999px;background:#3fa66b;color:#fff;font-weight:700}"+
  "#syChip .sy-role.ro{background:#8a94a0}"+
  "#syChip button{border:none;border-radius:999px;padding:5px 11px;cursor:pointer;font:inherit;font-size:12px;font-weight:600;background:rgba(255,255,255,.15);color:#fff}"+
  "#syChip button:hover{background:rgba(255,255,255,.28)}"+
  ".sy-card{border:1px solid var(--line,#dfe6ec);border-radius:14px;background:var(--card,#fff);padding:14px 16px;box-shadow:0 6px 20px rgba(25,45,65,.08)}"+
  ".sy-card h2{margin:0 0 8px;font-size:15px;color:var(--acc2,#1f6391)}"+
  ".sy-pill{display:inline-block;color:#fff;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:700;background:#8a94a0}"+
  ".sy-muted{color:var(--sub,#68788a);font-size:12px}"+
  ".sy-row{display:flex;gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap}"+
  ".sy-btn{font:inherit;font-size:12.5px;border-radius:8px;padding:6px 12px;cursor:pointer;border:1px solid var(--line,#dfe6ec);background:#fff;color:var(--ink,#22313f)}"+
  ".sy-btn.primary{background:var(--acc,#2980b9);border-color:var(--acc,#2980b9);color:#fff;font-weight:600}"+
  ".sy-av{position:relative;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;color:#fff;font-size:11px;font-weight:700;margin-right:4px;border:2px solid #fff}"+
  ".sy-help{font-size:11.5px;color:var(--sub,#68788a);margin-top:8px;line-height:1.5}"+
  ".sy-card details summary{cursor:pointer;font-size:12.5px;color:var(--acc2,#1f6391);font-weight:600;margin:6px 0}"+
  ".sy-card pre{background:#f6f8fa;border:1px solid #e5e9ef;border-radius:8px;padding:8px;font-size:10.5px;overflow:auto}"+
  "body.sy-ro #controlPanel,body.sy-ro #drawer,body.sy-ro .jbtns,body.sy-ro .bulkbar,body.sy-ro #btnNew,body.sy-ro #catList,body.sy-ro #rangeList{pointer-events:none;opacity:.55}"+
  "#syToast{position:fixed;left:50%;bottom:20px;transform:translate(-50%,16px);z-index:10000;background:#20303f;color:#fff;border-radius:12px;padding:10px 14px;font-size:13px;opacity:0;pointer-events:none;transition:all .25s;box-shadow:0 14px 40px rgba(8,20,34,.4);max-width:min(560px,92vw)}"+
  "#syToast.on{opacity:1;transform:translate(-50%,0)}";
  document.head.appendChild(s);
}
var tT=null;
function toast2(m){var t=$("syToast");if(!t){t=document.createElement("div");t.id="syToast";document.body.appendChild(t);}t.textContent=m;t.classList.add("on");clearTimeout(tT);tT=setTimeout(function(){t.classList.remove("on");},6000);}

/* ---------- экран входа ---------- */
function gate(){
  if($("syGate"))return;
  document.documentElement.classList.add("sy-lock");
  var g=document.createElement("div");g.id="syGate";
  g.innerHTML='<div id="syGateCard"><h1>Рабочие инструменты школы</h1>'+
   '<div class="sy-sub">Вход для сотрудников · данные защищены сервером</div>'+
   '<label>Электронная почта (логин)</label><input id="syEmail" type="email" autocomplete="username" placeholder="name@school.ru">'+
   '<label>Пароль</label><input id="syPass" type="password" autocomplete="current-password">'+
   '<button id="syGo">Войти</button><div id="syErr"></div>'+
   '<div class="sy-note">Учётные записи выдаёт администратор. Без входа данные не загружаются; изменение возможно только для разрешённых адресов — это проверяется сервером, а не страницей.</div></div>';
  document.body.appendChild(g);
  $("syGo").onclick=signIn;
  $("syPass").addEventListener("keydown",function(e){if(e.key==="Enter")signIn();});
  setTimeout(function(){$("syEmail").focus();},60);
}
function gateErr(m){var e=$("syErr");if(e){e.textContent=m;e.classList.add("on");}}
function unGate(){document.documentElement.classList.remove("sy-lock");var g=$("syGate");if(g)g.remove();}
function signIn(){
  var e=$("syEmail").value.trim(),p=$("syPass").value;
  if(!e||!p){gateErr("Введите почту и пароль.");return;}
  var b=$("syGo");b.disabled=true;b.textContent="Проверяем…";
  firebase.auth().signInWithEmailAndPassword(e,p).catch(function(err){
    var m=err.code==="auth/wrong-password"||err.code==="auth/user-not-found"||err.code==="auth/invalid-credential"?"Неверная почта или пароль.":
      err.code==="auth/too-many-requests"?"Слишком много попыток. Подождите немного.":(err.message||"Ошибка входа");
    gateErr(m);b.disabled=false;b.textContent="Войти";
  });
}

/* ---------- чип и панель ---------- */
function chip(){
  var o=$("syChip");if(o)o.remove();
  if(!me)return;
  var c=document.createElement("div");c.id="syChip";
  c.innerHTML='<b>'+esc(me.email)+'</b><span class="sy-role'+(canWrite?"":" ro")+'">'+(canWrite?"редактор":"только чтение")+'</span><button id="syOut">Выйти</button>';
  document.body.appendChild(c);
  $("syOut").onclick=function(){try{if(presRef)presRef.remove();}catch(e){}firebase.auth().signOut();};
}
function panel(){
  if($("syCard"))return;
  var card=document.createElement("div");card.className="sy-card";card.id="syCard";
  card.innerHTML='<h2>Доступ и синхронизация</h2>'+
   '<div class="sy-row"><span class="sy-pill" id="syStatus">…</span><span class="sy-muted" id="syRoomKey"></span></div>'+
   '<div class="sy-row" id="syPresence"></div><div class="sy-muted" id="syLast">Правок пока не было</div>'+
   '<div class="sy-row"><button class="sy-btn" id="syApply" hidden>Применить правку коллеги</button>'+
   '<button class="sy-btn" id="syPush">Отправить сейчас</button>'+
   '<button class="sy-btn primary" id="syImport">Импорт JSON</button><input type="file" id="syFile" accept=".json" hidden></div>'+
   '<details><summary>Как выдать право изменения</summary><div class="sy-help">Firebase → Authentication → Users → Add user (почта и пароль сотрудника). Затем Realtime Database → Rules: впишите его почту в список editors и нажмите Publish. Только эти адреса смогут менять данные; остальные — просмотр.</div>'+
   '<pre id="syRules"></pre></details>';
  var side=document.querySelector(".col-side")||document.querySelector("aside");
  if(side)side.insertBefore(card,side.firstChild);else{card.style.cssText="position:fixed;right:14px;top:80px;width:300px;z-index:130;max-height:70vh;overflow:auto";document.body.appendChild(card);}
  $("syPush").onclick=function(){lastEditTs=now();pushNow();};
  $("syApply").onclick=function(){if(pendingRemote){var d=pendingRemote;pendingRemote=null;$("syApply").hidden=true;applyRemote(d);}};
  $("syImport").onclick=function(){if(!canWrite){toast2("Нет прав на изменение");return;}$("syFile").click();};
  $("syFile").onchange=function(){if(this.files[0])importJson(this.files[0]);this.value="";};
  $("syRules").textContent=rulesTemplate();
}
function rulesTemplate(){
  return '{\n  "rules": {\n    "rooms": {\n      "$room": {\n        ".read": "auth != null",\n        ".write": false,\n        "presence": { ".write": "auth != null" },\n        "probe": { "$uid": { ".write": "auth != null && auth.uid === $uid && (auth.token.email === \'POCHTA-1\' || auth.token.email === \'POCHTA-2\')" } },\n        "events": { ".write": "auth != null && (auth.token.email === \'POCHTA-1\' || auth.token.email === \'POCHTA-2\')" },\n        "diagnostics": { ".write": "auth != null && (auth.token.email === \'POCHTA-1\' || auth.token.email === \'POCHTA-2\')" }\n      }\n    }\n  }\n}';
}
function setStatus(kind,text){
  var map={off:["#8a94a0","Не подключено"],wait:["#e0a53a","Подключение…"],ok:["#3fa66b","В сети · сохранено"],save:["#e0a53a","Сохранение…"],offline:["#8a94a0","Нет сети · локально"],err:["#d94f3d","Ошибка"],ro:["#8a94a0","Только чтение"]};
  var m=map[kind]||map.off,label=text||m[1];
  var p=$("syStatus");if(p){p.textContent=label;p.style.background=m[0];}
}
function initials(n){return (n||"?").split(/[@\s.]+/).filter(Boolean).map(function(w){return w[0];}).join("").slice(0,2).toUpperCase();}
function hue(n){var h=0;for(var i=0;i<(n||"").length;i++)h=(h*31+n.charCodeAt(i))%360;return h;}
function presence(val){
  var box=$("syPresence");if(!box)return;var cut=now()-45000,list=[];
  if(val)for(var k in val)if(val[k]&&val[k].ts>cut)list.push(val[k]);
  box.innerHTML=list.length?list.map(function(p){return '<span class="sy-av" style="background:hsl('+hue(p.name)+',52%,42%)" title="'+esc(p.name)+'">'+esc(initials(p.name))+'</span>';}).join(""):'<span class="sy-muted">никого в сети</span>';
}
function lastEditor(by,ts){var e=$("syLast");if(e)e.textContent=by?("Последняя правка: "+by+" · "+new Date(ts).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})):"Правок пока не было";}

/* ---------- синхронизация ---------- */
function applyRemote(doc){
  applyingRemote=true;
  try{state=clone(doc.state);meta.rev=doc.rev||0;meta.dirty=false;lastEditTs=doc.updatedAt||now();saveMeta();fillAll();rerender();lastEditor(doc.by,doc.updatedAt);}
  finally{applyingRemote=false;}
  setStatus(canWrite?"ok":"ro");
}
function queueOrApply(doc){if(editing()){pendingRemote=doc;setStatus("wait","Правка коллеги отложена (вы печатаете)");var b=$("syApply");if(b)b.hidden=false;}else applyRemote(doc);}
document.addEventListener("focusout",function(){if(pendingRemote&&!editing()){var d=pendingRemote;pendingRemote=null;var b=$("syApply");if(b)b.hidden=true;applyRemote(d);}});
function pushNow(){
  if(!connected||!dataRef||!hasState()||!canWrite||applyingRemote)return;
  setStatus("save");
  var payload=clone(state),ts=lastEditTs||now();
  dataRef.transaction(function(cur){
    var rev=Math.max(cur?(cur.rev||0):0,meta.rev||0)+1;
    return {state:payload,rev:rev,updatedAt:ts,by:me?me.email:"?",device:device};
  },function(err,committed,snap){
    if(err){
      if(/permission/i.test(err.message||"")){canWrite=false;document.body.classList.add("sy-ro");chip();setStatus("ro","Нет прав на изменение");toast2("Сервер отклонил запись: ваш адрес не в списке редакторов.");}
      else setStatus("err","Ошибка записи: "+err.message);
      return;
    }
    if(committed&&snap.val()){meta.rev=snap.val().rev;meta.dirty=false;saveMeta();lastEditor(me.email,ts);setStatus("ok");}
  });
}
function schedulePush(){if(applyingRemote||!canWrite)return;meta.dirty=true;lastEditTs=now();saveMeta();setStatus("save");clearTimeout(pushTimer);pushTimer=setTimeout(pushNow,600);}
function onRemote(doc){
  if(!doc){if(canWrite&&hasState()&&state.events.length)pushNow();return;}
  if(doc.device===device){meta.rev=doc.rev||meta.rev;meta.dirty=false;saveMeta();lastEditor(me.email,doc.updatedAt);setStatus("ok");return;}
  if((doc.updatedAt||0)>lastEditTs)queueOrApply(doc);else if(canWrite)pushNow();
}
function wrapSaves(){["save","persist"].forEach(function(fn){if(typeof window[fn]==="function"){var o=window[fn];window[fn]=function(){var r=o.apply(this,arguments);if(!applyingRemote)schedulePush();return r;};}});}

/* ---------- толерантный импорт JSON ---------- */
function deepTrim(o){if(Array.isArray(o))return o.map(deepTrim);if(o&&typeof o==="object"){var r={};for(var k in o)r[String(k).trim()]=deepTrim(o[k]);return r;}return typeof o==="string"?o.trim():o;}
function repair(t){return t.split("\n").map(function(l){var m=l.match(/^(\s*"(?:[^"\\]|\\.)*"\s*:\s*")([\s\S]*)("\s*,?\s*)$/);if(!m)return l;return m[1]+m[2].replace(/\\?"/g,function(x){return x==='"'?'\\"':x;})+m[3];}).join("\n");}
function importJson(f){
  var r=new FileReader();
  r.onload=function(){
    try{
      var o;try{o=JSON.parse(r.result);}catch(e){o=JSON.parse(repair(r.result));}
      o=deepTrim(o);if(!o.events||!o.cats)throw 0;
      state=o;state.pub=undefined;fillAll();rerender();lastEditTs=now();pushNow();
      toast2("Импортировано записей: "+o.events.length+". Данные отправлены в облако.");
    }catch(e){toast2("Файл не распознан: нужен JSON из «Экспорт JSON».");}
  };
  r.readAsText(f);
}

/* ---------- Firebase ---------- */
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("Не загрузился "+src));};document.head.appendChild(s);});}
function loadFb(){if(window.firebase&&firebase.database&&firebase.auth)return Promise.resolve();
  var b="https://www.gstatic.com/firebasejs/10.12.2/";
  return loadScript(b+"firebase-app-compat.js").then(function(){return loadScript(b+"firebase-auth-compat.js");}).then(function(){return loadScript(b+"firebase-database-compat.js");});}
function probe(){
  probeRef=db.ref("rooms/"+room+"/probe/"+me.uid);
  return probeRef.set(now()).then(function(){canWrite=true;return probeRef.remove().catch(function(){});})
    .catch(function(){canWrite=false;});
}
function connectData(){
  var rr=db.ref("rooms/"+room);
  dataRef=rr.child(docKey);presListRef=rr.child("presence");presRef=presListRef.child(device);
  connected=true;
  presRef.onDisconnect().remove();
  presRef.set({name:me.email,device:device,ts:now()});
  clearInterval(heartbeat);heartbeat=setInterval(function(){if(connected)presRef.set({name:me.email,device:device,ts:now()});},20000);
  presListRef.on("value",function(s){presence(s.val());});
  dataRef.on("value",function(s){onRemote(s.val());},function(err){setStatus("err","Нет доступа к данным: "+err.message);});
  db.ref(".info/connected").on("value",function(s){if(!s.val())setStatus("offline");else setStatus(canWrite?(meta.dirty?"save":"ok"):"ro");});
  var rk=$("syRoomKey");if(rk)rk.textContent=room+" / "+docKey;
  document.body.classList.toggle("sy-ro",!canWrite);
  setStatus(canWrite?"ok":"ro");
}
function disconnectData(){
  connected=false;clearInterval(heartbeat);clearTimeout(pushTimer);
  try{if(presRef)presRef.remove();if(dataRef)dataRef.off();if(presListRef)presListRef.off();}catch(e){}
  dataRef=presRef=presListRef=null;
}
function init(){
  css();docKey=detectKey();loadMeta();
  if(!SYNC_CONFIG.apiKey){gate();gateErr("Не заполнен SYNC_CONFIG в school-sync.js");return;}
  gate();
  loadFb().then(function(){
    if(!firebase.apps.length)firebase.initializeApp(SYNC_CONFIG);
    return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  }).then(function(){
    firebase.auth().onAuthStateChanged(function(u){
      if(!u){me=null;canWrite=false;disconnectData();document.body.classList.add("sy-ro");var c=$("syChip");if(c)c.remove();gate();return;}
      me=u;unGate();panel();chip();setStatus("wait");
      probe().then(function(){chip();connectData();booted=true;
        toast2(canWrite?"Вход выполнен: режим редактирования":"Вход выполнен: только чтение");});
    });
  }).catch(function(e){gate();gateErr(e.message||String(e));});
  wrapSaves();
  window.addEventListener("beforeunload",function(){if(meta.dirty&&connected&&canWrite)pushNow();});
  document.addEventListener("visibilitychange",function(){if(document.hidden&&meta.dirty&&connected&&canWrite)pushNow();});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.SchoolSync={user:function(){return me;},canWrite:function(){return canWrite;},rules:rulesTemplate};
})();
