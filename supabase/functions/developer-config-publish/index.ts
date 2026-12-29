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
 if(!validConfig(body?.config))return json({error:"Структура конфигурации не прошла проверку"},400);
 const serialized=JSON.stringify({...body.config,updated:new Date().toISOString()},null,2);
 if(new TextEncoder().encode(serialized).length>500000)return json({error:"Конфигурация слишком большая (лимит 500 КБ)"},413);
 const apiUrl="https://api.github.com/repos/volchonok16161-droid/prilogenia-dev/contents/oborudovanie.json";
 const headers={"Authorization":"Bearer "+githubToken,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"prilogenia-dev-config-publisher"};
 const current=await fetch(apiUrl+"?ref=main",{headers});
 if(!current.ok){console.error("GitHub read failed",current.status);return json({error:"Не удалось прочитать текущую конфигурацию GitHub"},502);}
 const currentFile=await current.json();if(typeof currentFile.sha!=="string")return json({error:"GitHub не вернул SHA конфигурации"},502);
 const update=await fetch(apiUrl,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:"Обновление конфигурации из панели разработчика",content:base64Utf8(serialized),sha:currentFile.sha,branch:"main"})});
 if(!update.ok){const details=await update.text();console.error("GitHub write failed",update.status,details.slice(0,500));return json({error:update.status===409||update.status===422?"Конфигурация изменилась параллельно. Обновите страницу и повторите публикацию.":"GitHub отклонил публикацию"},502);}
 const result=await update.json();
 return json({ok:true,path:"oborudovanie.json",branch:"main",commit:result.commit?.sha||null,updatedAt:new Date().toISOString()});
});