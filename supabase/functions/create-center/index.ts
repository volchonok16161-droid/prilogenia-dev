import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async (req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return response({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL")!, anon=Deno.env.get("SUPABASE_ANON_KEY")!, service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const authorization=req.headers.get("Authorization")||"";
 if(!authorization.startsWith("Bearer ")) return response({error:"Требуется авторизация"},401);
 const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:userError}=await caller.auth.getUser();
 if(userError||!user) return response({error:"Недействительная сессия"},401);
 const root=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile}=await root.from("profiles").select("role,is_active").eq("id",user.id).maybeSingle();
 if(!profile?.is_active||!["developer","admin"].includes(profile.role)) return response({error:"Недостаточно прав"},403);
 let body:Record<string,unknown>;try{body=await req.json();}catch{return response({error:"Некорректный JSON"},400);}
 const action=String(body.action||"");
 if(action==="create-center"){
  const name=String(body.name||"").trim(),password=String(body.password||"");
  if(name.length<2||name.length>120||password.length<10||password.length>128) return response({error:"Название ГЦ должно содержать 2–120 символов, пароль — 10–128 символов"},400);
  const normalized=name.normalize("NFC").toLowerCase();
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));
  const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const email="u"+hex.slice(0,63)+"@accounts.invalid";
  const {data:center,error:ce}=await root.from("centers").insert({name,login_slug:email.split("@")[0],auth_email:email}).select("id,name").single();
  if(ce) return response({error:ce.code==="23505"?"ГЦ с таким названием уже существует":ce.message},409);
  const {data:created,error:ue}=await root.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{account_type:"center",center_id:center.id}});
  if(ue||!created.user){await root.from("centers").delete().eq("id",center.id);return response({error:ue?.message||"Не удалось создать аккаунт"},400);}
  const {data:p}=await root.from("profiles").select("role,center_id").eq("id",created.user.id).maybeSingle();
  if(p?.role!=="employee"||p.center_id!==center.id){await root.auth.admin.deleteUser(created.user.id);await root.from("centers").delete().eq("id",center.id);return response({error:"Профиль ГЦ не прошёл проверку; операция отменена"},500);}
  await root.from("audit_logs").insert({actor_id:user.id,action:"center.created",entity:"center",entity_id:center.id,details:{center_name:name}});
  return response({center,role:p.role},201);
 }
 if(action==="create-center-account"){
  const centerId=String(body.centerId||"");
  const password=String(body.password||"");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(centerId))
   return response({error:"Некорректный идентификатор ГЦ"},400);
  if(password.length<10||password.length>128)
   return response({error:"Пароль должен содержать 10–128 символов"},400);
  const {data:center,error:ce}=await root.from("centers").select("id,name,auth_email,is_active").eq("id",centerId).maybeSingle();
  if(ce||!center) return response({error:"ГЦ не найден"},404);
  if(!center.is_active) return response({error:"ГЦ отключён"},409);
  const {data:existing,error:pe}=await root.from("profiles").select("id,role").eq("center_id",center.id).in("role",["employee","assistant"]).limit(1);
  if(pe) return response({error:pe.message},500);
  if(existing&&existing.length) return response({error:"Для этого ГЦ аккаунт уже существует"},409);
  const {data:created,error:ue}=await root.auth.admin.createUser({
   email:center.auth_email,password,email_confirm:true,
   user_metadata:{account_type:"center",center_id:center.id}
  });
  if(ue||!created.user) return response({error:ue?.message||"Не удалось создать аккаунт ГЦ"},409);
  const {data:p,error:profileError}=await root.from("profiles").select("role,center_id,is_active").eq("id",created.user.id).maybeSingle();
  if(profileError||p?.role!=="employee"||p.center_id!==center.id||!p.is_active){
   await root.auth.admin.deleteUser(created.user.id);
   return response({error:"Профиль ГЦ не прошёл проверку; операция отменена"},500);
  }
  await root.from("audit_logs").insert({actor_id:user.id,action:"center.account_created",entity:"profile",entity_id:created.user.id,details:{center_id:center.id,center_name:center.name}});
  return response({center:{id:center.id,name:center.name},role:p.role},201);
 }
 if(action==="create-admin"){
  if(profile.role!=="developer") return response({error:"Создавать аккаунт ООГО может только developer"},403);
  const password=String(body.password||"");
  if(password.length<10||password.length>128) return response({error:"Пароль должен содержать 10–128 символов"},400);
  const email="oogo-baza@accounts.invalid";
  const {data:created,error}=await root.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{account_type:"oogo_admin"}});
  if(error||!created.user) return response({error:error?.message||"Не удалось создать аккаунт ООГО"},409);
  const {data:p}=await root.from("profiles").select("role").eq("id",created.user.id).maybeSingle();
  if(p?.role!=="admin"){await root.auth.admin.deleteUser(created.user.id);return response({error:"Профиль admin не прошёл проверку; операция отменена"},500);}
  await root.from("audit_logs").insert({actor_id:user.id,action:"admin.created",entity:"profile",entity_id:created.user.id,details:{role:"admin"}});
  return response({role:"admin",email},201);
 }
 return response({error:"Неизвестная операция"},400);
});