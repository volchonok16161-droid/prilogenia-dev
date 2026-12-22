// Developer dashboard: reads server-approved employee snapshots. Never writes them.
import {buildChecklistEquipmentDetails} from "./checklist-equipment-details.js";
import {makeNativeChecklistReview} from "./developer-native-review.js";
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const norm=x=>String(x??"").trim().toLowerCase().replace(/\s+/g,"");
const num=x=>String(x??"").trim().replace(/^0+(?=\d)/,"");
const fmt=x=>{if(!x)return "—";const d=new Date(x);return Number.isFinite(d.getTime())?d.toLocaleString("ru-RU",{dateStyle:"short",timeStyle:"short"}):"—"};
const duration=s=>s===null||s===undefined?"Нет замера":s<60?Math.round(s)+" сек":Math.floor(s/3600)?Math.floor(s/3600)+" ч "+Math.floor(s%3600/60)+" мин":Math.floor(s/60)+" мин";
const modeName={complex:"Комплексный",housings:"КМБ",hydro:"Гидродемпферы",bi:"БИ",tt:"ТТ",k_mw4vcb4e:"БЦВ"};
const status=rec=>!rec?"Не выполнено":rec.assignmentStatus==="review"?"Требует проверки":rec.complete?"Выполнено":rec.assignmentStatus==="started"?"Начат · ожидает синхронизации":rec.assignmentStatus==="paperwork"?"Ожидает оформления":rec.percent>0?"В работе · "+rec.percent+"%":rec.exportedAt?"Excel · заполнение не подтверждено":rec.assignmentStatus==="working"?"В работе · 0%":"Не выполнено";
const lastLive=rec=>rec?.liveUpdatedAt|| (rec?.live?rec?.updatedAt:null);
const recentlyActive=rec=>!rec?.complete&&rec?.live===true&&lastLive(rec)&&
  Date.now()-Date.parse(lastLive(rec))>=0&&Date.now()-Date.parse(lastLive(rec))<35000;
