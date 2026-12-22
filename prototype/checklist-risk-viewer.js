(function(){
  'use strict';
  var C=window.__RISK_CORE__;if(!C)return;
  var store=C.store, FILE=C.FILE, TITLE=C.TITLE_BY_MODE||{}, SHEETS=C.SHEET_BY_MODE||{};
  var overlay=document.getElementById('riskOverlay'),body=document.getElementById('riskBody'),heading=document.getElementById('riskTitle');
  if(!overlay||!body||!heading)return;
  var ui=null,request=0,refreshTimer=null;
  function el(tag,cls,value){
    var n=document.createElement(tag);if(cls)n.className=cls;
    if(value!=null)n.textContent=String(value);return n;
  }
  function selectedMode(){return window.__TMH_ACTIVE_MODE__||null;}
  function locomotive(){
    try{
      var snap=typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT==='function'?window.__TMH_GET_CLOUD_BACKUP_CONTEXT():null;
      var g=snap&&snap.state&&snap.state.general;
      if(g&&g.type&&g.number)return{series:g.type,number:String(g.number)};
    }catch(e){}
    return null;
  }
  function modes(){
    var builtins=['complex','housings','tt','bi','hydro'].map(function(id){return{id:id,title:TITLE[id]||id};});
    var list=(window.__CUSTOM_MODES__||[]).concat((C.devChecklists||store.checklists||[]).map(function(x){return{id:x.id,title:x.title};}));
    var seen={};
    return builtins.concat(list).filter(function(m){if(!m.id||seen[m.id])return false;seen[m.id]=true;return true;});
  }
  function openChecklist(id){
    if(!ui)return;
    var series=ui.series.value.trim(),number=ui.number.value.trim();
    if(!series||!/^[0-9]{1,6}$/.test(number)){
      appendInfo(ui.suggestions,'Выберите серию и укажите номер электровоза.','warn');
      return;
    }
    // Same-tab navigation preserves the installed browser context rather
    // than opening an extra Chrome Custom Tab with its own address toolbar.
    var url=new URL('prototype/checklist/',document.baseURI);
    url.searchParams.set('mode',id);
    url.searchParams.set('riskSeries',series);
    url.searchParams.set('riskNumber',number);
    window.location.assign(url.href);
  }
  function appendInfo(box,text,kind){
    box.appendChild(el('div','rz-banner '+(kind||'info'),text));
  }
  function populateSeries(){
    if(!ui||!ui.series)return;
    var current=ui.series.value;
    var names=new Set();
    if(typeof C.builtinSeries==='function')C.builtinSeries().forEach(function(x){if(x)names.add(C.normSeries(x));});
    modes().forEach(function(m){
      (C.entriesFor(m.id)||[]).forEach(function(row){
        if(row&&row.series)names.add(C.normSeries(row.series));
      });
    });
    if(current)names.add(C.normSeries(current));
    var all=Array.from(names).filter(Boolean).sort(function(a,b){return a.localeCompare(b,'ru',{numeric:true});});
    ui.series.replaceChildren();
    var placeholder=el('option',null,'Выберите серию');
    placeholder.value='';ui.series.appendChild(placeholder);
    all.forEach(function(name){var option=el('option',null,name);option.value=name;ui.series.appendChild(option);});
    ui.series.value=current?C.normSeries(current):'';
  }
  function renderSuggestions(){
    if(!ui)return;
    var target=ui.suggestions;target.replaceChildren();
    var assistant=window.__TMH_RISK_ASSISTANT__;
    if(!assistant){appendInfo(target,'Помощник не загрузился. Повторно откройте приложение.','warn');return;}
    var series=ui.series.value.trim(),number=ui.number.value.trim();
    var result=assistant.recommend(C,{series:series,number:number},modes());
    if(result.status==='incomplete'){
      appendInfo(target,'Введите серию и номер локомотива.','info');return;
    }
    if(result.status==='unavailable'){
      appendInfo(target,'Справочник не загружен. Проверьте соединение и нажмите «Обновить».','warn');return;
    }
    var n=result.required.length;
    target.appendChild(el('div','rz-advisor-count',n?'Найдено чек-листов: '+n:'По выбранному локомотиву назначений не найдено'));
    if(!n)target.appendChild(el('p','rz-advisor-note','Это не отменяет обязательные проверки по другим документам.'));
    result.required.forEach(function(item){
      var card=el('article','rz-advisor-result');
      var main=el('div','rz-advisor-result-main');
      main.appendChild(el('strong',null,item.title));
      var reason=item.rows[0];
      var short=reason&&reason.comment?reason.comment:
        reason&&reason.numberRule&&reason.numberRule!=='Вся серия'?'Правило для № '+reason.numberRule:'Правило для серии';
      main.appendChild(el('span','rz-advisor-reason',short));
      card.appendChild(main);
      var btn=el('button','btn primary','Открыть');
      btn.type='button';btn.addEventListener('click',function(){openChecklist(item.id);});card.appendChild(btn);
      target.appendChild(card);
    });
    if(!n&&result.unmatched.length)target.appendChild(el('p','rz-advisor-note','Для остальных типов чек-листов в справочнике нет совпадений.'));
  }
  function render(){
    if(!ui)return;
    populateSeries();
    renderSuggestions();
    ui.stamp.textContent=store.data?([store.stamp?'Версия Excel: '+store.stamp:'Справочник загружен',store.cachedAt?'Сохранён: '+store.cachedAt:''].filter(Boolean).join(' · ')):'';
    if(store.data&&(!navigator.onLine||store.dataSource==='cache'||store.error)){
      ui.status.textContent='Используется сохранённый справочник';
      ui.status.style.color='#167448';
    }else if(store.data){ui.status.textContent='Справочник загружен';ui.status.style.color='#167448';}
    else{ui.status.textContent='Справочник ещё не загружен на устройство';ui.status.style.color='#a33';}
    ui.issues.replaceChildren();
    var mode=selectedMode(),issues=(store.issues[mode]||[]).concat(store.nodeIssues[mode]||[]);
    if(issues.length){
      var d=el('details','rz-advisor-caveat');
      d.appendChild(el('summary',null,'Ошибки справочника: '+issues.length));
      issues.slice(0,20).forEach(function(x){d.appendChild(el('p',null,x));});
      ui.issues.appendChild(d);
    }
  }
  function fetchData(force){
    if(!ui)return;
    var generation=++request;
    ui.status.textContent='Проверяем справочник…';ui.status.style.color='';
    return C.load(force).then(function(){
      if(!ui||generation!==request)return;
      ui.status.textContent='';
      render();
    }).catch(function(error){
      if(!ui||generation!==request)return;
      ui.status.textContent='Не удалось обновить справочник. '+(store.data?'Используется последняя загруженная версия.':'Данные недоступны.');
      render();
    });
  }
  function build(){
    body.replaceChildren();ui={};
    heading.textContent='Зона риска';
    var top=el('section','rz-advisor-top');
    top.appendChild(el('h3',null,'Чек-листы для локомотива'));
    var controls=el('div','rz-advisor-fields');
    var a=el('label',null,'Серия');
    ui.series=el('select');ui.series.id='rzAssistantSeries';
    a.appendChild(ui.series);
    var b=el('label',null,'Номер');
    ui.number=el('input');ui.number.type='search';ui.number.inputMode='numeric';ui.number.placeholder='821';
    b.appendChild(ui.number);controls.appendChild(a);controls.appendChild(b);top.appendChild(controls);
    ui.suggestions=el('div');ui.suggestions.id='rzAdvisorSuggestions';ui.suggestions.setAttribute('aria-live','polite');
    top.appendChild(ui.suggestions);body.appendChild(top);
    var footer=el('div','rz-advisor-footer');
    ui.stamp=el('span','rz-advisor-stamp');
    ui.status=el('span','rz-advisor-stamp');
    footer.appendChild(ui.stamp);footer.appendChild(ui.status);
    var refresh=el('button','btn','↻ Обновить данные');refresh.type='button';
    refresh.addEventListener('click',function(){void fetchData(true);});footer.appendChild(refresh);
    body.appendChild(footer);
    ui.issues=el('div');body.appendChild(ui.issues);
    var loco=locomotive();
    if(loco){ui.series.value=C.normSeries(loco.series);ui.number.value=loco.number;}
    populateSeries();
    var change=function(){
      if(!ui)return;
      if(refreshTimer)clearTimeout(refreshTimer);
      refreshTimer=setTimeout(function(){if(ui)render();},120);
    };
    ui.series.addEventListener('change',change);ui.number.addEventListener('input',change);
    render();
  }
  function open(){
    if(!selectedMode())return;
    build();overlay.classList.add('open');
    if(!store.data)void fetchData(false);
    else {render();if(navigator.onLine!==false)void fetchData(true);}
  }
  function close(){
    request++;overlay.classList.remove('open');ui=null;
    if(refreshTimer)clearTimeout(refreshTimer);
  }
  var trigger=document.getElementById('tmhRiskOpenBtn');
  if(trigger)trigger.addEventListener('click',open);
  var closer=document.getElementById('riskClose');
  if(closer)closer.addEventListener('click',close);
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&overlay.classList.contains('open'))close();});
  window.__RISK_ZONE_V1__={load:C.load,parseXlsx:C.parseXlsx,numberMatches:C.numberMatches,open:open};
})();