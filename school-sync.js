/* school-sync.js · v15 · явная публикация: пишем в облако только по кнопке */
(function(){
"use strict";
if(window.__SS15__)return; window.__SS15__=true;
var CFG={apiKey:"AIzaSyDw5h0p_wjurO6e4he6ykJyFaZvtNDp-E4",
 authDomain:"school-calendar-61b64.firebaseapp.com",
 databaseURL:"https://school-calendar-61b64-default-rtdb.europe-west1.firebasedatabase.app",
 projectId:"school-calendar-61b64",storageBucket:"school-calendar-61b64.firebasestorage.app",
 messagingSenderId:"475176426554",appId:"1:475176426554:web:2017b0ef9220fa37246903"};
var ROOM="school-2026";
var PAGE=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var DOC=/attest|reestr|630/.test(PAGE)?'attestation':/audit|marks/.test(PAGE)?'audit'
 :/plan/.test(PAGE)?'plan':/diagnost/.test(PAGE)?'diagnostics'
 :/attend|propusk/.test(PAGE)?'attendance':'events';
var KEY={plan:'schoolPlanDashboard.v4',events:'school-events-v4',diagnostics:'diagcal-dashboard-v4',
 audit:'audit-markov-v9',attestation:'s630sT'}[DOC];
var VOL=['activeMonth','activity','flags','settings'];           // личное, не синхронизируется
var adapters={}; window.SchoolSync={register:function(a){adapters[a.key]=a;}};
var me=null,db=null,ref=null,hist=null,busy=false,pendingDoc=null,lastSeen=0;
var meta={rev:0,ts:0},base=null,tomb={};
var MK='ss15-meta-'+DOC,BK='ss15-base-'+DOC,TK='ss15-tomb-'+DOC;
function $(i){return document.getElementById(i);}
function clone(o){return o==null?o:JSON.parse(JSON.stringify(o));}
function stable(o){if(o===null||typeof o!=='object')return JSON.stringify(o==null?null:o);
 if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
 return '{'+Object.keys(o).sort().map(function(k){return JSON.stringify(k)+':'+stable(o[k]);}).join(',')+'}';}
function eq(a,b){return stable(a)===stable(b);}
function isObj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
function recArr(a){return Array.isArray(a)&&a.length>0&&a.every(function(x){return isObj(x)&&x.id!=null;});}
function stamp(x){return isObj(x)?(typeof x.updated==='number'?x.updated:(x.created||0)):0;}
function getP(o,p){return p.split('.').reduce(function(t,k){return isObj(t)?t[k]:undefined;},o);}
function setP(o,p,v){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t[a[i]]))t[a[i]]={};t=t[a[i]];}t[a[a.length-1]]=v;}
function delP(o,p){var a=p.split('.'),t=o;for(var i=0;i<a.length-1;i++){if(!isObj(t))return;t=t[a[i]];}if(isObj(t))delete t[a[a.length-1]];}
function enc(k){return String(k).replace(/[.#$\/\[\]]/g,function(c){return '~'+c.charCodeAt(0).toString(16)+'~';});}
function dec(k){return String(k).replace(/~([0-9a-f]{1,2})~/g,function(_,h){return String.fromCharCode(parseInt(h,16));});}
function load(k,f){try{var v=JSON.parse(localStorage.getItem(k));return v==null?f:v;}catch(e){return f;}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function readLocal(){var a=adapters[DOC];if(a)return a.read();return load(KEY,null);}
function writeLocal(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}
 var a=adapters[DOC];if(a){a.write(s);a.render();}}
function strip(s){var j=clone(s);VOL.forEach(function(p){delP(j,p);});return j;}
function attachVolatile(merged,local){var j=clone(merged);VOL.forEach(function(p){var v=getP(local,p);if(v!==undefined)setP(j,p,clone(v));});return j;}
function mergeTomb(a,b){var o=clone(a||{});Object.keys(b||{}).forEach(function(k){o[k]=Math.max(o[k]||0,b[k]);});return o;}
/* построчное слияние: добавления объединяются, спор решает время изменения строки */
function mergeRec(l,r,tomb){
 if(eq(l,r))return clone(l);
 if(recArr(l)||recArr(r)){
  var L={},R={},out=[],seen={};
  (l||[]).forEach(function(x){if(isObj(x)&&x.id!=null)L[String(x.id)]=x;});
  (r||[]).forEach(function(x){if(isObj(x)&&x.id!=null)R[String(x.id)]=x;});
  var order=(r||[]).map(function(x){return String(x.id);});
  (l||[]).forEach(function(x){var id=String(x.id);if(order.indexOf(id)<0)order.push(id);});
  order.forEach(function(id){if(seen[id])return;seen[id]=1;
   var a=L[id],c=R[id],row=a&&c?(stamp(a)>=stamp(c)?a:c):(a||c);
   if(!row)return;
   if((tomb||{})[id]>=stamp(row))return;                 // удалено и не воскрешаем
   out.push(clone(row));});
  return out;}
 if(isObj(l)&&isObj(r)){var o={},ks={};
  Object.keys(l).forEach(function(k){ks[k]=1;});Object.keys(r).forEach(function(k){ks[k]=1;});
  Object.keys(ks).forEach(function(k){
   if(l[k]===undefined){o[k]=clone(r[k]);return;}
   if(r[k]===undefined){o[k]=clone(l[k]);return;}
   o[k]=mergeRec(l[k],r[k],tomb);});
  return o;}
 return clone(stamp(l)>=stamp(r)?l:r);}
function deletedIds(b,l,acc){acc=acc||{};
 if(recArr(b)&&recArr(l)){var ids={};l.forEach(function(x){ids[String(x.id)]=1;});
  b.forEach(function(x){var id=String(x.id);if(!ids[id])acc[id]=Date.now();});return acc;}
 if(isObj(b)&&isObj(l)){Object.keys(b).forEach(function(k){if(l[k]!==undefined)deletedIds(b[k],l[k],acc);});}
 return acc;}
function idle(){var a=document.activeElement;
 return !(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))&&!document.querySelector('.open,#floatLayer.open');}
/* ---------- интерфейс ---------- */
var st=document.createElement('style');
st.textContent="#ssGate{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#072226ee;font:14px 'Segoe UI',Arial}"+
"#ssCard{width:min(400px,92vw);background:#0F2E33;border:1px solid #1E5A61;border-radius:16px;padding:22px;color:#EAF7F5}"+
"#ssCard input{width:100%;margin:6px 0;padding:10px;border-radius:9px;border:1px solid #1E5A61;background:#072226;color:#EAF7F5}"+
"#ssCard button{width:100%;margin-top:8px;padding:11px;border:none;border-radius:9px;font-weight:700;cursor:pointer;background:linear-gradient(120deg,#2ED3B7,#4C9FFF);color:#04211C}"+
"#ssCard button.ghost{background:transparent;border:1px solid #1E5A61;color:#9FC7C4;font-weight:600}"+
"#ssErr{color:#FFB3B3;font-size:12px;min-height:16px;margin-top:6px}"+
"#ssDock{position:fixed;left:14px;bottom:14px;z-index:9000;display:flex;gap:7px;flex-wrap:wrap;align-items:center;font:12.5px 'Segoe UI',Arial}"+
"#ssDock .chip{background:#0B3A3F;border:1px solid #1E5A61;color:#EAF7F5;border-radius:999px;padding:8px 13px}"+
"#ssDock button{border-radius:999px;padding:8px 14px;border:1px solid #1E5A61;background:#0F2E33;color:#9FC7C4;cursor:pointer;font-weight:600}"+
"#ssDock button.pub{background:linear-gradient(120deg,#2ED3B7,#4C9FFF);border:none;color:#04211C;font-weight:700}"+
"#ssToast{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:9001;background:#0B3A3F;border:1px solid #1E5A61;color:#EAF7F5;border-radius:10px;padding:9px 14px;font:13px 'Segoe UI',Arial;opacity:0;transition:.25s;pointer-events:none}"+
"#ssToast.on{opacity:1}";
document.head.appendChild(st);
var toastT;function toast(m){var t=$('ssToast');if(!t){t=document.createElement('div');t.id='ssToast';document.body.appendChild(t);}
 t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},5000);}
