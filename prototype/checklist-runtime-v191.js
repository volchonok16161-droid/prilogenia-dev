import "./supabase-auth.js";
import { attachDeveloperTools } from "./developer-tools-runtime.js";
import "./checklist-risk-core.js";
import { STANDALONE_PATCHES } from "./standalone-patches.js";
import { ACT_READY_STYLE, ACT_READY_UPDATE, ACT_READY_MOUNT } from "./checklist-act-ready.js";
import { installSystemAct } from "./checklist-system-act.js";
import { installTechnicalReport } from "./checklist-technical-report.js";
import { createChecklistCloudBackup } from "./supabase-cloud-backup.js";
import { createChecklistPhotoSync } from "./supabase-cloud-photos.js";
import { PHOTO_ARCHIVE_RUNTIME } from "./checklist-photo-archive.js";
import { mountChecklistConnectionStatus, CONNECTION_STYLES } from "./checklist-connection-status.js";
import { RISK_SELECTION_RUNTIME } from "./checklist-risk-navigation.js";
import { stampMileageSnapshot } from "./checklist-fleet-mileage.js";

function __tmhFindDocumentHeadClose(source) {
  if (typeof source !== "string") return -1;
  const bodyStart = source.indexOf("<body");
  if (bodyStart < 0) return source.indexOf("</head>");
  return source.lastIndexOf("</head>", bodyStart);
}

function __tmhFindDocumentBodyClose(source) {
  if (typeof source !== "string") return -1;
  const lastScriptClose = source.lastIndexOf("</script>");
  return source.indexOf("</body>", lastScriptClose >= 0 ? lastScriptClose + "</script>".length : 0);
}

const NB514_OLD_JS = "instances(){const out=[];for(const section of sections){for(const blk of['M1','M2','M3','M4'])out.push({section,block:blk});}return out;}}";
const NB514_NEW_JS = "instances(){const out=[];sections.forEach(section=>{const secNum=parseInt(String(section).replace(/[^\\d]/g,''),10)||1;for(let m=1;m<=4;m++){out.push({section,block:'M'+((secNum-1)*4+m)});}});return out;}}";

function __tmhAttachCloudBackup(source, mode){
if(typeof source!=='string'||!source||source.indexOf('id="tmhCloudBackupBtn"')!==-1)return source;
var footbar='<div class="footbar">';
if(source.indexOf(footbar)===-1)return source;
source=source.replace(footbar,footbar+'\n<button class="btn" id="tmhCloudBackupBtn" type="button">☁️ Сохранить в облако</button>\n<button class="btn" id="tmhCloudRestoreBtn" type="button">☁️ Восстановить из облака</button>\n<button class="btn" id="tmhActCopyUploadBtn" type="button" title="После формирования акта приложите подписанную копию">📎 Приложить подписанный акт</button>\n<input id="tmhActCopyFile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden>');
var bridge=`<script>
(function(){
  try {
    window.__TMH_MARK_ACT_PREPARED__=function(metadata){
      if(window.__TMH_DEVELOPER_PREVIEW__)return;
      if(typeof __tmhActTechnicalReady!=='function'||!__tmhActTechnicalReady())return;
      STATE.__tmhWorkflow=STATE.__tmhWorkflow||{};
      STATE.__tmhWorkflow.act=Object.assign({},STATE.__tmhWorkflow.act||{},{
        preparedAt:new Date().toISOString(),
        reissueRequired:false,
        hadDeviations:Number(__tmhActOriginalStats().badInstances)>0,
        locomotiveKey:__tmhActLocomotiveKey(),
        number:String(metadata&&metadata.number||'').slice(0,100)
      });
      saveState(true);
      if(typeof __tmhSystemActRefresh==='function')__tmhSystemActRefresh();
    };
    let lastSave=null;
    const inspectionKey=g=>JSON.stringify([g?.type,g?.number,g?.date]);
    window.__TMH_NOTE_FORM_SAVE=function(form,snapshot,result){
      if(form!==STATE||!result?.saved||inspectionKey(snapshot.general)!==inspectionKey(STATE.general))return;
      lastSave={form,key:inspectionKey(snapshot.general),result};
      window.dispatchEvent(new Event('tmh-form-saved'));
    };
    window.__TMH_OPEN_INSPECTION=function(){
      if(!window.__TMH_STORAGE_UID||window.__TMH_STORAGE_LOCKED||!STATE?.general)return null;
      const g=STATE.general;
      const receipt=lastSave?.form===STATE&&lastSave.key===inspectionKey(g)&&
        lastSave.result.userId===window.__TMH_STORAGE_UID?lastSave.result:null;
      return {title:[g.type,g.number?'№ '+g.number:''].filter(Boolean).join(' '),
        percent:computeStats().percent,receipt,
        saving:typeof __tmhOfflinePendingWrites!=='undefined'&&__tmhOfflinePendingWrites>0,
        failed:typeof __tmhOfflineSaveError!=='undefined'&&!!__tmhOfflineSaveError};
    };
    window.__TMH_GET_CLOUD_BACKUP_CONTEXT=function(){
      if(typeof __tmhStampMileageSnapshot==='function')__tmhStampMileageSnapshot(STATE);
      return {
        state:STATE,stats:(typeof computeStats==='function'?computeStats():null),workflow:(function(){
          var selected=Array.isArray(STATE.selected)?STATE.selected:[];
          var available=(typeof EQUIPMENT!=='undefined'&&Array.isArray(EQUIPMENT))?EQUIPMENT:[];
          // Empty selection means all equipment in the native checklist renderer.
          var effectiveSelection=selected.length?selected:available.map(function(eq){return eq.id;});
          var selectedSections=Array.isArray(STATE.selectedSections)?STATE.selectedSections:[];
          var allSections=(typeof getSections==='function'&&STATE.general&&STATE.general.type)?getSections(STATE.general.type):[];
          return {
            selection:{selectedEquipment:effectiveSelection.length,availableEquipment:available.length,
              selectedOperations:available.filter(function(eq){return effectiveSelection.indexOf(eq.id)!==-1;}).reduce(function(sum,eq){return sum+(Array.isArray(eq.fields)?eq.fields.length:0);},0),
              availableOperations:available.reduce(function(sum,eq){return sum+(Array.isArray(eq.fields)?eq.fields.length:0);},0),
              selectedSections:selectedSections.length,availableSections:allSections.length},
            // Notice workflow paused for the 15-center pilot.
            notifications:null,
            documentItems:[],
            excel:(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.excel)||null,
            act:(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.act)||null,
            timing:(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.timing)||null
          };
        })(),persistState:function(){return saveState(true);},definitions:(typeof EQUIPMENT!=='undefined'?EQUIPMENT:[]).map(function(eq){return {id:eq.id,fields:typeof eq.getFields==='function'?eq.getFields({}):(eq.fields||[]),instances:typeof eq.instances==='function'?eq.instances().filter(function(inst){return (STATE.selectedSections||[]).indexOf(inst.section)>=0;}).map(function(inst){return {id:[eq.id,inst.section].join('|'),fields:typeof eq.getFields==='function'?eq.getFields(inst):(eq.fields||[])};}):[]};}),checklistType:(typeof CUSTOM_CHECKLIST!=='undefined'&&CUSTOM_CHECKLIST?CUSTOM_CHECKLIST.title:({complex:'Комплексный чек-лист',housings:'КМБ',tt:'ТТ',bi:'БИ',hydro:'Гидродемпферы'}[${JSON.stringify(mode||((typeof MODE==='undefined')?'unknown':MODE))}]||${JSON.stringify(mode||((typeof MODE==='undefined')?'unknown':MODE))})),mode:${JSON.stringify(mode||((typeof MODE==='undefined')?'unknown':MODE))},storageKey:LS_KEY,
        applyState:async function(incoming,metadata){
          if(!metadata||typeof metadata.id!=='string'||!Number.isSafeInteger(metadata.revision)||metadata.revision<1)throw new Error('Некорректная версия облачной записи');
          await __psEnsureCloudReady();
          var current=STATE||{},previousState=structuredClone(current),previousLocal=localStorage.getItem(LS_KEY);
          var previousCloudRefKey=previousState.__cloudChecklistId?LS_KEY+'::cloud-ref::'+previousState.__cloudChecklistId:null;
          var attemptedCloudRefKey=null;
          var previousCloudRef=previousCloudRefKey?localStorage.getItem(previousCloudRefKey):null;
          var next=structuredClone(incoming);
          var oldValues=current.values||{},newValues=next.values||(next.values={});
          Object.keys(oldValues).forEach(function(iid){
            var oldItem=oldValues[iid]||{},newItem=newValues[iid]||(newValues[iid]={});
            Object.keys(oldItem).forEach(function(key){if(/_photo$/i.test(key)&&oldItem[key]&&!newItem[key])newItem[key]=oldItem[key];});
          });
          try{
            next.__cloudChecklistId=crypto.randomUUID();
            attemptedCloudRefKey=LS_KEY+'::cloud-ref::'+next.__cloudChecklistId;
            STATE=next;
            var saved=saveState(true);
            if(saved===false)throw new Error('Не удалось сохранить восстановленное состояние локально');
            if(typeof __PS!=='undefined'&&__PS.chain){
              var photoSaveResult=await __PS.chain;
              if(photoSaveResult===false)throw new Error('Не удалось сохранить восстановленные фотографии в IndexedDB');
            }
            await __psEnsureCloudReady();
            if(typeof __tmhOfflineSaveChain!=='undefined'&&__tmhOfflineSaveChain)await __tmhOfflineSaveChain;
            if(typeof __tmhOfflineSaveError!=='undefined'&&__tmhOfflineSaveError)throw new Error('Не удалось сохранить восстановленное состояние в зашифрованном офлайн-хранилище');
            localStorage.setItem(LS_KEY+'::cloud-ref::'+STATE.__cloudChecklistId,JSON.stringify({id:metadata.id,revision:metadata.revision}));
            if(typeof buildEquipment==='function')buildEquipment(STATE.general&&STATE.general.type||'');
            if(typeof renderGeneral==='function')renderGeneral();if(typeof renderPicker==='function')renderPicker();if(typeof renderEquip==='function')renderEquip();if(typeof updateStats==='function')updateStats();
            return true;
          }catch(restoreError){
            STATE=previousState;
            try{
              if(previousLocal===null)localStorage.removeItem(LS_KEY);else localStorage.setItem(LS_KEY,previousLocal);
              if(attemptedCloudRefKey&&attemptedCloudRefKey!==previousCloudRefKey)localStorage.removeItem(attemptedCloudRefKey);
              if(previousCloudRefKey)localStorage.removeItem(previousCloudRefKey);
              if(previousCloudRefKey&&previousCloudRef!==null)localStorage.setItem(previousCloudRefKey,previousCloudRef);
              var rollbackSaved=saveState(true);
              if(rollbackSaved===false)throw new Error('Не удалось восстановить локальное состояние');
              if(typeof __PS!=='undefined'&&__PS.chain&&await __PS.chain===false)throw new Error('Не удалось восстановить фотографии IndexedDB');
              if(typeof __tmhOfflineSaveChain!=='undefined'&&__tmhOfflineSaveChain){
                await __tmhOfflineSaveChain;
                if(__tmhOfflineSaveError)throw __tmhOfflineSaveError;
              }
              if(typeof buildEquipment==='function')buildEquipment(STATE.general&&STATE.general.type||'');
              if(typeof renderGeneral==='function')renderGeneral();if(typeof renderPicker==='function')renderPicker();if(typeof renderEquip==='function')renderEquip();if(typeof updateStats==='function')updateStats();
            }catch(rollbackError){
              throw new Error('Восстановление не завершено, автоматический откат тоже не удался: '+String(rollbackError&&rollbackError.message||rollbackError),{cause:restoreError});
            }
            throw restoreError;
          }
        }
      };
    };
  } catch(e) { window.__TMH_CLOUD_BACKUP_CONTEXT_ERROR=String(e&&e.message||e); }
})();
<\/script>
<script type="module">
import { createChecklistCloudBackup } from './prototype/supabase-cloud-backup.js';
import { createChecklistCloudRestore } from './prototype/supabase-cloud-restore.js';
import { createChecklistPhotoSync } from './prototype/supabase-cloud-photos.js';
import { uploadActFromChecklist } from './prototype/checklist-act-in-checklist.js';
import { inspectActForExcel } from './prototype/checklist-act-excel-status.js';
window.__TMH_INSPECT_ACT_FOR_EXCEL__=()=>inspectActForExcel({getContext:window.__TMH_GET_CLOUD_BACKUP_CONTEXT,getApi:async()=>window.TMHAuthReady?await window.TMHAuthReady:window.TMHAuth,storage:window.localStorage});
const restoreButton=document.getElementById('tmhCloudRestoreBtn');
const __autoOpenChecklistId=(function(){try{return new URLSearchParams(window.location.search).get('openChecklist');}catch(e){return null;}})();
if(restoreButton){
  restoreButton.addEventListener('click',function(){window.__TMH_CLOUD_RESTORE_ERROR=null;window.__TMH_CLOUD_RESTORE_OPERATION=(async function(){
    if(restoreButton.disabled)return;
    const requestedChecklistId=__autoOpenChecklistId;
    if(!requestedChecklistId&&!window.confirm('Открыть список облачных копий для режима '+${JSON.stringify(mode)}+'?'))return;
    restoreButton.disabled=true;const oldText=restoreButton.textContent;restoreButton.textContent='⏳ Загружаю список…';
    try{
      const getContext=window.__TMH_GET_CLOUD_BACKUP_CONTEXT;
      if(typeof getContext!=='function')throw new Error('Не удалось получить состояние встроенного чек-листа');
      const parentWindow=window;
      const api=parentWindow&&(parentWindow.TMHAuthReady?await parentWindow.TMHAuthReady:parentWindow.TMHAuth);
      if(!api)throw new Error('Авторизация Supabase недоступна');
      // The srcdoc module runs before DOMContentLoaded. Scope local storage to the
      // signed-in user before the safety snapshot or cloud restore can run.
      if(typeof checkAuth!=='function'||!(await checkAuth()))throw new Error('Сначала войдите в аккаунт Supabase');
      await __psEnsureCloudReady();
      const context=getContext();
      const photoSync=createChecklistPhotoSync({authApi:api});
      const backup=createChecklistCloudBackup({authApi:api,storage:window.localStorage,photoSync,getState:function(){return context.state;},getMode:function(){return context.mode;},getStorageKey:function(){return context.storageKey;},persistState:function(){return context.persistState();},getChecklistDefinitions:function(){return context.definitions;},getChecklistType:function(){return context.checklistType;},getChecklistWorkflow:function(){return context.workflow;}});
      const restore=createChecklistCloudRestore({authApi:api,getMode:function(){return context.mode;},getCurrentState:function(){return context.state;},beforeApply:async function(){var s=context.state||{},g=s.general||{},hasIdentity=!!(String(g.type||'').trim()&&String(g.number||'').trim()),hasAnswers=!!(s.values&&Object.keys(s.values).some(function(k){var v=s.values[k];return v&&typeof v==='object'&&Object.keys(v).some(function(x){return v[x]!==''&&v[x]!==null&&v[x]!==undefined;});}));if(hasIdentity&&hasAnswers)await backup.createSnapshot({label:'Автокопия перед восстановлением'});},hydrateState:async function(state,metadata,manifest){return (await photoSync.restoreState({state,checklistId:metadata.id,manifest})).state;},applyState:context.applyState});
      const __openId=(function(){try{return new URLSearchParams(window.location.search).get('openChecklist');}catch(e){return null;}})();
      if(__openId){
        await restore.restore(__openId);
        try{window.history.replaceState(null,'',window.location.pathname+window.location.hash);}catch(e){}
        if(typeof showToast==='function')showToast('Чек-лист открыт из личного кабинета');
        return;
      }
      const items=await restore.listAvailable(),matching=items.filter(function(item){return item.mode===context.mode;});
      if(!matching.length){if(typeof showToast==='function')showToast('Для этого режима облачных копий пока нет');return;}
      const lines=matching.map(function(item,index){return (index+1)+'. '+(item.title||'Без названия')+' · версия '+item.revision+' · '+(item.updatedAt||'дата неизвестна');});
      const choice=window.prompt('Режим: '+context.mode+'\\nВыберите облачную копию по номеру:\\n\\n'+lines.join('\\n')+'\\n\\nВведите номер:');
      if(choice===null)return;const selectedIndex=Number(choice)-1;
      if(!Number.isInteger(selectedIndex)||selectedIndex<0||selectedIndex>=matching.length)throw new Error('Неверный номер облачной копии');
      const selected=matching[selectedIndex];
      if(!window.confirm('Восстановить «'+selected.title+'»? Текущая локальная версия сначала будет сохранена в облако. Локальные фотографии останутся на устройстве.'))return;
      restoreButton.textContent='⏳ Создаю копию и восстанавливаю…';await restore.restore(selected.id);
      if(typeof showToast==='function')showToast('Чек-лист восстановлен. Локальные фотографии сохранены.');else window.alert('Чек-лист восстановлен. Локальные фотографии сохранены.');
    }catch(error){console.error('Embedded cloud restore failed',error);const message=String(error&&error.message||'Не удалось восстановить чек-лист');window.__TMH_CLOUD_RESTORE_ERROR=message;if(typeof showToast==='function')showToast(message);else window.alert(message);}
    finally{restoreButton.disabled=false;restoreButton.textContent=oldText;}
    })();return window.__TMH_CLOUD_RESTORE_OPERATION;
  });
  // The parent page owns the native restore flow when available. Do not
  // auto-restore the same URL from the embedded srcdoc as well.
  const __parentOwnsCloudRestore=false;
  /* Auto-open is coordinated by the runtime after local state hydration. */
}
window.__TMH_CLOUD_RESTORE_READY=Promise.resolve(Boolean(restoreButton));
const actCopyButton=document.getElementById('tmhActCopyUploadBtn');
const actCopyFile=document.getElementById('tmhActCopyFile');
if(actCopyButton&&actCopyFile){
  actCopyButton.addEventListener('click',function(){
    const getContext=window.__TMH_GET_CLOUD_BACKUP_CONTEXT;
    if(typeof getContext!=='function'){window.alert('Не удалось получить состояние чек-листа');return;}
    const context=getContext();
    if(typeof __tmhActTechnicalReady!=='function'||!__tmhActTechnicalReady()){
      window.alert('Сначала завершите все операции и обязательные фото');return;
    }
    if(typeof __tmhCanAttachAct!=='function'||!__tmhCanAttachAct()){
      window.alert('Сначала сформируйте акт кнопкой «Акт на подпись»');return;
    }
    actCopyFile.click();
  });
  actCopyFile.addEventListener('change',async function(){
    const file=actCopyFile.files&&actCopyFile.files[0];
    if(!file)return;
    if(typeof __tmhActTechnicalReady!=='function'||!__tmhActTechnicalReady()||
       typeof __tmhCanAttachAct!=='function'||!__tmhCanAttachAct()){
      window.alert('Сначала завершите осмотр и сформируйте акт');actCopyFile.value='';return;
    }
    const allowed=['application/pdf','image/jpeg','image/png'];
    if(allowed.indexOf(file.type)===-1||file.size<1||file.size>20*1024*1024){
      window.alert('Допустимы PDF, JPG и PNG размером до 20 МБ');actCopyFile.value='';return;
    }
    if(!window.confirm('Приложить скан или фото подписанного акта к этому осмотру? Наличие подписи автоматически не проверяется.')){
      actCopyFile.value='';return;
    }
    const previous=actCopyButton.textContent;
    actCopyButton.dataset.uploading="yes";
    actCopyButton.disabled=true;
    try{
      const result=await uploadActFromChecklist({
        file,
        getContext:window.__TMH_GET_CLOUD_BACKUP_CONTEXT,
        saveCloud:window.__TMH_SAVE_CLOUD_BACKUP_CONTEXT,
        getApi:async()=>window.TMHAuthReady?await window.TMHAuthReady:window.TMHAuth,
        onStatus:function(message){actCopyButton.textContent='⏳ '+message;}
      });
      window.alert('Файл акта загружен в облако для этого осмотра. Наличие подписи не проверено. Файл можно открыть в разделе «Сведения» личного кабинета.');
    }catch(error){
      window.alert('Не удалось загрузить копию акта: '+String(error&&error.message||error));
    }finally{
      delete actCopyButton.dataset.uploading;actCopyButton.disabled=!__tmhCanAttachAct();actCopyButton.textContent=previous;actCopyFile.value='';
    }
  });
}
const button=document.getElementById('tmhCloudBackupBtn');
if(button){
  button.addEventListener('click',async function(){
    if(button.disabled)return;
    if(!window.confirm('Сохранить текущий чек-лист и фотографии в приватное облако?'))return;
    button.disabled=true;
    const oldText=button.textContent;
    button.textContent='⏳ Сохраняю…';
    try{
      const getContext=window.__TMH_GET_CLOUD_BACKUP_CONTEXT;
      if(typeof getContext!=='function')throw new Error('Не удалось получить данные открытого чек-листа');
      const api=window.TMHAuthReady?await window.TMHAuthReady:window.TMHAuth;
      if(!api)throw new Error('Авторизация Supabase недоступна');
      const result=await window.__TMH_SAVE_CLOUD_BACKUP_CONTEXT(getContext());
      const message=result.created?'Облачная копия создана':'Облачная копия обновлена';
      if(typeof showToast==='function')showToast(message+' · фотографий: '+result.photosUploaded);
      else window.alert(message+'\\nЗагружено фотографий: '+result.photosUploaded);
    }catch(error){
      console.error('Cloud backup failed',error);
      const message=error&&error.code==='REVISION_CONFLICT'
        ?'Облачная запись изменена в другом месте. Обновите данные и повторите.'
        :String(error&&error.message||'Не удалось сохранить копию в облаке');
      if(typeof showToast==='function')showToast(message);
      else window.alert(message);
    }finally{
      button.disabled=false;
      button.textContent=oldText;
    }
  });
}
<\/script>`;
var bodyCloseIndex=__tmhFindDocumentBodyClose(source);
if(bodyCloseIndex===-1)return source;
return source.slice(0,bodyCloseIndex)+bridge+'</body>'+source.slice(bodyCloseIndex+'</body>'.length);
}
window.__tmhAttachCloudBackup = __tmhAttachCloudBackup;
window.__TMH_SAVE_CLOUD_BACKUP_CONTEXT = async function(context) {
  if (!context || !context.state || typeof context.mode !== "string" ||
      typeof context.storageKey !== "string" || typeof context.persistState !== "function") {
    throw new Error("Не удалось получить состояние чек-листа для облачного сохранения");
  }
  if (typeof __psEnsureCloudReady === "function") await __psEnsureCloudReady();
  const api = window.TMHAuthReady ? await window.TMHAuthReady : window.TMHAuth;
  if (!api) throw new Error("Авторизация Supabase недоступна");
  const photoSync = createChecklistPhotoSync({ authApi: api });
  const backup = createChecklistCloudBackup({
    authApi: api, storage: window.localStorage, photoSync,
    getState: () => context.state, getMode: () => context.mode,
    getStorageKey: () => context.storageKey,
    persistState: () => context.persistState(),
    getChecklistDefinitions: () => context.definitions || [],
    getChecklistStats: () => context.stats || null,
    getChecklistWorkflow: () => context.workflow || null,
    getChecklistType: () => context.checklistType || ""
  });
  return backup.saveCurrent();
};


