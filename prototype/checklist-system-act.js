// Mandatory locomotive-wide document operation. Injected into every worker
// checklist at runtime, including all future custom templates/modes.
export const SYSTEM_ACT_BOOT = String.raw`
const __tmhActOriginalStats=computeStats;
function __tmhActRecord(){
  STATE.values=STATE.values||{};
  return STATE.values.__tmh_locomotive_act||(STATE.values.__tmh_locomotive_act={});
}
function __tmhActLocomotiveKey(){
  return [STATE.general?.type||"",STATE.general?.number||""].map(v=>String(v).trim()).join("|");
}
function __tmhActSelection(){
  const item=(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.systemAct)||{};
  return item.locomotiveKey===__tmhActLocomotiveKey()?item:{};
}
function __tmhActPrepared(technical){
  const item=(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.act)||{};
  if(!item.preparedAt||item.reissueRequired||item.locomotiveKey!==__tmhActLocomotiveKey())return false;
  const deviations=Number((technical||__tmhActOriginalStats()).badInstances)>0;
  if(typeof item.hadDeviations==="boolean")return item.hadDeviations===deviations;
  // Older drafts only recorded the selected result.
  return __tmhActStatusAllowed(__tmhActSelection().status,deviations);
}
function __tmhCanAttachAct(){
  const stats=__tmhActOriginalStats();
  return __tmhActPrepared(stats)&&__tmhActStatusAllowed(__tmhActSelection().status,stats.badInstances)&&__tmhActTechnicalReady();
}
function __tmhActTechnicalReady(){
  const stats=__tmhActOriginalStats();
  if(Number(stats.percent)!==100||Number(stats.totalInstances)<1)return false;
  // The field completion counter does not include required photographs.
  // Reuse the native missing-answer/photo locator to catch those as well.
  if(typeof findFirstUnfilled==="function"){
    try{if(findFirstUnfilled())return false;}catch(e){return false;}
  }
  return true;
}
function __tmhInvalidatePreparedAct(){
  const act=STATE.__tmhWorkflow?.act;
  if(act&&act.locomotiveKey===__tmhActLocomotiveKey()){
    act.preparedAt=null;
    act.reissueRequired=true;
  }
  __tmhActRecord().act_photo="";
}
function __tmhActRequiresReissue(){
  const act=STATE.__tmhWorkflow?.act;
  return act?.locomotiveKey===__tmhActLocomotiveKey()&&act.reissueRequired===true;
}
function __tmhActStatusAllowed(status,deviations){
  return deviations>0?["nevs","both"].includes(status):status==="none";
}
function __tmhActAssessment(technical){
  const selection=__tmhActSelection(),status=selection.status||"";
  const evidence=__tmhActRecord().act_photo;
  const hasPhoto=typeof evidence==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(evidence);
  const deviations=Number(technical.badInstances)||0;
  const valid=__tmhActPrepared(technical)&&hasPhoto&&__tmhActStatusAllowed(status,deviations);
  return {status,hasPhoto,deviations,valid,technicalPercent:technical.percent};
}
computeStats=function(){
  const s=__tmhActOriginalStats();
  const act=__tmhActAssessment(s);
  // One mandatory answer covering the entire locomotive, independent of
  // selected equipment/sections. Never double-count the attached photo.
  const totalFields=(Number(s.totalFields)||0)+1;
  const filledTotal=(Number(s.filledTotal)||0)+(act.valid?1:0);
  const percent=s.scopeNotSelected||Number(s.totalInstances)<1?0:
    (totalFields?Math.floor(100*filledTotal/totalFields):0);
  return Object.assign({},s,{totalFields,filledTotal,percent,
    technicalPercent:s.percent,systemActValid:act.valid,systemActStatus:act.status});
};
function __tmhSystemActRefresh(){
  const panel=document.getElementById("tmhSystemActPanel");
  if(!panel||typeof STATE==="undefined")return;
  const technical=__tmhActOriginalStats();
  const issued=STATE.__tmhWorkflow?.act;
  if(issued?.preparedAt&&issued.locomotiveKey===__tmhActLocomotiveKey()&&!__tmhActPrepared(technical)){
    __tmhInvalidatePreparedAct();
    try{saveState(true);}catch(e){console.warn("Не удалось сохранить состояние акта",e)}
  }
  const act=__tmhActAssessment(technical);
  const ready=__tmhActTechnicalReady();
  const permitted=__tmhActStatusAllowed(act.status,act.deviations);
  const canAttach=ready&&__tmhActPrepared()&&permitted;
  const select=panel.querySelector("#tmhSystemActStatus");
  if(select){
    const prepared=__tmhActPrepared(),hasDeviations=act.deviations>0;
    for(const option of select.options){
      if(!option.value)continue;
      const available=hasDeviations?option.value!=="none":option.value==="none";
      option.hidden=!available;
      option.disabled=!available;
    }
    // When the inspection result changes, a previously selected status and
    // its signed evidence must not remain attached to an incompatible result.
    if(act.status&&!permitted){
      const workflow=STATE.__tmhWorkflow&&STATE.__tmhWorkflow.systemAct;
      if(workflow&&workflow.locomotiveKey===__tmhActLocomotiveKey()){
        workflow.status="";
        workflow.updatedAt=new Date().toISOString();
        __tmhInvalidatePreparedAct();
        try{saveState(true);}catch(e){console.warn("Не удалось сохранить состояние акта",e)}
      }
    }
    select.disabled=!ready||(!prepared&&!__tmhActRequiresReissue());
    select.title=!ready?"Сначала завершите осмотр":select.disabled?"Сначала сформируйте акт":"";
    const effectiveStatus=permitted?act.status:"";
    if(select.value!==effectiveStatus)select.value=effectiveStatus;
  }
  const evidence=panel.querySelector("#tmhSystemActPhotoBlock");
  if(evidence)evidence.hidden=!permitted;
  const preview=panel.querySelector("#tmhSystemActPhotoPreview");
  if(preview){
    if(act.hasPhoto){preview.src=__tmhActRecord().act_photo;preview.hidden=false;}
    else{preview.hidden=true;preview.removeAttribute("src");}
  }
  const photoButton=panel.querySelector("#tmhSystemActPhotoButton");
  if(photoButton){
    photoButton.textContent=act.hasPhoto?"📷 Приложен акт":"📎 Приложить акт";
    // Pulse starts only after the inspection act has been formed and stops when attached.
    photoButton.classList.toggle("tmh-act-photo-required",canAttach&&!act.hasPhoto);
    photoButton.classList.toggle("tmh-act-photo-saved",act.hasPhoto);
    photoButton.setAttribute("aria-label",act.hasPhoto?"Фото акта прикреплено. Заменить фото":"Приложить обязательное фото акта осмотра");
    photoButton.disabled=!canAttach;
    photoButton.title=canAttach?"Фото акта осмотра":"Сначала завершите осмотр и сформируйте акт";
  }
  const copyButton=document.getElementById("tmhActCopyUploadBtn");
  if(copyButton&&!copyButton.dataset.uploading)copyButton.disabled=!canAttach;
  const status=panel.querySelector("#tmhSystemActHint");
  if(status){
    status.textContent=__tmhActRequiresReissue()?"Статус изменился. Сформируйте акт заново, затем приложите новое фото.":ready&&!__tmhActPrepared()?"Сформируйте акт осмотра для этого электровоза.":canAttach&&!act.hasPhoto?"Приложите фото сформированного акта.":"";
    status.classList.toggle("tmh-act-error",!act.valid);
  }
  const exportButton=document.getElementById("btnExport");
  if(exportButton&&!act.valid){
    exportButton.disabled=true;
    exportButton.title="Заполните обязательную операцию «Акт осмотра»";
  }
}
function __tmhSystemActSave(){
  try{saveState(true);}catch(e){console.warn("Не удалось сохранить статус акта",e)}
  if(typeof updateStats==="function")updateStats();
  __tmhSystemActRefresh();
}
function __tmhSystemActMount(){
  const panel=document.getElementById("tmhSystemActPanel");
  if(!panel||panel.dataset.initialized==="yes")return;
  panel.dataset.initialized="yes";
  // Guard every checklist mode, including those without the legacy act-ready indicator.
  document.addEventListener("click",function(event){
    const target=event.target&&event.target.closest&&event.target.closest("#actPrintBtnV5");
    if(!target)return;
    if(!__tmhActTechnicalReady()){
      event.preventDefault();event.stopImmediatePropagation();
      if(typeof showToast==="function")showToast("Завершите все операции и обязательные фото");
      else alert("Завершите все операции и обязательные фото");
    }
  },true);
  const select=panel.querySelector("#tmhSystemActStatus");
  const file=panel.querySelector("#tmhSystemActFile");
  select.addEventListener("change",function(){
    const hasDeviations=Number(__tmhActOriginalStats().badInstances)>0;
    if(!__tmhActTechnicalReady()||(!__tmhActPrepared()&&!__tmhActRequiresReissue())||
       !__tmhActStatusAllowed(this.value,hasDeviations)){
      __tmhSystemActRefresh();
      return;
    }
    STATE.__tmhWorkflow=STATE.__tmhWorkflow||{};
    const previous=STATE.__tmhWorkflow.systemAct||{};
    const key=__tmhActLocomotiveKey();
    // A changed result/signature status requires a current photo of that act.
    if(previous.locomotiveKey===key&&previous.status&&previous.status!==this.value){
      __tmhInvalidatePreparedAct();
    }else if(previous.locomotiveKey!==key||previous.status!==this.value){
      __tmhActRecord().act_photo="";
    }
    STATE.__tmhWorkflow.systemAct={status:this.value,locomotiveKey:key,updatedAt:new Date().toISOString()};
    __tmhSystemActSave();
  });
  const button=panel.querySelector("#tmhSystemActPhotoButton");
  button.addEventListener("click",()=>{
    if(!__tmhCanAttachAct()){
      if(typeof showToast==="function")showToast("Завершите осмотр и сформируйте акт");
      return;
    }
    file.click();
  });
  file.addEventListener("change",async function(){
    const selected=file.files&&file.files[0];file.value="";
    if(!selected)return;
    const hint=panel.querySelector("#tmhSystemActHint");
    if(!__tmhCanAttachAct()){
      hint.textContent="Сначала завершите осмотр и сформируйте акт";
      return;
    }
    if(!/^image\/(?:jpeg|png|webp)$/.test(selected.type)||selected.size>20*1024*1024){
      hint.textContent="Выберите JPG, PNG или WebP до 20 МБ";return;
    }
    const preparation=STATE.__tmhWorkflow.act;
    const selection=__tmhActSelection();
    try{
      const data=await new Promise((resolve,reject)=>{
        const img=new Image(),reader=new FileReader();
        reader.onerror=()=>reject(new Error("Не удалось прочитать фотографию"));
        reader.onload=()=>{img.onload=()=>{
          try{
            const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
            const canvas=document.createElement("canvas");
            canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
            canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
            resolve(canvas.toDataURL("image/jpeg",.76));
          }catch(e){reject(e)}
        };img.onerror=()=>reject(new Error("Фотография повреждена"));img.src=reader.result};
        reader.readAsDataURL(selected);
      });
      if(data.length>3*1024*1024)throw new Error("Слишком большой файл после сжатия");
      const deviations=Number(__tmhActOriginalStats().badInstances)>0;
      const status=__tmhActSelection().status;
      if(!__tmhActStatusAllowed(status,deviations))
        throw new Error("Выберите состояние акта осмотра"); 
      if(!__tmhActPrepared()||!__tmhActTechnicalReady())throw new Error("Сначала завершите осмотр и сформируйте акт");
      if(preparation!==STATE.__tmhWorkflow.act||selection!==__tmhActSelection())
        throw new Error("Акт изменился. Выберите новое фото.");
      __tmhActRecord().act_photo=data;
      __tmhSystemActSave();
    }catch(error){hint.textContent=String(error.message||error)}
  });
  const originalUpdate=updateStats;
  updateStats=function(){originalUpdate();__tmhSystemActRefresh()};
  // The actual state may arrive later from offline restoration.
  __tmhSystemActRefresh();
  window.addEventListener("tmh:checklist-restored",__tmhSystemActRefresh);
  setTimeout(__tmhSystemActRefresh,1000);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",__tmhSystemActMount,{once:true});
else __tmhSystemActMount();
`;

