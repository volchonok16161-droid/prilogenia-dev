// Read-only center monitoring. No employee access to another person's snapshots.
// Auth is verified server-side (including session revocation and database role).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const string=(v:unknown,n=120)=>typeof v==="string"?v.slice(0,n):"";
const finite=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?v:null;
function overview(row:Record<string,unknown>,person:Record<string,unknown>){
 const payload=object(row.payload),state=object(payload.state),general=object(state.general);
 const stats=object(payload.stats),workflow=object(payload.workflow);
 const localWorkflow=object(state.__tmhWorkflow),excel=object(workflow.excel);
 const localExcel=object(localWorkflow.excel),timing=object(workflow.timing);
 const localTiming=object(localWorkflow.timing);
 const percent=Number(stats.completionPercent??localExcel.completionPercent??excel.completionPercent);
 const pct=Number.isFinite(percent)?Math.max(0,Math.min(100,Math.floor(percent))):null;
 const exported=string(excel.requestedAt)||string(localExcel.requestedAt);
 const activeSeconds=finite(timing.activeSeconds)??finite(localTiming.activeSeconds);
 const act=object(localWorkflow.systemAct),declared=string(act.status,20);
 const locomotiveKey=string(act.locomotiveKey,100);
 const actStatus=locomotiveKey===[string(general.type,50),string(general.number,30)].join("|") &&
   ["none","nevs","both"].includes(declared)?declared:null;
 const name=string(person.display_name,100);
 const center=/карасук/i.test(name)?"Карасук":/тимашев/i.test(name)?"Тимашевск":"Не определён";
 return {id:row.id,ownerId:row.owner_id,ownerName:name,center,
   title:string(row.title,200),mode:string(payload.mode??row.equipment_type,60),
   series:string(general.type,50),number:string(general.number,30),
   repair:string(general.repair,80),inspectionDate:string(general.date,30),
   updatedAt:row.updated_at,createdAt:row.created_at,revision:row.revision,
   percent:pct,actStatus,exportedAt:exported||null,
   durationSeconds:activeSeconds===null?null:Math.max(0,Math.floor(activeSeconds)),
   startedAt:string(timing.startedAt??localTiming.startedAt,40)||null,
   complete:pct===100&&!!exported};
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("authorization")||"";
 if(!auth.startsWith("Bearer "))return json({error:"Требуется авторизация"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!secret)return json({error:"Серверная конфигурация недоступна"},503);
 const token=auth.slice(7),client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await client.auth.getUser(token);
 if(authError||!authData.user)return json({error:"Недействительная сессия"},401);
 let sessionId="";
 try{
  const part=token.split(".")[1],decoded=atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"="));
  sessionId=JSON.parse(decoded).session_id||"";
 }catch{return json({error:"Невозможно проверить сессию"},401)}
 if(!UUID.test(sessionId))return json({error:"Недействительная сессия"},401);
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:active,error:activeError}=await admin.rpc("is_auth_session_active_for_user",{p_session_id:sessionId,p_user_id:authData.user.id});
 if(activeError||active!==true)return json({error:"Сессия истекла или отозвана"},401);
 const {data:actor,error:roleError}=await admin.from("profiles").select("role").eq("id",authData.user.id).maybeSingle();
 if(roleError||actor?.role!=="developer")return json({error:"Доступ только для разработчика"},403);
 let body:Record<string,unknown>;try{body=object(await req.json())}catch{return json({error:"Некорректный запрос"},400)}
 const {data:people,error:peopleError}=await admin.from("profiles").select("id,display_name,role").in("role",["employee","assistant"]);
 if(peopleError)return json({error:"Не удалось получить центры"},503);
 const byId=new Map((people||[]).map((p:Record<string,unknown>)=>[p.id,p]));
 const owners=[...byId.keys()];
 if(body.action==="overview"){
  if(!owners.length)return json({records:[],centers:[]});
  const all:Record<string,unknown>[]=[];const pageSize=200;
  for(let offset=0;offset<1000;offset+=pageSize){
   const {data,error}=await admin.from("checklists").select("id,owner_id,title,equipment_type,revision,created_at,updated_at,payload")
     .in("owner_id",owners).order("updated_at",{ascending:false}).range(offset,offset+pageSize-1);
   if(error)return json({error:"Не удалось прочитать облачные чек-листы"},503);
   const chunk=(data||[]) as Record<string,unknown>[];all.push(...chunk);
   if(chunk.length<pageSize)break;
  }
  const {data:liveRows,error:liveError}=await admin.from("center_checklist_progress")
    .select("owner_id,mode,series,loco_number,percent,active_seconds,updated_at")
    .in("owner_id",owners).order("updated_at",{ascending:false}).limit(1500);
  // Live progress is optional telemetry. A transient failure must never
  // hide the existing cloud checklist snapshots from the developer.
  if(liveError)console.warn("Live progress unavailable; returning saved checklists",liveError.message);
  const live=(liveRows||[]).map((r:Record<string,unknown>)=>{
    const person=byId.get(r.owner_id)||{};
    const name=string(person.display_name,100);
    return {ownerId:r.owner_id,ownerName:name,center:/карасук/i.test(name)?"Карасук":/тимашев/i.test(name)?"Тимашевск":"Не определён",
      mode:r.mode,series:r.series,number:r.loco_number,percent:r.percent,
      durationSeconds:r.active_seconds,updatedAt:r.updated_at};
  });
  // Merge heartbeat progress at the API boundary, before any UI ranking.
  // Cloud backups often omit stats entirely but still advance updated_at,
  // so comparing timestamps alone incorrectly hides active employee work.
  const records:Record<string,unknown>[]=all.map(r=>overview(r,byId.get(r.owner_id)||{}));
  const canonical=(v:unknown)=>String(v??"").trim().toLowerCase().replace(/^0+(?=\d)/,"");
  for(const progress of live){
    const same=records.find(r=>r.ownerId===progress.ownerId &&
      r.mode===progress.mode &&
      canonical(r.series)===canonical(progress.series) &&
      canonical(r.number)===canonical(progress.number));
    if(!same){
      records.push({...progress,id:null,exportedAt:null,complete:false,live:true,
        title:string(progress.mode,90),liveUpdatedAt:progress.updatedAt});
      continue;
    }
    const liveNewer=Date.parse(String(progress.updatedAt))>=Date.parse(String(same.updatedAt));
    const missing= same.percent===null || same.percent===undefined ||
      (Number(same.percent)===0&&Number(progress.percent)>0);
    if(liveNewer||missing){
      same.percent=progress.percent;
      same.complete=Number(progress.percent)===100&&!!same.exportedAt;
      same.live=true;
      same.liveUpdatedAt=progress.updatedAt;
    }
    if(Number(progress.durationSeconds)>0 &&
       (same.durationSeconds===null||Number(same.durationSeconds)===0||liveNewer))
      same.durationSeconds=progress.durationSeconds;
  }
  return json({records,live,centers:(people||[]).map((p:Record<string,unknown>)=>({id:p.id,name:p.display_name,role:p.role})),truncated:all.length>=1000,updatedAt:new Date().toISOString()});
 }
 if(body.action==="detail"){
  const id=body.id;
  if(typeof id!=="string"||!UUID.test(id))return json({error:"Неверный ID чек-листа"},400);
  const {data:row,error}=await admin.from("checklists")
    .select("id,owner_id,title,equipment_type,revision,created_at,updated_at,payload").eq("id",id).maybeSingle();
  if(error)return json({error:"Не удалось получить чек-лист"},503);
  if(!row||!byId.has(row.owner_id))return json({error:"Запись не найдена"},404);
  const payload=object(row.payload),state=object(payload.state);
  const visibleState={general:object(state.general),values:object(state.values),
    selected:Array.isArray(state.selected)?state.selected:[],selectedSections:Array.isArray(state.selectedSections)?state.selectedSections:[]};
  const sanitizedPayload={mode:payload.mode,checklistType:payload.checklistType,stats:object(payload.stats),
    workflow:object(payload.workflow),state:visibleState};
  // Sign only paths already recorded by the chosen employee's saved checklist.
  // Never accept a path supplied by the browser or expose service-role credentials.
  const rawPhotos=Array.isArray(payload.photoManifest)?payload.photoManifest:Array.isArray(payload.photos)?payload.photos:[];
  const photos=[];
  for(const entry of rawPhotos.slice(0,40)){
    const item=object(entry),path=string(item.path,500),segments=path.split("/");
    if(segments.length!==4 || segments[0]!==row.owner_id || segments[1]!==row.id ||
       !/^[1-9][0-9]*$/.test(segments[2]) || !UUID.test(segments[3]) ||
       !/_photo$/i.test(string(item.field,160)) || !string(item.itemId,160))continue;
    const {data:signed,error:signError}=await admin.storage.from("checklist-photos").createSignedUrl(path,300);
    if(signError||!signed?.signedUrl)continue;
    photos.push({itemId:string(item.itemId,160),field:string(item.field,160),
      contentType:string(item.contentType,40),url:signed.signedUrl});
  }
  return json({record:overview(row,byId.get(row.owner_id)||{}),payload:sanitizedPayload,photos});
 }
 return json({error:"Неизвестная операция"},400);
});