function __tmhAttachFooterLayout(source){
  if(typeof source!=='string'||!source||source.indexOf('id="tmhFooterLayoutStyles"')!==-1)return source;
  const style='<style id="tmhFooterLayoutStyles">'+
    '.footbar{display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:10px clamp(10px,2vw,20px);padding-bottom:max(10px,env(safe-area-inset-bottom));}'+
    '.tmh-footer-main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;max-width:1040px;margin:0 auto;}'+
    '.tmh-footer-main>.btn,.tmh-footer-more>summary{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-width:0;min-height:46px;margin:0;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--ink);font:600 13px/1.25 var(--sans,system-ui);text-align:center;white-space:normal;overflow-wrap:anywhere;cursor:pointer;}'+
    '.tmh-footer-main>#tmhCloudBackupBtn{background:var(--amber);border-color:var(--amber);color:#fff;}'+
    '.tmh-footer-main>#actPrintBtnV5{background:var(--ok);border-color:var(--ok);color:#fff;}'+
    '.tmh-footer-more{position:relative;min-width:0;width:100%;max-width:1040px;margin:0 auto;}'+
    '.tmh-footer-more>summary{list-style:none;user-select:none;justify-content:center;gap:10px;text-align:center;font-size:13px;font-weight:700;letter-spacing:0;background:var(--panel2);border:1px solid var(--line);box-shadow:0 1px 3px #102a4310;}'+
    '.tmh-footer-more>summary::after{content:"";display:inline-flex;align-items:center;justify-content:center;flex:0 0 9px;width:9px;height:9px;margin-left:2px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .18s ease;}'+
    '.tmh-footer-more>summary::-webkit-details-marker{display:none;}'+
    '.tmh-footer-more[open]>summary::after{transform:translateY(2px) rotate(225deg);}'+
    '.tmh-footer-more[open]>summary{border-color:var(--amber);color:var(--amber);}'+
    '.tmh-footer-more-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;width:100%;padding:10px;margin-top:7px;border:1px solid var(--line);border-radius:10px;background:var(--panel);box-shadow:0 5px 18px #0a2a4d18;}'+
    '.tmh-footer-more-grid>.btn{width:100%;min-width:0;min-height:42px;white-space:normal;overflow-wrap:anywhere;}'+
    '.tmh-footer-more-grid>#jsonFileInput{display:none!important;}'+
    '.tmh-footer-unfilled{display:contents;}'+
    '.tmh-footer-main>#btnFindUnfilled{display:flex;align-items:center;justify-content:center;width:100%;min-width:0;min-height:46px;margin:0;padding:7px 3px;border-radius:8px;font-size:12px;font-weight:700;white-space:normal;overflow-wrap:anywhere;}'+
    '@media(max-width:640px){.footbar{gap:7px;padding:8px 10px;padding-bottom:max(8px,env(safe-area-inset-bottom));}.tmh-footer-main{gap:5px;grid-template-columns:repeat(4,minmax(0,1fr));}.tmh-footer-main>.btn,.tmh-footer-more>summary{min-height:50px;padding:6px 3px;font-size:10.5px;line-height:1.15;border-radius:8px;}.tmh-footer-more-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:8px;}.tmh-footer-more-grid>.btn{min-height:44px;padding:8px 7px;font-size:12px;}.tmh-footer-main>#btnFindUnfilled{min-height:50px;font-size:10.5px;padding:5px 2px;}}'+
    '@media(max-width:380px){.tmh-footer-main{gap:5px;}.tmh-footer-main>.btn,.tmh-footer-more>summary,.tmh-footer-main>#btnFindUnfilled{font-size:9.5px;padding:5px 2px;}.tmh-footer-more-grid{grid-template-columns:1fr 1fr;}}'+
    '@media(min-width:641px){.tmh-footer-main>.btn,.tmh-footer-more>summary{min-height:44px;font-size:12.5px;}}'+
    '</style>';
  const headCloseIndex=__tmhFindDocumentHeadClose(source);
  if(headCloseIndex!==-1)source=source.slice(0,headCloseIndex)+style+"</head>"+source.slice(headCloseIndex+"</head>".length);
  const script='<script id="tmhFooterLayoutScript">(function(){'+
    'var footer=document.querySelector(".footbar");if(!footer)return;'+
    'var main=document.createElement("div");main.className="tmh-footer-main";main.setAttribute("aria-label","Основные действия");'+
    'var unfilled=document.createElement("div");unfilled.className="tmh-footer-unfilled";'+
    'var details=document.createElement("details");details.className="tmh-footer-more";'+
    'var summary=document.createElement("summary");summary.textContent="Ещё действия";summary.setAttribute("aria-label","Ещё действия — дополнительные операции");'+
    'var more=document.createElement("div");more.className="tmh-footer-more-grid";'+
    'details.appendChild(summary);details.appendChild(more);footer.appendChild(main);footer.appendChild(details);'+
    'function move(id,target){var el=document.getElementById(id);if(el&&el.parentNode!==target)target.appendChild(el);return el;}'+
    'function mount(){'+
      'var backup=move("tmhCloudBackupBtn",main),act=move("actPrintBtnV5",main),excel=move("btnExport",main)||move("btnExportWithPhotos",main),find=move("btnFindUnfilled",main);'+
      'if(backup){backup.classList.add("primary");backup.textContent="☁ Облако";backup.setAttribute("aria-label","Сохранить в облако");backup.title="Сохранить в облако";}'+
      'if(act){act.textContent="✍ Акт";act.setAttribute("aria-label","Акт на подпись");act.title="Акт на подпись";}'+
      'if(excel){excel.textContent="▦ Excel";excel.setAttribute("aria-label","Экспорт в Excel");excel.title="Экспорт в Excel";}'+
      'if(find){find.textContent="⌕ Найти";find.setAttribute("aria-label","Найти незаполненное");find.title="Найти незаполненное";}'+
      '["btnSave","btnSaveHtml","btnExportJson","btnImportJson","jsonFileInput","btnPrint","btnReset","tmhCloudRestoreBtn"].forEach(function(id){move(id,more);});'+
      'Array.prototype.slice.call(footer.children).forEach(function(el){if(el!==main&&el!==details&&(el.tagName==="BUTTON"||el.tagName==="INPUT"))more.appendChild(el);});'+
      'if(backup&&act&&excel&&find){[backup,act,excel,find].forEach(function(el,index){var current=main.children[index]||null;if(current!==el)main.insertBefore(el,current);});if(details.parentNode!==footer)footer.appendChild(details);if(main.nextElementSibling!==details)footer.insertBefore(details,main.nextSibling);}'+
      'return !!(backup&&act&&excel&&find);'+
    '}' +
    'mount();'+
    'var observer=new MutationObserver(function(){'+
      'var primary=document.querySelector(".tmh-footer-main");'+
      'var act=document.getElementById("actPrintBtnV5");'+
      'if(!primary||!act||act.parentNode!==primary||primary.children.length!==4)mount();'+
    '});'+
    'observer.observe(footer,{childList:true,subtree:true});'+
  '})();<\/script>';
  const bodyCloseIndex=__tmhFindDocumentBodyClose(source);
  if(bodyCloseIndex!==-1)source=source.slice(0,bodyCloseIndex)+script+"</body>"+source.slice(bodyCloseIndex+"</body>".length);
  return source;
}