export const SYSTEM_ACT_HTML = `
<section class="tmh-system-act" id="tmhSystemActPanel" aria-label="Обязательная операция: акт осмотра">
  <div class="tmh-system-act-heading">
    <strong>📄 Акт осмотра</strong>
  </div>
  <label for="tmhSystemActStatus">Состояние акта</label>
  <select id="tmhSystemActStatus" aria-required="true" disabled title="Сначала сформируйте акт">
    <option value="">Выберите состояние</option>
    <option value="none">Без несоответствий</option>
    <option value="nevs">Акт подписан представителем НЭВЗ</option>
    <option value="both">Акт подписан обеими сторонами</option>
  </select>
  <div id="tmhSystemActPhotoBlock" hidden>
    <div class="tmh-system-act-photo-row"><button class="btn" type="button" id="tmhSystemActPhotoButton">📎 Приложить акт</button></div>
    <input id="tmhSystemActFile" type="file" accept="image/jpeg,image/png,image/webp" hidden>
    <img id="tmhSystemActPhotoPreview" alt="Фотография приложенного акта" hidden>
  </div>
  <p id="tmhSystemActHint" role="status"></p>
</section>`;

export const SYSTEM_ACT_CSS = `
#tmhSystemActPanel{border:1px solid #aac7df;border-left:4px solid #0a5eb0;border-radius:14px;background:var(--card,#fff);padding:12px;margin:10px auto;max-width:1040px;color:var(--ink,#1d354a)}
.tmh-system-act-heading{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:9px}
.tmh-system-act-heading strong{font-size:17px}

#tmhSystemActPanel label{display:block;font-size:13px;font-weight:650;margin-bottom:6px}
#tmhSystemActStatus{display:block;width:100%;border:1px solid #b9d1e4;border-radius:9px;padding:12px;font:inherit;background:var(--card,#fff);color:var(--ink,#1d354a)}
#tmhSystemActStatus:disabled{opacity:.55;cursor:not-allowed;background:#eef2f6}#tmhSystemActPhotoBlock{margin-top:9px;padding:8px;border:1px solid #d5e5f1;border-radius:9px;background:var(--panel,#f7fbfe)}.tmh-system-act-photo-row{display:flex;align-items:center;gap:8px}#tmhSystemActPhotoButton{min-height:42px;font-weight:650;border-width:2px!important}#tmhSystemActPhotoButton.tmh-act-photo-required{border-color:#d94b43!important;background:#fff0ee!important;color:#a82925!important;box-shadow:0 0 0 2px rgba(217,75,67,.12);animation:tmh-act-attach-pulse 1.35s ease-in-out infinite}@keyframes tmh-act-attach-pulse{0%,100%{background:#fff0ee;box-shadow:0 0 0 1px rgba(217,75,67,.15)}50%{background:#ffd4d0;box-shadow:0 0 0 5px rgba(217,75,67,.23)}}@media(prefers-reduced-motion:reduce){#tmhSystemActPhotoButton.tmh-act-photo-required{animation:none}}#tmhSystemActPhotoButton.tmh-act-photo-saved{border-color:#258c5e!important;background:#e7f7ef!important;color:#17683f!important}
#tmhSystemActPhotoBlock[hidden],#tmhSystemActPhotoPreview[hidden]{display:none}
#tmhSystemActPhotoPreview{display:block;max-height:230px;max-width:100%;object-fit:contain;margin:10px 0;border-radius:8px}
#tmhSystemActHint{font-size:12px;color:#186844;margin:7px 0 0}
#tmhSystemActHint.tmh-act-error{color:#a3481c}

@media(max-width:600px){#tmhSystemActPanel{margin:12px 8px;padding:13px}}
`;

