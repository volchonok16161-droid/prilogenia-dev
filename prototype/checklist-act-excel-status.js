import { latestActForChecklist } from "./checklist-act-in-checklist.js";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// A signed-file claim must come from the owner-scoped backend registry.
// Do not use the local workflow marker or a filename as proof of signatures.
export async function inspectActForExcel({getContext,getApi,storage}={}){
 const unavailable={status:"Проверка недоступна",uploadedAt:"",fileName:"",checklistId:""};
 if(typeof getContext!=="function"||typeof getApi!=="function"||!storage)return unavailable;
 try{
  const context=getContext(),state=context?.state;
  const evidence=state?.values?.__tmh_locomotive_act?.act_photo;
  const localAct=typeof evidence==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(evidence);
  if(globalThis.navigator?.onLine===false)return{...unavailable,status:localAct?'Фото акта сохранено на устройстве (отправка не проверена)':'Нет локального фото акта'};
  const localId=state?.__cloudChecklistId,storageKey=context?.storageKey;
  if(!UUID.test(localId||"")||typeof storageKey!=="string")return{...unavailable,status:"Нет облачной копии"};
  const api=await getApi(),identity=await api?.getCurrentIdentity();
  const ownerId=identity?.user?.id;
  if(identity?.error||!UUID.test(ownerId||"")||!storageKey.endsWith("::user:"+ownerId))return unavailable;
  const raw=storage.getItem(storageKey+"::cloud-ref::"+localId);
  if(!raw)return{...unavailable,status:"Нет облачной копии"};
  let reference;try{reference=JSON.parse(raw)}catch{return unavailable}
  const checklistId=reference?.id;
  if(!UUID.test(checklistId||""))return unavailable;
  const row=await latestActForChecklist({api,ownerId,checklistId});
  if(!row)return{status:"Не загружен",uploadedAt:"",fileName:"",checklistId};
  return{
   status:"Файл загружен (подпись не проверена)",
   uploadedAt:typeof row.uploaded_at==="string"?row.uploaded_at:"",
   fileName:typeof row.file_name==="string"?row.file_name.slice(0,240):"",
   checklistId
  };
 }catch{return unavailable}
}
