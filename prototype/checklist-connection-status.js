// Two independent indicators: HTTP reachability and verified offline-queue sync.
// navigator.onLine is only a hint; no-cors opaque responses are never proof of availability.
export function describeConnection({reachable=null,onlineHint=true,localMode=false,sync={status:"unknown"}}={}) {
  const net=onlineHint===false||reachable===false?"unavailable":reachable===true?"available":"checking";
  const code=sync&&typeof sync.status==="string"?sync.status:"unknown";
  const pending=Number(sync?.pendingCount??sync?.remaining??0);
  let state="unknown",message="Отправка не подтверждена";
  if(code==="error"||code==="failed"||code==="conflict"){state="error";message=code==="conflict"?(sync.conflictInspection?"Различаются версии осмотра: "+sync.conflictInspection:"Есть неотправленные изменения — версии различаются"):"Не удалось отправить изменения";}
  else if(code==="syncing"||code==="checking-session"){state="syncing";message="Синхронизация…";}
  else if(code==="pending-sync"||code==="pending"||Number.isFinite(pending)&&pending>0){state="pending";message="Не отправлено в облако";}
  else if(code==="synced"||code==="completed"&&pending===0){state="synced";message="Изменения отправлены";}
  else if(code==="auth-required"||code==="locked"){state="auth";message="Для отправки нужен вход";}
  if(net==="unavailable"&&state==="synced"){state="unknown";message="Отправка не подтверждена";}
  return Object.freeze({
    network:net,
    syncState:state,
    networkText:net==="available"?"Онлайн":net==="unavailable"?"Офлайн":"Проверка",
    syncText:message,
    localMode:!!localMode,
  });
}
export function mountChecklistConnectionStatus(win=window, doc=document) {
  let reachable=null,checking=false,checkId=0;
  const paint=()=>{
    const view=describeConnection({reachable,onlineHint:win.navigator?.onLine!==false});
    const label=doc.getElementById("tmhConnectionText"),dot=doc.getElementById("tmhConnectionDot"),
      badge=doc.getElementById("tmhConnectionBadge"),native=doc.getElementById("offlineSyncStatus");
    if(label)label.textContent=view.networkText;
    if(native){native.hidden=true;native.style.display="none";}
    if(dot)dot.style.background=view.network==="available"?"#45d483":view.network==="unavailable"?"#ef5350":"#ffbd4a";
    if(badge)badge.dataset.network=view.network;
    return view;
  };
  async function probe(){
    if(checking)return;
    const id=++checkId;
    if(win.navigator?.onLine===false){reachable=false;paint();return;}
    checking=true;paint();
    const controller=new AbortController();
    const abort=win.setTimeout(()=>controller.abort(),6000);
    try{
      const response=await win.TMHAuth.checkServiceHealth(controller.signal);
      if(id===checkId)reachable=Boolean(response&&response.ok&&response.type!=="opaque");
    }catch{if(id===checkId)reachable=false;}
    finally{win.clearTimeout(abort);if(id===checkId){checking=false;paint();}}
  }
  function mount(){
    if(!doc.body||doc.getElementById("tmhConnectionBadge"))return;
    const badge=doc.createElement("div");badge.id="tmhConnectionBadge";
    badge.setAttribute("role","status");badge.setAttribute("aria-live","polite");
    const dot=doc.createElement("span");dot.id="tmhConnectionDot";
    const text=doc.createElement("span");text.id="tmhConnectionText";
    badge.append(dot,text);doc.body.append(badge);
    win.__TMH_SET_CONNECTION_STATUS=function(){paint();}; // legacy bridge cannot claim sync success
    win.addEventListener("offline",()=>{reachable=false;checking=false;checkId++;paint();});
    win.addEventListener("online",()=>{reachable=null;paint();void probe();});
    let repaintTimer;
    const schedule=()=>{win.clearTimeout(repaintTimer);repaintTimer=win.setTimeout(paint,80);};
    for(const event of ["input","change","click","tmh-form-saved","tmh-offline-sync-status","tmh:checklist-restored"]){
      win.addEventListener(event,schedule);
    }
    doc.addEventListener("visibilitychange",()=>{if(doc.visibilityState==="visible")void probe();});
    paint();
    void probe();
    if(!win.__tmhConnectionPoll)win.__tmhConnectionPoll=win.setInterval(()=>{
      paint();
      if(win.navigator?.onLine!==false)void probe();
    },30000);
  }
  if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
}
export const CONNECTION_RUNTIME=describeConnection.toString()+";("+mountChecklistConnectionStatus.toString()+")();";
export const CONNECTION_STYLES="#tmhConnectionBadge{position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:2147483000;display:flex;align-items:center;gap:6px;box-sizing:border-box;max-width:min(310px,calc(100vw - 76px));padding:6px 10px;border:1px solid rgba(255,255,255,.28);border-radius:12px;background:#17324f;color:#fff;box-shadow:0 3px 14px rgba(0,0,0,.24);font:600 12px/1.2 system-ui,sans-serif;pointer-events:none}#tmhConnectionDot{width:9px;height:9px;min-width:9px;border-radius:50%;background:#ffbd4a;flex:none}";