function gate(msg){var g=$('ssGate');if(!g){g=document.createElement('div');g.id='ssGate';document.body.appendChild(g);}
 g.innerHTML='<div id="ssCard"><b>Рабочие инструменты школы</b><div style="color:#9FC7C4;font-size:12px;margin:4px 0 10px">раздел '+DOC+' · вход для сотрудников</div>'+
 '<input id="ssEmail" type="email" placeholder="почта"><input id="ssPass" type="password" placeholder="пароль">'+
 '<div id="ssErr">'+(msg||'')+'</div><button id="ssGo">Войти</button><button id="ssOff" class="ghost">Работать без синхронизации</button></div>';
 $('ssGo').onclick=function(){firebase.auth().signInWithEmailAndPassword($('ssEmail').value.trim(),$('ssPass').value)
  .catch(function(e){$('ssErr').textContent='Неверная почта или пароль / ошибка сети';});};
 $('ssOff').onclick=function(){g.remove();dock();toast('Локальный режим: данные только в этом браузере');};}
function dock(){if($('ssDock'))return;var d=document.createElement('div');d.id='ssDock';
 d.innerHTML='<span class="chip" id="ssChip">—</span>'+
 (adapters[DOC]||KEY?'<button class="pub" id="ssPub">Опубликовать в общий доступ</button><button id="ssPull">Получить</button>':'')+
 '<button id="ssDl">Резерв</button><button id="ssOut">Выйти</button>';
 document.body.appendChild(d);
 if($('ssPub'))$('ssPub').onclick=publish;
 if($('ssPull'))$('ssPull').onclick=function(){pull(true);};
 $('ssDl').onclick=function(){var b=new Blob([JSON.stringify({doc:DOC,at:new Date().toISOString(),state:readLocal(),tomb:tomb},null,1)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rezerv-'+DOC+'.json';a.click();};
 $('ssOut').onclick=function(){firebase.auth().signOut();};
 paint();}
function paint(){var c=$('ssChip');if(c)c.textContent=(me?me.email:'локально')+' · ред. '+meta.rev+(busy?' · обмен…':'');}
/* ---------- обмен ---------- */
function cloudMap(doc){var o={};Object.keys(doc.keys||{}).forEach(function(k){var v=doc.keys[k];
 try{o[dec(k)]=typeof v==='string'?JSON.parse(v):v;}catch(e){o[dec(k)]=v;}});return o;}
function publish(){
 if(busy||!ref||!me)return toast('Нет подключения к облаку');
 var local=readLocal();if(!local)return toast('Нет данных для публикации');
 busy=true;paint();
 var L=strip(local),at=Date.now();
 ref.once('value').then(function(s){
  var doc=s.val()||{},R=cloudMap(doc)[KEY];
  var tm=mergeTomb(mergeTomb(tomb,doc.tomb||{}),deletedIds(base,L));
  var M=R===undefined?L:mergeRec(L,R,tm);
  var nr=(doc.rev||0)+1,keys={};keys[enc(KEY)]=JSON.stringify(M);
  return ref.set({keys:keys,tomb:tm,rev:nr,updatedAt:at,by:me.email}).then(function(){
   if(hist)hist.child(String(nr)).set({keys:keys,tomb:tm,by:me.email,at:at}).catch(function(){});
   meta={rev:nr,ts:at};save(MK,meta);base=clone(M);save(BK,base);tomb=tm;save(TK,tomb);lastSeen=nr;
   writeLocal(attachVolatile(M,local));busy=false;paint();
   toast('Опубликовано в общий доступ · ред. '+nr);});
 }).catch(function(e){busy=false;paint();toast('Ошибка публикации: '+(e.message||e.code||'сеть'));});}
function pull(manual){
 if(!ref||busy)return;
 ref.once('value').then(function(s){
  var doc=s.val();if(!doc||!doc.keys)return manual&&toast('В облаке пока пусто');
  if(!manual&&(doc.rev||0)<=lastSeen)return;
  if(!idle()){pendingDoc=doc;return;}
  applyDoc(doc,manual);
 }).catch(function(e){if(manual)toast('Ошибка получения: '+(e.message||'сеть'));});}
function applyDoc(doc,manual){
 var local=readLocal();if(!local)return;
 var R=cloudMap(doc)[KEY],tm=mergeTomb(tomb,doc.tomb||{});
 var M=R===undefined?strip(local):mergeRec(strip(local),R,tm);
 base=clone(M);save(BK,base);tomb=tm;save(TK,tomb);
 meta.rev=Math.max(meta.rev,doc.rev||0);save(MK,meta);lastSeen=doc.rev||0;
 writeLocal(attachVolatile(M,local));paint();
 toast((manual?'Получено':'Обновлено из общего доступа')+' · ред. '+doc.rev);}
setInterval(function(){if(me&&ref&&!busy)pull(false);},30000);
setInterval(function(){if(pendingDoc&&idle()){var d=pendingDoc;pendingDoc=null;applyDoc(d,false);}},2000);
/* ---------- вход ---------- */
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}
function start(){
 meta=load(MK,{rev:0,ts:0});base=load(BK,null);tomb=load(TK,{});
 var b='https://www.gstatic.com/firebasejs/10.12.2/';
 loadScript(b+'firebase-app-compat.js').then(function(){return loadScript(b+'firebase-auth-compat.js');})
 .then(function(){return loadScript(b+'firebase-database-compat.js');}).then(function(){
  if(!firebase.apps.length)firebase.initializeApp(CFG);
  db=firebase.database();
  return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
 }).then(function(){
  firebase.auth().onAuthStateChanged(function(u){
   if(!u){me=null;ref=null;gate();return;}
   me=u;var g=$('ssGate');if(g)g.remove();dock();
   ref=db.ref('rooms/'+ROOM+'/'+DOC);hist=db.ref('rooms/'+ROOM+'/history/'+DOC);
   pull(false);                       // при входе — получить общее, без перезагрузки
  });
 }).catch(function(){gate('Не загрузился Firebase: проверьте сеть');});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.SchoolSync.version=15;
})();
