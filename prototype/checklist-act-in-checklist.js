import { uploadChecklistAct, listChecklistActs } from "./checklist-acts.js";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function uploadActFromChecklist({file,getContext,saveCloud,getApi,onStatus=()=>{}}){
 if(!file)throw new Error("Сначала выберите скан или фото акта");
 if(typeof getContext!=="function"||typeof saveCloud!=="function"||typeof getApi!=="function")
   throw new Error("Нет подключения к облачному сохранению");
 const context=getContext();
 const percent=Number(context?.stats?.technicalPercent ?? context?.stats?.percent);
 if(!Number.isFinite(percent)||percent<100)
   throw new Error("Сначала завершите все операции и обязательные фото до 100%");
 if(!context?.workflow?.act?.preparedAt)
   throw new Error("Сначала сформируйте акт кнопкой «Акт на подпись»");
 const api=await getApi();
 if(!api)throw new Error("Авторизация недоступна");
 const identity=await api.getCurrentIdentity();
 const ownerId=identity?.user?.id;
 if(identity?.error||!UUID.test(ownerId||""))throw new Error("Необходимо войти в личный кабинет");
 onStatus("Сохраняю актуальный чек-лист в облако…");
 const saved=await saveCloud(context);
 const checklistId=saved?.row?.id;
 if(!UUID.test(checklistId||""))throw new Error("Не удалось подтвердить облачную запись осмотра");
 onStatus("Загружаю копию акта…");
 const row=await uploadChecklistAct(api,{ownerId,checklistId,file});
 return {row,checklistId};
}

export async function latestActForChecklist({api,ownerId,checklistId}){
 if(!UUID.test(checklistId||""))return null;
 const all=await listChecklistActs(api,ownerId);
 return all.get(checklistId)||null;
}
