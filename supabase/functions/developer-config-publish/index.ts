import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function sessionIdFrom(token: string): string {
 const part=token.split(".")[1]; if(!part) throw new Error("bad token");
 const decoded=atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"="));
 const value=JSON.parse(decoded); return typeof value.session_id==="string"?value.session_id:"";
}
function validConfig(value: unknown): boolean {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const x=value as Record<string,unknown>;
 if(x.version!==2||!Array.isArray(x.equipment)||!Array.isArray(x.checklists)||x.equipment.length>300||x.checklists.length>100)return false;
 for(const item of x.equipment){if(!item||typeof item!=="object"||Array.isArray(item))return false;const e=item as Record<string,unknown>;if(typeof e.id!=="string"||e.id.length>100||typeof e.title!=="string"||e.title.length>200)return false;if(e.fields!==undefined&&(!Array.isArray(e.fields)||e.fields.length>100))return false;}
 for(const item of x.checklists){if(!item||typeof item!=="object"||Array.isArray(item))return false;const c=item as Record<string,unknown>;if(typeof c.id!=="string"||c.id.length>100||typeof c.title!=="string"||c.title.length>200)return false;}
 return true;
}
function base64Utf8(value:string):string {const bytes=new TextEncoder().encode(value);let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const authorization=req.headers.get("authorization")||"";
 if(!authorization.startsWith("Bearer "))return json({error:"Требуется авторизация"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),githubToken=Deno.env.get("GITHUB_CONTENTS_TOKEN");
 if(!url||!anon||!service)return json({error:"Серверная конфигурация Supabase не настроена"},503);
 if(!githubToken)return json({error:"Публикация не настроена: отсутствует серверный GitHub secret"},503);
 const token=authorization.slice(7),authClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await authClient.auth.getUser(token);
 if(authError||!authData.user)return json({error:"Недействительная сессия"},401);
 let sessionId="";try{sessionId=sessionIdFrom(token);}catch{return json({error:"Невозможно проверить сессию"},401);}
 if(!UUID.test(sessionId))return json({error:"Недействительная сессия"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:active,error:activeError}=await admin.rpc("is_auth_session_active_for_user",{p_session_id:sessionId,p_user_id:authData.user.id});
 if(activeError||active!==true)return json({error:"Сессия истекла или отозвана"},401);
 const {data:profile,error:profileError}=await admin.from("profiles").select("role").eq("id",authData.user.id).maybeSingle();
 if(profileError||profile?.role!=="developer")return json({error:"Публикация доступна только разработчику"},403);
 let body:Record<string,unknown>;try{body=await req.json();}catch{return json({error:"Некорректный JSON"},400);}
 const headers={"Authorization":"Bearer "+githubToken,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"prilogenia-dev-config-publisher"};
 const action=body.action==="examples"?"examples":body.action==="risk"?"risk":"config";
 if(action==="risk"){
  const data=typeof body.dataBase64==="string"?body.dataBase64:"";
  if(!data||data.length>5_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return json({error:"Файл Excel отсутствует или превышает лимит 3,5 МБ"},400);
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  if(bytes.length<100||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==0x03||bytes[3]!==0x04)return json({error:"Файл не распознан как XLSX"},400);
  const path="checklists/zona_riska.xlsx",apiUrl="https://api.github.com/repos/volchonok16161-droid/prilogenia-dev/contents/"+path;
  const current=await fetch(apiUrl+"?ref=main",{headers});
  if(!current.ok)return json({error:"Не удалось прочитать текущую книгу Excel"},502);
  const currentFile=await current.json();if(typeof currentFile.sha!=="string")return json({error:"GitHub не вернул SHA книги"},502);
  const update=await fetch(apiUrl,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:"Обновление справочника зон риска и локомотивов из панели разработчика",content:data,sha:currentFile.sha,branch:"main"})});
  if(!update.ok){const details=await update.text();console.error("Risk workbook update failed",update.status,details.slice(0,400));return json({error:update.status===409||update.status===422?"Книга Excel изменилась параллельно. Обновите её и повторите публикацию.":"GitHub отклонил публикацию книги Excel"},502);}
  const result=await update.json();
  return json({ok:true,action:"risk",path,branch:"main",commit:result.commit?.sha||null,updatedAt:new Date().toISOString(),bytes:bytes.length});
 }
 if(action==="examples"){
  const key=typeof body.key==="string"?body.key:"";
  const side=body.side==="ok"||body.side==="nok"?body.side:"";
  const operation=body.operation==="remove"?"remove":"save";
  if(!key||key.length>180||!side||!/^[a-z0-9_:-]+\|[a-z0-9_:-]+\|[a-z0-9_:-]+$/i.test(key))return json({error:"Некорректный ключ фото-примера"},400);
  const indexUrl="https://api.github.com/repos/volchonok16161-droid/prilogenia-dev/contents/examples.json";
  const current=await fetch(indexUrl+"?ref=main",{headers});
  if(!current.ok)return json({error:"Не удалось прочитать индекс фото-примеров"},502);
  const currentFile=await current.json();
  let index:{version:number;updated?:string;items:Record<string,{ok?:string;nok?:string}>};
  try{const raw=atob(String(currentFile.content||"").replace(/\s+/g,""));const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));index=JSON.parse(new TextDecoder().decode(bytes));}
  catch{return json({error:"Индекс фото-примеров повреждён"},502);}
  if(!index.items||typeof index.items!=="object"||Array.isArray(index.items))return json({error:"Некорректная структура индекса"},502);
  if(operation==="remove"){
   const old=index.items[key]?.[side];if(index.items[key]){delete index.items[key][side];if(!index.items[key].ok&&!index.items[key].nok)delete index.items[key];}
   if(!old)return json({error:"Такой пример уже отсутствует"},404);
  }else{
   const data=typeof body.dataBase64==="string"?body.dataBase64:"";
   if(!data||data.length>5_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return json({error:"Фото отсутствует или превышает лимит 3,5 МБ"},400);
   const path="examples/e_"+crypto.randomUUID().replace(/-/g,"").slice(0,12)+"_"+side+"_"+Date.now().toString(36)+".jpg";
   const upload=await fetch("https://api.github.com/repos/volchonok16161-droid/prilogenia-dev/contents/"+path,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:"Обновление фото-примера: "+key,content:data,branch:"main"})});
   if(!upload.ok){console.error("Example image upload failed",upload.status,(await upload.text()).slice(0,300));return json({error:"GitHub не принял изображение"},502);}
   index.items[key]=index.items[key]||{};index.items[key][side]=path;
  }
  index.version=1;index.updated=new Date().toISOString();
  const serialized=JSON.stringify(index,null,2)+"\n";
  if(new TextEncoder().encode(serialized).length>500000)return json({error:"Индекс фото-примеров слишком большой"},413);
  const update=await fetch(indexUrl,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:operation==="remove"?"Удаление фото-примера":"Публикация фото-примера",content:base64Utf8(serialized),sha:currentFile.sha,branch:"main"})});
  if(!update.ok){console.error("Examples index update failed",update.status,(await update.text()).slice(0,300));return json({error:"Не удалось обновить индекс фото-примеров. Изображение могло загрузиться, повторите действие после обновления."},502);}
  const result=await update.json();
  return json({ok:true,action:"examples",operation,key,side,commit:result.commit?.sha||null,updatedAt:index.updated});
 }
 if(!validConfig(body?.config))return json({error:"Структура конфигурации не прошла проверку"},400);
 const serialized=JSON.stringify({...body.config,updated:new Date().toISOString()},null,2);
 if(new TextEncoder().encode(serialized).length>500000)return json({error:"Конфигурация слишком большая (лимит 500 КБ)"},413);
 const apiUrl="https://api.github.com/repos/volchonok16161-droid/prilogenia-dev/contents/oborudovanie.json";
 const current=await fetch(apiUrl+"?ref=main",{headers});
 if(!current.ok){console.error("GitHub read failed",current.status);return json({error:"Не удалось прочитать текущую конфигурацию GitHub"},502);}
 const currentFile=await current.json();if(typeof currentFile.sha!=="string")return json({error:"GitHub не вернул SHA конфигурации"},502);
 const update=await fetch(apiUrl,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:"Обновление конфигурации из панели разработчика",content:base64Utf8(serialized),sha:currentFile.sha,branch:"main"})});
 if(!update.ok){const details=await update.text();console.error("GitHub write failed",update.status,details.slice(0,500));return json({error:update.status===409||update.status===422?"Конфигурация изменилась параллельно. Обновите страницу и повторите публикацию.":"GitHub отклонил публикацию"},502);}
 const result=await update.json();
 return json({ok:true,path:"oborudovanie.json",branch:"main",commit:result.commit?.sha||null,updatedAt:new Date().toISOString()});
});