const MODE_LABELS = { complex:"Комплексный", housings:"КМБ", tt:"Тяговый трансформатор", bi:"БИ (МСУД-015)", hydro:"Гидродемпферы" };
function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(ch) {
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];
  });
}
function availableModes() {
  const custom = Array.isArray(window.__CUSTOM_MODES__) ? window.__CUSTOM_MODES__ : [];
  return Object.keys(MODE_LABELS).map(function(id) { return { id:id, title:MODE_LABELS[id] }; })
    .concat(custom.map(function(item) { return { id:item.id, title:item.title || item.id }; }));
}

function __tmhAttachHeaderLayout(source){
  if(typeof source!=="string"||!source||source.indexOf('id="tmhHeaderLayoutStyles"')!==-1)return source;
  const css='<style id="tmhHeaderLayoutStyles">'+
    '.topbar{display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto auto auto;align-items:center;gap:7px 14px;padding:9px clamp(12px,2vw,20px)!important;} '+
    '#tmhUnifiedModeSwitch{display:flex!important;grid-column:1/-1;grid-row:1;align-items:center;justify-content:flex-start;gap:7px;flex-wrap:wrap;width:100%;max-width:none;margin:0;padding:0 0 7px;border:0;border-bottom:1px solid #ffffff35;border-radius:0;background:transparent;overflow:visible;} '+
    '#tmhUnifiedModeSwitch #modePickerBtn{order:0;}#tmhUnifiedModeSwitch #tmhRiskOpenBtn{order:1;}#tmhUnifiedModeSwitch>a{order:2;} '+
    '#tmhUnifiedModeSwitch .tmh-head-action{min-height:34px;padding:6px 11px;font-size:12px;border-radius:8px;} '+
    '.topbar .brand{display:grid!important;grid-template-columns:auto auto minmax(120px,1fr);grid-template-rows:auto;align-items:center;gap:8px 12px;grid-column:1;grid-row:2;min-width:0;} '+
    '.topbar .brand .logo-block{grid-column:1;grid-row:1;display:flex;align-items:center;gap:8px;min-width:0;} '+
    '.topbar .brand .logo-block .tmh-logo .tmh,.topbar .brand .logo-block .nevz-logo .nevz{font-size:20px;} '+
    '.topbar .brand .logo-block .tmh-sub,.topbar .brand .logo-block .nevz-sub{font-size:8px;line-height:1.1;} '+
    '.topbar .brand .logo-block .divider{height:32px;} '+
    '.topbar .brand .tag{grid-column:2;grid-row:1;align-self:center;margin:0;padding:5px 8px;font-size:11px;white-space:nowrap;} '+
    '.topbar .brand .title-block{grid-column:3;grid-row:1;min-width:0;} '+
    '.topbar .brand .title-block h1{margin:0;font-size:clamp(14px,1.35vw,17px);line-height:1.2;} '+
    '.topbar .brand .title-block small{display:block;margin-top:2px;font-size:10px;line-height:1.25;} '+
    '.topbar>.theme-switch,#themeSwitch{grid-column:2;grid-row:2;display:flex!important;align-items:center;justify-content:center;gap:2px;width:auto;min-width:0;max-width:100%;margin:0!important;padding:3px;border:1px solid #ffffff55;border-radius:9px;background:#ffffff18;} '+
    '.topbar>.theme-switch button,#themeSwitch button{min-height:30px;padding:5px 8px;border:0;border-radius:7px;background:transparent;color:#fff;font-size:10px;font-weight:700;white-space:nowrap;} '+
    '.topbar>.theme-switch button.active,#themeSwitch button.active{background:#fff;color:#0a5eb0;} '+
    '.topbar>#btnRouteView{grid-column:1/-1;grid-row:3;justify-self:start;display:inline-flex;align-items:center;justify-content:center;min-height:34px;margin:0!important;padding:6px 11px;border:1px solid #ffffff65;border-radius:8px;background:#ffffff18;color:#fff;font:600 12px/1.2 var(--sans,system-ui);white-space:nowrap;} '+
    '.topbar>.user-info{grid-column:1/-1;grid-row:4;display:flex!important;align-items:center;justify-content:flex-end;gap:6px 8px;min-width:0;margin:0;padding:6px 0 0;border:0;border-top:1px solid #ffffff35;flex-wrap:wrap;font-size:11px;} '+
    '.topbar>.user-info .tmh-account-link,.topbar>.user-info .logout-btn{display:inline-flex;align-items:center;justify-content:center;min-height:32px;margin:0;padding:5px 10px;border:1px solid #ffffff65;border-radius:7px;background:#ffffff18;color:#fff;text-decoration:none;font:600 11px/1.2 var(--sans,system-ui);white-space:nowrap;} '+
    '.topbar>.user-info .tmh-account-link{margin-left:auto;} '+
    '@media(max-width:900px){.topbar{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto auto auto;gap:6px 9px;padding:8px 12px!important;}.topbar .brand{grid-column:1;grid-row:2;}.topbar>.theme-switch,#themeSwitch{grid-column:2;grid-row:2;}.topbar>#btnRouteView{grid-row:3;}.topbar>.user-info{grid-row:4;}} '+
    '@media(max-width:640px){.topbar{gap:6px 7px;padding:8px 10px!important;}.topbar .brand{grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;gap:4px 8px;}.topbar .brand .logo-block{grid-column:1;grid-row:1;gap:6px;}.topbar .brand .logo-block .tmh-logo .tmh,.topbar .brand .logo-block .nevz-logo .nevz{font-size:17px;}.topbar .brand .logo-block .tmh-sub,.topbar .brand .logo-block .nevz-sub{display:none;}.topbar .brand .logo-block .divider{height:26px;}.topbar .brand .tag{grid-column:2;grid-row:1;padding:4px 6px;font-size:10px;white-space:normal;text-align:center;}.topbar .brand .title-block{grid-column:1/-1;grid-row:2;}.topbar .brand .title-block h1{font-size:13px;line-height:1.2;}.topbar .brand .title-block small{font-size:9px;line-height:1.2;}#tmhUnifiedModeSwitch{gap:5px;padding-bottom:6px;}#tmhUnifiedModeSwitch .tmh-head-action{min-height:34px;padding:6px 8px;font-size:11px;}#tmhUnifiedModeSwitch #modePickerBtn{flex:1 1 145px;}#tmhUnifiedModeSwitch #tmhRiskOpenBtn,#tmhUnifiedModeSwitch>a{flex:0 1 auto;}#themeSwitch{gap:0;padding:2px;}#themeSwitch button{min-height:29px;padding:4px 6px;font-size:9px;}.topbar>#btnRouteView{min-height:34px;font-size:11px;}.topbar>.user-info{justify-content:flex-start;gap:6px;}.topbar>.user-info .tmh-account-link{margin-left:auto;}} '+
    '@media(max-width:380px){#tmhUnifiedModeSwitch{gap:4px;}#tmhUnifiedModeSwitch .tmh-head-action{padding:5px 6px;font-size:10px;}#themeSwitch button{padding:4px 5px;font-size:8.5px;}.topbar .brand .logo-block .tmh-logo .tmh,.topbar .brand .logo-block .nevz-logo .nevz{font-size:15px;}} '+
    '</style>';
  const close=__tmhFindDocumentHeadClose(source);
  if(close>=0)source=source.slice(0,close)+css+"</head>"+source.slice(close+"</head>".length);
  return source;
}
function injectUnifiedChrome(source, mode) {
  const options = availableModes().map(function(item) {
    return '<option value="' + escapeHtml(item.id) + '"' + (item.id === mode ? " selected" : "") + '>' + escapeHtml(item.title) + '</option>';
  }).join("");
  const modeDescriptions = {
    complex:"Комплексная проверка оборудования локомотива",
    housings:"Проверка кожухов моторно-осевых подшипников",
    tt:"Проверка тягового трансформатора",
    bi:"Проверка ПО МСУД-015",
    hydro:"Проверка гидродемпферов"
  };
  const modeButtonIds = { complex:"modeComplexBtn", housings:"modeHousingsBtn", tt:"modeTtBtn", bi:"modeBiBtn", hydro:"modeHydroBtn" };
  const modeCards = availableModes().map(function(item) {
    const active = item.id === mode;
    const buttonId = modeButtonIds[item.id] || "";
    return '<button type="button" class="tmh-mode-card' + (active ? ' active' : '') +
      '" ' + (buttonId ? 'id="' + buttonId + '" ' : '') +
      'data-tmh-mode="' + escapeHtml(item.id) + '" aria-current="' + (active ? 'page' : 'false') + '">' +
      '<span class="tmh-mode-icon" aria-hidden="true">📋</span>' +
      '<span class="tmh-mode-copy"><b>' + escapeHtml(item.title) + '</b><small>' +
      escapeHtml(modeDescriptions[item.id] || "Дополнительный чек-лист") + '</small></span>' +
      '<span class="tmh-mode-current">' + (active ? '✓ ОТКРЫТ' : 'Открыть') + '</span></button>';
  }).join("");
  const chrome = '<div id="tmhUnifiedModeSwitch" aria-label="Управление приложением">' +
    '<button class="tmh-head-action primary" id="modePickerBtn" type="button"><span aria-hidden="true">⇄</span><span id="modePickerLabel">Сменить чек-лист</span></button>' +
    '<button class="tmh-head-action" id="tmhRiskOpenBtn" type="button">📍 Зона риска</button>' +
    '</div>';
  const style = `<style id="tmhUnifiedRuntimeStyles">
#tmhUnifiedModeSwitch{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:6px;flex:1 1 auto;min-width:0;max-width:none;margin:0;padding:6px 10px;overflow-x:hidden;overflow-y:visible;white-space:normal;scrollbar-width:none;-webkit-overflow-scrolling:touch;background:linear-gradient(180deg,#0a5eb0,#0c4a8c 92%);border-bottom:2px solid #083058}#tmhUnifiedModeSwitch::-webkit-scrollbar{display:none}#tmhUnifiedModeSwitch #themeSwitch{display:flex!important;align-items:center;gap:1px;flex:0 1 auto;width:auto;min-width:0;max-width:100%;margin:0!important;padding:2px;border:1px solid #ffffff55;border-radius:9px;background:#ffffff18}#tmhUnifiedModeSwitch #themeSwitch button{min-height:30px;padding:5px 9px;border:0;border-radius:7px;background:transparent;color:#fff;font-size:11px;font-weight:700;white-space:nowrap}#tmhUnifiedModeSwitch #themeSwitch button.active{background:#fff;color:#0a5eb0}#tmhUnifiedModeSwitch #btnRouteView{display:inline-flex;align-items:center;justify-content:center;order:2;flex:0 0 auto;min-height:34px;margin:0!important;padding:6px 9px;border:1px solid #ffffff75;border-radius:8px;background:#ffffff18;color:#fff;font:600 12px/1.2 var(--sans,system-ui);white-space:nowrap;cursor:pointer}#tmhUnifiedModeSwitch #btnRouteView:hover{background:#ffffff30}
#tmhUnifiedModeSwitch .tmh-head-action{display:flex;align-items:center;justify-content:center;gap:5px;flex:0 0 auto;min-width:0;min-height:34px;padding:6px 9px;border:1px solid #ffffff75;border-radius:8px;background:#ffffff18;color:#fff;text-decoration:none;font:600 12px/1.2 var(--sans,system-ui);text-align:center;cursor:pointer;white-space:nowrap}
#tmhUnifiedModeSwitch .tmh-head-action:hover{background:#ffffff30}
#tmhUnifiedModeSwitch button{font-family:inherit}
#tmhUnifiedModeSwitch #modePickerBtn{display:flex!important}
#tmhUnifiedModeSwitch #modePickerBtn span:last-child{min-width:0}
#tmhUnifiedModeSwitch a:focus-visible,#tmhUnifiedModeSwitch button:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media(max-width:900px){#tmhUnifiedModeSwitch{flex-basis:100%;max-width:none;margin:0}}
@media(max-width:640px){
.topbar{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto auto auto;gap:7px 8px;padding:10px 12px 11px;background:linear-gradient(180deg,#0a5eb0,#0c4a8c 92%);border-bottom:2px solid #083058}
.topbar .brand{display:contents}
.topbar .brand .logo-block{grid-column:1;grid-row:1;display:flex;align-items:center;gap:8px;min-width:0}
.topbar .brand .logo-block .tmh-logo .tmh,.topbar .brand .logo-block .nevz-logo .nevz{font-size:21px}
.topbar .brand .tmh-sub,.topbar .brand .nevz-sub{display:none}
.topbar .brand .logo-block .divider{height:34px}
.topbar .brand .tag{grid-column:2;grid-row:1;align-self:center;font-size:15px;padding:7px 12px;margin:0;border-radius:8px}
#tmhUnifiedModeSwitch{grid-column:1/-1;grid-row:2;display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-start;gap:5px;width:100%;max-width:none;margin:0;padding:5px 8px;overflow-x:auto;overscroll-behavior-x:contain}
#tmhUnifiedModeSwitch .tmh-head-action{min-height:34px;padding:6px 8px;font-size:11.5px;line-height:1.15}
#tmhUnifiedModeSwitch #themeSwitch{flex:0 0 auto;justify-content:flex-start;padding:2px}
#tmhUnifiedModeSwitch #themeSwitch button{min-height:30px;padding:5px 8px;font-size:10.5px}
#tmhUnifiedModeSwitch #btnRouteView{min-height:34px;padding:6px 8px;font-size:11px}
.topbar .brand .title-block{grid-column:1/-1;grid-row:3;min-width:0}
.topbar .brand .title-block h1{font-size:17px;line-height:1.25;white-space:normal;margin:0;color:#fff}
.topbar .brand .title-block small{display:block;font-size:12px;line-height:1.3;margin-top:4px;color:#cfe4f7}
.topbar .user-info{grid-column:1/-1;grid-row:4;display:flex!important;align-items:center;gap:7px;flex-wrap:wrap;padding:5px 0 0;border-left:0;border-top:1px solid #ffffff30;font-size:12px}
.topbar .user-info{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.topbar .user-info .tmh-account-link{display:inline-flex;align-items:center;justify-content:center;order:90;margin-left:4px}.topbar .user-info .logout-btn{order:91;min-height:34px;padding:5px 10px}
.topbar .user-info .tmh-account-link{min-height:34px;padding:5px 10px;border:1px solid #ffffff55;border-radius:8px;color:#fff;text-decoration:none}
}
@media(prefers-reduced-motion:reduce){.footbar,.tmh-account-link{transition:none!important}}
#modeSelectModal{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;box-sizing:border-box;padding:12px;background:rgba(5,20,38,.78);backdrop-filter:blur(4px)}
#modeSelectModal[aria-hidden="false"]{display:flex}
#modeSelectModal .tmh-mode-modal{box-sizing:border-box;display:flex;flex-direction:column;gap:0;width:min(600px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:hidden;padding:22px 20px 16px;border:2px solid var(--amber,#0a5eb0);border-radius:14px;background:var(--panel,#fff);color:var(--ink,#16324f);box-shadow:0 20px 60px #0008}
#modeSelectModal h2{margin:0 0 8px;color:var(--amber,#0a5eb0);font-size:clamp(20px,4vw,25px);line-height:1.2}
#modeSelectModal p{margin:0 0 14px;color:var(--ink-dim,#6d84a0);font-size:13px;line-height:1.45}
#modeSelectModal .tmh-mode-list{display:flex;flex:1 1 auto;flex-direction:column;gap:9px;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 5px 4px 2px}
#modeSelectModal .tmh-mode-card{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;flex:0 0 auto;min-height:68px;padding:12px 14px;border:1px solid var(--line,#cfe0f0);border-radius:10px;background:var(--panel2,#f2f7fc);color:var(--ink,#16324f);font:inherit;text-align:left;cursor:pointer}
#modeSelectModal .tmh-mode-card:hover{border-color:var(--amber,#0a5eb0);background:var(--panel,#fff)}
#modeSelectModal .tmh-mode-card.active{border:2px solid var(--amber,#0a5eb0);padding:11px 13px;box-shadow:0 3px 14px #0a5eb022}
#modeSelectModal .tmh-mode-icon{font-size:20px}
#modeSelectModal .tmh-mode-copy{display:flex;min-width:0;flex-direction:column;gap:3px}
#modeSelectModal .tmh-mode-copy b{font-size:14px;line-height:1.3;overflow-wrap:anywhere}
#modeSelectModal .tmh-mode-copy small{color:var(--ink-dim,#6d84a0);font-size:11px;line-height:1.35}
#modeSelectModal .tmh-mode-current{color:var(--ink-dim,#6d84a0);font-size:9px;font-weight:700;letter-spacing:.04em;white-space:nowrap}
#modeSelectModal .tmh-mode-card.active .tmh-mode-current{color:var(--ok,#1f9d55)}
#modeSelectModal .tmh-mode-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
@media(max-width:640px){
#modeSelectModal{padding:12px 0 calc(12px + env(safe-area-inset-bottom,0px))}
#modeSelectModal .tmh-mode-modal{width:calc(100% - 24px);max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));padding:18px 14px 13px}
#modeSelectModal .tmh-mode-card{grid-template-columns:24px minmax(0,1fr);min-height:64px;padding:11px 12px}
#modeSelectModal .tmh-mode-card.active{padding:10px 11px}
#modeSelectModal .tmh-mode-current{grid-column:2;justify-self:start}
}
</style>`;  const bodyStart = source.search(/<body\b/i);
  const headCloseIndex = source.lastIndexOf("</head>", bodyStart >= 0 ? bodyStart : source.length);
  if (headCloseIndex >= 0) {
    let head = source.slice(0, headCloseIndex);
    if (/<base\b/i.test(head)) head = head.replace(/<base\b[^>]*>/i, '<base href="/">');
    else head += '<base href="/">';
    source = head + style + source.slice(headCloseIndex);
  }
  source = source.replace(/<button class="mode-picker-btn" id="modePickerBtn"[\s\S]*?<\/button>\s*/i, "");
  // Keep the employee cabinet in its original topbar position. The workspace
  // handler opens it inside the current checklist without navigating away.
  // This is a button, never a URL link: mobile Chrome must not open a
  // separate browser tab when the workspace script is delayed or unavailable.
  // The direct DOM path avoids relying on a global initialized later.
  // Build the cabinet on demand. Some Android browsers omit the injected
  // iframe from parsed template HTML; a native DOM-built workspace is robust.
  source = source.replace(/(<button class="logout-btn"[^>]*>)/i,
    '<button class="tmh-account-link" type="button" id="tmhAccountTopBtn" data-app-navigate="/prototype/checklist/account.html?from=checklist">Личный кабинет</button>$1');
  const userInfoPattern = /(<div class="user-info"[^>]*>)/i;
  const topbarPattern = /<\/div>\s*(<div class="stat-bar")/i;
  if (userInfoPattern.test(source)) source = source.replace(userInfoPattern, chrome + "$1");
  else if (topbarPattern.test(source)) source = source.replace(topbarPattern, chrome + "</div>\n$1");
  else source = source.replace(/<body[^>]*>/i, function(tag) { return tag + chrome; });
  const riskMarkup = `<style>#riskOverlay{position:fixed;inset:0;z-index:3100;display:none;flex-direction:column;background:var(--bg,#eef4fb);color:var(--ink,#16324f);font-family:var(--sans,system-ui,sans-serif)}
#riskOverlay.open{display:flex}
#riskBar{display:flex;align-items:center;gap:12px;padding:10px 16px;padding-top:max(10px,env(safe-area-inset-top));background:#0a5eb0;color:#fff}
#riskBar b{flex:1;font-size:15px}
#riskBody{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 16px calc(28px + env(safe-area-inset-bottom));width:100%;max-width:920px;margin:0 auto;box-sizing:border-box}
.rz-box{background:var(--panel,#fff);border:1px solid var(--line,#cfe0f0);border-radius:12px;padding:12px 14px;margin-bottom:12px}
.rz-box summary{cursor:pointer;font-weight:700}
.rz-box p{margin:8px 0 0;line-height:1.45;white-space:pre-wrap}
.rz-controls{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(max-width:560px){.rz-controls{grid-template-columns:1fr}}
.rz-controls label{display:block;font-size:12px;color:var(--ink-dim,#6d84a0);margin-bottom:4px}
.rz-controls select,.rz-controls input{width:100%;box-sizing:border-box;padding:10px 12px;font-size:16px;border:1px solid var(--line,#cfe0f0);border-radius:8px;background:var(--panel2,#f2f7fc);color:var(--ink,#16324f)}
.rz-meta{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:13px;color:var(--ink-dim,#6d84a0);margin:2px 2px 10px}
.rz-meta button{font-size:13px}
.rz-banner{border-radius:10px;padding:10px 14px;margin-bottom:12px;font-weight:700}
.rz-banner.info{background:#e8f2fb;color:#0c2f52;border:1px solid #0a5eb0}
.rz-banner.warn{background:#fff4e0;color:#7a4b00;border:1px solid #d4a017}
.rz-card{background:var(--panel,#fff);border:1px solid var(--line,#cfe0f0);border-left:5px solid #0a5eb0;border-radius:10px;padding:10px 14px;margin-bottom:10px}
.rz-card.hit{outline:2px solid #0a5eb0;background:#eef6fc}
html[data-theme="dark"] .rz-card.hit{background:#14283d}
.rz-place{margin-top:6px;line-height:1.45}
.rz-place small{color:var(--ink-dim,#6d84a0)}
.rz-h{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}
.rz-h b{font-size:16px}
.rz-depot{font-size:13px;color:var(--ink-dim,#6d84a0)}
.rz-comm{margin-top:6px;font-size:13px;color:var(--ink-dim,#6d84a0);line-height:1.4;white-space:pre-wrap}
#riskBtnBar{font-weight:700}
#riskBar{min-height:54px;padding:8px 12px!important}#riskTitle{font-size:16px!important}#riskClose{min-height:38px;padding:7px 12px!important;font-size:13px!important}
#riskBody{max-width:760px;padding:12px 12px calc(22px + env(safe-area-inset-bottom))!important}
.rz-advisor-top{background:var(--panel,#fff);border:1px solid var(--line,#cfe0f0);border-radius:14px;padding:16px;margin-bottom:10px}
.rz-advisor-top h3{margin:0 0 12px;font-size:18px;line-height:1.3}
.rz-advisor-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}
.rz-advisor-fields label{font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:5px;color:var(--ink-dim,#6d84a0)}
.rz-advisor-fields input,.rz-advisor-fields select{width:100%;min-width:0;box-sizing:border-box;padding:12px 10px;font:inherit;font-size:16px;border:1px solid var(--line,#cfe0f0);border-radius:10px;background:var(--panel2,#f2f7fc);color:var(--ink,#16324f)}
.rz-advisor-count{font-weight:750;margin:0 0 8px;font-size:15px}
.rz-advisor-note,.rz-advisor-stamp{color:var(--ink-dim,#6d84a0);font-size:12px;line-height:1.45;margin:5px 0}
.rz-advisor-result{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;align-items:center;border:1px solid var(--line,#cfe0f0);border-radius:10px;padding:10px 12px;margin:8px 0}
.rz-advisor-result-main{min-width:0;display:flex;flex-direction:column;gap:3px}
.rz-advisor-result-main strong{font-size:14px;line-height:1.4}
.rz-advisor-reason{font-size:12px;line-height:1.35;color:var(--ink-dim,#6d84a0);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rz-advisor-result>.btn{padding:9px 13px;min-height:38px;border-radius:8px;white-space:nowrap;font-size:13px}
.rz-advisor-evidence{grid-column:1/-1;color:var(--ink-dim,#6d84a0);font-size:12px}
.rz-advisor-evidence summary,.rz-advisor-caveat summary{cursor:pointer}
.rz-advisor-evidence p,.rz-advisor-caveat p{white-space:normal;margin:5px 0;font-size:12px;overflow-wrap:anywhere}
.rz-advisor-caveat{font-size:12px;margin-top:8px}
.rz-advisor-footer{display:flex;gap:7px 10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:8px 3px 14px}
.rz-advisor-footer>.btn{font-size:12px;padding:7px 10px}
.rz-advisor-catalog{background:var(--panel,#fff);border:1px solid var(--line,#cfe0f0);border-radius:12px;padding:12px 14px}
.rz-advisor-catalog>summary{font-size:14px;font-weight:700;cursor:pointer}
.rz-advisor-record{padding:9px 0;border-bottom:1px solid var(--line,#cfe0f0);display:grid;grid-template-columns:minmax(0,1fr);gap:3px}
.rz-advisor-record b{font-size:14px}.rz-advisor-record span,.rz-advisor-record small{color:var(--ink-dim,#6d84a0);font-size:12px}
@media(max-width:420px){.rz-advisor-top{padding:12px}.rz-advisor-fields{gap:7px}.rz-advisor-result{padding:9px}.rz-advisor-result>.btn{padding:8px 10px}#riskBar b{font-size:14px!important}}

@media(max-width:560px){#iframeBar{flex-wrap:wrap;gap:6px;padding-left:8px;padding-right:8px}#iframeModeLabel{order:3;flex:1 1 100%;font-size:12.5px}#iframeBar .btn{flex:1 1 0;min-width:0;padding:6px 6px;font-size:12px;line-height:1.2;white-space:normal;text-align:center}#riskBtnBar{margin-left:0!important}}</style><div id="riskOverlay" role="dialog" aria-label="Зона риска" aria-modal="true"><div id="riskBar"><b id="riskTitle">Зона риска</b><button class="btn" id="riskClose" type="button">✕</button></div><div id="riskBody"></div></div>`;
  const riskViewerScript = '<script src="prototype/checklist-risk-assistant.js?v=1"></script>' +
    '<script src="prototype/checklist-risk-viewer.js?v=6"></script>';
  const modeModal = '<div class="modal-overlay" id="modeSelectModal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="modeModalTitle" tabindex="-1">' +
    '<div class="tmh-mode-modal"><h2 id="modeModalTitle">Сменить чек-лист</h2>' +
    '<p id="modeModalSubtitle">Выберите режим. Данные каждого режима сохраняются отдельно.</p>' +
    '<div class="tmh-mode-list">' + modeCards + '</div>' +
    '<div class="tmh-mode-actions"><button type="button" class="btn" id="modeModalInstruction">📖 Инструкция</button><button type="button" class="btn" id="modeModalCancel">Закрыть</button></div></div></div>';
  const routeScript = [
    '<script>(function(){',
    'var currentMode=' + JSON.stringify(mode) + ';',
    'var switchButton=document.getElementById("modePickerBtn"),modal=document.getElementById("modeSelectModal"),cancelButton=document.getElementById("modeModalCancel");',
    'function closeModeDialog(){if(!modal)return;modal.style.display="none";modal.setAttribute("aria-hidden","true");if(switchButton)switchButton.focus();}',
    'function openModeDialog(){if(!modal)return;modal.style.display="flex";modal.setAttribute("aria-hidden","false");var first=modal.querySelector("[data-tmh-mode]");if(first)first.focus();}',
    'if(switchButton)switchButton.addEventListener("click",openModeDialog);',
    'var accountButton=document.getElementById("tmhAccountTopBtn");if(accountButton)accountButton.addEventListener("click",async function(event){event.preventDefault();try{var context=typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT==="function"?window.__TMH_GET_CLOUD_BACKUP_CONTEXT():null,activeState=context&&context.state;var hasData=!!(activeState&&activeState.general&&(activeState.general.type||activeState.general.number||Object.keys(activeState.values||{}).length||(activeState.selectedSections||[]).length||(activeState.selected||[]).length));if(hasData){if(typeof saveState!=="function")throw new Error("Функция сохранения чек-листа недоступна");if(saveState(true)===false)throw new Error("Не удалось сохранить текущий чек-лист. Переход отменён.");}if(typeof __PS!=="undefined"&&__PS.chain){var photoResult=await __PS.chain;if(photoResult===false)throw new Error("Не удалось завершить сохранение фотографий. Переход отменён.");}if(typeof _photoMigrationPromise!=="undefined"&&_photoMigrationPromise)await _photoMigrationPromise;if(typeof _photoWriteChain!=="undefined"&&_photoWriteChain)await _photoWriteChain;if(typeof __tmhOfflineSaveChain!=="undefined"&&__tmhOfflineSaveChain)await __tmhOfflineSaveChain;if(typeof __tmhOfflineSaveError!=="undefined"&&__tmhOfflineSaveError)throw new Error("Не удалось завершить локальное сохранение. Переход отменён.");window.location.assign("/prototype/checklist/account.html?from=checklist");}catch(error){console.error("Cabinet navigation save failed",error);if(typeof showToast==="function")showToast(error&&error.message||"Не удалось сохранить чек-лист перед переходом");}});',
    'if(cancelButton)cancelButton.addEventListener("click",closeModeDialog);',
    'var instructionButton=document.getElementById("modeModalInstruction");if(instructionButton)instructionButton.addEventListener("click",function(){window.location.assign("/instruction.html");});',
    'if(modal){modal.addEventListener("click",function(event){if(event.target===modal)closeModeDialog();});document.addEventListener("keydown",function(event){if(event.key==="Escape"&&modal.getAttribute("aria-hidden")==="false")closeModeDialog();});',
    'modal.querySelectorAll("[data-tmh-mode]").forEach(function(button){button.addEventListener("click",async function(){',
    'var nextMode=button.getAttribute("data-tmh-mode");if(!nextMode)return;if(nextMode===currentMode){closeModeDialog();return;}',
    'var label=button.querySelector(".tmh-mode-copy b"),nextName=label?label.textContent:nextMode;',
    'if(!window.confirm("Переключить чек-лист на «"+nextName+"»? Текущие данные и фотографии будут сохранены на этом устройстве."))return;',
    'modal.querySelectorAll("[data-tmh-mode]").forEach(function(item){item.disabled=true;});button.classList.add("saving");',
    'try{',
    'var context=typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT==="function"?window.__TMH_GET_CLOUD_BACKUP_CONTEXT():null,activeState=context&&context.state;',
    'var hasData=!!(activeState&&activeState.general&&(activeState.general.type||activeState.general.number||Object.keys(activeState.values||{}).length||(activeState.selectedSections||[]).length||(activeState.selected||[]).length));',
    'if(hasData){if(typeof saveState!=="function")throw new Error("Функция сохранения чек-листа недоступна");if(saveState(true)===false)throw new Error("Не удалось сохранить текущий чек-лист. Проверьте авторизацию и локальное хранилище.");}',
    'if(typeof __PS!=="undefined"&&__PS.chain){var photoResult=await __PS.chain;if(photoResult===false)throw new Error("Не удалось завершить сохранение фотографий. Переключение отменено.");}',
    'if(typeof _photoMigrationPromise!=="undefined"&&_photoMigrationPromise)await _photoMigrationPromise;if(typeof _photoWriteChain!=="undefined"&&_photoWriteChain)await _photoWriteChain;',
    'if(typeof __tmhOfflineSaveChain!=="undefined"&&__tmhOfflineSaveChain)await __tmhOfflineSaveChain;if(typeof __tmhOfflineSaveError!=="undefined"&&__tmhOfflineSaveError)throw new Error("Не удалось завершить зашифрованное локальное сохранение. Переключение отменено.");',
    'try{localStorage.setItem("checklist_mode_v2",nextMode);}catch(storageError){throw new Error("Не удалось сохранить выбранный режим на устройстве.");}',
    'var params=new URLSearchParams(location.search);params.set("mode",nextMode);params.delete("openChecklist");params.delete("openLocalChecklist");',
    'var query=params.toString(),target=location.pathname+(query?"?"+query:"")+location.hash;location.replace(target);',
    '}catch(error){console.error("Checklist mode switch failed",error);button.classList.remove("saving");modal.querySelectorAll("[data-tmh-mode]").forEach(function(item){item.disabled=false;});if(typeof showToast==="function")showToast(error&&error.message||"Не удалось переключить чек-лист");}',
    '});});}',
    'var original=window.showContinueDialogOrStart;if(typeof original==="function"&&!window.__TMH_ROUTE_START_WRAPPED){window.__TMH_ROUTE_START_WRAPPED=true;window.showContinueDialogOrStart=async function(){',
    'var params=new URLSearchParams(location.search),localId=params.get("openLocalChecklist");',
    'if(localId&&!window.__TMH_ROUTE_LOCAL_ACTIVATED){var api=window.TMHAuthReady?await window.TMHAuthReady:window.TMHAuth;if(!api||typeof api.activateOfflineChecklistInstance!=="function")throw new Error("Офлайн-запись недоступна");await api.activateOfflineChecklistInstance(LS_KEY,localId);window.__TMH_ROUTE_LOCAL_ACTIVATED=true;if(params.get("assignmentOpen")==="1"){await startApp(false);return true;}}',
    'if(params.get("openChecklist")&&!window.__TMH_ROUTE_CLOUD_RESTORE_TRIGGERED){window.__TMH_ROUTE_CLOUD_RESTORE_TRIGGERED=true;try{if(typeof startApp!=="function")throw new Error("Не удалось загрузить состояние чек-листа");await startApp(false);',
    'if(typeof __PS!=="undefined"&&__PS.chain)await __PS.chain;if(typeof __tmhOfflineSaveChain!=="undefined"&&__tmhOfflineSaveChain)await __tmhOfflineSaveChain;if(typeof __tmhOfflineSaveError!=="undefined"&&__tmhOfflineSaveError)throw new Error("Не удалось завершить локальное сохранение перед восстановлением");',
    'var context=typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT==="function"?window.__TMH_GET_CLOUD_BACKUP_CONTEXT():null;if(!context||!context.state||!context.state.general||!context.state.values)throw new Error("Локальное состояние не загружено полностью; облачное восстановление отменено");',
    'var restoreButton=document.getElementById("tmhCloudRestoreBtn");if(!restoreButton)throw new Error("Кнопка восстановления облачной копии недоступна");if(!window.__TMH_CLOUD_RESTORE_READY)throw new Error("Модуль восстановления ещё не готов");await window.__TMH_CLOUD_RESTORE_READY;window.__TMH_ROUTE_CLOUD_RESTORE_TRIGGERED=true;restoreButton.click();if(!window.__TMH_CLOUD_RESTORE_OPERATION)throw new Error("Восстановление не запустилось");await window.__TMH_CLOUD_RESTORE_OPERATION;if(window.__TMH_CLOUD_RESTORE_ERROR)throw new Error(window.__TMH_CLOUD_RESTORE_ERROR);',
    '}catch(error){console.error("Cloud restore preparation failed",error);if(typeof showToast==="function")showToast(error&&error.message||"Не удалось подготовить локальную копию");}return true;}',
    'return await original.apply(this,arguments);};}',
    '})();<\/script>'
  ].join("\n");
  const routeBodyCloseIndex = __tmhFindDocumentBodyClose(source);
  if (routeBodyCloseIndex >= 0) {
    source = source.slice(0, routeBodyCloseIndex) + modeModal + riskMarkup + routeScript + riskViewerScript + "</body>" + source.slice(routeBodyCloseIndex + "</body>".length);
  }
  return source;
}