// Install before the Excel export function so a shared state/percent calculation
// runs in all legacy modes and all future constructor-published custom modes.
export function installSystemAct(source){
  if(typeof source!=="string")throw new Error("Нет шаблона чек-листа");
  if(source.includes('id="tmhSystemActPanel"'))return source;
  const exportMarker="async function exportWithPhotos()";
  if(source.split(exportMarker).length!==2)throw new Error("Нет точки подключения обязательной операции акта");
  const exportStart=/async function exportWithPhotos\(\)\s*\{/;
  if(!exportStart.test(source))throw new Error("Не найдено начало выгрузки Excel");
  source=source.replace(exportStart,opening=>SYSTEM_ACT_BOOT+"\n"+opening+`
    if(!computeStats().systemActValid){
      showToast("Для выгрузки сформируйте акт осмотра, выберите статус и приложите фото");
      return;
    }
  `);
  if(!source.includes('<div class="footbar">'))throw new Error("Нет области для обязательного акта");
  source=source.replace('<div class="footbar">',SYSTEM_ACT_HTML+'\n<div class="footbar">');
  source=source.replace('</head>','<style id="tmhSystemActStyles">'+SYSTEM_ACT_CSS+'</style></head>');
  // Export the act as an equipment-like row in the standard data/photo sheets.
  const bookMarker="const __tmhPhotoCount=await __tmhCreatePhotoArchive(";
  const archiveIndex=source.indexOf(bookMarker);
  if(archiveIndex<0)throw new Error("Нет экспорта фотографий");
  const end=source.indexOf(";",archiveIndex);
  if(end<0)throw new Error("Не удалось найти окончание обработки фотографий");
  const bookArg=source.slice(archiveIndex+bookMarker.length,source.indexOf(",",archiveIndex));
  const command="await __tmhAppendActExcelSheet("+bookArg+",STATE);";
  source=source.slice(0,end+1)+command+source.slice(end+1);
  const helper=String.raw`
async function __tmhAppendActExcelSheet(book,state){
  const info=state.__tmhWorkflow?.systemAct||{};
  const variants={none:"Без несоответствий",
    nevs:"Акт подписан представителем НЭВЗ",both:"Акт подписан обеими сторонами"};
  const status=variants[info.status]||"Не выбрано";
  const photo=state.values?.__tmh_locomotive_act?.act_photo||"";
  const hasPhoto=typeof photo==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(photo);
  // One locomotive-wide row, aligned with the standard equipment's 13
  // metadata columns and 30 operation/result columns.
  const common=[
    state.general?.date||"",state.general?.place||"",state.general?.depot||"",
    state.general?.type||"",state.general?.number||"",state.general?.mileage||"",
    "","Акт осмотра","Документ по локомотиву","","","",""
  ];
  const data=book.getWorksheet("Данные"),photos=book.getWorksheet("Фотографии");
  if(!data||!photos)throw new Error("Не найдены основные листы экспорта");
  const values=common.slice(),evidence=common.slice();
  // Exactly one control operation in the same first operation/result slot as equipment.
  for(let i=0;i<30;i++){
    const name=i===0?"Акт осмотра":"";
    values.push(name,i===0?status:"");
    evidence.push(name,"");
  }
  data.addRow(values);
  const photoRow=photos.addRow(evidence);
  if(hasPhoto){
    const extension=photo.startsWith("data:image/png")?"png":"jpeg";
    const imageId=book.addImage({base64:photo.slice(photo.indexOf(",")+1),extension});
    // First operation's photo cell (zero-based column 14).
    photos.addImage(imageId,{tl:{col:14,row:photoRow.number-1},ext:{width:120,height:120}});
    photoRow.height=100;
  }

}
`;
  const start=source.indexOf(exportMarker);
  source=source.slice(0,start)+helper+"\n"+source.slice(start);
  return source;
}