const call=async(api,body)=>{
 const client=api.client||await api.getClient();
 if(!client)throw Error("Для контроля центров требуется онлайн-авторизация");
 const {data,error}=await client.functions.invoke("developer-checklist-monitor",{body});
 if(error)throw Error(error.message||"Не удалось подключиться к серверному мониторингу");
 if(data?.error)throw Error(data.error);
 return data;
};
export function exactAssignmentRecord(records,task,loco){
 const state=task.state||{},saved=state.cloudSaved&&state.checklistId?records.find(r=>r.id===state.checklistId):null;
 if(state.status==="todo")return null;
 return {...(saved||{}),...state,id:state.cloudSaved?state.checklistId:null,ownerName:saved?.ownerName||loco.center,center:loco.center,complete:state.status==="done",assignmentStatus:state.status,percent:state.percent??null,updatedAt:state.updatedAt||state.liveUpdatedAt||null};
}
function pill(label,tone){const p=el("span","tmh-monitor-pill "+(tone||""),label);return p}
function metric(label,value){const x=el("div","tmh-monitor-metric");x.append(el("strong","",value),el("small","",label));return x}
function showDetail(host,api,id,context=null){
 const overlay=el("div","tmh-monitor-overlay");overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");
 const pane=el("div","tmh-monitor-detail"),bar=el("div","tmh-monitor-detailbar");
 bar.append(el("strong","","Сведения о чек-листе"));
 const close=el("button","btn secondary","Закрыть");close.type="button";close.onclick=()=>overlay.remove();
 bar.append(close);pane.append(bar);
 const body=el("div","tmh-monitor-detailbody","Загружаем сохранённые результаты…");pane.append(body);overlay.append(pane);document.body.append(overlay);
 overlay.addEventListener("click",ev=>{if(ev.target===overlay)overlay.remove()});
 const escape=ev=>{if(ev.key==="Escape"){overlay.remove();document.removeEventListener("keydown",escape)}};document.addEventListener("keydown",escape);
 (async()=>{
  try{
   const {record,payload,photos}=await call(api,{action:"detail",id});if(context){record.center=context.center||record.center;}
   if(!overlay.isConnected)return;
   body.replaceChildren();
   const h=el("h3","",record.series+" № "+record.number+" · "+(modeName[record.mode]||record.mode||record.title));
   body.append(h,el("p","tmh-monitor-small","Выполнил: "+record.ownerName+" · Центр: "+record.center));
   const summary=el("div","tmh-monitor-metrics");
   summary.append(metric("Заполнение",record.percent===null?"Нет данных":record.percent+"%"),
      metric("Excel",record.exportedAt?"Да":"Нет"),
      metric("Активное время",duration(record.durationSeconds)));
   body.append(summary);
   body.append(el("p","tmh-monitor-small","Обновлён: "+fmt(record.updatedAt)+" · Экспорт: "+fmt(record.exportedAt)));
   if(record.startedAt)body.append(el("p","tmh-monitor-small","Отсчёт активности с "+fmt(record.startedAt)));
   const general=payload?.state?.general||{};
   const info=el("div","tmh-monitor-inspection");
   for(const [label,key] of [["Дата осмотра","date"],["Серия","type"],["Номер","number"],["Депо","depot"],["Место","place"],["Пробег, км","mileage"]]){
     info.append(el("div","",label+": "+(general[key]??"—")));
   }
   body.append(info);
   const actName={none:"Без несоответствий",
     nevs:"Акт подписан представителем НЭВЗ",
     both:"Акт подписан обеими сторонами"}[record.actStatus]||"Состояние акта не указано";
   const actBox=el("div","tmh-monitor-act-status");
   actBox.append(el("strong","","Обязательная операция · Акт осмотра"),
      el("p","tmh-monitor-small",actName));
   if(record.actStatus==="nevs"||record.actStatus==="both")
     actBox.append(el("p","tmh-monitor-small","Подписи заявлены сотрудником. Проверяйте приложенное фото документа."));
   body.append(actBox);
   const nativeHost=el("div","tmh-monitor-native-host","Подготавливаем оригинальную форму чек-листа…");
   body.append(nativeHost);
   try {
     const nativeHtml=await makeNativeChecklistReview({mode:record.mode,payload});
     if(!overlay.isConnected)return;
     const frame=el("iframe","tmh-monitor-native-frame");
     frame.title="Форма чек-листа "+(record.series||"")+" № "+(record.number||"")+" · только просмотр";
     frame.setAttribute("sandbox","allow-scripts allow-same-origin");
     frame.srcdoc=nativeHtml;
     nativeHost.replaceChildren(frame);
   }catch(error){
     nativeHost.replaceChildren(el("p","tmh-monitor-warning","Не удалось построить исходную форму: "+(error.message||error)));
   }
   const fallback=el("details","tmh-monitor-fallback");
   fallback.append(el("summary","","Дополнительно: сохранённые ответы списком"));
   body.append(fallback);
   const groups=buildChecklistEquipmentDetails(payload);
   const headline=el("h4","","Форма чек-листа · просмотр без редактирования");fallback.append(headline);
   fallback.append(el("p","tmh-monitor-small","Вспомогательный список сохранённых ответов."));
   if(!groups.length)fallback.append(el("p","tmh-monitor-small","Операции с ответами отсутствуют в облачной копии."));
   for(const group of groups){
     const details=el("details","tmh-monitor-group");
     const summary=el("summary","",group.label+" · Ответов: "+group.answered+" · Отклонений: "+group.nok);
     details.append(summary);
     for(const instance of group.instances){
       const section=el("section","tmh-monitor-form-section");
       section.append(el("h5","",instance.label));
       for(const op of instance.operations){
         const field=el("div","tmh-monitor-form-field");
         field.append(el("div","tmh-monitor-form-label",op.label));
         const answers=el("div","tmh-monitor-form-answers");
         const value=String(op.answer||"").trim();
         const lower=value.toLowerCase();
         const ok=["ok","ок"].includes(lower)||op.kind==="ok";
         const nok=["nok","not ok","не ок"].includes(lower)||op.kind==="nok"||op.kind==="deviation";
         if(ok||nok){
           answers.append(el("span","tmh-monitor-choice"+(ok?" selected-ok":""),"✓ OK"));
           answers.append(el("span","tmh-monitor-choice"+(nok?" selected-nok":""),"✕ NOK"));
           if(!["ok","ок","nok","not ok","не ок"].includes(lower))answers.append(el("span","tmh-monitor-original-answer",value));
         }else answers.append(el("span","tmh-monitor-choice "+(value?"selected-other":"not-answered"),value||"Без ответа"));
         field.append(answers);section.append(field);
       }
       details.append(section);
     }
     fallback.append(details);
   }
   if(Array.isArray(photos)&&photos.length){
     body.append(el("h4","","Подтверждающие фотографии ("+photos.length+")"));
     const gallery=el("div","tmh-monitor-gallery");
     for(const photo of photos){
       if(!photo?.url||typeof photo.url!=="string")continue;
       const item=el("figure","tmh-monitor-photo");
       const img=el("img","");img.loading="lazy";img.alt="Фото: "+String(photo.field||"операция");
       img.src=photo.url;item.append(img,el("figcaption","",String(photo.itemId||"")+" · "+String(photo.field||"")));
       gallery.append(item);
     }
     body.append(gallery);
   }else body.append(el("p","tmh-monitor-small","В этой облачной копии нет доступных подтверждающих фотографий."));
   body.append(el("p","tmh-monitor-small","Просмотр только для контроля. Локальные данные сотрудника, ещё не отправленные в облако, здесь не показываются."));
  }catch(error){body.textContent="Ошибка просмотра: "+(error.message||error)}
 })();
}
export async function renderDeveloperCenterMonitor(host,api){
 const previousCenter=host.querySelector(".tmh-monitor-controls select:first-child")?.value||"all";
 const previousSearch=host.querySelector(".tmh-monitor-search")?.value||"";
 const previousFilter=host.querySelectorAll(".tmh-monitor-controls select")[1]?.value||"all";
 const expanded=new Set(Array.from(host.querySelectorAll(".tmh-monitor-loco[open]"))
  .map(node=>node.getAttribute("data-loco-key")).filter(Boolean));
 host.replaceChildren(el("p","tmh-monitor-small","Получаем сведения от центров…"));
 try{
  const client=api.client||await api.getClient();
  if(!client)throw Error("Требуется онлайн-авторизация");
  const [history,latest]=await Promise.all([client.rpc("tmh_test_center_plan_monitor_history"),client.rpc("tmh_test_center_plan_dashboard",{p_import:null,p_before:null})]);
  if(history.error)throw history.error;if(latest.error)throw latest.error;
  const data=history.data||{},snapshot=latest.data||{};
  const plan={locomotives:(snapshot.rows||[]).map(r=>({...r,center:r.center||"Без ГЦ",tasks:(r.execution||[]).map(t=>({...t,mode:(snapshot.rules||[]).find(rule=>rule.code===t.code)?.mode}))}))};
  const records=(data.records||[]).map(r=>({...r,complete:r.percent===100&&!!r.exportedAt}));
  const legacyLive=(data.live||[]).map(r=>({...r,id:null,complete:false}));
  const currentIds=new Set(plan.locomotives.flatMap(l=>l.tasks.map(t=>t.state?.checklistId).filter(Boolean)));
  host.replaceChildren();
  let selectedCenter=previousCenter,query=norm(previousSearch),only=previousFilter;
  const controls=el("div","tmh-monitor-controls");
  const center=el("select","tmh-monitor-select");center.setAttribute("aria-label","Центр");
  for(const [value,title] of [["all","Все центры"],...(snapshot.centers||[]).map(c=>[c.name,c.name]),["Без ГЦ","Без ГЦ"],["Не определён","Не определён"]]){
   const option=el("option","",title);option.value=value;center.append(option);
  }
  const search=el("input","tmh-monitor-search");search.placeholder="Номер локомотива или сотрудник";search.type="search";
  search.setAttribute("aria-label","Поиск по локомотиву или сотруднику");
  const filter=el("select","tmh-monitor-select");filter.setAttribute("aria-label","Фильтр выполнения");
  for(const [value,title] of [["all","Все статусы"],["todo","Не выполнено"],["inprogress","В работе"],["done","Выполнено"],["review","Требует проверки"]]){
   const option=el("option","",title);option.value=value;filter.append(option);
  }
  center.value=selectedCenter;filter.value=only;search.value=previousSearch;
  controls.append(center,filter,search);host.append(controls);
  const dashboard=el("div","");
  host.append(dashboard);
  function paint(){
    dashboard.replaceChildren();
    const locos=plan.locomotives.filter(l=>selectedCenter==="all"||l.center===selectedCenter);
    const assignments=locos.flatMap(l=>l.tasks.map(task=>({loco:l,task,record:exactAssignmentRecord(records,task,l)})));
    const done=assignments.filter(x=>x.record?.complete).length;
    const ongoing=assignments.filter(x=>x.record&&!x.record.complete&&x.record.assignmentStatus!=="review").length;
    const header=el("div","tmh-monitor-metrics");
    header.append(metric("Заданий",assignments.length),metric("Выполнено",done),
      metric("В работе",ongoing),metric("Требует проверки",assignments.filter(x=>x.record?.assignmentStatus==="review").length));
    dashboard.append(header);
    if(data.truncated)dashboard.append(el("p","tmh-monitor-warning","Показана только первая тысяча облачных копий."));
    dashboard.append(el("p","tmh-monitor-small","Проценты текущего заполнения обновляются автоматически при наличии связи. Полные ответы и фото доступны после сохранения в облако; офлайн-работы появляются после синхронизации."));
    const list=el("div","tmh-monitor-locos");
    let shown=0;
    for(const loco of locos){
      if(query&&!norm(loco.series+" "+loco.number+" "+loco.location).includes(query)&&
          !records.some(r=>r.center===loco.center&&norm(r.ownerName).includes(query)&&norm(r.series)===norm(loco.series)&&num(r.number)===num(loco.number)))continue;
      const assigned=assignments.filter(x=>x.loco===loco),matched=assigned.filter(x=>
          only==="all"||(only==="done"&&x.record?.complete)||(only==="todo"&&!x.record)||(only==="review"&&x.record?.assignmentStatus==="review")||(only==="inprogress"&&x.record&&!x.record.complete&&x.record.assignmentStatus!=="review"));
      if(!matched.length)continue;
      shown++;
      const details=el("details","tmh-monitor-loco");
      const locoKey=loco.center+"/"+loco.caseId;
      details.setAttribute("data-loco-key",locoKey);
      if(expanded.has(locoKey))details.open=true;
      const summary=el("summary","",loco.center+" · "+loco.series+" № "+loco.number);
      summary.append(pill(assigned.filter(x=>x.record?.complete).length+" / "+assigned.length,"neutral"));details.append(summary);
      details.append(el("p","tmh-monitor-small",loco.location+" · "+loco.repair+" · "+(loco.mileage?loco.mileage.toLocaleString("ru-RU")+" км":"Пробег не указан")));
      for(const x of matched){
        const row=el("div","tmh-monitor-row");
        const title=el("div","tmh-monitor-rowtitle",x.task.title),meta=el("div","tmh-monitor-small",
          x.record?"Сотрудник: "+x.record.ownerName+" · Изменён: "+fmt(x.record.updatedAt):"В облаке пока нет результата");
    if(x.record?.live){
      meta.textContent+=" · Прогресс передан: "+fmt(x.record.liveUpdatedAt||x.record.updatedAt);
    }
        const value=pill(status(x.record),x.record?.complete?"done":!x.record?"todo":x.record.assignmentStatus==="review"?"neutral":"working");
        const time=el("span","tmh-monitor-time","Активное время: "+duration(x.record?.durationSeconds));
        row.append(title,meta,value,time);
        if(x.record?.cloudSaved){
         const ev=el("div","tmh-monitor-small","Excel: "+(x.record.exportedAt?"Да":"Нет")+" · Акт: "+(x.record.actPreparedAt?"Сформирован":"Нет")+" · "+({none:"Без несоответствий",nevs:"Подписан НЭВЗ",both:"Подписан обеими сторонами"}[x.record.actStatus]||"Статус акта не указан")+" · Фото акта: "+(x.record.actPhoto?"Да":"Нет"));row.append(ev);
         if(x.record.totalFields!=null)row.append(el("span","tmh-monitor-small","Операции / поля: "+(x.record.filledTotal??"—")+" / "+x.record.totalFields));
        }
        if(recentlyActive(x.record))row.append(pill("● Сейчас в работе","active"));
        else if(lastLive(x.record))row.append(el("span","tmh-monitor-small","Последняя активность: "+fmt(lastLive(x.record))));
        if(x.record?.id){
          const btn=el("button","btn secondary tmh-monitor-inspect","Открыть форму");
          btn.type="button";btn.onclick=()=>showDetail(host,api,x.record.id,x.record);row.append(btn);
        }
        details.append(row);
      }
      list.append(details);
    }
    if(!shown)list.append(el("p","tmh-monitor-small","По выбранным условиям локомотивы не найдены."));
    dashboard.append(list);
    const unassigned=[...records.filter(r=>!currentIds.has(r.id)),...legacyLive].filter(r=>(selectedCenter==="all"||r.center===selectedCenter)&&
      (!query||norm(r.series+" "+r.number+" "+r.ownerName).includes(query))&&
      (only==="all"||(only==="done"&&r.complete)||(only==="inprogress"&&r.percent>0&&!r.complete)||(only==="todo"&&!r.percent)));
    // Do not collapse saved repairs with identical locomotive/mode.
    const uniqueUnassigned=unassigned;
    if(uniqueUnassigned.length){
      const extra=el("details","tmh-monitor-loco tmh-monitor-extra");
      extra.setAttribute("data-loco-key","unassigned");
      extra.open=expanded.has("unassigned")||uniqueUnassigned.some(r=>r.percent>0&&!r.complete);
      extra.append(el("summary","","История и работы вне текущих назначений ("+unassigned.length+")"));
      extra.append(el("p","tmh-monitor-warning","Прежние осмотры и работы без назначения не засчитываются в текущий ремонт. Каждая сохранённая форма доступна отдельно."));
      for(const r of uniqueUnassigned){
        const row=el("div","tmh-monitor-row");
        row.append(el("div","tmh-monitor-rowtitle",r.center+" · "+r.ownerName+" · "+(r.series||"Серия не указана")+" № "+(r.number||"—")+" · "+(modeName[r.mode]||r.mode)),
          pill(status(r),r.complete?"done":r.percent>0?"working":""),el("span","tmh-monitor-time","Время: "+duration(r.durationSeconds)));
        if(recentlyActive(r))row.append(pill("● Сейчас в работе","active"));
        else if(lastLive(r))row.append(el("span","tmh-monitor-small","Последняя активность: "+fmt(lastLive(r))));
        if(r.id){const btn=el("button","btn secondary tmh-monitor-inspect","Открыть форму");
          btn.type="button";btn.onclick=()=>showDetail(host,api,r.id,r);row.append(btn);}
        else row.append(el("span","tmh-monitor-small","Доступен процент; форма появится после облачного сохранения"));
        extra.append(row);
      }
      dashboard.append(extra);
    }
    dashboard.append(el("p","tmh-monitor-small","Обновлено: "+fmt(data.updatedAt)));
  }
  center.addEventListener("change",()=>{selectedCenter=center.value;paint()});
  search.addEventListener("input",()=>{query=norm(search.value);paint()});
  filter.addEventListener("change",()=>{only=filter.value;paint()});
  paint();
  return {records:records.length,assignments:plan.locomotives.reduce((n,x)=>n+x.tasks.length,0)};
 }catch(error){
  host.replaceChildren(el("p","tmh-monitor-warning","Контроль центров недоступен: "+(error.message||error)));
  return null;
 }
}
export const DEVELOPER_MONITOR_CSS=`
.tmh-monitor-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0}
.tmh-monitor-metric{padding:10px 6px;border-radius:10px;text-align:center;border:1px solid var(--line);background:var(--soft)}
.tmh-monitor-metric strong{display:block;font-size:19px;color:var(--ink)}.tmh-monitor-metric small{display:block;font-size:10px;color:var(--muted)}
.tmh-monitor-controls{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0}
.tmh-monitor-select,.tmh-monitor-search{flex:1 1 130px;min-width:0;padding:10px 9px;border:1px solid var(--line);border-radius:8px;font:inherit;color:var(--ink);background:var(--card)}
.tmh-monitor-search{flex-basis:100%}.tmh-monitor-small{font-size:12px;color:var(--muted);line-height:1.5;margin:6px 0}
.tmh-monitor-warning{background:#fff7e2;border-radius:9px;padding:12px;color:#8a5900;font-size:13px}
.tmh-monitor-loco{border:1px solid var(--line);border-radius:10px;padding:11px 12px;margin:8px 0}
.tmh-monitor-loco>summary{cursor:pointer;font-weight:750;display:flex;gap:7px;align-items:center;justify-content:space-between}
.tmh-monitor-extra{border-color:#e4bd70;background:color-mix(in srgb,#ffefd1 30%,var(--card))}
.tmh-monitor-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding:11px 0}
.tmh-monitor-rowtitle{flex:1 1 100%;font-size:13px;font-weight:650;line-height:1.45}
.tmh-monitor-row .tmh-monitor-small{flex:1 1 100%;margin:0}
.tmh-monitor-pill{background:#fff1d9;color:#7a5418;border-radius:20px;padding:5px 8px;font-size:11px;font-weight:650}
.tmh-monitor-pill.todo{background:#ffe5e1;color:#a52a21}.tmh-monitor-pill.active{background:#dff4e7;color:#10663a}.tmh-monitor-pill.done{background:#e2f5e9;color:#136b43}.tmh-monitor-pill.working{background:#e7f2ff;color:#176097}.tmh-monitor-pill.neutral{background:var(--soft);color:var(--ink)}
.tmh-monitor-time{color:var(--muted);font-size:11px;flex:1}
.tmh-monitor-inspect{font-size:12px;padding:7px 10px}
.tmh-monitor-overlay{position:fixed;inset:0;z-index:5000;background:#0b1c2b9c;display:grid;place-items:center;padding:8px}
.tmh-monitor-detail{display:flex;flex-direction:column;max-width:760px;width:100%;height:min(90dvh,950px);border-radius:12px;background:var(--card,#fff);color:var(--ink,#123);overflow:hidden}
.tmh-monitor-detailbar{padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid var(--line)}
.tmh-monitor-detailbody{overflow:auto;flex:1;padding:13px}
.tmh-monitor-detailbody h3{font-size:17px}
.tmh-monitor-inspection{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:12px 0}
.tmh-monitor-inspection>div{background:var(--soft);padding:9px;border-radius:8px;font-size:12px}
.tmh-monitor-group{border:1px solid var(--line);padding:9px;margin:8px 0;border-radius:9px}
.tmh-monitor-group summary{cursor:pointer;font-weight:650}
.tmh-monitor-group h5{margin:12px 0 5px}
.tmh-monitor-answer{border-top:1px solid var(--line);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:9px 0;font-size:12px}
.tmh-monitor-answer span:first-child{overflow-wrap:anywhere;flex:1}
.tmh-monitor-act-status{border:1px solid var(--line);border-radius:11px;padding:12px;margin:12px 0;background:var(--soft)}
.tmh-monitor-native-host{margin:12px 0}
.tmh-monitor-native-frame{display:block;width:100%;height:min(68dvh,780px);min-height:450px;border:1px solid var(--line);border-radius:11px;background:var(--card)}
.tmh-monitor-fallback{margin:12px 0;padding:10px;border:1px solid var(--line);border-radius:10px}
.tmh-monitor-fallback>summary{cursor:pointer;font-size:13px;font-weight:650}
.tmh-monitor-form-section{border:1px solid var(--line);border-radius:11px;padding:12px;margin:10px 0;background:var(--card)}
.tmh-monitor-form-section h5{font-size:13px;margin:0 0 7px;color:var(--ink)}
.tmh-monitor-form-field{padding:10px 0;border-top:1px solid var(--line)}
.tmh-monitor-form-label{font-size:13px;font-weight:650;line-height:1.5;margin-bottom:8px;overflow-wrap:anywhere}
.tmh-monitor-form-answers{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.tmh-monitor-choice{font-size:12px;font-weight:700;border-radius:9px;padding:9px 16px;border:1px solid var(--line);color:var(--muted);background:var(--soft)}
.tmh-monitor-choice.selected-ok{background:#dff5e7;color:#146d3c;border-color:#94d0aa}
.tmh-monitor-choice.selected-nok{background:#ffe5e1;color:#a52a21;border-color:#e8a39c}
.tmh-monitor-choice.selected-other{background:#dcecff;color:#164b7b}
.tmh-monitor-choice.not-answered{opacity:.62;font-weight:500}
.tmh-monitor-original-answer{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
.tmh-monitor-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}
.tmh-monitor-photo{margin:0;border:1px solid var(--line);border-radius:9px;overflow:hidden}
.tmh-monitor-photo img{width:100%;height:160px;object-fit:contain;background:var(--soft);display:block}
.tmh-monitor-photo figcaption{font-size:11px;padding:7px;overflow-wrap:anywhere;color:var(--muted)}
.tmh-monitor-detail,.tmh-monitor-detailbody,.tmh-monitor-group,.tmh-monitor-form-section{min-width:0;box-sizing:border-box;overflow-wrap:anywhere}.tmh-monitor-detailbar>*{min-width:0}.tmh-monitor-answer span{min-width:0;overflow-wrap:anywhere}
@media(max-width:760px){.tmh-monitor-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.tmh-monitor-metric{padding:9px 6px}.tmh-monitor-metric small{font-size:12px}.tmh-monitor-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.tmh-monitor-controls>*{min-width:0;max-width:100%;font-size:16px;min-height:42px}.tmh-monitor-search{grid-column:1/-1}.tmh-monitor-loco{padding:9px}.tmh-monitor-inspect{min-height:42px}.tmh-monitor-overlay{padding:0}.tmh-monitor-detail{height:100dvh;max-height:100dvh;border-radius:0}.tmh-monitor-detailbar{padding:9px 10px;padding-top:max(9px,env(safe-area-inset-top));gap:7px}.tmh-monitor-detailbar button{min-height:42px}.tmh-monitor-detailbody{padding:10px 10px calc(24px + env(safe-area-inset-bottom,0px));min-height:0}.tmh-monitor-native-frame{height:65dvh;min-height:300px}.tmh-monitor-gallery{grid-template-columns:repeat(2,minmax(0,1fr))}.tmh-monitor-answer{flex-wrap:wrap;gap:5px}.tmh-monitor-form-section{padding:9px}}
@media(max-width:440px){.tmh-monitor-metric strong{font-size:17px}.tmh-monitor-metrics{gap:4px}.tmh-monitor-metric{padding:8px 4px}.tmh-monitor-metric small{font-size:9px}}
`;
