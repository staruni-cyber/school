<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Календарь мероприятий школы · конструктор</title>
<style>
:root{--acc:#2980b9;--acc2:#1f6391;--acc-ink:#fff;--ink:#22313f;--sub:#68788a;--paper:#f4f6f8;--line:#dfe6ec;--berry:#d94f3d;--tip:#20303f;--card:#fff}
*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:var(--acc) var(--paper)}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:var(--paper)}
::-webkit-scrollbar-thumb{background:var(--acc);border-radius:8px;border:2px solid var(--paper)}
::-webkit-scrollbar-thumb:hover{background:var(--acc2)}
html{scroll-behavior:smooth}
body{margin:0;font-family:'Segoe UI',Tahoma,Verdana,sans-serif;background:var(--paper);color:var(--ink);line-height:1.5}
body::before{content:"";position:fixed;inset:0;z-index:-2;background:
 radial-gradient(620px 420px at 4% -6%,color-mix(in srgb,var(--acc) 15%,transparent),transparent 70%),
 radial-gradient(700px 460px at 102% -2%,color-mix(in srgb,var(--berry) 11%,transparent),transparent 70%),
 radial-gradient(900px 620px at 50% 112%,color-mix(in srgb,var(--acc) 8%,transparent),transparent 72%)}
body::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.05;mix-blend-mode:multiply;
 background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
.top{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;
 padding:12px 20px;background:linear-gradient(120deg,var(--acc2),var(--acc));color:var(--acc-ink);box-shadow:0 6px 22px color-mix(in srgb,var(--acc2) 35%,transparent)}
