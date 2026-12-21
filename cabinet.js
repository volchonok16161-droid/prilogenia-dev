/* Personal cabinet shell. Checklists are workspaces opened from the cabinet. */
(function (w, d) {
  "use strict";
  if (w.parent && w.parent !== w) return;
  var root, grid, subtitle, stats, details, busy = false;
  var BUILTIN = [
    {id:"complex",icon:"🔧",title:"Комплексный осмотр",desc:"ТР-50 · ТР-250 · ТР-500"},
    {id:"housings",icon:"⚙️",title:"Колёсно-моторный блок",desc:"КМБ · ТО-2"},
    {id:"tt",icon:"🔌",title:"Тяговый трансформатор",desc:"ТТ · ТР-50"},
    {id:"bi",icon:"🖥️",title:"Блок индикации",desc:"БИ · МСУД-015"},
    {id:"hydro",icon:"🛢️",title:"Гидродемпферы",desc:"ТР-50 · ТР-250"}
  ];
  function el(tag, cls, txt) { var x=d.createElement(tag); if(cls)x.className=cls; if(txt!=null)x.textContent=String(txt); return x; }
  function auth(){return w.TMHAuth||null;}
  function profile(){var a=auth();return a&&a.profile;}
  function ensure(){
    if(root)return;
    var css=el("style");css.textContent=`
      #centerCabinet{position:fixed;inset:0;z-index:420;background:var(--bg,#eef4fb);color:var(--ink,#16324f);overflow:auto;font-family:var(--sans,system-ui)}
      #centerCabinet *{box-sizing:border-box}
      .cab-wrap{max-width:1180px;margin:auto;padding:clamp(16px,3vw,34px)}
      .cab-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:26px}
      .cab-brand{display:flex;align-items:center;gap:14px}.cab-mark{width:48px;height:48px;border-radius:14px;background:#0a5eb0;color:#fff;display:grid;place-items:center;font-size:25px}
      .cab-brand h1{font-size:clamp(21px,3vw,30px);margin:0;color:var(--ink)}.cab-brand p{margin:4px 0 0;color:var(--ink-dim);font-size:13px}
      .cab-user{display:flex;align-items:center;gap:12px}.cab-user span{font-size:13px;color:var(--ink-dim)}
      .cab-btn{border:1px solid var(--line);border-radius:9px;padding:10px 14px;background:var(--panel);color:var(--ink);font-weight:600;cursor:pointer}
      .cab-hero{background:linear-gradient(120deg,#0a5eb0,#12477c);color:white;border-radius:18px;padding:clamp(20px,4vw,32px);margin-bottom:22px}
      .cab-hero h2{margin:0 0 7px;font-size:clamp(20px,3vw,27px)}.cab-hero p{margin:0;color:#e0efff;font-size:14px;line-height:1.55}
      .cab-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0 28px}
      .cab-stat{padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.cab-stat b{display:block;font-size:25px}.cab-stat span{font-size:12px;color:var(--ink-dim)}
      .cab-section-title{font-size:18px;margin:24px 0 12px}.cab-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      .cab-card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;display:flex;gap:14px;align-items:flex-start;min-width:0;box-shadow:0 3px 12px #16324f0a}
      .cab-card:hover{border-color:#0a5eb0;box-shadow:0 8px 22px #0a5eb018}.cab-icon{width:46px;height:46px;flex:0 0 46px;border-radius:12px;background:var(--panel2);display:grid;place-items:center;font-size:23px}
      .cab-card h3{margin:0 0 5px;font-size:16px}.cab-card p{margin:0 0 12px;font-size:12px;color:var(--ink-dim)}
      .cab-open{border:0;background:#0a5eb0;color:white;border-radius:8px;padding:9px 13px;font-weight:600;cursor:pointer}
      .cab-note{font-size:12px;color:var(--ink-dim);padding:16px;border:1px dashed var(--line);border-radius:12px;margin-top:14px}
      .cab-center-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.cab-center{background:var(--panel);border:1px solid var(--line);border-radius:11px;padding:14px}.cab-center b{display:block;margin-bottom:4px}.cab-center small{color:var(--ink-dim)}
      @media(max-width:650px){.cab-grid,.cab-center-list{grid-template-columns:1fr}.cab-stats{gap:7px}.cab-stat{padding:12px 9px}.cab-stat b{font-size:20px}.cab-stat span{font-size:10px}.cab-user{width:100%;justify-content:space-between}}
    `;
    d.head.appendChild(css);
    root=el("div");root.id="centerCabinet";
    var wrap=el("div","cab-wrap"),head=el("header","cab-head"),brand=el("div","cab-brand");
    brand.appendChild(el("div","cab-mark","🏢"));
    var bt=el("div");bt.appendChild(el("h1","","Личный кабинет ГЦ"));bt.appendChild(el("p","","Система управления осмотрами и контрольными листами"));brand.appendChild(bt);head.appendChild(brand);
    var user=el("div","cab-user");user.id="cabUser";user.appendChild(el("span","",""));var out=el("button","cab-btn","Выйти");out.onclick=async function(){var a=auth();if(a)await a.signOut();showLogin();};user.appendChild(out);head.appendChild(user);wrap.appendChild(head);
    var hero=el("section","cab-hero");hero.appendChild(el("h2","","Рабочее пространство центра"));hero.appendChild(el("p","","Выберите нужный раздел. Каждый чек-лист открывается отдельно, а личный кабинет остаётся главной точкой входа."));wrap.appendChild(hero);
    stats=el("section","cab-stats");wrap.appendChild(stats);
    wrap.appendChild(el("h2","cab-section-title","Рабочие разделы"));
    grid=el("section","cab-grid");wrap.appendChild(grid);
    details=el("section");wrap.appendChild(details);
    subtitle=el("div","cab-note","Данные и доступные разделы определяются вашей учётной записью.");wrap.appendChild(subtitle);
    root.appendChild(wrap);d.body.appendChild(root);
  }
  function hideWorkspaces(){var n=d.getElementById("nativeApp"),f=d.getElementById("iframeHost");if(n)n.style.display="none";if(f)f.style.display="none";var m=d.getElementById("modeSelectModal");if(m)m.style.display="none";var c=d.getElementById("continueDialog");if(c)c.style.display="none";}
  function showLogin(){ensure();root.style.display="none";var n=d.getElementById("nativeApp");if(n)n.style.display="";var m=d.getElementById("loginModal");if(m){m.style.display="flex";var p=m.querySelector("p");if(p)p.textContent="Войдите в личный кабинет центра или ООГО.";}}
  function openChecklist(id){var n=d.getElementById("nativeApp");if(n)n.style.display="";root.style.display="none";if(typeof w.selectModeAndStart==="function")w.selectModeAndStart(id);else if(typeof w.openModeModal==="function")w.openModeModal(false);}
  function addCard(item){var card=el("article","cab-card"),ico=el("div","cab-icon",item.icon),body=el("div");body.appendChild(el("h3","",item.title));body.appendChild(el("p","",item.desc||"Рабочий чек-лист"));var b=el("button","cab-open","Открыть раздел →");b.onclick=function(){openChecklist(item.id);};body.appendChild(b);card.appendChild(ico);card.appendChild(body);grid.appendChild(card);}
  function stat(num,label){var x=el("div","cab-stat");x.appendChild(el("b","",num));x.appendChild(el("span","",label));stats.appendChild(x);}
  async function render(){
    var p=profile();if(!p||busy)return;busy=true;ensure();hideWorkspaces();root.style.display="block";grid.replaceChildren();stats.replaceChildren();details.replaceChildren();
    var name=p.role==="admin"?"ООГО (База)":(p.center_name||p.display_name||"Ваш ГЦ");
    d.getElementById("cabUser").firstChild.textContent=name+" · "+(p.role==="admin"?"Администратор":"Сотрудник ГЦ");
    var items=BUILTIN.slice();
    try{if(w.__RISK_CORE__){await w.__RISK_CORE__.loadCustom();(w.__CUSTOM_MODES__||[]).forEach(function(m){items.push({id:m.id,icon:m.icon||"📋",title:m.title,desc:m.subtitle||"Дополнительный чек-лист"});});}}catch(_){}
    items.forEach(addCard);
    stat(items.length,"Доступных чек-листов");
    if(p.role==="admin"){
      stat("Все","Центры в обзоре");stat("ООГО","Уровень доступа");
      var h=el("h2","cab-section-title","Центры и подразделения"),list=el("div","cab-center-list");details.appendChild(h);details.appendChild(list);
      try{
        var a=auth(),res=await a.client.rpc("tmh_test_center_plan_membership_overview");
        if(res.error)throw res.error;
        var centers=Array.isArray(res.data)?res.data:(res.data&&res.data.centers)||[];
        stat(centers.length,"ГЦ в системе");
        centers.forEach(function(c){var card=el("div","cab-center");card.appendChild(el("b","",c.center||c.center_name||"ГЦ"));card.appendChild(el("small","",(c.accounts||[]).length+" учётных записей"));list.appendChild(card);});
        if(!centers.length)list.appendChild(el("div","cab-note","Список центров пока пуст."));
      }catch(e){list.appendChild(el("div","cab-note","Не удалось загрузить список ГЦ: "+(e.message||"ошибка доступа"))); }
    }else{
      var a=auth(),res=await a.client.from("checklist_records").select("id,mode,series,loco_number,status,percent,updated_at,created_at").order("updated_at",{ascending:false}).limit(20);
      stat(res.error?"—":(res.data||[]).length,"Сохранённых чек-листов");
      stat(p.center_name||"ГЦ","Ваш центр");
      var h=el("h2","cab-section-title","Недавняя работа"),list=el("div","cab-center-list");details.appendChild(h);details.appendChild(list);
      (res.data||[]).forEach(function(r){
        var card=el("div","cab-center"),title=(r.series||"Осмотр")+" № "+(r.loco_number||"—");
        card.appendChild(el("b","",title));
        card.appendChild(el("small","",(r.mode||"Чек-лист")+" · "+(r.status==="completed"?"Завершён":"Черновик")+" · "+(r.percent||0)+"% · "+new Date(r.updated_at).toLocaleString("ru-RU")));
        var b=el("button","cab-open",r.status==="completed"?"Открыть запись":"Продолжить →");
        b.style.marginTop="10px";
        b.onclick=async function(){
          b.disabled=true;b.textContent="Загрузка…";
          try{await w.TMHChecklistCloud.restoreRecord(r.id);openChecklist(r.mode);}
          catch(e){alert("Не удалось открыть чек-лист: "+(e.message||"ошибка"));}
          finally{b.disabled=false;b.textContent=r.status==="completed"?"Открыть запись":"Продолжить →";}
        };
        card.appendChild(b);list.appendChild(card);
      });
      if(res.error)list.appendChild(el("div","cab-note","История работ пока недоступна: "+res.error.message));
      if(!res.error&&!res.data.length)list.appendChild(el("div","cab-note","Пока нет сохранённых работ. Выберите чек-лист, чтобы начать."));

      var offlineBox=el("section");
      offlineBox.style.marginTop="22px";
      offlineBox.appendChild(el("h2","cab-section-title","Офлайн-режим и синхронизация"));
      var offlineNote=el("div","cab-note","Локальные снимки чек-листов будут храниться в зашифрованном виде на этом устройстве. При появлении сети очередь отправит изменения в облако.");
      offlineBox.appendChild(offlineNote);
      var offlineActions=el("div");
      offlineActions.style.display="flex";
      offlineActions.style.gap="10px";
      offlineActions.style.flexWrap="wrap";
      var enableOffline=el("button","cab-open","Включить защищённый офлайн-режим");
      var syncOffline=el("button","cab-btn","Синхронизировать сейчас");
      var disableOffline=el("button","cab-btn","Приостановить синхронизацию");
      syncOffline.hidden=true;disableOffline.hidden=true;
      enableOffline.onclick=async function(){
        enableOffline.disabled=true;enableOffline.textContent="Настройка…";
        try{
          var result=await w.TMHOfflineChecklist.enable();
          offlineNote.textContent="Офлайн-режим включён. Зашифрованные снимки сохраняются на устройстве; ожидают отправки: "+(result.pendingCount||0)+".";
          enableOffline.hidden=true;syncOffline.hidden=false;disableOffline.hidden=false;
        }catch(e){offlineNote.textContent="Не удалось включить офлайн-режим: "+(e.message||"ошибка");}
        finally{enableOffline.disabled=false;enableOffline.textContent="Включить защищённый офлайн-режим";}
      };
      syncOffline.onclick=async function(){
        syncOffline.disabled=true;syncOffline.textContent="Синхронизация…";
        try{
          var result=await w.TMHOfflineChecklist.syncNow();
          var current=await w.TMHOfflineChecklist.status();
          offlineNote.textContent="Синхронизация завершена. Отправлено: "+(result.synced||0)+", конфликтов: "+(result.conflicts||0)+", ожидают: "+(current.pendingCount||0)+".";
        }catch(e){offlineNote.textContent="Синхронизация не завершена: "+(e.message||"ошибка");}
        finally{syncOffline.disabled=false;syncOffline.textContent="Синхронизировать сейчас";}
      };
      disableOffline.onclick=async function(){
        disableOffline.disabled=true;
        try{
          await w.TMHOfflineChecklist.disable();
          offlineNote.textContent="Фоновая синхронизация приостановлена. Зашифрованные локальные снимки сохранены на устройстве.";
          enableOffline.hidden=false;syncOffline.hidden=true;disableOffline.hidden=true;
        }catch(e){offlineNote.textContent="Не удалось приостановить синхронизацию: "+(e.message||"ошибка");}
        finally{disableOffline.disabled=false;}
      };
      offlineActions.appendChild(enableOffline);offlineActions.appendChild(syncOffline);offlineActions.appendChild(disableOffline);
      offlineBox.appendChild(offlineActions);
      details.appendChild(offlineBox);
      try{
        var offlineStatus=await w.TMHOfflineChecklist.status();
        if(offlineStatus.enabled){
          offlineNote.textContent="Офлайн-режим включён. Ожидают отправки: "+(offlineStatus.pendingCount||0)+", конфликтов: "+(offlineStatus.conflictCount||0)+".";
          enableOffline.hidden=true;syncOffline.hidden=false;disableOffline.hidden=false;
        }
      }catch(_){}
    }
    busy=false;
  }
  async function sync(){
    var a=auth();
    if(!a){showLogin();return;}
    try{
      if(!a.profile||!a.profile.user_id) await a.restore();
      var p=a.profile;
      if(!p||!p.user_id){showLogin();return;}
      if(p.role==="developer"){
        if(root)root.style.display="none";
        var n=d.getElementById("nativeApp");if(n)n.style.display="";
        var f=d.getElementById("iframeHost");if(f)f.style.display="none";
        if(!w.MODE&&typeof w.openModeModal==="function")w.openModeModal(false);
        return;
      }
      await render();
      // A valid center session must never leave the user on a blank page.
      if(root)root.style.display="block";
    }catch(err){
      console.error("Center cabinet startup failed",err);
      ensure();
      root.style.display="block";
      grid.replaceChildren();
      stats.replaceChildren();
      details.replaceChildren();
      var p2=profile();
      var name=p2&&(p2.center_name||p2.display_name)||"Ваш центр";
      subtitle.textContent="Кабинет открыт. Не удалось загрузить часть данных; проверьте соединение и обновите страницу.";
      addCard(BUILTIN[0]);addCard(BUILTIN[1]);addCard(BUILTIN[2]);addCard(BUILTIN[3]);addCard(BUILTIN[4]);
      var n=d.getElementById("nativeApp");if(n)n.style.display="none";
      var f=d.getElementById("iframeHost");if(f)f.style.display="none";
    }
  }
  // Public entry point used by the legacy checklist startup guard.
  w.TMHShowCenterCabinet=function(){sync();};
  function boot(){
    // Do not hide the existing app until a valid center profile is restored.
    ensure();
    var login=d.getElementById("loginModal");if(login){var p=login.querySelector("p");if(p)p.textContent="Войдите в личный кабинет центра или ООГО.";}
    sync();
    w.addEventListener("tmh-auth-context-changed",sync);
    if(w.TMHAuth&&w.TMHAuth.client)w.TMHAuth.client.auth.onAuthStateChange(function(){setTimeout(sync,0);});
  }
  if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})(window);
