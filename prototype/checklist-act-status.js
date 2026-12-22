// Display status of the existing act stored in the user's checklist.
export function getActLifecycle({preparedAt,uploadedAct,declaredSigned=false}={}){
 if(uploadedAct?.id&&uploadedAct?.uploaded_at)return{
  status:declaredSigned?"Копия с отметкой о подписи загружена":"Файл акта загружен",
  detail:declaredSigned?"Подпись заявлена сотрудником, но не проверена.":"Наличие подписи не проверено.",
  stage:"uploaded"
 };
 if(preparedAt)return{status:"Акт подготовлен",detail:"Ожидается оформление и загрузка подписанной копии.",stage:"prepared"};
 return{status:"Акт не оформлен",detail:"Сформируйте акт на подпись в самом чек-листе.",stage:"not_prepared"};
}
