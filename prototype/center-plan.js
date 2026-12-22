// Center inspection assignments: read-only for employees, editable by verified developers.
export const CENTER_PLAN_URL = "./prototype/center-checklist-plan.json";
const MODES = {hydro:"Гидродемпферы",bi:"БИ",complex:"Комплексный",housings:"КМБ"};
const norm = value => String(value??"").trim().toLowerCase().replace(/\s+/g," ");
const number = value => String(value??"").trim().replace(/\.0$/,"").replace(/^0+(?=\d)/,"");
export function centerFromIdentity(identity) {
  const role=identity?.profile?.role||"";
  if(role==="developer"||role==="admin") return "all";
  const values=[identity?.user?.email,identity?.profile?.display_name].map(norm);
  if(values.some(v=>/cgspl-karasuk|цгиспл-карасук|карасук/.test(v)))return "Карасук";
  if(values.some(v=>/cgspl-timashevsk|цгиспл-тимашевск|тимашевск/.test(v)))return "Тимашевск";
  return null; // No assignment is disclosed to an unrecognized account.
}
export function normalizePlan(value) {
  if(!value||!Array.isArray(value.locomotives))throw Error("Файл не содержит список локомотивов");
  const locomotives=value.locomotives.map(item=>{
    if(!["Карасук","Тимашевск"].includes(item.center)||!item.series||!item.number)throw Error("Неизвестный центр, серия или номер");
    const tasks=Array.isArray(item.tasks)?item.tasks:[];
    return {center:item.center,series:String(item.series).slice(0,40),number:number(item.number),
      location:String(item.location||"").slice(0,120),depot:String(item.depot||"").slice(0,120),
      repair:String(item.repair||"").slice(0,60),mileage:Number.isFinite(Number(item.mileage))?Number(item.mileage):null,
      tasks:tasks.filter(t=>t&&t.title).map(t=>({title:String(t.title).slice(0,350),
        mode:(Object.hasOwn(MODES,t.mode)||/^k_[a-z0-9_-]+$/i.test(String(t.mode)))?t.mode:null}))};
  });
  const seen=new Set();
  for(const item of locomotives){
    const key=[item.center,item.series,item.number].map(norm).join("/");
    if(seen.has(key))throw Error("Повтор локомотива: "+key);
    seen.add(key);
  }
  return {version:1,sourceFile:String(value.sourceFile||"").slice(0,200),
    updatedAt:new Date().toISOString(),locomotives};
}
function classify(title) {
  const t=norm(title);
  return t.includes("гидродемпфер")?"hydro":t.includes("мсуд")&&t.includes("би")?"bi":
    t.includes("комплексный")?"complex":t.includes("кмб")?"housings":t.includes("бцв")?"k_mw4vcb4e":null;
}
export function planFromSheetRows(rows,sourceFile) {
  if(!Array.isArray(rows)||!rows.length)throw Error("Пустой Excel");
  const locomotives=[];let current=null;
  for(let i=0;i<rows.length;i++){
    const row=rows[i]||[],series=String(row[0]??"").trim(),nr=number(row[1]),
      place=String(row[2]??"").trim(),depot=String(row[3]??"").trim(),
      title=String(row[5]??"").trim();
    if(series&&nr&&norm(series)!=="серия эпс"){
      const location=norm(place+" "+depot);
      const center=location.includes("карасук")?"Карасук":location.includes("тимашев")?"Тимашевск":null;
      current=center?{center,series,number:nr,location:place,depot,
        repair:String(row[4]??"").trim(),mileage:Number(row[8])||null,tasks:[]}:null;
      if(current)locomotives.push(current);
    }
    // Excel source lists one checklist per row; blank locomotive columns inherit
    // the immediately preceding locomotive until the next nonblank series/number.
    if(current&&title)current.tasks.push({title,mode:classify(title)});
  }
  if(!locomotives.length)throw Error("В файле нет локомотивов Карасука или Тимашевска");
  return normalizePlan({sourceFile,locomotives});
}
export async function readCenterPlan(){
  const response=await fetch(CENTER_PLAN_URL+"?v="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw Error("Не удалось открыть план центра (HTTP "+response.status+")");
  return normalizePlan(await response.json());
}
const tag=(name,className,text)=>{const e=document.createElement(name);if(className)e.className=className;if(text!==undefined)e.textContent=String(text);return e;};
function evidence(entry){
  const state=entry?.state||{},stats=state.stats||state.general?.stats||entry?.stats||entry?.stateStats||{};
  const pct=Number(stats.completionPercent??stats.percent??state.__tmhWorkflow?.excel?.completionPercent??entry?.workflow?.excel?.completionPercent??entry?.stateWorkflow?.excel?.completionPercent);
  const completed=Number.isFinite(pct)&&pct>=100;
  const workflow=state.__tmhWorkflow||entry?.workflow||entry?.stateWorkflow||{};
  const excel=workflow.excel||{};
  // Export button records this only after the workbook was generated and download initiated.
  const exported=!!(excel.requestedAt&&Number.isFinite(Date.parse(excel.requestedAt)));
  return {completed,exported,percent:Number.isFinite(pct)?Math.max(0,Math.min(100,pct)):null,
    updatedAt:entry.updatedAt||entry.updated_at||""};
}
export function renderCenterAssignments(host,plan,identity,{localEntries=[],cloudEntries=[],liveProgress=[]}={}){
  const searchBefore=host.querySelector(".tmh-center-search")?.value||"";
  const initialRender=host.dataset.centerRendered!=="yes";
  const filterBefore=host.dataset.centerFilter||"all";
  const expandedBefore=new Set([...host.querySelectorAll(".tmh-center-loco[open]")].map(e=>e.dataset.locoKey));
  host.replaceChildren();
  const center=centerFromIdentity(identity);
  if(!center){host.append(tag("p","muted","Задания центра доступны только закреплённым сотрудникам и разработчику."));return;}
  const locos=plan.locomotives.filter(l=>center==="all"||l.center===center);
  const all=[...localEntries.map(x=>({...x,__local:true})),...cloudEntries];
  let total=0,done=0,progress=0,exportedCount=0;
  const fragment=document.createDocumentFragment(),sections=[];
  for(const loco of locos){
    const section=tag("details","tmh-center-loco");
    const locoKey=[loco.center,loco.series,loco.number].map(norm).join("/");
    section.dataset.locoKey=locoKey;
    if(expandedBefore.has(locoKey))section.open=true;
    const statuses=loco.tasks.map(task=>{
      const matches=all.filter(entry=>{
        const state=entry.state||{},gen=state.general||entry.general||entry.stateGeneral||{};
        const mode=entry.mode||entry.equipment_type||"";
        return mode===task.mode&&norm(gen.type)===norm(loco.series)&&number(gen.number)===number(loco.number);
      });
      const saved=matches.map(evidence).sort((a,b)=>
        Number(b.completed&&b.exported)-Number(a.completed&&a.exported)||
        Date.parse(b.updatedAt||0)-Date.parse(a.updatedAt||0))[0]||null;
      // Current employee heartbeat is independent of the cloud snapshot. A
      // recent partial percentage must not be hidden by a newer snapshot with
      // missing stats. Excel completion still comes from saved evidence.
      const current=liveProgress.filter(item=>
        item.mode===task.mode&&norm(item.series)===norm(loco.series)&&
        number(item.loco_number??item.number)===number(loco.number))
        .sort((a,b)=>Date.parse(b.updated_at||b.updatedAt||0)-Date.parse(a.updated_at||a.updatedAt||0))[0];
      const savedAt=Date.parse(saved?.updatedAt||0)||0;
      const liveAt=Date.parse(current?.updated_at||current?.updatedAt||0)||0;
      const livePercent=Number(current?.percent);
      const useLive=current&&Number.isFinite(livePercent)&&
        (liveAt>=savedAt||saved?.percent===null||saved?.percent===undefined);
      const top=useLive?{
        ...(saved||{}),percent:Math.min(100,Math.max(0,livePercent)),
        updatedAt:current.updated_at||current.updatedAt||"",
        isLive:true,
        completed:livePercent===100,
        exported:!!saved?.exported && !!saved?.completed && livePercent===100
      }:saved;
      const isDone=Boolean(top?.completed&&top?.exported);
      total++;
      if(isDone)done++;else if(top?.percent>0)progress++;
      if(top?.exported)exportedCount++;
      return {task,top,isDone};
    });
    const completed=statuses.filter(s=>s.isDone).length;
    const summary=tag("summary","tmh-center-summary");
    const main=tag("span","tmh-center-loco-name",loco.series+" № "+loco.number);
    const subtitle=tag("small","tmh-center-loco-place",loco.location+" · "+loco.repair);
    const counter=tag("span","tmh-center-count"+(completed===statuses.length&&statuses.length?" done":""),
       completed+" / "+statuses.length);
    summary.append(main,subtitle,counter);
    section.append(summary);
    const meta=tag("div","tmh-center-meta",loco.depot+
      (loco.mileage?" · Пробег "+loco.mileage.toLocaleString("ru-RU")+" км":""));
    section.append(meta);
    const list=tag("div","tmh-center-tasks");
    const taskRows=[];
    for(const {task,top,isDone} of statuses){
      const row=tag("div","tmh-center-task");
      row.dataset.status=isDone?"completed":top?.percent>0||top?.exported?"working":"todo";
      taskRows.push(row);
      const label=tag("span","tmh-center-task-name",task.title);
      label.title=task.title;
      const pill=tag("span","tmh-center-status"+(isDone?" completed":top?.percent>0?" working":""),
        isDone?"✓ Выполнен · Excel":top?.completed?"Ожидает Excel":
        top?.exported?"Excel · нужна проверка":
        top?.percent>0?"В работе · "+Math.floor(top.percent)+"%":"Не выполнен");
      row.append(label,pill);
      if(top?.percent!==null&&top?.percent!==undefined&&top.percent>0&&!isDone){
        const progressLine=tag("div","tmh-center-task-progress");
        const track=tag("span","tmh-center-task-progress-track");
        const fill=tag("span","tmh-center-task-progress-fill");
        fill.style.width=Math.max(0,Math.min(100,top.percent))+"%";
        track.append(fill);progressLine.append(track);
        row.append(progressLine);
      }
      if(task.mode){
        const open=tag("a","tmh-center-open","Открыть чек-лист");
        open.href=new URL("./checklist/",import.meta.url).pathname+"?mode="+encodeURIComponent(task.mode)+
          "&riskSeries="+encodeURIComponent(loco.series)+"&riskNumber="+encodeURIComponent(loco.number);
        // Navigate the top-level checklist view directly. The old message-only
        // handoff could silently fail in Android browsers when the embedded
        // cabinet was created dynamically: preventDefault blocked the real link,
        // but no parent navigation happened.
        open.addEventListener("click",event=>{
          if(window.parent===window)return; // ordinary account page: native link
          try{
            const destination=new URL(open.href,location.href);
            if(destination.origin!==location.origin||destination.pathname!=="/prototype/checklist/")return;
            if(window.top.location.origin!==location.origin)return;
            window.top.location.assign(destination.pathname+destination.search);
            event.preventDefault();
          }catch(error){
            console.warn("Не удалось открыть форму в основном окне",error);
            // Browser keeps the ordinary href as the fallback.
          }
        });
        row.append(open);
      }else row.append(tag("small","tmh-center-unmapped","Нет связанной формы"));
      list.append(row);
    }
    section.append(list);
    if(initialRender&&(locos.length===1||statuses.some(item=>item.top?.percent>0&&!item.isDone)))section.open=true;
    sections.push({section,loco,taskRows});
  }
  const header=tag("div","tmh-center-overview");
  const stats=[
    ["Назначено",total],
    ["Выполнено",done],
    ["В работе",progress],
    ["Excel",exportedCount]
  ];
  for(const [label,value] of stats){
    const item=tag("div","tmh-center-kpi");
    item.append(tag("strong","",value),tag("small","",label));header.append(item);
  }
  const search=tag("input","tmh-center-search");
  search.type="search";search.placeholder="Найти электровоз по номеру или серии";search.value=searchBefore;
  search.setAttribute("aria-label","Поиск локомотива в заданиях центра");
  const filters=tag("div","tmh-center-filters");
  const variants=[
    ["all","Все"],["working","В работе"],["todo","Не выполнены"],["completed","Выполнены"]
  ];
  function applyView(){
    const query=norm(search.value),filter=host.dataset.centerFilter||"all";
    for(const {section,loco,taskRows} of sections){
      const searchMatch=!query||norm(loco.series+" "+loco.number+" "+loco.location).includes(query);
      let shown=0;
      for(const row of taskRows){
        const included=filter==="all"||row.dataset.status===filter;
        row.hidden=!included;
        if(included)shown++;
      }
      section.hidden=!searchMatch||!shown;
      if(query&&searchMatch&&shown)section.open=true;
    }
    for(const button of filters.querySelectorAll("button")){
      const selected=button.dataset.filter===filter;
      button.setAttribute("aria-pressed",String(selected));
      button.classList.toggle("active",selected);
    }
  }
  for(const [value,title] of variants){
    const button=tag("button","tmh-center-filter",title);
    button.type="button";button.dataset.filter=value;
    button.addEventListener("click",()=>{
      host.dataset.centerFilter=value;
      applyView();
    });
    filters.append(button);
  }
  search.addEventListener("input",applyView);
  const control=tag("div","tmh-center-control");
  control.append(search,filters);
  fragment.append(header,control,...sections.map(s=>s.section));
  host.dataset.centerRendered="yes";
  host.dataset.centerFilter=filterBefore;
  host.append(fragment);
  applyView();
}
export const CENTER_PLAN_STYLES=`
.tmh-center-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0}
.tmh-center-kpi{padding:10px 5px;text-align:center;border-radius:10px;border:1px solid var(--line,#cfe0f0);background:var(--soft,#edf5fd)}
.tmh-center-kpi strong{display:block;font-size:20px;line-height:1.15;color:var(--ink,#123d66)}
.tmh-center-kpi small{display:block;font-size:11px;color:var(--muted,#597893);margin-top:5px}
.tmh-center-control{margin:10px 0 12px}
.tmh-center-filters{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tmh-center-filter{border:1px solid var(--line,#cfe0f0);background:var(--card,#fff);color:var(--ink,#173956);border-radius:20px;padding:7px 10px;font-size:12px;font-weight:600;line-height:1.2;cursor:pointer}
.tmh-center-filter.active{border-color:#1671b8;background:#e6f3ff;color:#145785}
.tmh-center-task[hidden]{display:none}

.tmh-center-search{display:block;width:100%;padding:11px 13px;border:1px solid var(--line,#cfe0f0);border-radius:11px;font:inherit;background:var(--card,#fff);color:var(--ink,#173956)}
.tmh-center-loco{border:1px solid var(--line,#cfe0f0);border-radius:12px;margin:8px 0;background:var(--card,#fff);overflow:hidden}
.tmh-center-loco[hidden]{display:none}
.tmh-center-summary{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 9px;align-items:center;padding:12px 13px;cursor:pointer;list-style:none}
.tmh-center-summary::-webkit-details-marker{display:none}
.tmh-center-summary::before{content:'▸';grid-column:1;grid-row:1;position:absolute;transform:translateX(-1px);color:var(--blue,#0a5eb0)}
.tmh-center-summary{padding-left:30px;position:relative}
.tmh-center-loco[open] .tmh-center-summary::before{content:'▾'}
.tmh-center-loco-name{font-weight:750;font-size:15px;grid-column:1;grid-row:1;min-width:0}
.tmh-center-loco-place{font-size:12px;color:var(--muted,#657d94);grid-column:1;grid-row:2;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tmh-center-count{grid-column:2;grid-row:1/3;min-width:47px;text-align:center;border:1px solid var(--line,#cfe0f0);background:var(--soft,#edf5fd);padding:6px;border-radius:9px;font-weight:700;font-size:12px}
.tmh-center-count.done{color:#17643b;background:#e2f5e9}
.tmh-center-meta{font-size:12px;color:var(--muted,#657d94);padding:0 12px 8px 14px}
.tmh-center-tasks{padding:0 12px 10px}
.tmh-center-task{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 8px;align-items:center;padding:12px 1px;border-top:1px solid var(--line,#dbe8f2);font-size:13px}
.tmh-center-task-name{grid-column:1/-1;font-weight:600;line-height:1.4;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.tmh-center-status{grid-column:1;grid-row:2;justify-self:start;font-size:11px;border-radius:20px;padding:5px 9px;background:#fff2db;color:#765309}
.tmh-center-status.completed{background:#dff4e7;color:#18643b}
.tmh-center-status.working{background:#e8f2fe;color:#1b639a}
.tmh-center-open{grid-column:2;grid-row:2;text-align:right;font-size:12px;font-weight:750;color:var(--blue,#0a5eb0);text-decoration:none}
.tmh-center-open:focus-visible,.tmh-center-summary:focus-visible{outline:2px solid var(--blue,#0a5eb0);outline-offset:-2px}
.tmh-center-unmapped{grid-column:2;grid-row:2;font-size:11px;color:var(--muted,#657d94)}
.tmh-center-task-progress{grid-column:1/-1;grid-row:auto}
.tmh-center-task-progress-track{display:block;width:100%;height:5px;background:#dce7f1;border-radius:20px;overflow:hidden}
.tmh-center-task-progress-fill{display:block;height:100%;background:#1671b8;border-radius:20px}

@media(max-width:620px){.tmh-center-overview{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.tmh-center-summary{padding:10px;min-width:0}.tmh-center-loco-place{white-space:normal;overflow-wrap:anywhere}.tmh-center-task{grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}.tmh-center-task .btn{min-height:42px;width:100%;box-sizing:border-box}.tmh-center-task>*{min-width:0}}@media(max-width:390px){.tmh-center-kpi strong{font-size:17px}.tmh-center-kpi small{font-size:10px}.tmh-center-overview{gap:4px}}
`;