.brand{display:flex;gap:12px;align-items:center}
.brand h1{margin:0;font-family:Georgia,serif;font-size:19px}
.brand small{display:block;font-size:12px;opacity:.85}
.btn{font:inherit;font-size:13px;border-radius:9px;padding:8px 13px;cursor:pointer;border:1px solid var(--line);background:var(--card);color:var(--ink);transition:transform .12s,box-shadow .12s,background .12s}
.btn:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(20,40,60,.15)}
.btn:disabled{opacity:.45;cursor:not-allowed;transform:none;box-shadow:none}
.btn.primary{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}
.btn.primary:hover{background:var(--acc2)}
.btn.danger{color:var(--berry);border-color:color-mix(in srgb,var(--berry) 40%,var(--line))}
.btn.ghost{background:transparent;border-color:color-mix(in srgb,var(--acc-ink) 40%,transparent);color:var(--acc-ink)}
.btn.ghost:hover{background:color-mix(in srgb,var(--acc-ink) 12%,transparent)}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.layout{max-width:1420px;margin:0 auto;padding:18px 16px 70px;display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}
.col-main{display:flex;flex-direction:column;gap:16px;min-width:0}
.col-side{position:sticky;top:74px;display:flex;flex-direction:column;gap:14px;max-height:calc(100vh - 90px);overflow:auto;padding-right:2px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px 17px;box-shadow:0 6px 20px rgba(25,45,65,.08);animation:rise .5s both}
.col-main>.card:nth-child(2){animation-delay:.07s}.col-main>.card:nth-child(3){animation-delay:.14s}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.card h2{margin:0 0 10px;font-size:15px;color:var(--acc2)}
.card h3{font-size:11.5px;text-transform:uppercase;letter-spacing:.7px;color:var(--sub);margin:12px 0 6px}
.card-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px}
label.f{display:block;font-size:12px;color:var(--sub);margin:8px 0 3px}
input,select,textarea{width:100%;font:inherit;font-size:13.5px;padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink)}
textarea{resize:vertical}
.hint{font-size:12px;color:var(--sub);margin-top:8px}
.jcontrols{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px;margin:8px 0}
.views{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
.view-chip{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:3px 6px 3px 12px;font-size:12.5px;background:var(--paper)}
.view-chip .apply{cursor:pointer;font-weight:600;color:var(--acc2)}
.view-chip button{border:none;background:none;cursor:pointer;color:var(--sub);padding:2px 5px;border-radius:50%}
.view-chip button:hover{color:var(--berry)}
.bulkbar{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--sub);border-top:1px dashed var(--line);padding-top:8px;margin-top:6px}
.jrow{display:flex;gap:10px;align-items:center;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,#fff);padding:7px 2px;font-size:13.5px}
.jrow:hover{background:color-mix(in srgb,var(--paper) 70%,#fff)}
.jdate{font-weight:700;color:var(--acc2);white-space:nowrap}
.jchip{width:12px;height:12px;border-radius:3px;flex:none;border:1px solid rgba(0,0,0,.1)}
.jtitle{flex:1;min-width:0}
.jtitle small{display:block;color:var(--sub);font-size:11.5px}
.jbtns{display:flex;gap:5px}
.jbtns button{font:inherit;font-size:12px;padding:4px 9px;border-radius:7px;border:1px solid var(--line);background:#fff;cursor:pointer}
.jbtns button:hover{border-color:var(--acc)}
.jbtns button.del:hover{border-color:var(--berry);color:var(--berry)}
.th-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px}
.th-row{display:flex;align-items:center;gap:8px;font-size:12.5px}
.th-row input[type=color]{width:34px;height:26px;padding:1px;border:1px solid var(--line);border-radius:7px;background:#fff;cursor:pointer;flex:none}
.sl-row{display:grid;grid-template-columns:1fr 42px;gap:8px;align-items:center;font-size:12.5px;margin:6px 0}
.sl-row input[type=range]{width:100%;accent-color:var(--acc)}
.sl-row output{text-align:right;color:var(--sub);font-variant-numeric:tabular-nums}
.tg-row{display:flex;align-items:center;gap:8px;font-size:13px;margin:6px 0;cursor:pointer}
.tg-row input{accent-color:var(--acc);width:16px;height:16px}
.side-btns{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.cat-row{display:grid;grid-template-columns:16px 32px 1fr 26px 26px 26px;gap:5px;align-items:center;margin-bottom:6px}
.cat-row.drag{opacity:.4}
.cat-row .grip{cursor:grab;color:var(--sub);user-select:none}
.cat-row input[type=color]{padding:1px;height:28px;cursor:pointer}
.cat-row button{border:none;background:none;cursor:pointer;color:var(--sub);font-size:13px;padding:2px}
.cat-row button:hover{color:var(--acc2)}
.cat-row button.cx:hover{color:var(--berry)}
.rng-row{display:flex;gap:6px;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:8px;padding:6px 8px;margin-bottom:6px;font-size:12.5px}
.rng-row button{border:none;background:none;cursor:pointer;color:var(--sub)}
.rng-row button:hover{color:var(--berry)}
.stale{display:none;font-size:11.5px;background:var(--berry);color:#fff;border-radius:999px;padding:3px 10px;font-weight:600}
.stale.on{display:inline-block}
#codeOut{width:100%;min-height:270px;font-family:Consolas,Menlo,monospace;font-size:11.5px;white-space:pre;border:1px solid var(--line);border-radius:10px;padding:10px;background:color-mix(in srgb,var(--paper) 55%,#fff)}
.scrim{position:fixed;inset:0;background:rgba(16,32,46,.45);z-index:80;opacity:0;pointer-events:none;transition:opacity .22s}
.scrim.open{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(470px,100%);background:#fff;z-index:90;display:flex;flex-direction:column;
 box-shadow:-16px 0 50px rgba(10,28,44,.28);transform:translateX(102%);transition:transform .27s cubic-bezier(.2,.8,.2,1)}
.drawer.open{transform:none}
.drawer-head{background:linear-gradient(120deg,var(--acc2),var(--acc));color:var(--acc-ink);padding:14px 18px;display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.drawer-head b{font-size:16px;display:block}.drawer-head span{font-size:12px;opacity:.85}
.drawer-head button{border:none;background:color-mix(in srgb,var(--acc-ink) 18%,transparent);color:var(--acc-ink);border-radius:8px;padding:6px 10px;cursor:pointer}
.drawer-body{padding:14px 18px 24px;overflow:auto;flex:1}
.type-row{display:flex;flex-wrap:wrap;gap:10px;background:var(--paper);border-radius:9px;padding:8px 10px;font-size:13px;margin-bottom:12px;align-items:center}
.type-row label{display:flex;gap:4px;align-items:center;cursor:pointer}
.type-row input{accent-color:var(--acc);width:auto}
.newbox{border:1px solid var(--line);border-radius:11px;padding:11px 12px;background:color-mix(in srgb,var(--paper) 45%,#fff);margin-bottom:14px}
.seg{display:flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;margin-bottom:8px}
.seg label{flex:1;text-align:center;font-size:12.5px;padding:7px 4px;cursor:pointer;background:#fff}
.seg input{display:none}
.seg label.on,.seg label:has(input:checked){background:var(--acc);color:var(--acc-ink);font-weight:600}
.dates{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.evd{border:1px solid var(--line);border-radius:11px;padding:10px 12px;margin-bottom:10px;background:#fff}
.evd .meta{font-size:11.5px;color:var(--sub);margin-bottom:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.evd .pill{background:var(--paper);border-radius:999px;padding:2px 9px;font-weight:600;color:var(--acc2)}
.evd .row2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}
.evd .acts{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}
.evd .acts button{font:inherit;font-size:12px;padding:5px 10px;border-radius:7px;cursor:pointer;border:1px solid var(--line);background:#fff}
.evd .acts button.day{color:var(--acc2);border-color:color-mix(in srgb,var(--acc) 45%,var(--line))}
.evd .acts button.all{color:var(--berry);border-color:color-mix(in srgb,var(--berry) 40%,var(--line))}
.evd .acts button:hover{transform:translateY(-1px)}
.toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,18px);z-index:120;background:var(--tip);color:#fff;border-radius:12px;
 padding:11px 14px;display:flex;gap:12px;align-items:center;font-size:13.5px;box-shadow:0 14px 40px rgba(8,22,34,.4);opacity:0;pointer-events:none;transition:all .25s;max-width:min(560px,92vw)}
.toast.show{opacity:1;pointer-events:auto;transform:translate(-50%,0)}
.toast button{border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700}
#toastAct{background:var(--berry);color:#fff}
#toastClose{background:transparent;color:#fff;opacity:.7}
.evcal .ev-d[data-key]{cursor:pointer}
.evcal .ev-d[data-key]:hover{outline:2px solid var(--acc);outline-offset:1px}
@media(max-width:1080px){.layout{grid-template-columns:1fr}.col-side{position:static;max-height:none;overflow:visible}}
@media(max-width:760px){.jcontrols{grid-template-columns:1fr}.top{padding:10px 14px}.brand h1{font-size:17px}}
</style>
<style id="calCss"></style>
</head>
<body>

<header class="top">
  <div class="brand">
    <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
      <rect x="1" y="1" width="36" height="36" rx="10" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.5)"/>
      <rect x="8" y="9" width="22" height="20" rx="4" fill="none" stroke="#fff" stroke-width="2"/>
      <path d="M8 15h22" stroke="#fff" stroke-width="2"/>
      <circle cx="14" cy="21" r="2.4" fill="#F6A5C0"/><circle cx="20" cy="21" r="2.4" fill="#EFD358"/><circle cx="26" cy="21" r="2.4" fill="#9CC5A1"/>
    </svg>
    <div><h1>Календарь мероприятий школы</h1><small>август 2026 — май 2027 · клик по дате — редактор дня</small></div>
  </div>
  <nav style="display:flex;gap:8px;flex-wrap:wrap">
    <button class="btn ghost" id="btnNew">＋ Мероприятие</button>
    <button class="btn ghost" id="btnExport">Экспорт JSON</button>
    <button class="btn ghost" id="btnImport">Импорт</button>
    <input type="file" id="fileImport" accept=".json,application/json" hidden>
    <button class="btn ghost" id="btnReset">Сброс</button>
    <button class="btn primary" id="btnCode">Код для статьи</button>
  </nav>
</header>

<main class="layout">
  <div class="col-main">
    <section class="card"><div class="evcal" id="preview"></div></section>

    <section class="card">
      <div class="card-head"><h2>Журнал мероприятий</h2><span class="hint" id="jCount" style="margin:0"></span></div>
      <div class="jcontrols">
        <input id="jSearch" placeholder="Поиск: название, примечание, категория…">
        <select id="jCat"></select>
        <select id="jSort">
          <option value="date-asc">Дата ↑</option><option value="date-desc">Дата ↓</option>
          <option value="title">По названию</option><option value="cat">По категории</option>
        </select>
      </div>
      <div class="views">
        <input id="viewName" placeholder="Название вида" style="width:150px">
        <button class="btn" id="btnSaveView">Сохранить вид</button>
        <span id="viewsRow" style="display:contents"></span>
      </div>
      <div class="bulkbar">
        <label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="jSelectAll" style="width:auto"> выбрать все видимые</label>
        <button class="btn danger" id="jDeleteSel" disabled>Удалить периоды (0)</button>
      </div>
      <div id="journal"></div>
    </section>

    <section class="card" id="codeCard">
      <div class="card-head">
        <h2>Код для вставки в статью</h2><span class="stale" id="codeStale">код устарел — перегенерируйте</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" id="btnGen">Сгенерировать</button>
          <button class="btn" id="btnCopy">Копировать</button>
          <button class="btn" id="btnDl">Скачать файл</button>
        </div>
      </div>
      <textarea id="codeOut" readonly placeholder="Нажмите «Сгенерировать» — появится готовый фрагмент для режима «Источник»…"></textarea>
      <div class="hint">Вставьте код в редакторе статьи в режиме «Источник» и сразу сохраните, не переключаясь в визуальный режим.</div>
    </section>
  </div>

  <aside class="col-side" id="controlPanel">
    <div class="card">
      <h2>Оформление</h2>
      <label class="f">Палитра</label>
      <select id="themePreset">
        <option value="classic">Как в образце (синяя)</option>
        <option value="fjord">Фьорд (петроль и брусника)</option>
        <option value="graphite">Графит и охра</option>
        <option value="custom">Своя палитра</option>
      </select>
      <h3>Цвета</h3>
      <div class="th-grid">
        <label class="th-row"><input type="color" data-th="head1"><span>Шапка, светлый</span></label>
        <label class="th-row"><input type="color" data-th="head2"><span>Шапка, тёмный</span></label>
        <label class="th-row"><input type="color" data-th="study"><span>Учебные дни</span></label>
        <label class="th-row"><input type="color" data-th="weekend"><span>Выходные</span></label>
        <label class="th-row"><input type="color" data-th="vac"><span>Каникулы</span></label>
        <label class="th-row"><input type="color" data-th="dot"><span>Точка-маркер</span></label>
        <label class="th-row"><input type="color" data-th="tip"><span>Подсказка</span></label>
        <label class="th-row"><input type="color" data-th="paper"><span>Фон легенды</span></label>
      </div>
      <h3>Геометрия</h3>
      <div class="sl-row"><span>Высота ячейки</span><input type="range" min="28" max="52" data-thn="cell"><output></output></div>
      <div class="sl-row"><span>Скругление</span><input type="range" min="0" max="14" data-thn="radius"><output></output></div>
      <div class="sl-row"><span>Зазор</span><input type="range" min="2" max="10" data-thn="gap"><output></output></div>
      <div class="sl-row"><span>Ширина подсказки</span><input type="range" min="160" max="320" step="10" data-thn="tipWidth"><output></output></div>
      <h3>Блоки</h3>
      <label class="tg-row"><input type="checkbox" data-thb="showLegend"> Легенда</label>
      <label class="tg-row"><input type="checkbox" data-thb="showInfo"> Инфоблок</label>
      <label class="tg-row"><input type="checkbox" data-thb="showTable"> Сводный список</label>
      <label class="tg-row"><input type="checkbox" data-thb="showDots"> Точки-маркеры</label>
      <label class="tg-row"><input type="checkbox" data-thb="bold"> Жирные цифры событий</label>
      <div class="side-btns">
        <button class="btn" id="btnRandom">Случайная палитра</button>
        <button class="btn" id="btnThemeReset">Сбросить оформление</button>
      </div>
    </div>

    <div class="card">
      <h2>Категории мероприятий</h2>
      <p class="hint" style="margin:0 0 8px">Порядок = порядок в легенде и в комбинированной заливке. Перетаскивайте за ≡.</p>
      <div id="catList"></div>
      <div style="display:grid;grid-template-columns:34px 1fr auto;gap:6px;margin-top:8px">
        <input type="color" id="newCatColor" value="#A7C4E5">
        <input id="newCatName" placeholder="Новая категория">
        <button class="btn primary" id="btnAddCat">＋</button>
      </div>
    </div>

    <div class="card">
      <h2>Каникулы и праздники</h2>
      <div class="dates">
        <input type="date" id="rFrom" min="2026-08-01" max="2027-05-31">
        <input type="date" id="rTo" min="2026-08-01" max="2027-05-31">
      </div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;margin-top:6px">
        <select id="rType"><option value="vac">Каникулы</option><option value="off">Праздник / выходной</option><option value="study">Учебный (перенос)</option></select>
        <button class="btn primary" id="rAdd">＋</button>
      </div>
      <div id="rangeList" style="margin-top:8px"></div>
    </div>

    <div class="card">
      <h2>Тексты</h2>
      <label class="f">Заголовок</label><input id="setTitle">
      <label class="f">Инфоблок (пусто — не показывать)</label><textarea id="setInfo" rows="2"></textarea>
    </div>
  </aside>
</main>

<div class="scrim" id="scrim"></div>
<aside class="drawer" id="drawer" aria-label="Редактор мероприятий">
  <div class="drawer-head"><div><b id="dDate"></b><span id="dSub"></span></div><button id="dClose">✕ Закрыть</button></div>
  <div class="drawer-body">
    <div class="type-row" id="dayTypeRow"><span>Тип дня:</span>
      <label><input type="radio" name="dtype" value="auto"> авто</label>
      <label><input type="radio" name="dtype" value="study"> учебный</label>
      <label><input type="radio" name="dtype" value="weekend"> выходной</label>
      <label><input type="radio" name="dtype" value="vac"> каникулы</label>
    </div>
    <div class="newbox">
      <h3 style="margin:0 0 8px">Новое мероприятие</h3>
      <div class="seg">
        <label><input type="radio" name="nmode" value="single" checked>Один день</label>
        <label><input type="radio" name="nmode" value="range">Диапазон дат</label>
      </div>
      <div class="dates">
        <div><label class="f" style="margin:0 0 3px">Дата / начало</label><input type="date" id="nFrom" min="2026-08-01" max="2027-05-31"></div>
        <div><label class="f" style="margin:0 0 3px">Окончание</label><input type="date" id="nTo" min="2026-08-01" max="2027-05-31"></div>
      </div>
      <label class="f">Категория</label><select id="nCat"></select>
      <label class="f">Название</label><input id="nTitle" placeholder="Например: День открытых дверей">
      <label class="f">Примечание</label><input id="nNote" placeholder="Время, место, участники…">
      <div style="margin-top:10px"><button class="btn primary" id="nAdd">Добавить в календарь</button></div>
    </div>
    <h3 id="dListTitle">Мероприятия этого дня</h3>
    <div id="dEvents"></div>
  </div>
</aside>

<div class="toast" id="toast"><span id="toastMsg"></span><button id="toastAct" hidden></button><button id="toastClose">✕</button></div>

<script>
"use strict";
const KEY="school-events-v4";
const MIN="2026-08-01",MAX="2027-05-31";
const MONTHS=["2026-08","2026-09","2026-10","2026-11","2026-12","2027-01","2027-02","2027-03","2027-04","2027-05"];
const MN=["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const MGEN=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const WD=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
const WDF=["понедельник","вторник","среда","четверг","пятница","суббота","воскресенье"];
const PRESETS={
 classic:{head1:"#3498db",head2:"#2980b9",study:"#d9ecff",weekend:"#ffeaea",weekendInk:"#e74c3c",vac:"#ff7675",dot:"#e74c3c",tip:"#22303f",paper:"#f8f9fa",ink:"#2c3e50",sub:"#7f8c8d",accent:"#3498db",line:"#e5e9ef"},
 fjord:{head1:"#158078",head2:"#0D5C55",study:"#E9F1EF",weekend:"#F2EFE9",weekendInk:"#6E675C",vac:"#AB3A5C",dot:"#C81E4E",tip:"#16302B",paper:"#F4F1EA",ink:"#26333A",sub:"#6F7A76",accent:"#0F766E",line:"#E3E0D8"},
 graphite:{head1:"#4a5560",head2:"#2b333c",study:"#eceff2",weekend:"#f4efe6",weekendInk:"#8a6d3b",vac:"#b3543f",dot:"#b3543f",tip:"#232a31",paper:"#f2f0eb",ink:"#262c33",sub:"#6d7680",accent:"#4a5560",line:"#e0ddd5"}};
const DEF_VIEW={cell:36,radius:6,gap:4,tipWidth:240,showLegend:true,showInfo:true,showTable:true,showDots:true,bold:true};

function defaults(){
 const C=[["openday","День открытых дверей","#A7C4E5"],["parents","Встречи с родителями","#E3A8B0"],
  ["planerka","Планёрка, педсовет","#B08968"],["att9","Аттестация 9 кл.","#9CC5A1"],
  ["att11","Аттестация 11 кл.","#6FBFB5"],["att511","Аттестация 5–11 кл.","#E3C98F"],
  ["conf","Проектная конференция","#D98E5F"],["momeet","Заседание МО","#97A3AE"],
  ["moweek","Предметная неделя МО","#B4A7D6"],["sign","Значимое событие","#EFD358"],
  ["fest","Праздник / акция","#F6A5C0"],["prep","Подготовка к учебному году","#9DAF6B"]];
 const ev=(id,from,to,cat,title,note,exc)=>({id,from,to,cat,title,note:note||"",excluded:exc||[]});
 return{seq:100,theme:Object.assign({},PRESETS.classic,{preset:"classic"}),view:Object.assign({},DEF_VIEW),
  title:"Календарь мероприятий: август 2026 — май 2027",
  info:"Мероприятие может занимать один день или целый период. Августовские дни подготовки к учебному года показаны в первом месяце. Наведите курсор на дату (на телефоне — нажмите), чтобы увидеть состав дня.",
  cats:C.map(c=>({id:c[0],name:c[1],color:c[2]})),
  views:[],
  ranges:[{from:"2026-08-01",to:"2026-08-23",type:"vac",name:"Летние каникулы"},
   {from:"2026-10-24",to:"2026-11-01",type:"vac",name:"Осенние каникулы"},
   {from:"2026-12-31",to:"2027-01-10",type:"vac",name:"Зимние каникулы"},
   {from:"2026-11-04",to:"2026-11-04",type:"off",name:"День народного единства"},
   {from:"2027-02-23",to:"2027-02-23",type:"off",name:"День защитника Отечества"},
   {from:"2027-03-08",to:"2027-03-08",type:"off",name:"Международный женский день"},
   {from:"2027-05-01",to:"2027-05-03",type:"off",name:"Праздник Весны и Труда, перенос"},
   {from:"2027-05-09",to:"2027-05-10",type:"off",name:"День Победы, перенос"},
   {from:"2027-05-26",to:"2027-05-31",type:"vac",name:"Окончание учебного года"}],
  dayTypes:{},
  events:[
   ev(28,"2026-08-24","2026-08-28","prep","Подготовка школы к новому учебному году","Приёмка кабинетов, проверка оборудования"),
   ev(29,"2026-08-25","2026-08-25","momeet","Установочные заседания МО: планирование на 2026/2027 год","14:00, предметные кафедры"),
   ev(30,"2026-08-27","2026-08-27","planerka","Августовский педагогический совет","10:00, актовый зал"),
   ev(31,"2026-08-28","2026-08-28","openday","День открытых дверей для будущих первоклассников","10:00–13:00, запись на сайте"),
   ev(32,"2026-08-28","2026-08-28","parents","Организационные родительские собрания 1, 5, 9, 11 классов","18:00, по кабинетам классных руководителей"),
   ev(33,"2026-08-29","2026-08-29","fest","Генеральная репетиция Дня знаний","09:00, школьный плац"),
   ev(34,"2026-08-31","2026-08-31","planerka","Инструктажи и оргсобрания перед 1 сентября","15:00, каб. 201"),
   ev(1,"2026-09-01","2026-09-01","sign","День знаний, торжественная линейка","09:00, школьный плац"),
   ev(2,"2026-09-07","2026-09-07","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(3,"2026-09-29","2026-09-29","sign","День рождения Г.П. Кравченко","Школьный музей"),
   ev(4,"2026-10-05","2026-10-10","moweek","Предметная неделя МО математики","Открытые уроки по расписанию"),
   ev(5,"2026-10-05","2026-10-05","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(6,"2026-11-02","2026-11-02","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(7,"2026-11-14","2026-11-14","momeet","Заседание МО математики","14:30, каб. 305"),
   ev(8,"2026-11-21","2026-11-21","parents","Родительский четверг","18:00, актовый зал"),
   ev(9,"2026-12-07","2026-12-12","moweek","Предметная неделя МО русского языка и литературы","Конкурс чтецов, открытые уроки"),
   ev(10,"2026-12-07","2026-12-07","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(11,"2026-12-15","2026-12-15","openday","День открытых дверей для будущих первоклассников","10:00–13:00, запись на сайте"),
   ev(12,"2026-12-25","2026-12-25","fest","Новогодняя общешкольная акция","Актовый зал, по параллелям"),
   ev(13,"2027-01-11","2027-01-11","planerka","Педсовет: итоги I полугодия","15:00, каб. 201"),
   ev(14,"2027-02-06","2027-02-06","openday","День открытых дверей: профильные 10 классы","11:00, каб. 301–305"),
   ev(15,"2027-02-08","2027-02-08","sign","День российской науки","Выставка проектов, холл 2 этажа"),
   ev(16,"2027-02-08","2027-02-08","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(17,"2027-02-14","2027-02-14","momeet","Заседание МО русского языка и литературы","14:30, каб. 210"),
   ev(18,"2027-02-15","2027-02-20","moweek","Предметная неделя МО иностранного языка","Театральные постановки на английском"),
   ev(19,"2027-03-01","2027-03-01","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(20,"2027-03-15","2027-03-20","moweek","Предметная неделя МО биологии, химии, географии","Лабораторные практикумы"),
   ev(21,"2027-03-18","2027-03-18","conf","Школьная проектная конференция","10:00, актовый зал"),
   ev(22,"2027-04-05","2027-04-16","att511","Промежуточная аттестация 5–11 классов","По графику предметных кафедр",["2027-04-09"]),
   ev(23,"2027-04-05","2027-04-05","planerka","Планёрка при директоре","15:00, каб. 201"),
   ev(24,"2027-04-19","2027-04-30","att9","Промежуточная аттестация 9 классов","Отдельные предметы, по расписанию"),
   ev(25,"2027-04-19","2027-05-14","att11","Промежуточная аттестация 11 классов","Отдельные предметы, по расписанию"),
   ev(26,"2027-04-19","2027-04-24","parents","Встречи классных руководителей с родителями","По графику классных руководителей"),
   ev(27,"2027-05-25","2027-05-25","fest","Последний звонок","09:00, линейка для 9 и 11 классов")]};}

function migrate(old){
 const d=defaults(),out=Object.assign({},d,old);
 out.theme=(typeof old.theme==="string")?Object.assign({},PRESETS[old.theme]||PRESETS.classic,{preset:old.theme})
   :Object.assign({},PRESETS.classic,old.theme||{});
 out.view=Object.assign({},DEF_VIEW,old.view||{});
 out.cats=(old.cats&&old.cats.length)?old.cats.slice():d.cats;
 if(!out.cats.some(c=>c.id==="prep"))out.cats.push({id:"prep",name:"Подготовка к учебному году",color:"#9DAF6B"});
 out.ranges=(old.ranges||d.ranges).slice();
 if(!out.ranges.some(r=>r.from==="2026-08-01"))out.ranges.unshift({from:"2026-08-01",to:"2026-08-23",type:"vac",name:"Летние каникулы"});
 out.events=(old.events||d.events).map(e=>Object.assign({},e,{excluded:e.excluded||[]}));
 out.events.forEach(e=>{delete e.grades;});
 if(!out.events.some(e=>e.from&&e.from.startsWith("2026-08")))
   d.events.filter(e=>e.from.startsWith("2026-08")).forEach(e=>out.events.push(Object.assign({},e,{id:out.seq++})));
 if(out.title==="Календарь мероприятий: сентябрь 2026 — май 2027")out.title=d.title;
 out.views=old.views||[];out.dayTypes=old.dayTypes||{};
 out.seq=Math.max(out.seq||100,...out.events.map(e=>+e.id||0))+1;
 return out;}
let raw=null;
for(const k of [KEY,"school-events-v3","school-events-v2"]){
 try{const s=localStorage.getItem(k);if(s){raw=JSON.parse(s);break;}}catch(e){}}
let state=raw?migrate(raw):defaults();
let undoStack=[],focusKey=null,dayMode=true,toastTimer=null,dragCat=null;
const sel=new Set(),jui={q:"",cat:"",sort:"date-asc"};
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso=(y,m,d)=>y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
function shiftKey(k,n){const p=k.split("-").map(Number),d=new Date(Date.UTC(p[0],p[1]-1,p[2]+n));
 return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");}
function lum(h){h=h.replace("#","");if(h.length===3)h=h.split("").map(c=>c+c).join("");
 const f=c=>{c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)};
 return .2126*f(parseInt(h.substr(0,2),16))+.7152*f(parseInt(h.substr(2,2),16))+.0722*f(parseInt(h.substr(4,2),16));}
function cr(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function readable(bg,p){if(cr(bg,p)>=4.5)return p;return cr(bg,"#FFFFFF")>=cr(bg,"#1B2429")?"#FFFFFF":"#1B2429";}
function hsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),
 f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))),to=x=>Math.round(255*x).toString(16).padStart(2,"0");
 return"#"+to(f(0))+to(f(8))+to(f(4));}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function snap(l){undoStack.push({l,j:JSON.stringify(state)});if(undoStack.length>25)undoStack.shift();}
function toast(m,act,fn){$("toastMsg").textContent=m;const a=$("toastAct");
 if(act){a.hidden=false;a.textContent=act;a.onclick=()=>{hideToast();fn();};}else a.hidden=true;
 $("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,6000);}
function hideToast(){$("toast").classList.remove("show");}
$("toastClose").onclick=hideToast;
function undo(){const u=undoStack.pop();if(!u){toast("Отменять нечего");return;}
 state=JSON.parse(u.j);sel.clear();fillInputs();refresh();if($("drawer").classList.contains("open"))renderDrawer();toast("Отменено: "+u.l);}

function effType(k){const ov=state.dayTypes[k];if(ov)return ov;
 for(let i=state.ranges.length-1;i>=0;i--){const r=state.ranges[i];if(k>=r.from&&k<=r.to)return r.type==="vac"?"vac":(r.type==="study"?"study":"weekend");}
 const p=k.split("-").map(Number),dw=new Date(p[0],p[1]-1,p[2]).getDay();return(dw===0||dw===6)?"weekend":"study";}
function eventsOn(k){return state.events.filter(e=>e.from<=k&&k<=e.to&&!(e.excluded||[]).includes(k));}
function catOf(id){return state.cats.find(c=>c.id===id);}
function dayColors(evs){const out=[];evs.forEach(e=>{const c=catOf(e.cat);if(c&&!out.includes(c.color))out.push(c.color);});return out;}
function bgStyle(cs){if(!cs.length)return"";if(cs.length===1)return"background:"+cs[0];
 const n=cs.length,p=[];cs.forEach((c,i)=>p.push(c+" "+Math.round(i*360/n)+"deg "+Math.round((i+1)*360/n)+"deg"));
 return"background:conic-gradient("+p.join(", ")+")";}
function inkFor(cs){if(!cs.length)return state.theme.ink;
 const avg=cs.reduce((s,c)=>s+lum(c),0)/cs.length;return avg>0.36?state.theme.ink:"#FFFFFF";}
function dShort(k){const p=k.split("-").map(Number);return String(p[2]).padStart(2,"0")+"."+String(p[1]).padStart(2,"0");}
function dFull(k){return k.split("-").reverse().join(".");}
function rangeLabel(e){if(e.from===e.to)return dFull(e.from);
 const f=e.from.split("-").map(Number),t=e.to.split("-").map(Number),dd=n=>String(n).padStart(2,"0");
 if(f[0]===t[0]&&f[1]===t[1])return dd(f[2])+"–"+dd(t[2])+"."+dd(t[1])+"."+t[0];
 if(f[0]===t[0])return dd(f[2])+"."+dd(f[1])+"–"+dd(t[2])+"."+dd(t[1])+"."+t[0];
 return dFull(e.from)+"–"+dFull(e.to);}
function tipFor(evs){return evs.map(e=>{const c=catOf(e.cat);
 let s=(c?c.name+": ":"")+e.title;
 if(e.from!==e.to)s+=" ("+rangeLabel(e)+")";
 if(e.note)s+=" — "+e.note;return s;}).join("; ");}

function buildCSS(t,v){
 const sInk=readable(t.study,t.ink),wInk=readable(t.weekend,t.weekendInk),vInk=readable(t.vac,"#FFFFFF"),
 hInk=readable(t.head1,"#FFFFFF"),tInk=readable(t.tip,"#FFFFFF");
 return`.evcal{max-width:1200px;margin:0 auto;padding:6px 2px;font-family:'Segoe UI',Tahoma,Verdana,sans-serif;color:${t.ink};line-height:1.55}
.evcal *{box-sizing:border-box;margin:0;padding:0}
.evcal p{margin:6px 0}
.ev-title{font-size:24px;font-weight:700;text-align:center;margin:6px 0 10px}
.ev-info{background:${t.paper};border-left:5px solid ${t.accent};border-radius:10px;padding:12px 16px;margin:14px 0;font-size:13.5px}
.ev-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;background:${t.paper};border-radius:10px;padding:16px;margin:16px 0;box-shadow:0 3px 10px rgba(25,45,65,.06)}
.ev-li{display:flex;align-items:center;gap:8px;font-size:14px}
.ev-chip{width:22px;height:22px;border-radius:6px;flex:none;position:relative;box-shadow:0 2px 4px rgba(25,45,65,.10)}
.ev-dot{position:absolute;right:2px;bottom:2px;width:6px;height:6px;border-radius:50%;background:${t.dot}}
.ev-note{width:100%;text-align:center;color:${t.sub};font-size:13px;margin-top:6px}
.ev-h2{font-size:19px;margin:24px 0 14px;padding-bottom:8px;border-bottom:2px solid ${t.accent}}
.ev-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:18px;overflow:visible}
.ev-month{background:#fff;border-radius:10px;box-shadow:0 5px 15px rgba(25,45,65,.09);padding:14px;overflow:visible}
.ev-mh{text-align:center;background:linear-gradient(135deg,${t.head1},${t.head2});color:${hInk};padding:10px;border-radius:8px;margin-bottom:12px;font-size:17px;font-weight:700}
.ev-days{display:grid;grid-template-columns:repeat(7,1fr);gap:${v.gap}px;overflow:visible}
.ev-wh{text-align:center;font-weight:700;padding:7px 2px;color:${t.sub};font-size:12px;background:${t.paper};border-radius:4px}
.ev-d{position:relative;min-height:${v.cell}px;display:flex;align-items:center;justify-content:center;border-radius:${v.radius}px;font-size:13px;font-weight:500;transition:box-shadow .15s,transform .15s}
.ev-study{background:${t.study};color:${sInk}}
.ev-weekend{background:${t.weekend};color:${wInk}}
.ev-vac{background:${t.vac};color:${vInk}}
.ev-has{cursor:help;font-weight:${v.bold?700:600};box-shadow:inset 0 0 0 1px rgba(25,40,55,.10)}
.ev-has::after{content:'';position:absolute;bottom:2px;right:2px;width:6px;height:6px;background:${t.dot};border-radius:50%;${v.showDots?"":"display:none"}}
.ev-weekend.ev-has::after,.ev-vac.ev-has::after{background:#fff;border:1px solid ${t.vac}}
.ev-d[data-tip]:is(:hover,:focus){transform:translateY(-1px);box-shadow:0 4px 10px rgba(25,45,65,.18);z-index:30}
.ev-d[data-tip]:focus{outline:2px solid ${t.accent};outline-offset:1px}
.ev-d[data-tip]:is(:hover,:focus)::before{content:attr(data-tip);position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);background:${t.tip};color:${tInk};padding:9px 11px;border-radius:8px;font-size:12px;line-height:1.4;font-weight:400;width:${v.tipWidth}px;white-space:normal;text-align:left;z-index:100;box-shadow:0 6px 16px rgba(15,35,55,.3);pointer-events:none}
.ev-days [data-tip]:is(:hover,:focus):nth-child(7n+1)::before,.ev-days [data-tip]:is(:hover,:focus):nth-child(7n+2)::before{left:0;transform:none}
.ev-days [data-tip]:is(:hover,:focus):nth-child(7n+6)::before,.ev-days [data-tip]:is(:hover,:focus):nth-child(7n)::before{left:auto;right:0;transform:none}
.ev-tw{overflow-x:auto;margin:18px 0;border-radius:10px;box-shadow:0 3px 10px rgba(25,45,65,.08)}
.ev-tw table{width:100%;border-collapse:collapse;background:#fff;min-width:680px}
.ev-tw th,.ev-tw td{padding:9px 12px;text-align:left;border-bottom:1px solid ${t.line};vertical-align:top;font-size:13.5px}
.ev-tw th{background:linear-gradient(135deg,${t.head1},${t.head2});color:${hInk};font-weight:700}
.ev-tw tbody tr:nth-child(even){background:${t.paper}}
.ev-tw td:first-child{white-space:nowrap;font-weight:600}
.ev-tw .exc{display:block;font-weight:400;font-size:11.5px;color:${t.sub}}
.ev-cchip{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px;vertical-align:-1px}
@media(max-width:600px){.ev-grid{grid-template-columns:1fr}.ev-d[data-tip]:is(:hover,:focus)::before{width:${Math.min(v.tipWidth,190)}px}.ev-title{font-size:20px}}`;}
function legendHTML(){const t=state.theme;
 let h='<div class="ev-legend"><div class="ev-li"><span class="ev-chip" style="background:'+t.study+'"></span>Учебные дни</div>'
 +'<div class="ev-li"><span class="ev-chip" style="background:'+t.vac+'"></span>Каникулы</div>'
 +'<div class="ev-li"><span class="ev-chip" style="background:'+t.weekend+';border:1px solid '+t.line+'"></span>Выходные и праздничные дни</div>';
 state.cats.forEach(c=>{h+='<div class="ev-li"><span class="ev-chip" style="background:'+c.color+'"></span>'+esc(c.name)+"</div>";});
 return h+'<div class="ev-note">Комбинированная заливка дня означает, что в этот день проходят мероприятия нескольких категорий. Наведите курсор на дату, чтобы увидеть подробности; на телефоне — нажмите.</div></div>';}
function monthHTML(ym,inter){const p=ym.split("-").map(Number),y=p[0],m=p[1];
 const off=(new Date(y,m-1,1).getDay()+6)%7,total=new Date(y,m,0).getDate();
 let h='<div class="ev-month"><div class="ev-mh">'+MN[m-1]+" "+y+'</div><div class="ev-days">';
 h+=WD.map(w=>'<div class="ev-wh">'+w+"</div>").join("");h+="<div></div>".repeat(off);
 for(let d=1;d<=total;d++){const k=iso(y,m,d),t=effType(k),evs=eventsOn(k);
  let cls="ev-d ev-"+t,at="";
  if(evs.length){cls+=" ev-has";const cs=dayColors(evs);
   at+=' style="'+bgStyle(cs)+";color:"+inkFor(cs)+'" data-tip="'+esc(tipFor(evs))+'" tabindex="0"';}
  if(inter)at+=' data-key="'+k+'"';
  h+='<div class="'+cls+'"'+at+">"+d+"</div>";}
 return h+"</div></div>";}
function tableHTML(){const evs=state.events.slice().sort((a,b)=>a.from<b.from?-1:1);if(!evs.length)return"";
 let r="";evs.forEach(e=>{const c=catOf(e.cat);
  const exc=(e.excluded&&e.excluded.length)?'<span class="exc">кроме '+e.excluded.slice().sort().map(dShort).join(", ")+"</span>":"";
  r+="<tr><td>"+rangeLabel(e)+exc+'</td><td><span class="ev-cchip" style="background:'+(c?c.color:"#ccc")+'"></span>'+esc(c?c.name:"—")+"</td><td>"+esc(e.title)+"</td><td>"+esc(e.note)+"</td></tr>";});
 return'<div class="ev-tw"><table><thead><tr><th>Дата</th><th>Категория</th><th>Мероприятие</th><th>Примечание</th></tr></thead><tbody>'+r+"</tbody></table></div>";}
function buildInner(inter){let h='<div class="ev-title">'+esc(state.title)+"</div>";
 if(state.view.showInfo&&state.info)h+='<div class="ev-info">'+esc(state.info)+"</div>";
 if(state.view.showLegend)h+=legendHTML();
 h+='<h2 class="ev-h2">Календарь мероприятий</h2><div class="ev-grid">'+MONTHS.map(m=>monthHTML(m,inter)).join("")+"</div>";
 if(state.view.showTable){const tb=tableHTML();if(tb)h+='<h2 class="ev-h2">Сводный список мероприятий</h2>'+tb;}
 return h;}
const genCode=()=>'<style type="text/css">\n'+buildCSS(state.theme,state.view)+'\n</style>\n<div class="evcal">\n'+buildInner(false)+"\n</div>";

function applyVars(){const t=state.theme,r=document.documentElement.style;
 r.setProperty("--acc",t.accent);r.setProperty("--acc2",t.head2);r.setProperty("--acc-ink",readable(t.accent,"#FFFFFF"));
 r.setProperty("--ink",t.ink);r.setProperty("--sub",t.sub);r.setProperty("--paper",t.paper);r.setProperty("--line",t.line);
 r.setProperty("--berry",t.vac);r.setProperty("--tip",t.tip);}
function renderCats(){$("catList").innerHTML=state.cats.map((c,i)=>
 '<div class="cat-row" draggable="true" data-ci="'+i+'"><span class="grip">≡</span>'
 +'<input type="color" data-cc="'+i+'" value="'+c.color+'"><input data-cn="'+i+'" value="'+esc(c.name)+'">'
 +'<button data-cu="'+i+'" title="Выше">↑</button><button data-cd="'+i+'" title="Ниже">↓</button><button class="cx" data-cx="'+i+'" title="Удалить">✕</button></div>').join("");
 $("nCat").innerHTML=state.cats.map(c=>'<option value="'+c.id+'">'+esc(c.name)+"</option>").join("");
 $("jCat").innerHTML='<option value="">Все категории</option>'+state.cats.map(c=>'<option value="'+c.id+'">'+esc(c.name)+"</option>").join("");
 $("jCat").value=jui.cat;}
function renderRanges(){$("rangeList").innerHTML=state.ranges.map((r,i)=>
 '<div class="rng-row"><span><b>'+esc(r.name||r.type)+"</b> "+dShort(r.from)+" — "+dShort(r.to)+'</span><button data-ri="'+i+'">✕</button></div>').join("");}
function jList(){let l=state.events.slice();
 const q=jui.q.trim().toLowerCase();
 if(q)l=l.filter(e=>(e.title+" "+e.note+" "+(catOf(e.cat)||{}).name).toLowerCase().includes(q));
 if(jui.cat)l=l.filter(e=>e.cat===jui.cat);
 if(jui.sort==="date-desc")l.sort((a,b)=>a.from>b.from?-1:1);
 else if(jui.sort==="title")l.sort((a,b)=>a.title.localeCompare(b.title,"ru"));
 else if(jui.sort==="cat")l.sort((a,b)=>((catOf(a.cat)||{}).name||"").localeCompare((catOf(b.cat)||{}).name||"","ru"));
 else l.sort((a,b)=>a.from<b.from?-1:1);
 return l;}
function renderJournal(){const l=jList();
 $("jCount").textContent=l.length+" записей · выбрано "+sel.size;
 $("journal").innerHTML=l.map(e=>{const c=catOf(e.cat);
  return'<div class="jrow"><input type="checkbox" data-sel="'+e.id+'"'+(sel.has(e.id)?" checked":"")+' style="width:auto" aria-label="Выбрать">'
  +'<span class="jdate">'+rangeLabel(e)+'</span><span class="jchip" style="background:'+(c?c.color:"#ccc")+'"></span>'
  +'<span class="jtitle">'+esc(e.title)+"<small>"+esc(c?c.name:"—")+(e.note?" · "+esc(e.note):"")+"</small></span>"
  +'<span class="jbtns"><button data-open="'+e.id+'">Править</button><button class="del" data-del="'+e.id+'">✕ период</button></span></div>';}).join("")
  ||'<p class="hint">Ничего не найдено — измените фильтры или добавьте мероприятие.</p>';
 $("jSelectAll").checked=l.length>0&&l.every(e=>sel.has(e.id));
 $("jDeleteSel").disabled=sel.size===0;
 $("jDeleteSel").textContent="Удалить периоды ("+sel.size+")";
 $("viewsRow").innerHTML=state.views.map((v,i)=>'<span class="view-chip"><span class="apply" data-va="'+i+'">'+esc(v.name)+'</span><button data-vx="'+i+'" title="Удалить вид">✕</button></span>').join("");}
function fillInputs(){$("setTitle").value=state.title;$("setInfo").value=state.info||"";
 $("themePreset").value=state.theme.preset||"classic";
 document.querySelectorAll("[data-th]").forEach(i=>{i.value=state.theme[i.dataset.th];});
 document.querySelectorAll("[data-thn]").forEach(i=>{i.value=state.view[i.dataset.thn];i.nextElementSibling.textContent=i.value;});
 document.querySelectorAll("[data-thb]").forEach(i=>{i.checked=!!state.view[i.dataset.thb];});
 renderCats();renderRanges();}
function refresh(){applyVars();$("calCss").textContent=buildCSS(state.theme,state.view);
 $("preview").innerHTML=buildInner(true);renderJournal();save();
 if($("codeOut").value)$("codeStale").classList.add("on");}

/* ---------- drawer ---------- */
function openDay(k){dayMode=true;focusKey=k;
 const p=k.split("-").map(Number);
 $("dDate").textContent=p[2]+" "+MGEN[p[1]-1]+" "+p[0]+", "+WDF[(new Date(p[0],p[1]-1,p[2]).getDay()+6)%7];
 $("dSub").textContent="мероприятий в этот день: "+eventsOn(k).length;
 $("dayTypeRow").style.display="";
 const cur=state.dayTypes[k]||"auto";
 document.querySelectorAll('input[name=dtype]').forEach(r=>r.checked=r.value===cur);
 $("nFrom").value=k;$("nTo").value=k;syncMode();
 $("dListTitle").textContent="Мероприятия этого дня";
 renderDrawer();$("drawer").classList.add("open");$("scrim").classList.add("open");}
function openCreate(){dayMode=false;focusKey=$("nFrom").value||"2026-08-24";
 $("dDate").textContent="Новое мероприятие";$("dSub").textContent="один день или диапазон дат";
 $("dayTypeRow").style.display="none";
 if(!$("nFrom").value)$("nFrom").value="2026-08-24";
 $("nTo").value=$("nFrom").value;syncMode();
 $("dListTitle").textContent="Мероприятия выбранной даты";
 renderDrawer();$("drawer").classList.add("open");$("scrim").classList.add("open");}
function closeDrawer(){$("drawer").classList.remove("open");$("scrim").classList.remove("open");}
function syncMode(){const range=document.querySelector('input[name=nmode][value=range]').checked;
 $("nTo").disabled=!range;if(!range)$("nTo").value=$("nFrom").value;
 document.querySelectorAll('.seg label').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked));}
function renderDrawer(){const k=focusKey;
 const list=state.events.filter(e=>e.from<=k&&k<=e.to).sort((a,b)=>a.from<b.from?-1:1);
 $("dEvents").innerHTML=list.map(e=>{const c=catOf(e.cat);
  const span=e.from!==e.to;
  const active=!(e.excluded||[]).includes(k);
  const opts=state.cats.map(cc=>'<option value="'+cc.id+'"'+(cc.id===e.cat?" selected":"")+">"+esc(cc.name)+"</option>").join("");
  return'<div class="evd"><div class="meta"><span class="pill">'+(span?"период "+rangeLabel(e):"один день "+dFull(e.from))+"</span>"
   +(active?"":'<span class="pill" style="color:var(--berry)">этот день исключён</span>')
   +'<span class="jchip" style="background:'+(c?c.color:"#ccc")+'"></span></div>'
   +'<select data-eid="'+e.id+'" data-f="cat">'+opts+"</select>"
   +'<input data-eid="'+e.id+'" data-f="title" value="'+esc(e.title)+'" placeholder="Название" style="margin-top:6px">'
   +'<div class="row2"><div><label class="f" style="margin:0 0 3px">Начало</label><input type="date" data-eid="'+e.id+'" data-f="from" value="'+e.from+'" min="'+MIN+'" max="'+MAX+'"></div>'
   +'<div><label class="f" style="margin:0 0 3px">Окончание</label><input type="date" data-eid="'+e.id+'" data-f="to" value="'+e.to+'" min="'+e.from+'" max="'+MAX+'"></div></div>'
   +'<input data-eid="'+e.id+'" data-f="note" value="'+esc(e.note)+'" placeholder="Примечание" style="margin-top:6px">'
   +'<div class="acts">'
   +(active&&span?'<button class="day" data-daydel="'+e.id+'">✕ Убрать этот день</button>':"")
   +(!active&&span?'<button class="day" data-dayback="'+e.id+'" style="color:var(--sub)">Вернуть этот день</button>':"")
   +'<button class="all" data-alldel="'+e.id+'">✕ Удалить '+(span?"весь период":"мероприятие")+"</button></div></div>";}).join("")
  ||'<p class="hint">В выбранный день мероприятий нет — добавьте первое в форме выше.</p>';}
$("dClose").onclick=closeDrawer;$("scrim").onclick=closeDrawer;
document.querySelectorAll('input[name=dtype]').forEach(r=>r.addEventListener("change",()=>{
 if(!dayMode||!focusKey)return;
 if(r.value==="auto")delete state.dayTypes[focusKey];else state.dayTypes[focusKey]=r.value;refresh();}));
document.querySelectorAll('input[name=nmode]').forEach(r=>r.addEventListener("change",syncMode));
$("nFrom").addEventListener("change",()=>{syncMode();if(!dayMode){focusKey=$("nFrom").value;renderDrawer();}});
$("nAdd").onclick=()=>{const from=$("nFrom").value;let to=$("nTo").value||from;
 if(!from){toast("Укажите дату начала");return;}
 if(to<from)to=from;
 const title=$("nTitle").value.trim();if(!title){toast("Введите название мероприятия");return;}
 snap("добавление мероприятия");
 state.events.push({id:state.seq++,from,to,cat:$("nCat").value,title,note:$("nNote").value.trim(),excluded:[]});
 $("nTitle").value="";$("nNote").value="";
 if(!dayMode)focusKey=from;
 refresh();renderDrawer();toast(to>from?"Добавлен период "+rangeLabel({from,to}):"Добавлено мероприятие на "+dFull(from));};
$("dEvents").addEventListener("input",e=>{const id=e.target.dataset.eid,f=e.target.dataset.f;if(!id||!f)return;
 const ev=state.events.find(x=>x.id==id);if(!ev)return;
 if(f==="from"||f==="to"){let v=e.target.value;if(!v)return;
  if(f==="from"){ev.from=v;if(ev.to<v)ev.to=v;}else{ev.to=v<ev.from?ev.from:v;}
  ev.excluded=(ev.excluded||[]).filter(d=>d>=ev.from&&d<=ev.to);
  refresh();renderDrawer();return;}
 ev[f]=e.target.value;refresh();});
$("dEvents").addEventListener("change",e=>{const id=e.target.dataset.eid,f=e.target.dataset.f;
 if(f==="cat"){const ev=state.events.find(x=>x.id==id);if(ev){ev.cat=e.target.value;refresh();renderDrawer();}}});
$("dEvents").addEventListener("click",e=>{
 const dd=e.target.closest("[data-daydel]"),db=e.target.closest("[data-dayback]"),ad=e.target.closest("[data-alldel]");
 if(dd){const ev=state.events.find(x=>x.id==dd.dataset.daydel);if(!ev)return;
  snap("удаление одного дня");
  if(focusKey===ev.from)ev.from=shiftKey(ev.from,1);
  else if(focusKey===ev.to)ev.to=shiftKey(ev.to,-1);
  else{ev.excluded=ev.excluded||[];if(!ev.excluded.includes(focusKey))ev.excluded.push(focusKey);}
  if(ev.from>ev.to)state.events=state.events.filter(x=>x.id!==ev.id);
  refresh();renderDrawer();toast("День "+dFull(focusKey)+" убран из периода","Вернуть",undo);return;}
 if(db){const ev=state.events.find(x=>x.id==db.dataset.dayback);if(!ev)return;
  snap("возврат дня");ev.excluded=(ev.excluded||[]).filter(d=>d!==focusKey);
  refresh();renderDrawer();toast("День возвращён в период");return;}
 if(ad){const id=ad.dataset.alldel;const ev=state.events.find(x=>x.id==id);if(!ev)return;
  snap("удаление периода");state.events=state.events.filter(x=>x.id!=id);
  refresh();renderDrawer();toast("Удалено: "+(ev.from!==ev.to?"период "+rangeLabel(ev):ev.title),"Вернуть",undo);}});
$("preview").addEventListener("click",e=>{const c=e.target.closest(".ev-d[data-key]");if(c)openDay(c.dataset.key);});

/* ---------- journal ---------- */
$("jSearch").addEventListener("input",()=>{jui.q=$("jSearch").value;renderJournal();});
$("jCat").addEventListener("change",()=>{jui.cat=$("jCat").value;renderJournal();});
$("jSort").addEventListener("change",()=>{jui.sort=$("jSort").value;renderJournal();});
$("journal").addEventListener("click",e=>{
 const op=e.target.closest("[data-open]"),dl=e.target.closest("[data-del]");
 if(op){const ev=state.events.find(x=>x.id==op.dataset.open);if(ev)openDay(ev.from);return;}
 if(dl){const ev=state.events.find(x=>x.id==dl.dataset.del);if(!ev)return;
  snap("удаление периода");state.events=state.events.filter(x=>x.id!=ev.id);sel.delete(ev.id);
  refresh();toast("Удалён период "+rangeLabel(ev),"Вернуть",undo);}});
$("journal").addEventListener("change",e=>{const c=e.target.closest("[data-sel]");if(!c)return;
 const id=+c.dataset.sel;if(c.checked)sel.add(id);else sel.delete(id);renderJournal();});
$("jSelectAll").addEventListener("change",()=>{const l=jList();
 if($("jSelectAll").checked)l.forEach(e=>sel.add(e.id));else sel.clear();renderJournal();});
$("jDeleteSel").onclick=()=>{if(!sel.size)return;const n=sel.size;
 snap("массовое удаление");state.events=state.events.filter(e=>!sel.has(e.id));sel.clear();
 refresh();toast("Удалено периодов: "+n,"Вернуть",undo);};
$("btnSaveView").onclick=()=>{const n=$("viewName").value.trim();if(!n){toast("Введите название вида");return;}
 state.views.push({name:n,q:jui.q,cat:jui.cat,sort:jui.sort});$("viewName").value="";refresh();toast("Вид «"+n+"» сохранён");};
$("viewsRow").addEventListener("click",e=>{
 const ap=e.target.closest("[data-va]"),rm=e.target.closest("[data-vx]");
 if(ap){const v=state.views[+ap.dataset.va];jui.q=v.q;jui.cat=v.cat;jui.sort=v.sort;
  $("jSearch").value=v.q;$("jSort").value=v.sort;renderJournal();return;}
 if(rm){snap("удаление вида");state.views.splice(+rm.dataset.vx,1);refresh();toast("Вид удалён","Вернуть",undo);}});

/* ---------- categories & ranges ---------- */
$("catList").addEventListener("input",e=>{const cc=e.target.dataset.cc,cn=e.target.dataset.cn;
 if(cc!==undefined)state.cats[+cc].color=e.target.value;
 if(cn!==undefined)state.cats[+cn].name=e.target.value;refresh();});
$("catList").addEventListener("click",e=>{
 const cu=e.target.closest("[data-cu]"),cd=e.target.closest("[data-cd]"),cx=e.target.closest("[data-cx]");
 if(cu){const i=+cu.dataset.cu;if(i>0){[state.cats[i-1],state.cats[i]]=[state.cats[i],state.cats[i-1]];refresh();renderCats();}return;}
 if(cd){const i=+cd.dataset.cd;if(i<state.cats.length-1){[state.cats[i+1],state.cats[i]]=[state.cats[i],state.cats[i+1]];refresh();renderCats();}return;}
 if(cx){snap("удаление категории");const c=state.cats.splice(+cx.dataset.cx,1)[0];
  state.events=state.events.filter(ev=>ev.cat!==c.id);refresh();renderCats();toast("Категория удалена","Вернуть",undo);}});
$("catList").addEventListener("dragstart",e=>{const r=e.target.closest("[data-ci]");if(!r)return;
 dragCat=+r.dataset.ci;r.classList.add("drag");e.dataTransfer.effectAllowed="move";});
$("catList").addEventListener("dragend",e=>{const r=e.target.closest("[data-ci]");if(r)r.classList.remove("drag");dragCat=null;});
$("catList").addEventListener("dragover",e=>e.preventDefault());
$("catList").addEventListener("drop",e=>{e.preventDefault();const r=e.target.closest("[data-ci]");
 if(!r||dragCat===null)return;const to=+r.dataset.ci,m=state.cats.splice(dragCat,1)[0];
 state.cats.splice(to,0,m);dragCat=null;refresh();renderCats();});
$("btnAddCat").onclick=()=>{const n=$("newCatName").value.trim();if(!n){toast("Введите название категории");return;}
 state.cats.push({id:"c"+(state.seq++),name:n,color:$("newCatColor").value});
 $("newCatName").value="";refresh();renderCats();toast("Категория добавлена");};
$("rAdd").onclick=()=>{const f=$("rFrom").value,t=$("rTo").value||f;if(!f||t<f){toast("Укажите корректный диапазон");return;}
 state.ranges.push({from:f,to:t,type:$("rType").value,name:$("rType").selectedOptions[0].textContent});
 refresh();renderRanges();toast("Диапазон добавлен");};
$("rangeList").addEventListener("click",e=>{const ri=e.target.closest("[data-ri]");if(!ri)return;
 snap("удаление диапазона");state.ranges.splice(+ri.dataset.ri,1);refresh();renderRanges();toast("Диапазон удалён","Вернуть",undo);});

/* ---------- theme & texts ---------- */
[["setTitle","title"],["setInfo","info"]].forEach(p=>$(p[0]).addEventListener("input",()=>{state[p[1]]=$(p[0]).value;refresh();}));
$("themePreset").addEventListener("change",()=>{const p=PRESETS[$("themePreset").value];if(!p)return;
 snap("смена палитры");state.theme=Object.assign({},p,{preset:$("themePreset").value});
 fillInputs();refresh();toast("Палитра применена","Вернуть",undo);});
$("controlPanel").addEventListener("input",e=>{const t=e.target;
 if(t.dataset.th){state.theme[t.dataset.th]=t.value;state.theme.preset="custom";refresh();return;}
 if(t.dataset.thn){state.view[t.dataset.thn]=+t.value;t.nextElementSibling.textContent=t.value;refresh();return;}
 if(t.dataset.thb){state.view[t.dataset.thb]=t.checked;refresh();}});
$("btnThemeReset").onclick=()=>{snap("сброс оформления");
 state.theme=Object.assign({},PRESETS.classic,{preset:"classic"});state.view=Object.assign({},DEF_VIEW);
 fillInputs();refresh();toast("Оформление сброшено","Вернуть",undo);};
$("btnRandom").onclick=()=>{snap("случайная палитра");
 const h=Math.floor(Math.random()*360),t=state.theme;
 t.head1=hsl(h,55,34);t.head2=hsl(h,60,22);t.accent=hsl(h,55,32);
 t.study=hsl(h,32,94);t.weekend=hsl((h+40)%360,22,93);t.weekendInk=hsl((h+40)%360,14,36);
 t.vac=hsl((h+150)%360,58,40);t.dot=hsl((h+160)%360,72,44);t.tip=hsl(h,45,14);
 t.paper=hsl((h+40)%360,26,95);t.ink=hsl(h,26,16);t.sub=hsl(h,10,42);t.line=hsl((h+40)%360,20,88);t.preset="custom";
 const off=Math.random()*360;
 state.cats.forEach((c,i)=>{c.color=hsl((off+i*33+(Math.random()*10-5)+360)%360,44+Math.random()*16,66+Math.random()*10);});
 fillInputs();refresh();toast("Палитра перемешана","Вернуть",undo);};

/* ---------- code & files ---------- */
function doGen(){const c=genCode();$("codeOut").value=c;$("codeStale").classList.remove("on");
 toast("Код готов: "+(c.length/1024).toFixed(1)+" КБ");}
$("btnGen").onclick=doGen;
$("btnCode").onclick=()=>{doGen();$("codeCard").scrollIntoView({behavior:"smooth",block:"start"});};
$("btnCopy").onclick=()=>{if(!$("codeOut").value)doGen();
 const ta=$("codeOut"),ok=()=>toast("Код скопирован — вставьте в статью (режим «Источник»)");
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(ok).catch(()=>{ta.select();document.execCommand("copy");ok();});
 else{ta.select();document.execCommand("copy");ok();}};
$("btnDl").onclick=()=>{if(!$("codeOut").value)doGen();
 const b=new Blob([$("codeOut").value],{type:"text/html;charset=utf-8"});
 const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="school-events.html";a.click();URL.revokeObjectURL(a.href);};
$("btnExport").onclick=()=>{const b=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
 const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="school-events.json";a.click();URL.revokeObjectURL(a.href);
 toast("JSON выгружен — резервная копия данных");};
$("btnImport").onclick=()=>$("fileImport").click();
$("fileImport").addEventListener("change",()=>{const f=$("fileImport").files[0];if(!f)return;
 const r=new FileReader();
 r.onload=()=>{try{const o=JSON.parse(r.result);if(!o.events||!o.cats)throw 0;
  snap("импорт");state=migrate(o);
  sel.clear();fillInputs();refresh();toast("Данные загружены","Вернуть",undo);
 }catch(e){toast("Файл не распознан: ожидается JSON этого конструктора");}};
 r.readAsText(f);$("fileImport").value="";});
$("btnReset").onclick=()=>{snap("полный сброс");state=defaults();sel.clear();
 fillInputs();refresh();toast("Возвращён исходный пример","Вернуть",undo);};
$("btnNew").onclick=openCreate;
document.addEventListener("keydown",e=>{
 if(e.key==="Escape")closeDrawer();
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();undo();}});

fillInputs();syncMode();refresh();
</script>
<script src="school-sync.js"></script></body>
</html>
