/* ============================================================
   plan-copy.js · v1 · копирование и перенос выделенных мероприятий
   в любой месяц учебного года (календарь месяцев + год + предпросмотр).
   Подключение в plan.html перед </body>:
   <script src="plan-copy.js?v=1"></script>
   ============================================================ */
(function(){
"use strict";
if(window.__PC1__)return; window.__PC1__=true;
var KEY='schoolPlanDashboard.v4';
var MN=['','Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
var MS=['','янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
var HUE=[0,215,250,335,150,95,190,205,45,25,285,160];
var pickM=1,pickY=2026,mode='copy',ids=[],srcM=1,go=true,undoSnap=null,undoT=null;

function adapter(){return window.SchoolSync&&window.SchoolSync.adapter?window.SchoolSync.adapter('plan'):null;}
function state(){var a=adapter();return a?a.read():null;}
function clone(o){return o==null?o:JSON.parse(JSON.stringify(o));}
function pad(n){return (n<10?'0':'')+n;}
function dim(m,y){return new Date(y,m,0).getDate();}
function uid(){return 'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function fmt(d,m,y){return pad(d)+'.'+pad(m)+'.'+y;}
function addMonths(d,m,y,delta){
  var t=y*12+(m-1)+delta,ny=Math.floor(t/12),nm=t%12+1;
  return {d:Math.min(d,dim(nm,ny)),m:nm,y:ny};
}
function shiftLabel(label,tm,ty){
  if(!label)return label;
  if(/^Еженедельно|^Ежедневно/.test(label))return label;
  var m;
  if((m=label.match(/^(\d{2})\.(\d{2})\.(\d{4})$/)))return fmt(Math.min(+m[1],dim(tm,ty)),tm,ty);
  if((m=label.match(/^(\d{2})–(\d{2})\.(\d{2})\.(\d{4})$/))){
    var a=Math.min(+m[1],dim(tm,ty)),b=Math.min(+m[2],dim(tm,ty));
    if(a>b){var t=a;a=b;b=t;}
    return pad(a)+'–'+pad(b)+'.'+pad(tm)+'.'+ty;
  }
  if((m=label.match(/^(\d{2})\.(\d{2})\.(\d{4})–(\d{2})\.(\d{2})\.(\d{4})$/))){
    var delta=(ty*12+tm)-((+m[3])*12+(+m[2]));
    var s=addMonths(+m[1],+m[2],+m[3],delta),e=addMonths(+m[4],+m[5],+m[6],delta);
    return fmt(s.d,s.m,s.y)+'–'+fmt(e.d,e.m,e.y);
  }
  return label;
}
function inferStartYear(st){
  var obs={},k;
  for(k in st.plans){
    (st.plans[k]||[]).forEach(function(r){
      var m=String(r.date||'').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if(m)obs[+m[2]]=+m[3];
    });
  }
  var any=null;for(k in obs){any={m:+k,y:obs[k]};break;}
  if(any)return any.m>=8?any.y:any.y-1;
  var n=new Date();return n.getMonth()>=7?n.getFullYear():n.getFullYear()-1;
}
function yearFor(m){return m>=8?pickY:pickY+1;}
function selectedIds(){
  return [].slice.call(document.querySelectorAll('#tbody tr.selected')).map(function(tr){return tr.dataset.id;});
}
function persist(st){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}}
function redraw(){var a=adapter();if(a)a.render();}

/* ---------- визуальный язык (светлая пастель дашборда) ---------- */
var st=document.createElement('style');
st.textContent=
"#pcModal{position:fixed;inset:0;z-index:9500;display:none;align-items:center;justify-content:center;padding:18px;"+
 "background:rgba(23,42,69,.38);backdrop-filter:blur(3px);font-family:'Segoe UI',system-ui,Arial,sans-serif}"+
"#pcModal.on{display:flex}"+
"#pcCard{width:min(600px,96vw);max-height:88vh;overflow:auto;background:#fff;border:1px solid #dbe6f6;border-radius:18px;"+
 "box-shadow:0 30px 80px rgba(23,42,69,.28);padding:20px 22px;color:#1d3557;animation:pcIn .22s cubic-bezier(.2,.85,.25,1);"+
 "scrollbar-width:thin;scrollbar-color:#9db9e8 #eef3fb}"+
"#pcCard::-webkit-scrollbar{width:10px}#pcCard::-webkit-scrollbar-track{background:#eef3fb;border-radius:10px}"+
"#pcCard::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#7fa7e8,#4c9fff);border-radius:10px;border:2px solid #eef3fb}"+
"#pcCard::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#f2a93b,#ff5c8a)}"+
"@keyframes pcIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}"+
"#pcCard h3{margin:0 0 4px;font:600 18px Georgia,serif;color:#123}"+
"#pcCard .sub{font-size:12px;color:#6b7f99;margin-bottom:14px}"+
".pcT{font:700 10px 'Segoe UI',Arial;letter-spacing:.14em;text-transform:uppercase;color:#8aa0bd;margin:14px 0 7px}"+
".pcSeg{display:inline-flex;border:1px solid #cfdcf3;border-radius:10px;overflow:hidden}"+
".pcSeg button{font:600 12.5px 'Segoe UI',Arial;padding:8px 14px;border:none;background:#fff;color:#41597a;cursor:pointer}"+
".pcSeg button.on{background:linear-gradient(120deg,#4c9fff,#7fa7e8);color:#fff}"+
".pcSeg button.on.move{background:linear-gradient(120deg,#f2a93b,#ff5c8a);color:#2a1b00}"+
".pcYear{display:inline-flex;align-items:center;gap:8px;margin-left:12px;font:600 13px 'Segoe UI',Arial;color:#2b4a7b}"+
".pcYear button{width:28px;height:28px;border-radius:8px;border:1px solid #cfdcf3;background:#fff;color:#2b4a7b;cursor:pointer;font:700 14px ui-monospace,Consolas,monospace}"+
".pcYear button:hover{border-color:#4c9fff;color:#4c9fff}"+
".pcGrid{display:grid;grid-template-columns:repeat(6,1fr);gap:7px}"+
".pcM{border-radius:11px;padding:9px 4px;text-align:center;cursor:pointer;border:1px solid transparent;font:600 12.5px 'Segoe UI',Arial;transition:.15s}"+
".pcM small{display:block;font:10px ui-monospace,Consolas,monospace;opacity:.65;margin-top:2px}"+
".pcM:hover{transform:translateY(-1px)}"+
".pcM.on{color:#fff;box-shadow:0 8px 20px rgba(23,42,69,.22)}"+
".pcM.src{outline:2px dashed #9db9e8;outline-offset:2px}"+
".pcPrev{border:1px solid #e3ecf8;border-radius:11px;background:#f7fafd;max-height:150px;overflow:auto;padding:8px 10px;"+
 "font:12px ui-monospace,Consolas,monospace;color:#41597a;scrollbar-width:thin;scrollbar-color:#9db9e8 #eef3fb}"+
".pcPrev::-webkit-scrollbar{width:8px}.pcPrev::-webkit-scrollbar-track{background:#eef3fb}"+
".pcPrev::-webkit-scrollbar-thumb{background:#9db9e8;border-radius:8px}"+
".pcPrev div{padding:3px 0;border-bottom:1px dashed #e3ecf8}"+
".pcPrev div:last-child{border-bottom:none}"+
".pcPrev b{color:#1d3557;font-weight:600}"+
".pcPrev .ar{color:#4c9fff;padding:0 5px}"+
".pcPrev .rp{color:#b07f2a}"+
".pcFoot{display:flex;align-items:center;gap:10px;margin-top:16px;flex-wrap:wrap}"+
".pcFoot .cnt{font:600 12.5px 'Segoe UI',Arial;color:#6b7f99;margin-right:auto}"+
".pcFoot button{font:700 13px 'Segoe UI',Arial;border-radius:10px;padding:10px 16px;cursor:pointer;border:1px solid #cfdcf3;background:#fff;color:#41597a}"+
".pcFoot button.go{border:none;background:linear-gradient(120deg,#4c9fff,#2ed3b7);color:#04211c;box-shadow:0 10px 24px rgba(76,159,255,.28)}"+
".pcFoot button.go.move{background:linear-gradient(120deg,#f2a93b,#ff5c8a);color:#2a1b00}"+
".pcFoot button:disabled{opacity:.45;cursor:default;box-shadow:none}"+
".pcHint{font-size:11.5px;color:#8aa0bd;margin-top:8px;line-height:1.5}"+
".pcChk{display:flex;align-items:center;gap:7px;font:12.5px 'Segoe UI',Arial;color:#41597a;margin-top:10px;cursor:pointer}"+
".pcChk input{accent-color:#4c9fff;width:15px;height:15px}"+
".pc-bulk{font:600 12px 'Segoe UI',Arial;border-radius:9px;padding:7px 11px;cursor:pointer;border:1px solid #cfdcf3;"+
 "background:#fff;color:#2b4a7b;display:inline-flex;align-items:center;gap:6px}"+
".pc-bulk:hover{border-color:#4c9fff;color:#4c9fff}"+
".pc-bulk svg{width:13px;height:13px}"+
"#pcSnack{position:fixed;left:50%;bottom:24px;transform:translate(-50%,16px);z-index:9600;display:flex;align-items:center;gap:12px;"+
 "background:#fff;border:1px solid #dbe6f6;border-radius:12px;box-shadow:0 18px 50px rgba(23,42,69,.25);padding:10px 14px;"+
 "font:13px 'Segoe UI',Arial;color:#1d3557;opacity:0;pointer-events:none;transition:.25s;max-width:92vw}"+
"#pcSnack.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}"+
"#pcSnack button{font:700 12.5px 'Segoe UI',Arial;border:none;border-radius:8px;padding:7px 12px;cursor:pointer;"+
 "background:linear-gradient(120deg,#4c9fff,#7fa7e8);color:#fff}"+
"@media(max-width:640px){.pcGrid{grid-template-columns:repeat(4,1fr)}}"+
"@media(prefers-reduced-motion:reduce){#pcCard,#pcSnack,.pcM{animation:none;transition:none}}";
document.head.appendChild(st);

/* ---------- модальное окно ---------- */
var modal=document.createElement('div');modal.id='pcModal';
modal.innerHTML='<div id="pcCard" role="dialog" aria-modal="true" aria-label="Перенос мероприятий в другой месяц">'+
 '<h3>В другой месяц</h3><div class="sub" id="pcSub"></div>'+
 '<div><span class="pcSeg"><button type="button" id="pcModeCopy">Копировать</button><button type="button" id="pcModeMove">Перенести</button></span>'+
 '<span class="pcYear"><button type="button" id="pcYMinus" aria-label="Предыдущий учебный год">−</button><span id="pcYLabel"></span><button type="button" id="pcYPlus" aria-label="Следующий учебный год">+</button></span></div>'+
 '<div class="pcT">Месяц назначения</div><div class="pcGrid" id="pcGrid"></div>'+
 '<div class="pcT">Предпросмотр дат</div><div class="pcPrev" id="pcPrev"></div>'+
 '<label class="pcChk"><input type="checkbox" id="pcGo" checked>Перейти к месяцу назначения после операции</label>'+
 '<div class="pcHint" id="pcHint"></div>'+
 '<div class="pcFoot"><span class="cnt" id="pcCnt"></span><button type="button" id="pcCancel">Отмена</button><button type="button" class="go" id="pcOk"></button></div>'+
 '</div>';
document.body.appendChild(modal);
var snack=document.createElement('div');snack.id='pcSnack';
snack.innerHTML='<span id="pcSnackTxt"></span><button type="button" id="pcUndo">Отменить</button>';
document.body.appendChild(snack);

function paintModal(){
  var s=state();if(!s)return;
  $('pcSub').textContent='Выбрано строк: '+ids.length+' · источник: '+MN[srcM]+' '+yearForSrc()+' · учебный год '+pickY+'/'+(pickY+1);
  $('pcYLabel').textContent=pickY+'/'+(pickY+1);
  $('pcModeCopy').className=mode==='copy'?'on':'';
  $('pcModeMove').className=mode==='move'?'on move':'';
  var g=$('pcGrid');g.innerHTML='';
  for(var m=1;m<=12;m++){
    (function(m){
      var h=HUE[m],b=document.createElement('button');
      b.type='button';b.className='pcM'+(m===pickM?' on':'')+(m===srcM?' src':'');
      b.style.background=m===pickM?('hsl('+h+',62%,52%)'):('hsl('+h+',60%,94%)');
      b.style.borderColor=m===pickM?'transparent':('hsl('+h+',50%,80%)');
      b.style.color=m===pickM?'#fff':('hsl('+h+',45%,30%)');
      b.innerHTML=MS[m]+'<small>'+yearFor(m)+'</small>';
      b.title=MN[m]+' '+yearFor(m);
      b.onclick=function(){pickM=m;paintModal();};
      g.appendChild(b);
    })(m);
  }
  var rows=(s.plans[srcM]||[]).filter(function(r){return ids.indexOf(r.id)>=0;});
  var pv=$('pcPrev');pv.innerHTML='';
  rows.slice(0,5).forEach(function(r){
    var nd=shiftLabel(r.date,pickM,yearFor(pickM));
    var d=document.createElement('div');
    var rec=/^Еженедельно|^Ежедневно/.test(r.date||'');
    d.innerHTML='<b>'+esc(r.title||'без названия')+'</b><br>'+esc(r.date||'—')+
      '<span class="ar">→</span>'+(rec?'<span class="rp">'+esc(nd)+' (повтор)</span>':esc(nd||'—'));
    pv.appendChild(d);
  });
  if(rows.length>5){var d=document.createElement('div');d.textContent='… и ещё '+(rows.length-5);pv.appendChild(d);}
  if(!rows.length)pv.innerHTML='<div>Нет выбранных строк</div>';
  $('pcGo').checked=go;
  var same=pickM===srcM;
  $('pcHint').textContent=mode==='move'
    ?(same?'Перенос в тот же месяц невозможен — выберите другой месяц.':'Строки будут удалены из «'+MN[srcM]+'» и добавлены в «'+MN[pickM]+'». Даты сдвигаются на выбранный месяц; числа дней сохраняются, при нехватке дней берётся последний день месяца.')
    :(same?'Тот же месяц — получится обычное дублирование строк.':'Копии появятся в «'+MN[pickM]+'» с новыми датами; исходные строки останутся на месте.');
  $('pcCnt').textContent=MN[pickM]+' '+yearFor(pickM);
  var ok=$('pcOk');
  ok.textContent=(mode==='copy'?'Копировать ':'Перенести ')+ids.length;
  ok.className='go'+(mode==='move'?' move':'');
  ok.disabled=!ids.length||(mode==='move'&&same);
}
function yearForSrc(){var s=state();if(!s)return '';var y=inferStartYear(s);return srcM>=8?y:y+1;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(i){return document.getElementById(i);}
function openModal(){
  var s=state();if(!s)return;
  ids=selectedIds();
  if(!ids.length)return;
  srcM=s.activeMonth;
  pickY=inferStartYear(s);
  pickM=srcM===12?1:srcM+1;
  mode='copy';go=true;
  paintModal();
  modal.classList.add('on');
  setTimeout(function(){$('pcOk').focus();},60);
}
function closeModal(){modal.classList.remove('on');}
function applyOperation(){
  var s=state();if(!s||!ids.length)return;
  var ty=yearFor(pickM);
  var srcList=s.plans[srcM]||[];
  var chosen=srcList.filter(function(r){return ids.indexOf(r.id)>=0;});
  if(!chosen.length)return;
  undoSnap={src:clone(srcList),tgt:clone(s.plans[pickM]||[]),active:s.activeMonth,srcM:srcM,tgtM:pickM};
  var clear=document.querySelector('[data-action="bulk-clear"]');
  if(clear)clear.click();
  var copies=chosen.map(function(r){
    var c=clone(r);c.id=uid();c.created=Date.now();c.updated=Date.now();
    c.date=shiftLabel(r.date,pickM,ty);
    return c;
  });
  s.plans[pickM]=(s.plans[pickM]||[]).concat(copies);
  if(mode==='move')s.plans[srcM]=srcList.filter(function(r){return ids.indexOf(r.id)<0;});
  if(go)s.activeMonth=pickM;
  persist(s);redraw();
  closeModal();
  showSnack((mode==='copy'?'Скопировано':'Перенесено')+' '+copies.length+' → '+MN[pickM]+' '+ty);
}
function showSnack(txt){
  $('pcSnackTxt').textContent=txt;
  snack.classList.add('on');
  clearTimeout(undoT);undoT=setTimeout(function(){snack.classList.remove('on');undoSnap=null;},10000);
}
function undo(){
  var s=state();if(!s||!undoSnap)return;
  s.plans[undoSnap.srcM]=undoSnap.src;
  s.plans[undoSnap.tgtM]=undoSnap.tgt;
  s.activeMonth=undoSnap.active;
  undoSnap=null;snack.classList.remove('on');
  persist(s);redraw();
  showSnack('Операция отменена');
  clearTimeout(undoT);undoT=setTimeout(function(){snack.classList.remove('on');},4000);
}

/* ---------- кнопка в панели выделения ---------- */
function ensureBulkButton(){
  var dup=document.querySelector('[data-action="bulk-dup"]');
  if(!dup||!dup.parentNode)return;
  if(dup.parentNode.querySelector('[data-action="pc-month"]'))return;
  var b=document.createElement('button');
  b.type='button';b.className='pc-bulk';b.setAttribute('data-action','pc-month');
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M12 14v4M10 16h4"/></svg>В другой месяц…';
  dup.parentNode.insertBefore(b,dup.nextSibling);
}
var rafPending=false;
var mo=new MutationObserver(function(){
  if(rafPending)return;rafPending=true;
  requestAnimationFrame(function(){rafPending=false;ensureBulkButton();});
});
function boot(){
  ensureBulkButton();
  mo.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('[data-action="pc-month"]'):null;
    if(t){e.preventDefault();openModal();}
  });
  $('pcModeCopy').onclick=function(){mode='copy';paintModal();};
  $('pcModeMove').onclick=function(){mode='move';paintModal();};
  $('pcYMinus').onclick=function(){pickY--;paintModal();};
  $('pcYPlus').onclick=function(){pickY++;paintModal();};
  $('pcGo').onchange=function(){go=this.checked;};
  $('pcCancel').onclick=closeModal;
  $('pcOk').onclick=applyOperation;
  $('pcUndo').onclick=undo;
  modal.addEventListener('click',function(e){if(e.target===modal)closeModal();});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&modal.classList.contains('on')){e.stopPropagation();closeModal();}
  },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
