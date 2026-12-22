// Test fleet mileage: employee input stays manual; only fully completed inspections raise the floor.
const KEY="tmh_test_fleet_mileage_reset_20261211:";
const SERIES=new Set(["2ЭС5К","3ЭС5К","4ЭС5К"]);
const TRANS={A:"А",B:"В",C:"С",E:"Е",H:"Н",K:"К",M:"М",O:"О",P:"Р",T:"Т",X:"Х",Y:"У",Ё:"Е"};
export function mileageKey(series,number){
 const s=String(series??"").replace(/\s+/g,"").toUpperCase().replace(/[ABCEHKMOPTXYЁ]/g,c=>TRANS[c]);
 const n=String(number??"").replace(/\s+/g,"");
 return SERIES.has(s)&&/^\d{1,6}$/.test(n)&&Number(n)>0?s+"|"+Number(n):null;
}
export function parseMileage(value){
 if(value==null||!(/^\d{1,9}$/).test(String(value).trim()))return null;
 const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null;
}
export function stampMileageSnapshot(snapshot,stats){
 if(!snapshot||typeof snapshot!=="object")return snapshot;
 const g=snapshot.general||{},key=mileageKey(g.type,g.number),km=parseMileage(g.mileage);
 const total=Number(stats?.totalFields),filled=Number(stats?.filledTotal);
 const photo=snapshot.values?.__tmh_locomotive_act?.act_photo;
 const act=snapshot.__tmhWorkflow?.act,selection=snapshot.__tmhWorkflow?.systemAct;
 const complete=!!key&&km!==null&&Number(stats?.percent)===100&&stats?.systemActValid===true&&
   Number.isSafeInteger(total)&&total>0&&filled===total&&!!act?.preparedAt&&!act.reissueRequired&&
   ["none","nevs","both"].includes(selection?.status)&&typeof photo==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(photo);
 snapshot.__tmhMileageV1={version:1,source:'tmh-test-mileage-v1',key,km,complete,percent:Number(stats?.percent)||0,totalFields:total||0,filledTotal:filled||0,systemActValid:stats?.systemActValid===true};
 return snapshot;
}
export function createFleetMileage({storage,getClient,onChange=()=>{},isOnline=()=>globalThis.navigator?.onLine!==false,clock=()=>Date.now()}){
 const memory=new Map(),flights=new Map();
 function read(uid){
   if(!uid)return{cloud:{},pending:{},refreshedAt:0};
   if(memory.has(uid))return memory.get(uid);
   let data;try{data=JSON.parse(storage?.getItem(KEY+uid)||"null");}catch{}
   const value={cloud:data?.cloud||{},pending:data?.pending||{},refreshedAt:Number(data?.refreshedAt)||0};
   memory.set(uid,value);return value;
 }
 function write(uid,state){
   memory.set(uid,state);
   try{storage?.setItem(KEY+uid,JSON.stringify(state));}catch(error){console.warn("Mileage cache persistence failed",error);}
 }
 function minimum(uid,series,number,baseline=null){
   const key=mileageKey(series,number),initial=parseMileage(baseline),state=read(uid);
   const values=[initial,key?parseMileage(state.cloud[key]):null];
   if(key)for(const p of Object.values(state.pending))if(p.key===key)values.push(parseMileage(p.km));
   const valid=values.filter(x=>x!==null);return valid.length?Math.max(...valid):null;
 }
 function list(uid){
   const state=read(uid),keys=new Set(Object.keys(state.cloud));
   for(const p of Object.values(state.pending))if(p.key)keys.add(p.key);
   return [...keys].map(key=>{const [series,number]=key.split("|");return{series,number,minimum:minimum(uid,series,number)};}).filter(r=>r.minimum!==null);
 }
 function confirmedSnapshot(uid){
   const state=read(uid);
   const rows=Object.entries(state.cloud).map(([key,value])=>{
     const [series,number]=key.split("|");
     return {series,number,minimum:parseMileage(value)};
   }).filter(r=>r.minimum!==null&&mileageKey(r.series,r.number));
   return {rows,refreshedAt:state.refreshedAt,pendingCount:Object.keys(state.pending).length};
 }
 function remember(uid,snapshot,result){
   if(!uid||!result?.saved||!result?.instanceId)return;
   const state=read(uid),g=snapshot?.general||{},key=mileageKey(g.type,g.number),km=parseMileage(g.mileage);
   const pending={...state.pending};
   if(snapshot?.__tmhMileageV1?.complete===true&&key&&km!==null){
     pending[result.instanceId]={key,km,cloudId:result.cloudId||null,opId:result.opId||null};
   }else delete pending[result.instanceId];
   const changed=JSON.stringify(state.pending)!==JSON.stringify(pending);
   write(uid,{...state,pending});if(changed)onChange(uid);
 }
 async function refresh(uid,{force=false,getDelivery}={}){
   if(!uid||!isOnline())return false;
   if(flights.has(uid))return flights.get(uid);
   if(!force&&clock()-read(uid).refreshedAt<30000)return true;
   const task=(async()=>{
     const client=await getClient(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);
     try{
       const cloud={};let offset=0;
       for(;;){
         let q=client.from("tmh_test_mileage_floor").select("series,locomotive_number,minimum_km").order("series").order("locomotive_number").range(offset,offset+499);
         if(typeof q.abortSignal==="function")q=q.abortSignal(controller.signal);
         const result=await q;if(result.error)throw result.error;
         for(const row of result.data||[]){
           const key=mileageKey(row.series,row.locomotive_number),km=parseMileage(row.minimum_km);
           if(key&&km!==null)cloud[key]=km;
         }
         if((result.data||[]).length<500)break;offset+=500;
       }
       const current=read(uid),pending={...current.pending};
       if(typeof getDelivery==="function"){
         for(const [id,p] of Object.entries(pending)){
           if(p.cloudId&&p.opId){try{
             if(await getDelivery(uid,p.cloudId,p.opId)==="synced")delete pending[id];
           }catch{}}
         }
       }
       // Only replace the cache after a successful complete read. Developer corrections can reduce the server floor.
       const latest=read(uid);
       for(const [id,p] of Object.entries(latest.pending))if(current.pending[id]!==p)pending[id]=p;
       for(const id of Object.keys(current.pending))if(!Object.hasOwn(latest.pending,id))delete pending[id];
       const changed=JSON.stringify(latest.cloud)!==JSON.stringify(cloud)||JSON.stringify(latest.pending)!==JSON.stringify(pending);
       write(uid,{cloud,pending,refreshedAt:clock()});if(changed)onChange(uid);
       return true;
     }finally{clearTimeout(timer);}
   })().catch(error=>{console.warn("Mileage refresh deferred",error);return false;}).finally(()=>flights.delete(uid));
   flights.set(uid,task);return task;
 }
 async function correct(uid,series,number,value,reason){
   const key=mileageKey(series,number),km=parseMileage(value);
   if(!uid||!key||km===null||String(reason||"").trim().length<5)throw Error("Укажите корректный пробег и причину изменения (не менее 5 символов)");
   if(!isOnline())throw Error("Для корректировки требуется интернет");
   const [s,n]=key.split("|"),client=await getClient();
   const r=await client.rpc("tmh_test_correct_mileage",{p_series:s,p_number:n,p_km:km,p_reason:String(reason).trim()});
   if(r.error)throw Error(r.error.message||"Не удалось изменить пробег");
   // A correction is acknowledged by the server, not an ordinary local edit.
   const state=read(uid),pending={...state.pending};
   write(uid,{...state,cloud:{...state.cloud,[key]:km},pending,refreshedAt:0});onChange(uid);
   return km;
 }
 return Object.freeze({minimum,list,confirmedSnapshot,remember,refresh,correct});
}