async function main() {
  const risk = window.__RISK_CORE__;
  if (!risk || typeof risk.ready !== "function") throw new Error("Не удалось загрузить справочник режимов");
  // Custom checklist definitions must be ready before route validation.
  // The legacy 2.5s timeout may otherwise silently redirect k_* modes to complex.
  await risk.ready(2500);
  const params = new URLSearchParams(window.location.search);
  const requestedMode = params.get("mode");
  if (requestedMode && /^k_[a-z0-9_-]+$/i.test(requestedMode) &&
      !availableModes().some(function(item){ return item.id === requestedMode; })) {
    if (typeof risk.loadCustom === "function") {
      await risk.loadCustom();
    }
    if (!availableModes().some(function(item){ return item.id === requestedMode; })) {
      throw new Error("Пользовательский чек-лист " + requestedMode +
        " не найден в справочнике оборудования. Проверьте публикацию oborudovanie.json и обновите страницу.");
    }
  }
  let storedMode = null;
  try { storedMode = localStorage.getItem("checklist_mode_v2"); } catch (_) {}
  let mode = params.get("mode") || storedMode || "complex";
  const known = availableModes().map(function(item){ return item.id; });
  if (known.indexOf(mode) < 0) mode = "complex";
  let source;
  if (mode === "tt") source = (await import("./embedded/tt.js")).default;
  else if (mode === "bi") source = (await import("./embedded/bi.js")).default;
  else if (mode === "hydro") source = (await import("./embedded/hydro.js")).default;
  else source = (await import("./embedded/complex.js")).default;
  if (mode === "complex" || mode === "housings" || /^k_/.test(String(mode))) {
    window.__EMBEDDED_MODE__ = mode;
    source = source.replace(/if\(window\.parent&&window\.parent!==window&&window\.parent\.__EMBEDDED_MODE__\)\{\s*m=window\.parent\.__EMBEDDED_MODE__;\s*\}/,
      "if(window.__EMBEDDED_MODE__){m=window.__EMBEDDED_MODE__;}");
    source = source.split(NB514_OLD_JS).join(NB514_NEW_JS);
  }
  // Templates were originally authored for srcdoc/iframe embedding. In the standalone
  // runtime their parent window is the application window itself; normalize every
  // legacy bridge before evaluating the template so auth, storage and navigation
  // resolve locally rather than waiting for a non-existent host shell.
  source = source.replaceAll("window.parent", "window");
  // A single status owner replaces four legacy modes' independent badge writers.
  const legacyStatusStart="var __tmhConnectionLabel = document.getElementById('offlineSyncStatus');";
  const legacyStart=source.indexOf(legacyStatusStart);
  const legacyEnd=source.indexOf("const role = identity.profile.role;",legacyStart);
  if(legacyStart<0||legacyEnd<legacyStart||legacyEnd-legacyStart>3000){
    throw new Error("Cannot safely disable duplicate connection indicators");
  }
  source=source.slice(0,legacyStart)+source.slice(legacyEnd);

  source = risk.applyRegistry(source, mode) || source;
  // Daily plan confirms the actual repair location for a known locomotive.
  // Keep the existing equipment registry and operations, but make that
  // assigned place selectable for this specific draft.
  if(source.includes("function kzcRecord(")){
    source=source.replace("function kzcRecord(","function __tmhOriginalKzcRecord(");
    source=source.replace("function __tmhOriginalKzcRecord(",String.raw`
function kzcRecord(type,number){
 const rec=__tmhOriginalKzcRecord(type,number);
 const p=typeof STATE!=="undefined"?STATE.__tmhPlanAssignment:null;
 const cleanNumber=v=>String(v||"").replace(/^0+(?=\d)/,"");
 if(!rec||!p||p.series!==type||cleanNumber(p.number)!==cleanNumber(number)||!p.location)return rec;
 return {...rec,places:[...new Set([...(rec.places||[]),p.location])]};
}
function __tmhOriginalKzcRecord(`);
  }
  // All native modes already validate manual mileage; replace only the minimum source.
  if((source.match(/function getMileageFromData\s*\(/g)||[]).length!==1)throw Error("Не найден единый контроль пробега");
  source=source.replace(/function getMileageFromData\s*\(/,"function __tmhExcelMileage(");
  source=source.replace(/function isValidMileage\s*\(/,"function __tmhOldMileageValidation(");
  source=source.replace(/function getMileageError\s*\(/,"function __tmhOldMileageError(");
  const mileageNative=String.raw`
function getMileageFromData(type,number){
 const initial=__tmhExcelMileage(type,number);
 if(window.__TMH_DEVELOPER_PREVIEW__)return initial;
 return window.TMHAuth?.getFleetMileageMinimum?.(window.__TMH_STORAGE_UID,type,number,initial)??initial;
}
function getMileageError(value,type,number){
 const s=String(value??"").trim();
 if(!/^\d{1,9}$/.test(s))return "Введите корректный пробег в километрах";
 const v=Number(s),min=getMileageFromData(type,number);
 if(min!==null&&min!==undefined&&v<min)return "Пробег не может быть меньше "+Number(min).toLocaleString("ru-RU")+" км";
 if((min===null||min===undefined)&&v<=0)return "Пробег должен быть больше 0";
 return null;
}
function __tmhMileageLock(value,type,number){
 if(window.__TMH_DEVELOPER_PREVIEW__||typeof STATE==="undefined"||!STATE.general)return;
 if(STATE.general.type!==type||String(STATE.general.number)!==String(number))return;
 const min=getMileageFromData(type,number),v=String(value??"").trim();
 const blocked=!!type&&!!number&&v!==""&&min!=null&&/^\d+$/.test(v)&&Number(v)<min;
 const root=document.getElementById("equipRoot");
 if(root){root.inert=blocked;if(blocked)root.setAttribute("aria-disabled","true");else root.removeAttribute("aria-disabled");}
}
function isValidMileage(value,type,number){
 const valid=getMileageError(value,type,number)===null;
 __tmhMileageLock(value,type,number);
 return valid;
}
function __tmhMileagePaint(){
 if(window.__TMH_DEVELOPER_PREVIEW__||typeof STATE==="undefined"||!STATE.general)return;
 const g=STATE.general,root=document.getElementById("generalGrid");
 __tmhMileageLock(g.mileage,g.type,g.number);
 const input=root?.querySelector('input[placeholder^="Введите пробег"]');if(!input)return;
 const minimum=getMileageFromData(g.type,g.number);
 let hint=root.querySelector("#tmhMileageMinimumHint");
 if(!hint){hint=document.createElement("div");hint.id="tmhMileageMinimumHint";hint.style.cssText="font-size:12px;color:var(--ink-dim,#64748b);margin:4px 0";input.after(hint);}
 hint.textContent=minimum==null?"":"Минимально допустимый пробег: "+Number(minimum).toLocaleString("ru-RU")+" км";
 hint.hidden=minimum==null;
 const err=input.value&&g.type&&g.number?getMileageError(input.value,g.type,g.number):null;
 input.classList.toggle("error",!!err);input.dataset.mileInvalid=err?"1":"";
 const field=input.parentElement?.querySelector(".error-hint");
 if(field){field.textContent=err||"";field.style.display=err?"block":"none";}
}
function __tmhPlanPaint(){
 if(window.__TMH_DEVELOPER_PREVIEW__||typeof STATE==="undefined"||!STATE.__tmhPlanAssignment)return;
 const root=document.getElementById("generalGrid"),p=STATE.__tmhPlanAssignment,g=STATE.general||{};
 if(!root)return;
 let note=root.querySelector("#tmhPlanAssignmentNote");
 if(!note){note=document.createElement("div");note.id="tmhPlanAssignmentNote";note.style.cssText="grid-column:1/-1;padding:10px;border:1px solid var(--line,#cfe0f0);border-radius:8px;font-size:13px";root.prepend(note);}
 const matches=String(g.type||"")===p.series&&String(g.number||"").replace(/^0+(?=\d)/,"")===String(p.number).replace(/^0+(?=\d)/,"")&&String(g.place||"").toUpperCase()===p.location;
 const known=typeof kzcRecord==="function"&&!!kzcRecord(p.series,p.number);
 note.textContent="Назначение № "+p.id+" · "+p.series+" № "+p.number+" · "+p.location+" · "+p.repair+
 (!known?" · Локомотив отсутствует в справочнике формы. Сообщите разработчику.":!matches?" · Данные изменены: этот осмотр не будет засчитан до восстановления назначенных данных.":"");
 note.style.color=matches&&known?"var(--ink,#18324a)":"#a72424";
}
function __tmhStampMileageSnapshot(snapshot){
 if(!window.__TMH_DEVELOPER_PREVIEW__&&typeof window.__TMH_STAMP_MILEAGE__==="function"){
   try{
     const stats=computeStats();
     if(typeof __tmhActTechnicalReady==="function"&&!__tmhActTechnicalReady())window.__TMH_STAMP_MILEAGE__(snapshot,{...stats,systemActValid:false});
     else window.__TMH_STAMP_MILEAGE__(snapshot,stats);
   }catch(e){console.warn("Mileage completion not recorded",e);}
 }
 return snapshot;
}
`;
  source=source.replace("function __tmhExcelMileage(",mileageNative+"\nfunction __tmhExcelMileage(");
  // Paint minimum after each native general-data render; never modify the employee's entered value.
  const renderPattern=/function renderGeneral\s*\(/;
  if(renderPattern.test(source)){
    source=source.replace(renderPattern,"function __tmhRenderGeneralMileage(");
    source=source.replace("function __tmhRenderGeneralMileage(","function renderGeneral(){var result=__tmhRenderGeneralMileage.apply(this,arguments);__tmhMileagePaint();__tmhPlanPaint();return result;}\nfunction __tmhRenderGeneralMileage(");
  }

  // Risk-zone handoff occurs AFTER signed-in draft restoration in startApp.
  {
    const startMark="async function startApp(";
    const pos=source.indexOf(startMark);
    if(pos<0||source.indexOf(startMark,pos+1)>=0)throw new Error("Risk handoff: ambiguous startApp");
    const handoff=RISK_SELECTION_RUNTIME+"\n"+"\nvar __tmhRiskRequest=readRiskSelection(window.location.search);\nfunction __tmhApplyPendingRiskSelection(){\n  if(!__tmhRiskRequest)return 'none';\n  var sel=__tmhRiskRequest;\n  var result=applyRiskSelection(STATE,sel,typeof kzcRecord==='function'?kzcRecord:null);\n  if(result.status==='applied')saveState(true);\n  if(result.status==='applied'||result.status==='same'){\n    __tmhRiskRequest=null;\n    try{var url=new URL(window.location.href);\n      url.searchParams.delete('riskSeries');url.searchParams.delete('riskNumber');\n      window.history.replaceState(null,'',url.pathname+url.search+url.hash);\n    }catch(error){}\n  }\n  if(result.status==='conflict'){\n    setTimeout(function(){\n      var grid=document.getElementById('generalGrid');\n      if(!grid||document.getElementById('tmhRiskDifferentLoco'))return;\n      var note=document.createElement('div');\n      note.id='tmhRiskDifferentLoco';note.setAttribute('role','alert');\n      note.style.cssText='padding:12px;border:1px solid #d5a027;border-radius:10px;background:#fff3dc;color:#704900;margin:0 0 12px;font:14px/1.5 system-ui';\n      note.textContent='Вы выбрали '+sel.series+' № '+sel.number+'. Здесь уже сохранён другой электровоз. Его данные не изменены. Для нового осмотра используйте «Начать новый», предварительно убедившись, что прежний сохранён в облаке.';\n      grid.prepend(note);\n    },0);\n  }\n  return result.status;\n}\n";
    source=source.slice(0,pos)+handoff+source.slice(pos);
    const start=source.indexOf(startMark);
    const section=source.slice(start,start+3600);
    const typeRx=/const type\s*=\s*STATE\.general\.type\s*\|\|\s*'';/;
    const match=typeRx.exec(section);
    if(!match)throw new Error("Risk handoff: general state initialization not found");
    const insertAt=start+match.index;
    source=source.slice(0,insertAt)+"__tmhApplyPendingRiskSelection();\n"+source.slice(insertAt);
  }

  // Preserve all photos independently of the 30 legacy columns on the first
  // photo worksheet. Never export before photo compression and IndexedDB sync.
  if(mode === "complex" || mode === "housings" || /^k_/.test(String(mode)) || mode==="tt" || mode==="bi" || mode==="hydro") {
    const exportStart=/async function exportWithPhotos\(\)\s*\{\s*try\s*\{\s*await __psReady\(\);\s*\}\s*catch\s*\(e\)\s*\{\s*\}/;
    if(!exportStart.test(source))throw new Error("Cannot safely install photo export guard: start missing");
    source=source.replace(exportStart,
      "async function exportWithPhotos(){"+
      "try{if(window.__tmhPhotoPending>0)throw new Error('Фотографии ещё обрабатываются: '+window.__tmhPhotoPending+'. Дождитесь окончания загрузки.');"+
      "await __psEnsureCloudReady();}catch(e){showToast('⚠️ Экспорт отменён: '+String(e.message||e));return;}");
    const photoHook="function updatePhotoRequirementForField(";
    if(source.split(photoHook).length!==2)throw new Error("Photo processing guard anchor unavailable");
    source=source.replace(photoHook,
      "window.__tmhPhotoPending=0;\n"+
      "var __tmhOriginalCompressImage=compressImage;\n"+
      "compressImage=function(file,maxSize,quality,callback){"+
      "window.__tmhPhotoPending++;"+
      "var done=function(result){try{callback(result);}finally{window.__tmhPhotoPending--;}};"+
      "try{return __tmhOriginalCompressImage(file,maxSize,quality,done);}catch(e){window.__tmhPhotoPending--;throw e;}};\n"+
      photoHook);
    const archiveAnchor=source.includes("const buf=await wb.xlsx.writeBuffer();")
      ?"const buf=await wb.xlsx.writeBuffer();"
      :"const buffer = await workbook.xlsx.writeBuffer();";
    const bookName=archiveAnchor.startsWith("const buf=")?"wb":"workbook";
    if(source.split(archiveAnchor).length!==2)throw new Error("Photo archive export anchor unavailable");
    source=source.replace(archiveAnchor,"const __tmhPhotoCount=await __tmhCreatePhotoArchive("+bookName+",STATE.values,EQUIPMENT);\n"+archiveAnchor);
    // Android Chrome may still be starting the download after click().
    // Revoking the blob URL synchronously can yield a truncated/cancelled file.
    source=source.replaceAll("URL.revokeObjectURL(url);","setTimeout(function(){URL.revokeObjectURL(url);},30000);");
    // A filled general header is not a completed inspection. In particular,
    // hydro can have zero selected equipment and previously reported 100%.
    const originalComputeMarker="async function exportWithPhotos()";
    const originalStatsMarker="function updateStats()";
    if(source.split(originalStatsMarker).length!==2)throw new Error("Cannot verify checklist completion logic");
    source=source.replace(originalComputeMarker,
      "var __tmhBaseComputeStats=computeStats;"+
      "computeStats=function(){var s=__tmhBaseComputeStats();"+
      "if(!Number.isSafeInteger(Number(s.totalInstances))||Number(s.totalInstances)<1||Number(s.totalFields)<=6){"+
      "return Object.assign({},s,{percent:0,scopeNotSelected:true});}return s;};\n"+
      "var __tmhBaseUpdateStats=updateStats;"+
      "updateStats=function(){__tmhBaseUpdateStats();var s=computeStats();"+
      "var b=document.getElementById('btnExport');"+
      "if(b){var pc=0;for(var iid in STATE.values){var obj=STATE.values[iid];if(!obj)continue;"+
      "for(var key in obj){if(key.slice(-6)==='_photo'&&obj[key])pc++;}}"+
      "b.textContent='📷 Экспорт Excel · '+pc+' фото';"+
      "if(window.__tmhPhotoPending>0)b.title='Фото обрабатываются: '+window.__tmhPhotoPending;"+
      "}"+
      "if(b&&s.percent<100){b.disabled=true;b.title=s.scopeNotSelected?"+
      "'Сначала выберите оборудование и секции для осмотра':'Экспорт разрешён после 100% заполнения обязательных операций';}};\n"+
      originalComputeMarker);
    const guardAnchor="await __psEnsureCloudReady();}catch(e){showToast(";
    if(!source.includes(guardAnchor))throw new Error("Photo guard not installed");
    const tryBoundary="return;}"+ "\\n";
    // Insert at the start of the existing exporter after the photo recovery guard.
    const statGuard="var __tmhExportStats=computeStats();"+
      "if(__tmhExportStats.percent!==100||__tmhExportStats.totalInstances<1){"+
      "showToast('⚠️ Экспорт невозможен: заполнено '+__tmhExportStats.percent+'%. Проверьте выбранное оборудование, секции и обязательные фото.');return;}"+
      "if(typeof __tmhOfflineSaveChain!=='undefined'&&__tmhOfflineSaveChain)"+
      "{await __tmhOfflineSaveChain;if(typeof __tmhOfflineSaveError!=='undefined'&&__tmhOfflineSaveError){"+
      "showToast('⚠️ Ошибка локального сохранения. Экспорт отменён.');return;}}";
    const exportPosition=source.indexOf("async function exportWithPhotos(){");
    const guardPosition=source.indexOf("await __psEnsureCloudReady();",exportPosition);
    const guardEnd=source.indexOf("return;}",guardPosition);
    if(exportPosition<0||guardPosition<exportPosition||guardEnd<guardPosition||guardEnd-guardPosition>200){
      throw new Error("Completion guard installation point missing");
    }
    source=source.slice(0,guardEnd+8)+statGuard+source.slice(guardEnd+8);
    if(!source.includes("var __tmhExportStats=computeStats();"))throw new Error("Completion guard not inserted");
    const exportFunction="async function exportWithPhotos()";
    if(source.split(exportFunction).length!==2)throw new Error("Photo exporter missing");
    source=source.replace(exportFunction,PHOTO_ARCHIVE_RUNTIME+"\n"+exportFunction);
  }
  // Phase 1 rollout: notices are intentionally disabled. Keep underlying
  // checklist answers and existing stored records; do not delete user data.
  if (mode === "complex" || mode === "housings" || /^k_/.test(String(mode))) {
    const exportAnchor = "const wb=new ExcelJS.Workbook();";
    if (source.split(exportAnchor).length !== 2) throw new Error("Act Excel verification hook unavailable");
    source = source.replace(exportAnchor,
      "var __tmhVerifiedActExportInfo={status:'Проверка недоступна',uploadedAt:'',checklistId:''};\n" +
      "if(typeof window.__TMH_INSPECT_ACT_FOR_EXCEL__==='function'){try{__tmhVerifiedActExportInfo=await window.__TMH_INSPECT_ACT_FOR_EXCEL__();}catch(e){console.warn('Act status for Excel unavailable',e);}}\n" + exportAnchor);
  }
  // Highlight the existing act button only after the native completion reaches 100%.
  if (mode === "complex" || mode === "housings" || /^k_/.test(String(mode))) {
    const statsHook = "function updateStats(){const stats=computeStats();";
    if (source.split(statsHook).length !== 2) throw new Error("Native act readiness hook unavailable");
    source = source.replace(statsHook,
      ACT_READY_UPDATE + "\nfunction updateStats(){const stats=computeStats();__tmhSyncActReady(stats);");
    const headIndex = __tmhFindDocumentHeadClose(source);
    if (headIndex >= 0) source = source.slice(0,headIndex) +
      '<style id="tmhActReadyStyles">' + ACT_READY_STYLE + '</style>' + source.slice(headIndex);
  }
  // Disable obsolete notification presentation during the 15-center pilot.
  // This is presentation-only; never remove answers, photographs or audit records.
  const noticeCss = '<style id="tmhNoticePilotDisabled">'+
    '#toggleNavBtn,#noticeList,.notice-badge,.tmh-notification-control,'+
    '#tmhTayraNoticePanel,#tmhTayraDialog{display:none!important}'+
    '</style>';
  const noticeHead = __tmhFindDocumentHeadClose(source);
  if (noticeHead >= 0) source = source.slice(0,noticeHead) + noticeCss + source.slice(noticeHead);
  // Mandatory system act is installed at the common published-runtime
  // boundary. It applies to built-in and future constructor-created modes,
  // cannot be removed by equipment selection, and participates in the
  // completion percentage and Excel export validation.
  source=source.replaceAll("var snapshot = structuredClone(STATE);","var savedForm=STATE; var snapshot = __tmhStampMileageSnapshot(structuredClone(STATE));")
    .replaceAll("return api.saveOfflineChecklist(LS_KEY, snapshot);",
      "return api.saveOfflineChecklist(LS_KEY,snapshot).then(function(result){window.__TMH_NOTE_FORM_SAVE?.(savedForm,snapshot,result);return result;});");
  source=installSystemAct(source);
  source=installTechnicalReport(source);
  // Retain the already assembled native checklist template for an isolated developer preview.
  // It contains the same operation renderer and registry as the worker form.
  const nativePreviewSource = source;
  window.__TMH_NATIVE_PREVIEW_SOURCE__ = nativePreviewSource;
  source = __tmhAttachCloudBackup(source, mode);
  source = __tmhAttachFooterLayout(source);
  source = injectUnifiedChrome(source, mode);
  source = __tmhAttachHeaderLayout(source);
  // Mount the established developer constructors and Excel reference editor
  // on the standalone checklist route actually served by Render Preview.
  source = attachDeveloperTools(source);
  window.__TMH_ACTIVE_MODE__ = mode;
  const migratedPatches = STANDALONE_PATCHES.map(function(patch) {
    return '<script id="' + patch.id + '">' + patch.code.replaceAll("window.parent", "window") + '</script>';
  }).join("\n");
  const patchBodyCloseIndex = __tmhFindDocumentBodyClose(source);
  if (patchBodyCloseIndex >= 0) {
    source = source.slice(0, patchBodyCloseIndex) + migratedPatches + "</body>" + source.slice(patchBodyCloseIndex + "</body>".length);
  }
  if (mode === "complex" || mode === "housings" || /^k_/.test(String(mode))) {
    const pos = __tmhFindDocumentBodyClose(source);
    if (pos >= 0) source = source.slice(0,pos) +
      '<script id="tmhActReadyMount">' + ACT_READY_MOUNT + '</script>' + source.slice(pos);
  }
  // The personal cabinet is created on demand by the topbar button.
  // Avoid static injected iframe markup: the previous document parser could
  // retain its header but drop its iframe, leaving an unusable overlay.
  // Count time only while the employee actually interacts with the checklist.
  // Persist fractions of seconds so short editing sessions do not round to zero.
  const workerTimer = `<script id="tmhActiveInspectionTimer">
(function(){
 if(window.__TMH_DEVELOPER_PREVIEW__||window.__tmhInspectionTimerInstalled)return;
 window.__tmhInspectionTimerInstalled=true;
 var lastTick=Date.now(),lastTouch=0,lastPersist=Date.now(),dirty=false;
 function state(){
   try{return typeof STATE==='object'&&STATE&&typeof saveState==='function'?STATE:null}
   catch(e){return null}
 }
 function eligible(){return !document.hidden&&!document.body.classList.contains('tmh-app-workspace-open')}
 function touch(event){
   if(!eligible())return;
   var target=event.target;
   if(target?.closest?.('.topbar,.footbar,#tmhCabinetWorkspace,#tmhAppWorkspace,#devMenu'))return;
   var s=state();if(!s)return;
   s.__tmhWorkflow=s.__tmhWorkflow||{};
   var t=s.__tmhWorkflow.timing;
   if(!t)t=s.__tmhWorkflow.timing={startedAt:new Date().toISOString(),activeSeconds:0};
   t.lastInteractionAt=new Date().toISOString();
   var now=Date.now();if(!lastTouch||now-lastTouch>90000)lastTick=now;
   lastTouch=now;dirty=true;
 }
 function tick(){
   var now=Date.now(),delta=Math.max(0,Math.min(15000,now-lastTick));
   lastTick=now;
   if(!lastTouch||!eligible()||delta<=0)return;
   if(now-lastTouch>90000){persist();return;}
   var s=state(),t=s?.__tmhWorkflow?.timing;
   if(!t)return;
   t.activeSeconds=Math.max(0,(Number(t.activeSeconds)||0)+delta/1000);
   t.updatedAt=new Date(now).toISOString();dirty=true;
   if(now-lastPersist>=60000)persist();
 }
 function persist(){
   if(!dirty)return;
   try{var s=state();if(!s)return;saveState(true);dirty=false;lastPersist=Date.now()}
   catch(e){console.warn('Inspection timer save failed',e)}
 }
 document.addEventListener('pointerdown',touch,true);
 document.addEventListener('keydown',touch,true);
 document.addEventListener('input',touch,true);
 document.addEventListener('change',touch,true);
 document.addEventListener('visibilitychange',function(){tick();if(document.hidden)persist();lastTick=Date.now()});
 window.addEventListener('pagehide',function(){tick();persist()});
 setInterval(tick,2500);
})();
</script>`;
  const timerClose=__tmhFindDocumentBodyClose(source);
  if(timerClose>=0)source=source.slice(0,timerClose)+workerTimer+source.slice(timerClose);
  // Live progress is only small metadata (series, number, mode, percentage,
  // active seconds). Never upload answers/photos as part of this heartbeat.
  const liveProgress = `<script id="tmhLiveCenterProgress">
(function(){
 if(window.__TMH_DEVELOPER_PREVIEW__||window.__tmhProgressInstalled)return;
 window.__tmhProgressInstalled=true;
 var busy=false,lastSuccess='',lastAttempt=0,dirty=false,pushTimer=null;
 // Independent activity clock: some older native forms don't persist the
 // workflow timer into their cloud snapshots. Persist and transmit at least
 // the foreground editing time observed by this live-progress heartbeat.
 var activeKey='',observedSeconds=0,lastTick=Date.now(),lastTouch=0;
 function track(){
   var now=Date.now(),delta=Math.max(0,Math.min(5000,now-lastTick));
   lastTick=now;
   if(document.hidden||document.body.classList.contains('tmh-app-workspace-open')||!lastTouch||now-lastTouch>60000)return;
   observedSeconds+=delta/1000;
   try{
     if(typeof STATE==='object'&&STATE){
       STATE.__tmhWorkflow=STATE.__tmhWorkflow||{};
       var t=STATE.__tmhWorkflow.timing||
         (STATE.__tmhWorkflow.timing={startedAt:new Date(now).toISOString(),activeSeconds:0});
       t.activeSeconds=Math.max(Number(t.activeSeconds)||0,observedSeconds);
       t.lastInteractionAt=new Date(lastTouch).toISOString();
       t.updatedAt=new Date(now).toISOString();
     }
   }catch(e){}
 }
 function observe(){
   if(document.hidden||document.body.classList.contains('tmh-app-workspace-open'))return;
   try{
     if(typeof STATE!=='object'||!STATE||!STATE.general)return;
     var key=String(STATE.general.type||'')+'/'+String(STATE.general.number||'')+'/'+String(STATE.__tmhPlanAssignment?.id||'');
     if(!STATE.general.type||!STATE.general.number)return;
     if(activeKey!==key){
       activeKey=key;
       observedSeconds=Number(STATE.__tmhWorkflow?.timing?.activeSeconds)||0;
       lastTick=Date.now();
     }
     track();lastTouch=Date.now();dirty=true;
     if(pushTimer)clearTimeout(pushTimer);
     pushTimer=setTimeout(()=>{pushTimer=null;void push()},3000);
   }catch(e){}
 }
 function fingerprint(v){return JSON.stringify(v)}
 function snapshot(){
  try{
   if(typeof STATE!=='object'||!STATE||typeof computeStats!=='function')return null;
   var general=STATE.general||{},type=String(general.type||'').trim(),number=String(general.number||'').trim();
   if(!type||!number)return null;
   var stats=computeStats(),pct=Number(stats?.percent);
   if(!Number.isFinite(pct)||pct<0||pct>100)return null;
   track();
   return {assignment:STATE.__tmhPlanAssignment?{id:STATE.__tmhPlanAssignment.id,checklistId:STATE.__tmhPlanAssignment.checklistId,repair:STATE.__tmhPlanAssignment.repair,location:String(general.place||'')}:null,mode:${JSON.stringify(mode)},series:type.slice(0,60),loco_number:number.slice(0,30),
     percent:Math.floor(pct),active_seconds:Math.max(0,Math.floor(Math.max(
       Number(STATE.__tmhWorkflow?.timing?.activeSeconds)||0,observedSeconds)))};
  }catch(e){return null}
 }
 async function push(){
  if(busy||!navigator.onLine||document.hidden||window.__TMH_DEVELOPER_PREVIEW__)return;
  var current=snapshot();if(!current)return;if(current.assignment&&(!lastTouch||Date.now()-lastTouch>35000||document.body.classList.contains('tmh-app-workspace-open')))return;
  var digest=fingerprint(current);
  if(digest===lastSuccess&&!dirty)return;
  if(Date.now()-lastAttempt<6000)return;
  lastAttempt=Date.now();busy=true;
  try{
   // The checklist can run as an embedded form. Authentication lives in
   // the parent application, not always in this iframe's global window.
   var api=window.TMHAuth||null;
   if(!api){
     try{if(window.parent!==window && window.parent.location.origin===location.origin)
       api=window.parent.TMHAuth||null;}catch(e){}
   }
   if(!api){
     try{if(window.top!==window&&window.top.location.origin===location.origin)
       api=window.top.TMHAuth||null;}catch(e){}
   }
   if(!api){
     // The document has been rewritten: reload the shared authenticated
     // module before giving up, rather than silently dropping the heartbeat.
     await import('/prototype/supabase-auth.js');
     api=window.TMHAuth||null;
   }
   if(!api)throw Error('Авторизация формы пока недоступна');
   var client=api.client||(typeof api.getClient==='function'?await api.getClient():null);
   if(!client)throw Error('Клиент синхронизации не готов');
   var session=await client.auth.getSession();
   if(session.error)throw session.error;
   var uid=session?.data?.session?.user?.id;
   if(!uid)throw Error('Нет действующей онлайн-сессии');
   var planned=current.assignment,result;
   if(planned){
     result=await client.rpc('tmh_test_center_plan_push_live',{p_assignment:Number(planned.id),p_checklist:planned.checklistId,p_mode:current.mode,p_series:current.series,p_number:current.loco_number,p_location:planned.location,p_repair:planned.repair,p_percent:current.percent,p_seconds:Math.min(31536000,current.active_seconds)});
     if(result.error)throw result.error;
     if(result.data!==true)return;
   }else{
     var legacy={...current};delete legacy.assignment;
     result=await client.from('center_checklist_progress').upsert({owner_id:uid,...legacy,updated_at:new Date().toISOString()},{onConflict:'owner_id,mode,series,loco_number'});
     if(result.error)throw result.error;
   }
   lastSuccess=digest;dirty=false;
   window.__TMH_LAST_LIVE_PROGRESS__={percent:current.percent,sentAt:Date.now(),mode:current.mode};
  }catch(error){
   console.warn('Center progress will retry after connectivity is restored',error);
  }
  finally{busy=false}
 }
 function mark(event){
   var node=event.target;
   if(node?.closest?.('.topbar,.footbar,#tmhCabinetWorkspace,#tmhAppWorkspace,#devMenu'))return;
   observe();
 }
 document.addEventListener('pointerdown',mark,true);
 document.addEventListener('keydown',mark,true);
 document.addEventListener('change',mark,true);
 document.addEventListener('input',mark,true);
 document.addEventListener('click',mark,true);
 window.addEventListener('online',()=>{lastAttempt=0;void push()});
 setInterval(()=>{track();void push()},10000);
 setTimeout(()=>{void push()},5000);
})();
</script>`;
  const liveClose=__tmhFindDocumentBodyClose(source);
  if(liveClose>=0)source=source.slice(0,liveClose)+liveProgress+source.slice(liveClose);
  const compactStripScript = '<script id="tmhCompactControlStrip">(function(){var expectsRoute=' + JSON.stringify(mode === "complex" || mode === "housings" || /^k_/.test(String(mode))) + ';function mount(){var bar=document.getElementById("tmhUnifiedModeSwitch");if(!bar)return false;var userInfo=document.getElementById("userInfo");if(userInfo&&userInfo.parentNode&&bar.nextElementSibling!==userInfo)userInfo.parentNode.insertBefore(bar,userInfo);var theme=document.getElementById("themeSwitch");var route=document.getElementById("btnRouteView");return !!theme;}var observer=new MutationObserver(function(){if(mount()&&(!expectsRoute||document.getElementById("btnRouteView")))observer.disconnect();});observer.observe(document.documentElement,{childList:true,subtree:true});if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();setTimeout(function(){mount();observer.disconnect();},1800);})();<\/script>';
  const compactStripClose = __tmhFindDocumentBodyClose(source);
  if (compactStripClose >= 0) source = source.slice(0, compactStripClose) + compactStripScript + "</body>" + source.slice(compactStripClose + "</body>".length);
  if (window.__tmhBootTimer) {
    clearTimeout(window.__tmhBootTimer);
    window.__tmhBootTimer = null;
  }
  // document.write replaces the bootstrap document; retain PWA metadata in the final document
  // so Chrome/Safari continue to associate the standalone checklist with its manifest.
  if (!/<link\b[^>]*rel=["']manifest["']/i.test(source)) {
    source = source.replace(/<head([^>]*)>/i, '<head$1><link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#0a5eb0"><link rel="apple-touch-icon" href="/icon-192.png">');
  }
  // Preserve authenticated Supabase bridge across the old template's
  // document.open/write replacement. Progress reports must use the same
  // employee session as the currently displayed checklist.
  const employeeAuthBridge = window.TMHAuth || null;
  window.__TMH_STAMP_MILEAGE__=stampMileageSnapshot;
  document.open();
  document.write(source);
  document.close();
  if (employeeAuthBridge) {
    window.TMHAuth = employeeAuthBridge;
    window.TMHAuthReady = Promise.resolve(employeeAuthBridge);
  }
  window.__TMH_STAMP_MILEAGE__=stampMileageSnapshot;
  const refreshMileage=()=>{if(!document.hidden&&navigator.onLine!==false)void window.TMHAuth?.refreshFleetMileage?.();};
  window.addEventListener("online",refreshMileage);
  document.addEventListener("visibilitychange",refreshMileage);
  window.addEventListener("tmh-mileage-updated",event=>{
    if(event.detail?.userId!==window.__TMH_STORAGE_UID)return;
    try{if(typeof __tmhMileagePaint==="function")__tmhMileagePaint();if(typeof updateStats==="function")updateStats();}catch{}
  });
  setInterval(refreshMileage,30000);
  const responsiveStyle=document.createElement("style");
  responsiveStyle.id="tmhResponsiveChecklistV2";responsiveStyle.textContent=`
    #generalGrid>*{min-width:0}#generalGrid input,#generalGrid select{max-width:100%;box-sizing:border-box}
    @media(max-width:640px){#generalGrid input,#generalGrid select,#generalGrid textarea{font-size:16px;min-width:0}.rz-advisor-top{padding:10px}.rz-advisor-fields{gap:6px}.rz-advisor-result{padding:9px;gap:6px;min-width:0;grid-template-columns:minmax(0,1fr)}.rz-advisor-result>.btn{min-height:42px;width:100%;box-sizing:border-box;white-space:normal}.rz-advisor-result-main strong{overflow-wrap:anywhere}#tmhConnectionBadge{max-width:130px}.tmh-footer-main>.btn,.tmh-footer-main>#btnFindUnfilled{min-height:46px;font-size:11px;line-height:1.2}.tmh-footer-more-grid>.btn{min-height:44px}}
    @media(max-width:350px){.rz-advisor-fields{grid-template-columns:minmax(0,1fr)}}
  `;document.head.append(responsiveStyle);
  const connectionStyle=document.createElement("style");
  connectionStyle.id="tmhStandaloneConnectionStyle";
  connectionStyle.textContent=CONNECTION_STYLES;
  document.head.append(connectionStyle);
  mountChecklistConnectionStatus(window,document);
  // document.open/write may reset the document realm and its globals; restore
  // the exact native template for the constructor's isolated preview.
  window.__TMH_NATIVE_PREVIEW_SOURCE__ = nativePreviewSource;
  // Share the native OK/NOK example renderer with the draft preview.
  const examplePatch = STANDALONE_PATCHES.find((p) => p.id === "__OKNOK_EXAMPLES_V1__");
  window.__TMH_NATIVE_PREVIEW_EXAMPLE_PATCH__ = examplePatch ? examplePatch.code.replaceAll("window.parent", "window") : "";
}
main().catch(function(error) {
  console.error("Unified checklist runtime failed", error);
  document.body.innerHTML = '<main style="max-width:720px;margin:10vh auto;padding:24px;font:16px/1.5 system-ui"><h1>Не удалось открыть чек-лист</h1><p></p><a href="./prototype/checklist/">Вернуться к приложению</a></main>';
  const paragraph = document.querySelector("main p");
  if (paragraph) paragraph.textContent = String(error && error.message || error);
});
