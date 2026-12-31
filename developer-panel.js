(function(){
'use strict';
const KEY='cabinet_developer_config_v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+(window.crypto&&crypto.randomUUID?crypto.randomUUID().replace(/-/g,'').slice(0,10):Math.random().toString(36).slice(2,12));
const BUILTIN_CHECKLISTS=[{id:'native-bi',mode:'bi',builtin:true,title:'БИ · ПО МСУД-015',subtitle:'Проверка программного обеспечения системы управления',icon:'▤',fieldOverrides:[]},{id:'native-complex',mode:'complex',builtin:true,title:'Комплексный чек-лист',subtitle:'Полный осмотр оборудования электровоза',icon:'▦',fieldOverrides:[]},{id:'native-housings',mode:'housings',builtin:true,title:'КМБ · Кожуха',subtitle:'Осмотр кожухов оборудования электровоза',icon:'▧',fieldOverrides:[]},{id:'native-tt',mode:'tt',builtin:true,title:'Тяговый трансформатор',subtitle:'Осмотр тягового трансформатора при ТР-50',icon:'ϟ',fieldOverrides:[]},{id:'native-hydro',mode:'hydro',builtin:true,title:'Гидродемпферы',subtitle:'Осмотр гидродемпферов при ТР-50/ТР-250',icon:'⌁',fieldOverrides:[]}];
let cfg={version:3,equipment:[],checklists:[],nativeChecklists:clone(BUILTIN_CHECKLISTS)},publishedSnapshot=null,kind='equipment',selected=0,dirty=false,examples={items:{}},exampleFilter='',riskWb=null,riskSheet='',riskPage=0,riskDirty=false,riskNodeView=false;
function auth(){const a=window.__CABINET_AUTH__;return a&&a.userId&&a.role==='developer';}
function status(s){$('dpStatus').textContent=s;}
function clone(v){return JSON.parse(JSON.stringify(v));}
function normalize(x){if(!x||typeof x!=='object')throw Error('Некорректный JSON');const saved=Array.isArray(x.nativeChecklists)?x.nativeChecklists:[];const map=new Map(BUILTIN_CHECKLISTS.map(v=>[v.id,clone(v)]));saved.forEach(v=>{if(v&&v.id&&map.has(v.id))map.set(v.id,{...map.get(v.id),...v,builtin:true});});return {version:3,equipment:Array.isArray(x.equipment)?x.equipment:[],checklists:Array.isArray(x.checklists)?x.checklists:[],nativeChecklists:Array.from(map.values())};}
async function load(){
 let local=null;try{local=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
 try{
  const response=await fetch('./oborudovanie.json',{cache:'no-store'});
  if(!response.ok)throw Error('Файл конфигурации пока не опубликован');
  const remote=normalize(await response.json());publishedSnapshot=clone(remote);
  if(local){
   const draft=normalize(local);
   const merge=(published,localItems)=>{
    const map=new Map((published||[]).map(x=>[x.id,x]));
    (localItems||[]).forEach(x=>map.set(x.id,x));
    return Array.from(map.values());
   };
   cfg={version:3,equipment:merge(remote.equipment,draft.equipment),checklists:merge(remote.checklists,draft.checklists),nativeChecklists:Array.isArray(draft.nativeChecklists)?merge(normalize(remote).nativeChecklists,draft.nativeChecklists):normalize(remote).nativeChecklists,updated:draft.updated||remote.updated};
   status('Загружена публикация и объединён локальный черновик');
  }else{cfg=normalize(remote);status('Загружена опубликованная конфигурация');}
 }catch(e){
  if(local){cfg=normalize(local);status('Сеть недоступна: загружен локальный черновик; сравнение с публикацией недоступно');}
  else{cfg=normalize({version:3,equipment:[],checklists:[],nativeChecklists:[]});status('Создана пустая конфигурация');}
 }
}
function save(){cfg.version=3;cfg.updated=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(cfg));dirty=false;status('Черновик сохранён на этом устройстве');renderList();}
function validateConfig(){
 const errors=[],warnings=[];
 const checkIds=(items,label)=>{const seen=new Set();(items||[]).forEach((x,i)=>{const id=String(x.id||'').trim();if(!id)errors.push(label+' №'+(i+1)+': не задан идентификатор');else if(seen.has(id))errors.push(label+': повторяется идентификатор «'+id+'»');else seen.add(id);if(!String(x.title||'').trim())errors.push(label+' '+(id||('#'+(i+1)))+': не задано название');});};
 checkIds(cfg.equipment,'Оборудование');checkIds(cfg.checklists,'Чек-лист');
 const equipmentIds=new Set((cfg.equipment||[]).map(x=>String(x.id||'').trim()).filter(Boolean));
 (cfg.nativeChecklists||[]).forEach(x=>{if(!x.title)errors.push('Встроенный чек-лист '+x.mode+': не задано название');const nativePairs=new Set();const nativeEquipmentIds=new Set((x.equipmentOverrides||[]).map(eq=>String(eq.equipmentId||'')));(x.fieldOverrides||[]).forEach((f,i)=>{const equipmentId=String(f.equipmentId||'').trim(),key=String(f.key||'').trim(),label=String(f.label||'').trim(),pair=equipmentId+'::'+key;if(!equipmentId)errors.push('Чек-лист «'+x.title+'»: у настройки поля не задан ID оборудования');else if(nativeEquipmentIds.size&&!nativeEquipmentIds.has(equipmentId))errors.push('Чек-лист «'+x.title+'», поле «'+(label||key||('#'+(i+1)))+'»: оборудование не найдено в загруженной структуре');if(!key)errors.push('Чек-лист «'+x.title+'»: у настройки поля не задан ключ');else if(nativePairs.has(pair))errors.push('Чек-лист «'+x.title+'»: повторяется связка оборудования и ключа «'+pair+'»');else nativePairs.add(pair);if(!label)errors.push('Чек-лист «'+x.title+'», поле '+(key||('#'+(i+1)))+': не задано название');if(f.options?.length&&f.ok?.some(v=>!f.options.includes(v)))warnings.push('Чек-лист «'+x.title+'», поле '+key+': допустимое значение отсутствует среди вариантов');});});
 (cfg.equipment||[]).forEach(x=>validateFields(x.fields||[],'Оборудование «'+(x.title||x.id)+'»',errors,warnings));
 (cfg.checklists||[]).forEach(x=>{
  (x.equipment||[]).forEach(id=>{if(!equipmentIds.has(String(id)))errors.push('Чек-лист «'+(x.title||x.id)+'»: не найдено оборудование «'+id+'»');});
  validateFields(x.fields||[],'Чек-лист «'+(x.title||x.id)+'»',errors,warnings);
 });
 return {errors,warnings};
}
function validateFields(fields,owner,errors,warnings){
 const keys=new Set();
 (fields||[]).forEach((f,i)=>{
  const key=String(f.key||'').trim(),label=String(f.label||'').trim();
  if(!key)errors.push(owner+', поле №'+(i+1)+': не задан ключ');
  else if(keys.has(key))errors.push(owner+': повторяется ключ поля «'+key+'»');else keys.add(key);
  if(!label)errors.push(owner+', поле '+(key||('#'+(i+1)))+': не задано название');
  if((f.type||'select')==='select'&&(!Array.isArray(f.options)||!f.options.length))errors.push(owner+', поле «'+(label||key)+'»: у списка нет вариантов');
  if((f.ok||[]).some(v=>!(f.options||[]).includes(v)))warnings.push(owner+', поле «'+(label||key)+'»: правильное значение отсутствует среди вариантов');
 });
}
function publishDiff(){
 if(!publishedSnapshot)return ['Опубликованная версия не загружена — сравнение изменений недоступно.'];
 const lines=[],count=(label,before,after)=>{const a=new Map((before||[]).map(x=>[String(x.id||''),x])),b=new Map((after||[]).map(x=>[String(x.id||''),x]));let added=0,removed=0,changed=0;(after||[]).forEach(x=>{const old=a.get(String(x.id||''));if(!old)added++;else if(JSON.stringify(old)!==JSON.stringify(x))changed++;});(before||[]).forEach(x=>{if(!b.has(String(x.id||'')))removed++;});if(added||removed||changed)lines.push(label+': добавлено '+added+', изменено '+changed+', удалено '+removed);};
 count('Оборудование',publishedSnapshot.equipment,cfg.equipment);count('Пользовательские чек-листы',publishedSnapshot.checklists,cfg.checklists);count('Встроенные чек-листы',publishedSnapshot.nativeChecklists,cfg.nativeChecklists);
 const oldNative=new Map((publishedSnapshot.nativeChecklists||[]).map(x=>[x.id,x]));
 (cfg.nativeChecklists||[]).forEach(x=>{const old=oldNative.get(x.id);if(!old)return;const a=new Map((old.fieldOverrides||[]).map(f=>[String(f.equipmentId)+'::'+String(f.key),f])),b=new Map((x.fieldOverrides||[]).map(f=>[String(f.equipmentId)+'::'+String(f.key),f]));let added=0,removed=0,changed=0;b.forEach((v,k)=>{if(!a.has(k))added++;else if(JSON.stringify(a.get(k))!==JSON.stringify(v))changed++;});a.forEach((v,k)=>{if(!b.has(k))removed++;});if(added||removed||changed)lines.push('  '+x.title+': настроек проверок +'+added+' / изменено '+changed+' / удалено '+removed);});
 return lines.length?lines:['Изменений относительно опубликованной версии не обнаружено.'];
}
async function publish(){if(!auth()){alert('Публикация доступна только разработчику.');return;}if(!confirm('Перед публикацией проверьте изменения:\n\n'+publishDiff().join('\n')+'\n\nПродолжить публикацию?'))return;const check=validateConfig();if(check.errors.length){status('Публикация остановлена: найдены ошибки конфигурации');alert('Исправьте ошибки перед публикацией:\\n\\n'+check.errors.join('\\n'));return;}if(check.warnings.length&&!confirm('Есть предупреждения:\\n\\n'+check.warnings.join('\\n')+'\\n\\nПродолжить публикацию?'))return;const client=window.__CABINET_SUPABASE__;if(!client){status('Нет подключения к авторизации Supabase');return;}const button=$('dpPublish');button.disabled=true;status('Публикация…');try{const {data,error}=await client.functions.invoke('developer-config-publish',{body:{config:cfg}});if(error)throw error;if(!data?.ok)throw new Error(data?.error||'Не удалось опубликовать конфигурацию');cfg.updated=data.updatedAt||new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(cfg));publishedSnapshot=clone(cfg);dirty=false;if(typeof window.__REFRESH_PUBLISHED_DEVELOPER_CONFIG__==='function'){try{await window.__REFRESH_PUBLISHED_DEVELOPER_CONFIG__();}catch(refreshError){console.warn('Конфигурация опубликована, но локальное обновление не удалось:',refreshError);}}status('Опубликовано в prilogenia-dev · '+(data.commit||'commit создан').slice(0,10));}catch(e){let message=e?.message||'Ошибка публикации';try{if(e?.context?.json){const body=await e.context.json();message=body.error||message;}}catch(_){}status('Публикация не выполнена: '+message);}finally{button.disabled=false;}}
async function loadExamples(){
 const r=await fetch('./examples.json?t='+Date.now(),{cache:'no-store'});
 if(!r.ok)throw Error('Не удалось загрузить examples.json');
 const j=await r.json();if(!j||!j.items||typeof j.items!=='object')throw Error('Некорректный индекс примеров');
 examples=j;return j;
}
function exampleUrl(path){return 'https://raw.githubusercontent.com/volchonok16161-droid/prilogenia-dev/main/'+String(path||'').split('/').map(encodeURIComponent).join('/');}
async function publishExample(key,side,file){
 const client=window.__CABINET_SUPABASE__;if(!client)throw Error('Нет подключения к серверу авторизации');
 const dataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=()=>reject(Error('Не удалось прочитать изображение'));r.readAsDataURL(file);});
 const {data,error}=await client.functions.invoke('developer-config-publish',{body:{action:'examples',operation:'save',key,side,dataBase64:dataUrl}});
 if(error)throw error;if(!data?.ok)throw Error(data?.error||'Публикация фото не выполнена');
 await loadExamples();status('Фото опубликовано · '+key+' · '+side.toUpperCase());renderExamples();
}
async function removeExample(key,side,ask=true){
 if(ask&&!confirm('Удалить фото «'+side.toUpperCase()+'» для '+key+'?'))return;
 const client=window.__CABINET_SUPABASE__;if(!client)throw Error('Нет подключения к серверу авторизации');
 const {data,error}=await client.functions.invoke('developer-config-publish',{body:{action:'examples',operation:'remove',key,side}});
 if(error)throw error;if(!data?.ok)throw Error(data?.error||'Удаление не выполнено');
 await loadExamples();status('Фото удалено · '+key);renderExamples();
}
let exSelectedMode='complex',exSelectedEquipment='',exSelectedField='';
const exNativeSchemaCache={},exNativeSchemaLoading={};
async function exEnsureNativeSchema(mode){
 if(exNativeSchemaCache[mode])return exNativeSchemaCache[mode];
 if(exNativeSchemaLoading[mode])return exNativeSchemaLoading[mode];
 exNativeSchemaLoading[mode]=(async()=>{
  const frame=document.createElement('iframe');
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-12000px;top:0;width:1200px;height:900px;visibility:hidden;pointer-events:none;border:0';
  document.body.appendChild(frame);
  try{
   const response=await fetch('./checklists/'+mode+'-native.html',{cache:'no-store'});
   if(!response.ok)throw Error('Не удалось получить структуру чек-листа');
   const markup=await response.text();
   const nativeConfig=(cfg.nativeChecklists||[]).find(x=>x.mode===mode)||null;
   const safeConfig=JSON.stringify(nativeConfig).replace(/</g,'\\u003c');
   const auth=JSON.stringify(window.__CABINET_AUTH__||null).replace(/</g,'\\u003c');
   const doc='<!doctype html><html><head><meta charset="utf-8"><base href="'+location.href.replace(/[^/]*$/,'')+'"><link rel="stylesheet" href="./checklists/'+mode+'-native.css"><script>window.__NATIVE_CHECKLIST_EDITOR_CONFIG__='+safeConfig+';window.__CABINET_AUTH__='+auth+';</script></head><body>'+markup+'<script src="./checklists/'+mode+'-native.js"></script></body></html>';
   await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=()=>reject(Error('Не удалось запустить схему чек-листа'));frame.srcdoc=doc;});
   const api=frame.contentWindow?.__NATIVE_CHECKLIST_EDITORS__?.[mode];
   if(!api?.getSchemaForType)throw Error('Чек-лист не предоставил структуру операций');
   const schema=api.getSchemaForType();
   if(!Array.isArray(schema)||!schema.length)throw Error('В чек-листе пока нет доступных операций');
   const photoSchema=schema.map(group=>({...group,fields:(group.fields||[]).filter(field=>field&&!field.hidden)}));
   (nativeConfig?.additionalFields||[]).filter(field=>field&&field.key&&!field.hidden).forEach(field=>{let group=photoSchema.find(item=>item.id===field.equipmentId);if(!group){group={id:field.equipmentId,title:field.equipmentTitle||field.equipmentId,fields:[]};photoSchema.push(group);}group.fields.push({key:field.key,label:field.label||field.key,hint:field.hint||''});});
   exNativeSchemaCache[mode]=photoSchema;
   return schema;
  }finally{if(!exNativeSchemaCache[mode])frame.remove();}
 })().catch(error=>{delete exNativeSchemaLoading[mode];throw error;});
 return exNativeSchemaLoading[mode];
}
const EX_MODES=[{mode:'complex',title:'Комплексный чек-лист',family:'cx'},{mode:'bi',title:'БИ · ПО МСУД-015',family:'bi'},{mode:'housings',title:'КМБ · Кожуха',family:'cx'},{mode:'hydro',title:'Гидродемпферы',family:'hy'},{mode:'tt',title:'Тяговый трансформатор',family:'tt'}];
function exModes(){return EX_MODES.concat((cfg.checklists||[]).map(x=>({mode:'custom:'+x.id,title:x.title||'Новый чек-лист',family:'cx',customId:x.id})));}
function exMode(){return exModes().find(x=>x.mode===exSelectedMode)||exModes()[0]||EX_MODES[0];}
function exSchema(){
 const mode=exMode();
 if(mode.customId){
  const item=(cfg.checklists||[]).find(x=>x.id===mode.customId);
  if(!item)return [];
  return (item.equipment||[]).map(id=>{const eq=(cfg.equipment||[]).find(x=>x.id===id);return eq?{id:eq.id,title:eq.title,fields:(eq.fields||[]).filter(f=>f&&f.key&&!f.hidden).map(f=>({key:f.key,label:f.label,hint:f.hint||''}))}:null;}).filter(Boolean);
 }
 const cached=exNativeSchemaCache[exSelectedMode];if(cached)return cached;
 const api=window.__NATIVE_CHECKLIST_EDITORS__?.[exSelectedMode];
 if(api&&api.mode===exSelectedMode){try{return api.getSchema()||[];}catch(e){}}
 const item=(cfg.nativeChecklists||[]).find(x=>x.mode===exSelectedMode);
 if(!item)return [];
 const groups=item.equipmentOverrides||[];
 return groups.map(eq=>({id:eq.equipmentId,title:eq.title,fields:(item.fieldOverrides||[]).filter(f=>f.equipmentId===eq.equipmentId).map(f=>({key:f.key,label:f.label,hint:f.hint||''}))})).concat((item.additionalFields||[]).reduce((a,f)=>{let g=a.find(x=>x.id===f.equipmentId);if(!g){g={id:f.equipmentId,title:f.equipmentId,fields:[]};a.push(g);}g.fields.push({key:f.key,label:f.label,hint:f.hint||''});return a;},[]));
}
function exBaseKey(){return exSelectedEquipment&&exSelectedField?exMode().family+'|'+exSelectedEquipment+'|'+exSelectedField:'';}
function exDecodeHint(k){const f=String(k).split('|')[2]||'',p=f.split('__hint_')[1]||'';try{return decodeURIComponent(escape(atob(p.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-p.length%4)%4))));}catch(e){return p.replace(/[_-]+/g,' ');}}
function renderExamples(){
 const modes=exModes(),mode=exMode(),schema=exSchema(),groups=schema.filter(x=>x&&x.id),group=groups.find(x=>x.id===exSelectedEquipment)||groups[0],fields=group?(group.fields||[]).filter(f=>f&&f.key):[];
 if(group&&!groups.some(x=>x.id===exSelectedEquipment))exSelectedEquipment=group.id;
 if(!fields.some(f=>f.key===exSelectedField))exSelectedField=fields[0]?.key||'';
 const base=exBaseKey(),it=examples.items[base]||{},labels=it._labels||{};
 const allKeys=Object.keys(examples.items||{}),hintKeys=base?allKeys.filter(k=>k.startsWith(base+'__hint_')&&String(k.split('|')[2]||'').includes('__hint_')):[];
 const escAttr=esc;
 const photoCard=(key,side,title,custom=false)=>{
  const data=examples.items[key]||{},path=data[side],label=custom?title:(labels[side]||title);
  return '<div class="dp-card dp-example-photo" style="min-width:0"><div style="font-weight:700;font-size:16px">'+esc(label)+'</div><div style="min-height:145px;display:flex;align-items:center;justify-content:center;margin:10px 0;background:#111;border-radius:10px;overflow:hidden">'+(path?'<img src="'+esc(exampleUrl(path))+'" alt="'+esc(label)+'" style="width:100%;max-height:210px;object-fit:contain" loading="lazy">':'<span class="muted">Фото ещё не добавлено</span>')+'</div><label class="dp-upload-photo" style="display:block;padding:12px;border:1px dashed var(--dp-border,#777);border-radius:8px;cursor:pointer">📷 '+(path?'Заменить фотографию':'Загрузить фотографию')+'<input type="file" accept="image/jpeg,.jpg,.jpeg" data-ex-upload="'+escAttr(key)+'" data-side="'+side+'" style="display:block;margin-top:8px;max-width:100%"></label>'+(custom?'<button type="button" data-ex-delete-custom="'+esc(key)+'" style="margin-top:10px">Удалить дополнительную кнопку</button>': '<label style="display:block;margin-top:12px">Название кнопки<input type="text" maxlength="60" data-ex-label="'+side+'" value="'+esc(label)+'"></label><button type="button" data-ex-rename="'+side+'" style="margin-top:8px">Сохранить название</button>')+(path?'<button type="button" data-ex-remove="'+esc(key)+'" data-side="'+side+'" style="margin:8px 0 0 8px">Удалить фото</button>':'')+'</div>';
 };
 const selectedField=fields.find(f=>f.key===exSelectedField);
 const search=exampleFilter.trim().toLocaleLowerCase('ru');
 const allOps=groups.flatMap(g=>(g.fields||[]).map(f=>({group:g,field:f})));
 const searchResults=search?allOps.filter(x=>(x.group.title+' '+x.field.label+' '+x.field.hint).toLocaleLowerCase('ru').includes(search)).slice(0,30):[];
 $('dpEditor').innerHTML='<div class="dp-card"><h3>Фото OK / NOK для операций</h3><p class="muted">Выберите чек-лист, оборудование и операцию по понятному названию. Здесь можно добавить или заменить фотографии правильного и неправильного состояния.</p><div class="dp-grid"><div><label>1. Чек-лист</label><select id="dpExMode">'+modes.map(m=>'<option value="'+m.mode+'" '+(m.mode===exSelectedMode?'selected':'')+'>'+esc(m.title)+'</option>').join('')+'</select></div><div><label>2. Оборудование</label><select id="dpExEquipment" '+(!groups.length?'disabled':'')+'>'+groups.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===exSelectedEquipment?'selected':'')+'>'+esc(g.title)+'</option>').join('')+'</select></div><div style="grid-column:1/-1"><label>3. Операция / проверка</label><select id="dpExField" '+(!fields.length?'disabled':'')+'>'+fields.map(f=>'<option value="'+esc(f.key)+'" '+(f.key===exSelectedField?'selected':'')+'>'+esc(f.label||f.key)+'</option>').join('')+'</select></div></div>'+(groups.length?'':'<div style="margin-top:14px;padding:14px;border:1px solid var(--dp-border,#777);border-radius:10px"><b>Получаем операции чек-листа…</b><p class="muted">Список формируется автоматически из структуры выбранного чек-листа.</p></div>')+'</div>'+
 (base&&selectedField?'<div class="dp-card"><div style="font-size:18px;font-weight:700">'+esc(group.title)+'</div><h3 style="margin:6px 0">'+esc(selectedField.label||selectedField.key)+'</h3>'+(selectedField.hint?'<p class="muted">'+esc(selectedField.hint)+'</p>':'')+'<div class="dp-grid">'+photoCard(base,'ok','OK — правильное состояние')+photoCard(base,'nok','NOK — неправильное состояние')+'</div></div><div class="dp-card"><h3>Дополнительные фото-кнопки для этой операции</h3><p class="muted">Например: «До ремонта», «После ремонта», «Место дефекта». Для каждой кнопки можно загрузить отдельную фотографию.</p><div class="dp-grid">'+hintKeys.map(k=>photoCard(k,'ok','📷 '+exDecodeHint(k),true)).join('')+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><input id="dpExNewHint" maxlength="60" placeholder="Название новой кнопки, например «После ремонта»"><button type="button" id="dpExAddHint">＋ Добавить фото-кнопку</button></div></div>':'')+
 (searchResults.length?'<div class="dp-card"><h3>Результаты поиска операций</h3>'+searchResults.map(x=>'<button type="button" data-ex-jump-eq="'+esc(x.group.id)+'" data-ex-jump-field="'+esc(x.field.key)+'" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px">'+esc(x.group.title)+' · '+esc(x.field.label)+'</button>').join('')+'</div>':'')+
 '<div class="dp-card"><label>Найти операцию по названию</label><input id="dpExSearch" placeholder="Введите часть названия операции" value="'+esc(exampleFilter)+'"><p class="muted">Доступно групп оборудования: '+groups.length+' · операций: '+allOps.length+'.</p></div>';
 $('dpExMode').onchange=e=>{exSelectedMode=e.target.value;exSelectedEquipment='';exSelectedField='';renderExamples();};
 $('dpExEquipment')?.addEventListener('change',e=>{exSelectedEquipment=e.target.value;exSelectedField='';renderExamples();});
 $('dpExField')?.addEventListener('change',e=>{exSelectedField=e.target.value;renderExamples();});

 if(!exMode().customId&&!exSchema().length){const pendingMode=exSelectedMode;exEnsureNativeSchema(pendingMode).then(()=>{if(exSelectedMode===pendingMode)renderExamples();}).catch(error=>{status('Не удалось автоматически получить операции: '+(error.message||error));});}
 $('dpExSearch').oninput=e=>{exampleFilter=e.target.value;renderExamples();const x=$('dpExSearch');x.focus();x.setSelectionRange(x.value.length,x.value.length);};
 $('dpEditor').querySelectorAll('[data-ex-jump-eq]').forEach(b=>b.onclick=()=>{exSelectedEquipment=b.dataset.exJumpEq;exSelectedField=b.dataset.exJumpField;exampleFilter='';renderExamples();});
 $('dpEditor').querySelectorAll('[data-ex-rename]').forEach(b=>b.onclick=async()=>{const side=b.dataset.exRename,input=$('dpEditor').querySelector('[data-ex-label="'+side+'"]');try{const api=window.__OKNOK_API__;if(!api?.rename)throw Error('Сервис фото-подсказок недоступен');await api.rename(base,side,input.value);await loadExamples();renderExamples();status('Название кнопки сохранено');}catch(e){alert('Не удалось сохранить название: '+(e.message||e));}});
 $('dpEditor').querySelectorAll('[data-ex-upload]').forEach(el=>el.onchange=async()=>{const file=el.files?.[0];if(!file)return;if(file.type!=='image/jpeg'){alert('Для загрузки выберите фотографию в формате JPG/JPEG.');el.value='';return;}if(file.size>3.5*1024*1024){alert('Размер фото не должен превышать 3,5 МБ.');el.value='';return;}el.disabled=true;status('Загрузка фотографии…');try{await publishExample(el.dataset.exUpload,el.dataset.side,file);}catch(e){status('Ошибка загрузки фото: '+(e.message||e));alert('Не удалось загрузить фото: '+(e.message||e));}finally{el.disabled=false;}});
 $('dpEditor').querySelectorAll('.dp-upload-photo').forEach(zone=>{zone.addEventListener('dragover',e=>{e.preventDefault();zone.style.background='rgba(40,130,220,.16)';});zone.addEventListener('dragleave',()=>{zone.style.background='';});zone.addEventListener('drop',e=>{e.preventDefault();zone.style.background='';const input=zone.querySelector('input[type=file]');if(e.dataTransfer.files?.length){try{const dt=new DataTransfer();dt.items.add(e.dataTransfer.files[0]);input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));}catch(err){alert('Не удалось принять файл. Нажмите на область и выберите фото.');}}});});
 $('dpEditor').querySelectorAll('[data-ex-remove]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await removeExample(b.dataset.exRemove,b.dataset.side);}catch(e){alert('Не удалось удалить фото: '+(e.message||e));}finally{b.disabled=false;}});
 $('dpEditor').querySelectorAll('[data-ex-delete-custom]').forEach(b=>b.onclick=async()=>{if(!confirm('Удалить дополнительную кнопку и её фотографию?'))return;b.disabled=true;try{await removeExample(b.dataset.exDeleteCustom,'ok',false); }catch(e){alert('Не удалось удалить кнопку: '+(e.message||e));}finally{b.disabled=false;}});
 $('dpExAddHint')?.addEventListener('click',()=>{const label=$('dpExNewHint').value.trim();if(!label){alert('Введите название кнопки.');return;}const token=btoa(unescape(encodeURIComponent(label))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const key=base+'__hint_'+token;if(examples.items[key]){alert('Кнопка с таким названием уже существует.');return;}examples.items[key]={};renderExamples();status('Кнопка добавлена. Теперь загрузите для неё фотографию.');});
}
async function ensureExcelJS(){
 if(window.ExcelJS)return window.ExcelJS;
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';script.onload=resolve;script.onerror=()=>reject(Error('Не удалось загрузить ExcelJS'));document.head.appendChild(script);});
 if(!window.ExcelJS)throw Error('Библиотека ExcelJS не загрузилась');return window.ExcelJS;
}
async function loadRiskWorkbook(file){
 const ExcelJS=await ensureExcelJS();let buffer;
 if(file)buffer=await file.arrayBuffer();
 else{const response=await fetch('./checklists/zona_riska.xlsx?v='+Date.now(),{cache:'no-store'});if(!response.ok)throw Error('Не удалось загрузить checklists/zona_riska.xlsx');buffer=await response.arrayBuffer();}
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(buffer);if(!wb.worksheets.length)throw Error('В книге нет листов');
 const required=['Комплексный','КМБ','ТТ','БИ','Гидродемпферы','Узлы','Места осмотра','Пробег'];const missing=required.filter(name=>!wb.getWorksheet(name));if(missing.length)throw Error('В книге отсутствуют обязательные листы: '+missing.join(', '));
 riskWb=wb;riskSheet=wb.worksheets[0].name;riskPage=0;riskDirty=false;renderRisk();
 status('Книга загружена · листов: '+wb.worksheets.length);
}
function riskCellValue(cell){if(cell.value==null)return '';if(typeof cell.value==='object')return cell.text||'';return String(cell.value);}
function riskNodeSchema(ws){
 const match={sheet:-1,series:-1,number:-1,depot:-1,mode:-1,nodes:-1,comment:-1};let header=1;
 const norm=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9№]/g,'');
 for(let r=1;r<=Math.min(ws.rowCount,10);r++){const vals=[];ws.getRow(r).eachCell({includeEmpty:true},(c,n)=>vals[n]=riskCellValue(c));const m={...match};vals.forEach((v,i)=>{const x=norm(v);if(m.sheet<0&&/(чек|лист)/.test(x))m.sheet=i;if(m.series<0&&/сери/.test(x))m.series=i;if(m.number<0&&/(номер|№)/.test(x))m.number=i;if(m.depot<0&&/(приписк|депо)/.test(x))m.depot=i;if(m.mode<0&&/(режим|действ)/.test(x))m.mode=i;if(m.nodes<0&&/узл/.test(x))m.nodes=i;if(m.comment<0&&/(коммент|примеч)/.test(x))m.comment=i;});if(m.nodes>=0){Object.assign(match,m);header=r;break;}}
 if(match.nodes<0){Object.assign(match,{sheet:1,series:2,number:3,depot:4,mode:5,nodes:6,comment:7});header=1;}
 return {cols:match,header};
}
function renderRiskNodeRules(ws){
 const schema=riskNodeSchema(ws),c=schema.cols,fields=[['sheet','Чек-лист / лист',c.sheet],['series','Серия',c.series],['number','Номер локомотива',c.number],['depot','Приписка / депо',c.depot],['mode','Действие',c.mode],['nodes','Узлы (через ;)',c.nodes],['comment','Комментарий',c.comment]].filter(x=>x[2]>=1);
 const rows=[];for(let r=schema.header+1;r<=ws.rowCount;r++){const vals=fields.map(x=>riskCellValue(ws.getCell(r,x[2])));if(vals.some(Boolean))rows.push(r);}
 let html='<div class="dp-card"><h3>Правила осмотра узлов</h3><p>Редактор работает с листом «Узлы» исходной книги. Пустая серия, номер или приписка означает отсутствие ограничения по этому параметру. Для действия «Кроме» указанные узлы исключаются; «Только» ограничивает осмотр перечисленными узлами.</p><p class="muted">Строка заголовков: '+schema.header+'. Найдено правил: '+rows.length+'.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button id="dpNodeBack" type="button">К обычной таблице Excel</button><button id="dpNodeAdd" type="button" class="primary">Добавить правило</button></div></div>';
 html+='<div class="dp-card"><div class="dp-risk-table-wrap"><table class="dp-risk-table"><thead><tr><th>Строка</th>'+fields.map(x=>'<th>'+esc(x[1])+'</th>').join('')+'<th>Действие</th></tr></thead><tbody>';
 const checklistNames=['Комплексный','КМБ','ТТ','БИ','Гидродемпферы'];
 for(const r of rows){html+='<tr><th>'+r+'</th>';for(const [key,label,col] of fields){const val=riskCellValue(ws.getCell(r,col));if(key==='mode')html+='<td><select data-node-r="'+r+'" data-node-c="'+col+'"><option value="only" '+(!/кроме|искл|без|не\s/i.test(val)?'selected':'')+'>Только</option><option value="except" '+(/кроме|искл|без|не\s/i.test(val)?'selected':'')+'>Кроме</option></select></td>';else if(key==='sheet'){const names=checklistNames.slice();if(val&&!names.includes(val))names.push(val);html+='<td><select data-node-r="'+r+'" data-node-c="'+col+'"><option value="" '+(!val?'selected':'')+'>Все чек-листы</option>'+names.map(n=>'<option value="'+esc(n)+'" '+(val===n?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></td>';}else html+='<td><input data-node-r="'+r+'" data-node-c="'+col+'" value="'+esc(val)+'"></td>';}html+='<td><button type="button" data-node-delete="'+r+'">Очистить</button></td></tr>';}
 html+='</tbody></table></div></div><div class="dp-card"><p class="muted">Изменения записываются в лист «Узлы» книги Excel и публикуются общей кнопкой «Опубликовать книгу». Строки не удаляются физически — очистка исключает правило из обработки, сохраняя структуру книги.</p></div>';
 $('dpEditor').innerHTML=html;
 $('dpNodeBack').onclick=()=>{riskNodeView=false;renderRisk();};
 $('dpNodeAdd').onclick=()=>{const r=Math.max(ws.rowCount,schema.header)+1;fields.forEach(([key],i)=>{const col=fields[i][2];ws.getCell(r,col).value=key==='mode'?'Только':'';});riskDirty=true;renderRiskNodeRules(ws);status('Добавлено новое правило — не забудьте опубликовать книгу');};
 $('dpEditor').querySelectorAll('[data-node-r]').forEach(el=>el.onchange=()=>{const r=Number(el.dataset.nodeR),col=Number(el.dataset.nodeC);ws.getCell(r,col).value=el.tagName==='SELECT'?(el.value==='except'?'Кроме':'Только'):el.value;riskDirty=true;status('Изменения правил пока не опубликованы');});
 $('dpEditor').querySelectorAll('[data-node-delete]').forEach(el=>el.onclick=()=>{const r=Number(el.dataset.nodeDelete);fields.forEach(x=>ws.getCell(r,x[2]).value=null);riskDirty=true;renderRiskNodeRules(ws);status('Правило очищено — не забудьте опубликовать книгу');});
}
function renderRisk(){
 if(!riskWb){$('dpEditor').innerHTML='<div class="dp-card"><h3>Справочник зон риска и локомотивов</h3><p>Загрузите текущую книгу <b>checklists/zona_riska.xlsx</b>. Все листы и их структура сохраняются; можно менять значения ячеек, добавлять строки и публиковать обновлённую книгу.</p><button id="dpRiskLoad" type="button">Загрузить опубликованную книгу</button><label style="display:block;margin-top:12px">Или открыть файл Excel с устройства<input id="dpRiskFile" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label></div>'; 
 $('dpRiskLoad').onclick=async()=>{try{status('Загрузка книги…');await loadRiskWorkbook();}catch(e){status('Ошибка: '+e.message);alert(e.message);}};
 $('dpRiskFile').onchange=async()=>{const file=$('dpRiskFile').files[0];if(file)try{await loadRiskWorkbook(file);}catch(e){alert(e.message);}};return;}
 const ws=riskWb.getWorksheet(riskSheet)||riskWb.worksheets[0];riskSheet=ws.name;
 if(ws.name==='Узлы'){
  const nav='<div class="dp-card"><h3>Лист «Узлы»</h3><p>Можно редактировать правила в понятном виде или вернуться к исходной сетке Excel.</p><button id="dpNodeView" type="button" class="primary">Открыть редактор правил</button></div>';
  if(riskNodeView){renderRiskNodeRules(ws);return;}
  // Кнопка редактора добавляется после отрисовки обычной таблицы.
 }else{riskNodeView=false;}

 const totalRows=ws.rowCount||0,totalCols=Math.min(ws.columnCount||0,24),pageSize=60,pages=Math.max(1,Math.ceil(totalRows/pageSize)),start=riskPage*pageSize+1,end=Math.min(totalRows,start+pageSize-1);
 const summaries=riskWb.worksheets.map(sh=>'<option value="'+esc(sh.name)+'" '+(sh.name===riskSheet?'selected':'')+'>'+esc(sh.name)+' · '+sh.rowCount+' строк</option>').join('');
 let table='<div class="dp-risk-table-wrap"><table class="dp-risk-table"><thead><tr><th>Строка</th>'+Array.from({length:totalCols},(_,c)=>'<th>'+c+1+'</th>').join('')+'</tr></thead><tbody>';
 for(let r=start;r<=end;r++){table+='<tr><th>'+r+'</th>';for(let c=1;c<=totalCols;c++){const cell=ws.getCell(r,c),v=riskCellValue(cell),locked=cell.value&&typeof cell.value==='object'&&('formula'in cell.value||'sharedFormula'in cell.value);table+='<td><input data-risk-r="'+r+'" data-risk-c="'+c+'" value="'+esc(v)+'" '+(locked?'disabled title="Формула — редактирование отключено"':'')+'></td>';}table+='</tr>';}
 table+='</tbody></table></div>';
 $('dpEditor').innerHTML='<div class="dp-card"><h3>Зоны риска · справочник локомотивов · пробег</h3><p>Редактируется исходная Excel-книга целиком. Листы «Комплексный», «КМБ», «ТТ», «БИ», «Гидродемпферы» задают списки локомотивов и приписок; «Узлы» — правила осмотра; «Места осмотра» — площадки; «Пробег» — минимальные значения. Остальные листы также сохраняются.</p><div class="dp-grid"><div><label>Лист Excel</label><select id="dpRiskSheet">'+summaries+'</select></div><div><label>Файл</label><div><button id="dpRiskReload" type="button">Перезагрузить с сайта</button> <button id="dpRiskImport" type="button">Открыть файл</button><input id="dpRiskFile2" type="file" accept=".xlsx" hidden></div></div></div><p class="muted">'+esc(ws.name)+' · '+totalRows+' строк · '+totalCols+' столбцов · страница '+(riskPage+1)+'/'+pages+(riskDirty?' · есть несохранённые изменения':'')+'</p><div style="display:flex;gap:8px;align-items:center;margin:10px 0"><button id="dpRiskPrev" type="button" '+(riskPage===0?'disabled':'')+'>← Назад</button><button id="dpRiskNext" type="button" '+(riskPage>=pages-1?'disabled':'')+'>Далее →</button><button id="dpRiskExport" type="button">Скачать Excel</button><button id="dpRiskPublish" class="primary" type="button">Опубликовать книгу</button></div></div>'+table+'<div class="dp-card"><p class="muted">Показаны строки '+start+'–'+end+'. Формульные ячейки заблокированы. После публикации приложение перечитает обновлённую книгу при следующем открытии чек-листа.</p></div>';
 $('dpRiskSheet').onchange=()=>{riskSheet=$('dpRiskSheet').value;riskPage=0;renderRisk();};
 if(ws.name==='Узлы'){const card=document.createElement('div');card.className='dp-card';card.innerHTML='<h3>Структурированный редактор</h3><p>Редактирование правил по серии, номеру, приписке, действию и списку узлов.</p><button id="dpNodeView" type="button" class="primary">Открыть редактор правил</button>';const ed=$('dpEditor');ed.insertBefore(card,ed.firstChild);$('dpNodeView').onclick=()=>{riskNodeView=true;renderRisk();};}

 $('dpRiskPrev').onclick=()=>{riskPage=Math.max(0,riskPage-1);renderRisk();};
 $('dpRiskNext').onclick=()=>{riskPage=Math.min(pages-1,riskPage+1);renderRisk();};
 $('dpRiskReload').onclick=async()=>{if(riskDirty&&!confirm('Отбросить несохранённые изменения и загрузить опубликованную книгу?'))return;try{await loadRiskWorkbook();}catch(e){alert(e.message);}};
 $('dpRiskImport').onclick=()=>$('dpRiskFile2').click();
 $('dpRiskFile2').onchange=async()=>{const file=$('dpRiskFile2').files[0];if(file)try{await loadRiskWorkbook(file);}catch(e){alert(e.message);}};
 $('dpEditor').querySelectorAll('[data-risk-r]').forEach(input=>input.onchange=()=>{const cell=ws.getCell(Number(input.dataset.riskR),Number(input.dataset.riskC)),old=cell.value,v=input.value;cell.value=typeof old==='number'&&v.trim()!==''&&Number.isFinite(Number(v))?Number(v):v;riskDirty=true;status('Изменения книги пока не опубликованы');});
 $('dpRiskExport').onclick=async()=>{try{const buf=await riskWb.xlsx.writeBuffer();const blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='zona_riska.xlsx';a.click();URL.revokeObjectURL(url);}catch(e){alert('Не удалось сформировать Excel: '+e.message);}};
 function validateRiskNodeRules(ws){
 const schema=riskNodeSchema(ws),c=schema.cols,errors=[],warnings=[],allowedSheets=new Set((ws.workbook.worksheets||[]).map(x=>String(x.name||'').replace(/ё/g,'е').trim().toLowerCase()).filter(x=>x&&x!=='узлы'));
 const norm=v=>String(v==null?'':v).replace(/ё/g,'е').replace(/\\s+/g,' ').trim().toLowerCase();
 const compact=v=>norm(v).replace(/\\s+/g,'');
 const normSeries=v=>String(v==null?'':v).replace(/\\s+/g,'').toUpperCase().replace(/Ё/g,'Е').replace(/[ABCEHKMOPT X]/g,ch=>({A:'А',B:'В',C:'С',E:'Е',H:'Н',K:'К',M:'М',O:'О',P:'Р',T:'Т',X:'Х'}[ch]||ch));
 const allowedSeries=new Set(['2ЭС5К','3ЭС5К','4ЭС5К']);
 const placesWs=ws.workbook.getWorksheet('Места осмотра');
 const knownDepots=new Set();
 if(placesWs){for(let rr=1;rr<=placesWs.rowCount;rr++){const value=riskCellValue(placesWs.getCell(rr,1)).trim();if(!value)continue;if(rr===1&&/(приписк|депо)/i.test(value))continue;knownDepots.add(norm(value));}}
 const seen=new Map(),rulesForConflict=[];
 const checklistSheets=[['Комплексный','Комплексный'],['КМБ','КМБ'],['ТТ','ТТ'],['БИ','БИ'],['Гидродемпферы','Гидродемпферы']];
 const catalogCache=new Map();
 const nodeNorm=v=>String(v==null?'':v).toLowerCase().replace(/ё/g,'е').replace(/[\\s\\u00a0]+/g,'');
 const nodeMatches=(candidate,rule)=>{
  if(!rule||rule.length<3)return false;
  let at=candidate.indexOf(rule);
  while(at>=0){
   const before=at?candidate.charAt(at-1):'',after=candidate.charAt(at+rule.length);
   const digit=c=>c>='0'&&c<='9';
   if((!before||!digit(before)||!digit(rule.charAt(0)))&&(!after||!digit(after)||!digit(rule.charAt(rule.length-1))))return true;
   at=candidate.indexOf(rule,at+1);
  }
  return false;
 };
 const readNodeCatalog=sheetName=>{
  if(catalogCache.has(sheetName))return catalogCache.get(sheetName);
  const values=[],source=ws.workbook.getWorksheet(sheetName);
  if(source)for(let rr=1;rr<=source.rowCount;rr++)source.getRow(rr).eachCell(cell=>{const v=riskCellValue(cell).trim();if(v)values.push(nodeNorm(v));});
  const configItems=(typeof cfg!=='undefined'&&Array.isArray(cfg.equipment))?cfg.equipment:[];
  configItems.forEach(item=>{
   const applies=!Array.isArray(item.checklists)||!item.checklists.length||item.checklists.indexOf('complex')>=0;
   if(applies)[item.title,item.id].concat((item.fields||[]).map(field=>field.label)).forEach(v=>{if(v)values.push(nodeNorm(v));});
  });
  catalogCache.set(sheetName,values);return values;
 };
 const checkNodeCoverage=(sheetValue,nodes)=>{
  const selected=sheetValue&&!norm(sheetValue).startsWith('все')?checklistSheets.filter(x=>norm(x[0])===norm(sheetValue)).map(x=>x[1]):checklistSheets.map(x=>x[1]);
  const catalogs=selected.map(readNodeCatalog),missing=[];
  nodes.forEach(name=>{
   const rule=nodeNorm(name);
   if(!catalogs.some(catalog=>catalog.some(candidate=>nodeMatches(candidate,rule))))missing.push(name);
  });
  return missing;
 };
 const registryCache=new Map();
 const readRegistry=sheetName=>{
  if(registryCache.has(sheetName))return registryCache.get(sheetName);
  const registryWs=ws.workbook.getWorksheet(sheetName),entries=[];
  if(!registryWs){registryCache.set(sheetName,null);return null;}
  let header=1,cols={series:-1,number:-1,depot:-1};
  const headerNorm=v=>String(v||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9№]/g,'');
  for(let rr=1;rr<=Math.min(registryWs.rowCount,10);rr++){
   const found={series:-1,number:-1,depot:-1};
   registryWs.getRow(rr).eachCell({includeEmpty:true},(cell,col)=>{
    const value=headerNorm(riskCellValue(cell));
    if(found.series<0&&/сери/.test(value))found.series=col;
    if(found.number<0&&/(номер|№)/.test(value))found.number=col;
    if(found.depot<0&&/(приписк|депо)/.test(value))found.depot=col;
   });
   if(found.number>=0){header=rr;cols=found;break;}
  }
  if(cols.number<0)cols={series:1,number:2,depot:3};
  for(let rr=header+1;rr<=registryWs.rowCount;rr++){
   const ser=cols.series>=1?riskCellValue(registryWs.getCell(rr,cols.series)).trim():'';
   const num=cols.number>=1?riskCellValue(registryWs.getCell(rr,cols.number)).trim():'';
   const dep=cols.depot>=1?riskCellValue(registryWs.getCell(rr,cols.depot)).trim():'';
   if(ser||num)entries.push({series:normSeries(ser),number:num,depot:dep});
  }
  registryCache.set(sheetName,entries);return entries;
 };
 const splitNumbers=v=>String(v||'').split(/[;,\\s]+/).filter(Boolean);
 const registryMatches=(cell,n)=>{
  const candidate=String(n);
  for(const part of splitNumbers(cell)){
   if(part===candidate)return true;
   const range=/^(\\d+)\\s*[-–—]\\s*(\\d+)$/.exec(part);
   if(range&&Number(candidate)>=Number(range[1])&&Number(candidate)<=Number(range[2]))return true;
  }
  return !cell;
 };
 const checkNumberCoverage=(sheetName,seriesValue,numberValue,depotValue)=>{
  const registry=readRegistry(sheetName);if(!registry)return null;
  const targetSeries=seriesValue?normSeries(seriesValue):'';
  const targetDepot=norm(depotValue),tokens=splitNumbers(numberValue),results=[];
  for(const token of tokens){
   const range=/^(\\d+)[-–—](\\d+)$/.exec(token);
   const from=range?Number(range[1]):Number(token),to=range?Number(range[2]):Number(token);
   let found=false,depotFound=false,hasDepotData=false;
   for(let n=from;n<=to&&n-from<=20000;n++){
    registry.forEach(entry=>{
     if((!targetSeries||entry.series===targetSeries)&&registryMatches(entry.number,n)){
      found=true;
      if(entry.depot){hasDepotData=true;if(norm(entry.depot)===targetDepot)depotFound=true;}
     }
    });
   }
   results.push({token,found,depotMismatch:!!(found&&targetDepot&&hasDepotData&&!depotFound)});
  }
  return results;
 };
 for(let r=schema.header+1;r<=ws.rowCount;r++){
  const get=k=>c[k]>=1?riskCellValue(ws.getCell(r,c[k])).trim():'';
  const sheet=get('sheet'),series=get('series'),number=get('number'),depot=get('depot'),mode=get('mode'),nodes=get('nodes');
  if(![sheet,series,number,depot,mode,nodes,get('comment')].some(Boolean))continue;
  const row='Строка '+r+': ';
  const nodeList=nodes.split(/[;\\n]+/).map(x=>x.trim()).filter(Boolean);
  if(!nodeList.length)errors.push(row+'не указан ни один узел.');
  else{
   const missingNodes=checkNodeCoverage(sheet,nodeList);
   if(missingNodes.length)warnings.push(row+'узлы не удалось сопоставить с каталогом выбранного чек-листа: '+missingNodes.map(x=>'«'+x+'»').join(', ')+'. Проверьте написание и применимость правила.');
  }
  if(sheet&&!norm(sheet).startsWith('все')&&!allowedSheets.has(norm(sheet)))errors.push(row+'лист «'+sheet+'» отсутствует в этой книге Excel.');
  if(series&&!allowedSeries.has(normSeries(series)))errors.push(row+'серия «'+series+'» не поддерживается приложением; допустимы 2ЭС5К, 3ЭС5К, 4ЭС5К.');
  if(depot&&placesWs&&knownDepots.size&&!knownDepots.has(norm(depot)))warnings.push(row+'приписка «'+depot+'» отсутствует в справочнике листа «Места осмотра»; правило может не сработать.');
  if(mode&&!/^(только|кроме|исключить|искл|без|не\\s)/i.test(norm(mode)))errors.push(row+'неизвестное действие «'+mode+'»; используйте «Только» или «Кроме».');
  if(number){
   const selectedSheets=sheet&&!norm(sheet).startsWith('все')?checklistSheets.filter(([label])=>norm(label)===norm(sheet)).map(x=>x[1]):checklistSheets.map(x=>x[1]);
   if(series||selectedSheets.length){
    const checks=selectedSheets.map(name=>({name,coverage:checkNumberCoverage(name,series,number,depot)})).filter(x=>x.coverage);
    if(checks.length){
     const allFound=checks.some(x=>x.coverage.every(y=>y.found));
     if(!allFound)warnings.push(row+'номера «'+number+'» не найдены в реестре локомотивов'+(series?' для серии '+series:'')+' на выбранном листе'+(sheet?' «'+sheet+'»':'ах чек-листов')+'. Проверьте правило.');
     if(depot&&checks.some(x=>x.coverage.some(y=>y.depotMismatch)))warnings.push(row+'приписка «'+depot+'» не совпадает с припиской локомотива в реестре для указанной серии/номеров. Проверьте ограничение.');
    }
   }
   const parts=number.split(/[;,\\s]+/).filter(Boolean);
   for(const part of parts){
    const range=/^(\\d+)[-–—](\\d+)$/.exec(part);
    if(/^\\d+$/.test(part))continue;
    if(range&&Number(range[1])<=Number(range[2]))continue;
    errors.push(row+'некорректный номер или диапазон «'+part+'»; используйте число или диапазон, например 591-620.');
   }
  }
  const isExcept=/^(кроме|искл|без|не\\s)/i.test(norm(mode));
  rulesForConflict.push({row:r,sheet:norm(sheet),series:normSeries(series),number,depot:norm(depot),except:isExcept,nodes:new Set(nodeList.map(nodeNorm))});
  const key=[norm(sheet),compact(series),compact(number),norm(depot),isExcept?'except':'only',nodeList.map(norm).sort().join(';')].join('|');
  if(seen.has(key))warnings.push(row+'похоже на дубликат правила из строки '+seen.get(key)+'.');
  else seen.set(key,r);
  const unique=new Set(nodeList.map(norm));
  if(unique.size!==nodeList.length)warnings.push(row+'в списке узлов есть повторяющиеся названия.');
 }
 const numberRanges=value=>{
  if(!value)return null;
  const out=[];
  splitNumbers(value).forEach(part=>{
   const range=/^(\\d+)[-–—](\\d+)$/.exec(part);
   if(range)out.push([Number(range[1]),Number(range[2])]);
   else if(/^\\d+$/.test(part))out.push([Number(part),Number(part)]);
  });
  return out;
 };
 const scopeContains=(outer,inner)=>{
  if(outer.sheet&&outer.sheet!==inner.sheet)return false;
  if(outer.series&&outer.series!==inner.series)return false;
  if(outer.depot&&outer.depot!==inner.depot)return false;
  const outerRanges=numberRanges(outer.number),innerRanges=numberRanges(inner.number);
  if(!outerRanges)return true;
  if(!innerRanges)return false;
  return innerRanges.every(([lo,hi])=>outerRanges.some(([a,b])=>a<=lo&&b>=hi));
 };
 const scopesOverlap=(a,b)=>{
  if(a.sheet&&b.sheet&&a.sheet!==b.sheet)return false;
  if(a.series&&b.series&&a.series!==b.series)return false;
  if(a.depot&&b.depot&&a.depot!==b.depot)return false;
  const ar=numberRanges(a.number),br=numberRanges(b.number);
  if(ar&&br&&!ar.some(x=>br.some(y=>x[0]<=y[1]&&y[0]<=x[1])))return false;
  return true;
 };
 for(let i=0;i<rulesForConflict.length;i++)for(let j=i+1;j<rulesForConflict.length;j++){
  const a=rulesForConflict[i],b=rulesForConflict[j];
  if(a.except===b.except&&scopeContains(a,b)&&[...b.nodes].every(node=>a.nodes.has(node))&&
     (a.sheet!==b.sheet||a.series!==b.series||a.depot!==b.depot||compact(a.number)!==compact(b.number)||a.nodes.size!==b.nodes.size)){
   warnings.push('Строка '+b.row+' избыточна относительно строки '+a.row+': правило с тем же действием полностью покрывает его условия и узлы. Проверьте, нужно ли оставлять обе записи.');
  }else if(a.except===b.except&&scopeContains(b,a)&&[...a.nodes].every(node=>b.nodes.has(node))&&
     (a.sheet!==b.sheet||a.series!==b.series||a.depot!==b.depot||compact(a.number)!==compact(b.number)||a.nodes.size!==b.nodes.size)){
   warnings.push('Строка '+a.row+' избыточна относительно строки '+b.row+': правило с тем же действием полностью покрывает его условия и узлы. Проверьте, нужно ли оставлять обе записи.');
  }
  const overlap=scopesOverlap(a,b),aContainsB=scopeContains(a,b),bContainsA=scopeContains(b,a);
  if(a.except===b.except&&overlap&&!aContainsB&&!bContainsA){
   const onlyA=[...a.nodes].filter(node=>!b.nodes.has(node));
   const onlyB=[...b.nodes].filter(node=>!a.nodes.has(node));
   if(onlyA.length||onlyB.length)warnings.push('Строки '+a.row+' и '+b.row+': условия частично пересекаются, но ни одно правило не покрывает другое. Для локомотивов из общей части оба правила складываются; дополнительно применяются узлы из обоих списков. Проверьте, что объединённый набор узлов предусмотрен.');
  }
  if(a.except===b.except||!overlap)continue;
  const common=[...a.nodes].filter(node=>b.nodes.has(node));
  if(common.length)warnings.push('Строки '+a.row+' и '+b.row+': пересекающиеся условия и противоположные действия («Только» / «Кроме») для узлов '+common.map(x=>'«'+x+'»').join(', ')+'. Оба правила применяются одновременно: приложение не задаёт приоритет между «Только» и «Кроме», а показывает узел в обеих группах. Уточните условия или удалите противоречие.');
 }
 // Проверяем реальные записи реестров: какие правила одновременно срабатывают на один локомотив.
 const matchRuleNumber=(ruleValue,locomotiveNumber)=>{
  if(!ruleValue)return true;
  const target=String(locomotiveNumber||'').trim();
  if(!target)return false;
  return splitNumbers(ruleValue).some(part=>{
   if(part===target)return true;
   const range=/^(\\d+)[-–—](\\d+)$/.exec(part);
   return !!(range&&/^\\d+$/.test(target)&&Number(target)>=Number(range[1])&&Number(target)<=Number(range[2]));
  });
 };
 const actualConflicts=[];
 checklistSheets.forEach(([sheetName])=>{
  const registry=readRegistry(sheetName)||[];
  registry.forEach(loco=>{
   if(!loco.series||!loco.number)return;
   const matching=rulesForConflict.filter(rule=>
    (!rule.sheet||rule.sheet.startsWith('все')||rule.sheet===norm(sheetName))&&
    (!rule.series||rule.series===loco.series)&&
    matchRuleNumber(rule.number,loco.number)&&
    (!rule.depot||rule.depot===norm(loco.depot))
   );
   const included=new Set(),excluded=new Set();
   matching.forEach(rule=>(rule.except?rule.nodes.forEach(node=>excluded.add(node)):rule.nodes.forEach(node=>included.add(node))));
   const both=[...included].filter(node=>excluded.has(node));
   if(both.length)actualConflicts.push({sheet:sheetName,series:loco.series,number:loco.number,depot:loco.depot,rows:matching.map(rule=>rule.row),nodes:both});
  });
 });
 const conflictSeen=new Set();
 actualConflicts.slice(0,30).forEach(item=>{
  const key=[item.sheet,item.series,item.number,item.depot,item.nodes.slice().sort().join('|')].join('¦');
  if(conflictSeen.has(key))return;conflictSeen.add(key);
  warnings.push('Реальный конфликт для '+item.series+' № '+item.number+(item.depot?' ('+item.depot+')':'')+' в чек-листе «'+item.sheet+'»: одновременно срабатывают строки '+item.rows.join(', ')+', узлы попадают и в «Только», и в «Кроме»: '+item.nodes.map(node=>'«'+node+'»').join(', ')+'.');
 });
 if(conflictSeen.size>30)warnings.push('И ещё '+(conflictSeen.size-30)+' реальных сочетаний с конфликтами. Сначала устраните перечисленные выше.');
 return {errors,warnings};
}
$('dpRiskPublish').onclick=async()=>{const btn=$('dpRiskPublish');const check=validateRiskNodeRules(riskWb.getWorksheet('Узлы'));if(check.errors.length){alert('Публикация отменена. Исправьте ошибки на листе «Узлы»:\\n\\n'+check.errors.join('\\n'));return;}if(check.warnings.length&&!confirm('Найдены предупреждения на листе «Узлы»:\\n\\n'+check.warnings.join('\\n')+'\\n\\nВсё равно опубликовать книгу?'))return;btn.disabled=true;try{const buf=await riskWb.xlsx.writeBuffer();if(buf.byteLength>3500000)throw Error('Размер книги после сохранения превышает 3,5 МБ');let binary='';const bytes=new Uint8Array(buf);for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));const dataBase64=btoa(binary);const client=window.__CABINET_SUPABASE__;if(!client)throw Error('Нет подключения к авторизации Supabase');status('Публикация Excel…');const {data,error}=await client.functions.invoke('developer-config-publish',{body:{action:'risk',dataBase64}});if(error)throw error;if(!data?.ok)throw Error(data?.error||'Публикация книги не выполнена');riskDirty=false;status('Книга опубликована · '+(data.commit||'commit').slice(0,10));renderRisk();}catch(e){status('Ошибка публикации Excel: '+e.message);alert('Не удалось опубликовать книгу: '+e.message);}finally{btn.disabled=false;}};
}
function list(){return kind==='equipment'?cfg.equipment:kind==='checklists'?[...(cfg.nativeChecklists||[]),...cfg.checklists]:[];}
function renderList(){
 const arr=list();$('dpListTitle').textContent=kind==='equipment'?'Оборудование':'Чек-листы';const noList=kind==='home'||kind==='examples'||kind==='risk';$('dpListTitle').style.display=noList?'none':'';$('dpList').style.display=noList?'none':'';$('dpAdd').style.display=noList?'none':'';
 $('dpList').innerHTML=arr.map((x,i)=>'<button type="button" class="'+(i===selected?'active':'')+'" data-index="'+i+'"><span>'+(kind==='equipment'?'⚙️':'📋')+'</span><span>'+esc(x.title||'Без названия')+'</span></button>').join('');
 $('dpList').querySelectorAll('button').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.index);renderList();renderEditor();});
}
function fieldInput(label,value,attr){return '<div><label>'+label+'</label><input '+(attr||'')+' value="'+esc(value||'')+'"></div>';}
function renderChecklistPreview(item){
 const field=f=>{const label=esc(f.label||f.key||'Поле');const hint=f.hint?'<small class="muted">'+esc(f.hint)+'</small>':'';const explain=f.explain?'<p class="muted">'+esc(f.explain)+'</p>':'';const control=(f.type||'select')==='text'?'<input type="text" placeholder="Введите значение" disabled>':'<select disabled><option>Выберите значение</option>'+((f.options||[]).map(v=>'<option>'+esc(v)+'</option>').join(''))+'</select>';return '<div class="dp-preview-field"><label>'+label+'</label>'+control+hint+explain+'</div>';};
 const linked=(item.equipment||[]).map(id=>cfg.equipment.find(e=>e.id===id)).filter(Boolean);
 let html='<div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Предпросмотр · '+esc(item.title||'Без названия')+'</h3><button id="dpPreviewBack" type="button">← Вернуться к настройке</button></div><p class="muted">'+esc(item.subtitle||'')+'</p><p class="muted">Демонстрационный режим: ответы не сохраняются и не отправляются.</p></div>';
 if((item.fields||[]).length)html+='<div class="dp-card"><h3>Общие поля чек-листа</h3>'+item.fields.map(field).join('')+'</div>';
 linked.forEach(eq=>{const blocks=eq.layout?.blocks?.length?eq.layout.blocks:Array.from({length:Math.max(1,Number(eq.layout?.count)||1)},(_,i)=>'Точка '+(i+1));html+='<div class="dp-card"><h3>'+esc(eq.title)+'</h3>'+blocks.map(b=>'<div class="dp-preview-block"><strong>'+esc(b)+'</strong>'+((eq.fields||[]).map(field).join('')||'<p class="muted">Поля ещё не добавлены.</p>')+'</div>').join('')+'</div>';});
 if(!(item.fields||[]).length&&!linked.length)html+='<div class="dp-card"><p>В этом чек-листе пока нет общих полей и связанного оборудования.</p></div>';
 $('dpEditor').innerHTML=html;$('dpPreviewBack').onclick=()=>renderEditor();
}
function renderChecklistWizard(){
 const selectedIds=new Set();
 $('dpEditor').innerHTML='<div class="dp-card dp-wizard"><div class="dp-wizard-kicker">НОВЫЙ ЧЕК-ЛИСТ · ШАГ 1 ИЗ 1</div><h2>Создать чек-лист</h2><p class="dp-help">Укажите название и выберите оборудование. Конструктор сам подключит к форме существующие проверки этого оборудования. Их не придётся создавать заново.</p><div class="dp-wizard-form"><label>Название чек-листа<input id="dpWizardTitle" maxlength="100" placeholder="Например: Осмотр оборудования перед сменой"></label><label>Краткое описание<input id="dpWizardSubtitle" maxlength="180" placeholder="Что сотрудник должен проверить"></label><div><b>Какое оборудование включить?</b><p class="muted">Можно выбрать несколько позиций. Проверки и точки осмотра добавятся автоматически.</p><div class="dp-wizard-equipment">'+(cfg.equipment.length?cfg.equipment.map(e=>'<label class="dp-wizard-choice"><input type="checkbox" value="'+esc(e.id)+'"><span><b>'+esc(e.title)+'</b><small>'+((e.fields||[]).length)+' проверок · '+(e.layout?.blocks?.length||e.layout?.count||1)+' точек</small></span></label>').join(''):'<p class="muted">Сначала добавьте оборудование в разделе «Оборудование».</p>')+'</div></div></div><div class="dp-wizard-actions"><button type="button" id="dpWizardCancel">Отмена</button><button type="button" class="primary" id="dpWizardCreate">Создать чек-лист</button></div></div>';
 $('dpWizardCancel').onclick=()=>{renderList();$('dpEditor').innerHTML='<div class="dp-card"><h3>Выберите чек-лист</h3><p>Откройте существующий чек-лист или создайте новый.</p></div>';};
 $('dpWizardCreate').onclick=()=>{const title=$('dpWizardTitle').value.trim();const equipment=[...$('dpEditor').querySelectorAll('.dp-wizard-equipment input:checked')].map(x=>x.value);if(!title){alert('Введите название чек-листа.');$('dpWizardTitle').focus();return;}if(!equipment.length){alert('Выберите хотя бы одно оборудование.');return;}const item={id:uid('ck'),title,subtitle:$('dpWizardSubtitle').value.trim(),icon:'📋',sheet:'',equipment,fields:[]};cfg.checklists.push(item);selected=list().length-1;dirty=true;renderList();renderEditor();status('Чек-лист создан. Проверки оборудования подключены автоматически.');};
}
function renderEditor(){
 if(kind==='examples'){renderExamples();return;}
 if(kind==='risk'){renderRisk();return;}
 const arr=list(),item=arr[selected];
 if(!item){$('dpEditor').innerHTML='<div class="dp-card"><h3>Пока нет элементов</h3><p>Создайте первый элемент кнопкой слева.</p></div>';return;}
 if(kind==='equipment'){
 $('dpEditor').innerHTML='<div class="dp-card"><h3>Настройка оборудования</h3><p class="dp-help">Сначала задайте название. Затем добавьте проверки ниже. Служебный идентификатор обычно менять не нужно.</p><div class="dp-grid">'+fieldInput('Название',item.title,'data-prop="title"')+'</div><div class="dp-grid" style="margin-top:10px">'+
 '<div><label>Область применения</label><select data-prop="scope"><option value="all">Все</option><option value="cabins">Кабины</option><option value="boosters">Бустеры</option></select></div><div><label>Количество точек</label><input type="number" min="1" data-prop="count" value="'+esc(item.layout?.count||1)+'"></div></div><div style="margin-top:10px"><label>Названия блоков (каждое с новой строки)</label><textarea data-prop="blocks">'+esc((item.layout?.blocks||[]).join('\n'))+'</textarea></div></div><div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Поля проверки</h3><button id="dpAddField" type="button">＋ Добавить поле</button></div><div id="dpFields">'+(item.fields||[]).map((f,i)=>fieldHtml(f,i)).join('')+'</div></div><div class="dp-actions"><button id="dpDelete" type="button">Удалить оборудование</button></div>';
 const scope=$('dpEditor').querySelector('[data-prop="scope"]');scope.value=item.layout?.scope||'all';
 $('dpEditor').querySelectorAll('[data-prop]').forEach(el=>el.addEventListener('change',()=>{const p=el.dataset.prop;if(p==='scope')item.layout.scope=el.value;else if(p==='count')item.layout.count=Math.max(1,Number(el.value)||1);else if(p==='blocks')item.layout.blocks=el.value.split('\n').map(s=>s.trim()).filter(Boolean);else item[p]=el.value;dirty=true;}));
 $('dpAddField').onclick=()=>{item.fields=item.fields||[];item.fields.push({key:uid('f'),label:'Новое поле',type:'select',options:['Да','Нет'],ok:['Да'],photo:'deviation',calc:true});dirty=true;renderEditor();};
 $('dpFields').querySelectorAll('[data-row]').forEach(row=>{const f=item.fields[Number(row.dataset.row)];const sel=row.querySelector('[data-field="type"]');if(sel)sel.value=f?.type||'select';const photo=row.querySelector('[data-field="photo"]');if(photo)photo.value=f?.photo||'deviation';});
 $('dpFields').querySelectorAll('[data-field]').forEach(el=>el.addEventListener('change',()=>{const f=item.fields[Number(el.closest('[data-row]').dataset.row)],p=el.dataset.field;if(p==='options'||p==='ok')f[p]=el.value.split(',').map(s=>s.trim()).filter(Boolean);else if(p==='calc'||p==='required'||p==='hidden')f[p]=el.checked;else f[p]=el.value;dirty=true;}));
 $('dpFields').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{item.fields.splice(Number(b.dataset.remove),1);dirty=true;renderEditor();});
 $('dpDelete').onclick=()=>{if(confirm('Удалить оборудование?')){cfg.equipment.splice(selected,1);selected=Math.max(0,selected-1);dirty=true;renderList();renderEditor();}};
 }else if(item.builtin){
 const overrides=item.fieldOverrides||(item.fieldOverrides=[]),equipmentOverrides=item.equipmentOverrides||(item.equipmentOverrides=[]);
 $('dpEditor').innerHTML='<div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Настройка чек-листа · '+esc(item.mode.toUpperCase())+'</h3><span class="muted">Существующие ответы сохраняются</span></div><div class="dp-guide"><b>С чего начать</b><ol><li>Нажмите «Загрузить список проверок из формы».</li><li>Измените понятные названия, подсказки и правила фото.</li><li>Сохраните черновик, проверьте форму и только потом публикуйте.</li></ol><small>Не меняйте служебные ID и ключи — они нужны для связи с историей и расчётами.</small></div><div class="dp-grid">'+fieldInput('Название в кабинете',item.title,'data-native-prop="title"')+fieldInput('Подзаголовок',item.subtitle,'data-native-prop="subtitle"')+fieldInput('Иконка',item.icon,'data-native-prop="icon"')+'</div><p class="muted">Настройки ниже применяются к существующим полям по паре «ID оборудования + ключ поля». Не меняйте ключи без необходимости: они связаны с сохранёнными ответами, расчётами и экспортом.</p></div><div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Оборудование</h3><button id="dpLoadNativeSchema" type="button">Загрузить список проверок из формы</button></div><div id="dpNativeEquipment">'+equipmentOverrides.map((eq,i)=>'<div class="dp-field"><div class="dp-grid">'+fieldInput('Название оборудования',eq.title,'data-native-eq-title="'+i+'"')+'</div></div>').join('')+'</div><div class="dp-tabs"><h3 style="flex:1">Проверки</h3><span class="muted">'+overrides.length+' настроек</span></div><div style="margin:10px 0"><label for="dpNativeSearch">Найти проверку</label><input id="dpNativeSearch" type="search" placeholder="Название, подсказка или оборудование" autocomplete="off"><small class="muted">Поиск только фильтрует список и не меняет настройки.</small><div class="dp-actions" style="margin-top:8px"><button id="dpExpandGroups" type="button">Развернуть группы</button><button id="dpCollapseGroups" type="button">Свернуть группы</button></div></div><div id="dpNativeOverrides">'+nativeOverrideGroupsHtml(overrides,equipmentOverrides)+'</div><div class="dp-divider"></div><div class="dp-tabs"><h3 style="flex:1">Дополнительные проверки</h3><button type="button" id="dpAddNativeExtra">＋ Добавить проверку</button></div><p class="muted">Новые проверки получают отдельный служебный ключ. Пока функция доступна в комплексном чек-листе.</p><div id="dpNativeExtras">'+nativeExtraFieldsHtml(item.additionalFields||[],equipmentOverrides)+'</div></div>';;
 $('dpEditor').querySelectorAll('[data-native-prop]').forEach(el=>el.addEventListener('change',()=>{item[el.dataset.nativeProp]=el.value;dirty=true;}));
 $('dpNativeEquipment').querySelectorAll('[data-native-eq-title]').forEach(el=>el.addEventListener('change',()=>{equipmentOverrides[Number(el.dataset.nativeEqTitle)].title=el.value;dirty=true;}));
 $('dpLoadNativeSchema').onclick=()=>{const api=window.__NATIVE_CHECKLIST_EDITORS__?.[item.mode]||window.__NATIVE_CHECKLIST_EDITOR__;if(!api||api.mode!==item.mode){alert('Сначала откройте форму «'+item.title+'», запустите её (выберите серию/тип), затем откройте панель разработчика поверх формы и повторите.');return;}const schema=api.getSchema();if(!Array.isArray(schema)||!schema.length||!schema.some(eq=>eq.fields?.length)){alert('Структура формы ещё не построена. Запустите форму и повторите.');return;}item.equipmentOverrides=schema.map(eq=>({equipmentId:eq.id,title:eq.title}));const previousOverrides=new Map((item.fieldOverrides||[]).map(f=>[f.equipmentId+'::'+f.key,f]));item.fieldOverrides=schema.flatMap(eq=>(eq.fields||[]).map((f,index)=>({equipmentId:eq.id,key:f.key,label:f.label,hint:f.hint||'',options:f.options||[],ok:f.ok||[],photo:f.photo?'deviation':'never',calc:f.calc!==false,hidden:false,order:index,...(previousOverrides.get(eq.id+'::'+f.key)||{})})));dirty=true;renderEditor();status('Загружено оборудование: '+schema.length+', полей: '+item.fieldOverrides.length+'. Изменения пока не опубликованы.');};
 item.additionalFields=item.additionalFields||[];
 $('dpAddNativeExtra').onclick=()=>{if(item.mode!=='complex'){alert('Добавление новых проверок пока доступно для комплексного чек-листа.');return;}const target=equipmentOverrides[0];if(!target){alert('Сначала загрузите список оборудования и проверок из формы.');return;}item.additionalFields.push({equipmentId:target.equipmentId,key:uid('extra'),label:'Новая проверка',hint:'',type:'select',options:['Да','Нет'],ok:['Да'],photo:'deviation',calc:true,hidden:false});dirty=true;renderEditor();};
 $('dpNativeExtras').querySelectorAll('[data-extra-row]').forEach(row=>row.querySelectorAll('[data-extra-field]').forEach(el=>el.addEventListener('change',()=>{const f=item.additionalFields[Number(row.dataset.extraRow)],prop=el.dataset.extraField;if(prop==='options'||prop==='ok')f[prop]=el.value.split(',').map(v=>v.trim()).filter(Boolean);else if(prop==='calc'||prop==='hidden')f[prop]=el.checked;else f[prop]=el.value;dirty=true;})));
 $('dpNativeExtras').querySelectorAll('[data-extra-remove]').forEach(b=>b.onclick=()=>{item.additionalFields.splice(Number(b.dataset.extraRemove),1);dirty=true;renderEditor();});
 $('dpNativeOverrides').querySelectorAll('[data-native-row]').forEach(row=>row.querySelectorAll('[data-native-field]').forEach(el=>el.addEventListener('change',()=>{const f=overrides[Number(row.dataset.nativeRow)],p=el.dataset.nativeField;if(p==='options'||p==='ok')f[p]=el.value.split(',').map(s=>s.trim()).filter(Boolean);else if(p==='calc'||p==='hidden')f[p]=el.checked;else if(p==='order')f[p]=Number(el.value);else f[p]=el.value;dirty=true;if(p==='equipmentId'){renderEditor();}})));
 $('dpNativeSearch').oninput=()=>{const q=$('dpNativeSearch').value.trim().toLocaleLowerCase('ru');$('dpNativeOverrides').querySelectorAll('.dp-native-group').forEach(group=>{const groupMatch=group.querySelector('h4')?.textContent.toLocaleLowerCase('ru').includes(q);let visible=0;group.querySelectorAll('[data-native-row]').forEach(row=>{const values=[...row.querySelectorAll('input,textarea,select')].map(el=>el.value).join(' ');const hay=(row.textContent+' '+values).toLocaleLowerCase('ru');const show=!q||groupMatch||hay.includes(q);row.hidden=!show;if(show)visible++;});group.hidden=!!q&&!visible;if(q&&visible)group.open=true;});};
 $('dpExpandGroups').onclick=()=>{$('dpNativeOverrides').querySelectorAll('.dp-native-group').forEach(group=>group.open=true);};
 $('dpCollapseGroups').onclick=()=>{$('dpNativeOverrides').querySelectorAll('.dp-native-group').forEach(group=>group.open=false);};
 $('dpNativeOverrides').querySelectorAll('[data-native-row]').forEach(row=>{const f=overrides[Number(row.dataset.nativeRow)],photo=row.querySelector('[data-native-field="photo"]');if(photo)photo.value=f?.photo||'deviation';});
 const nativeRoot=$('dpNativeOverrides');
 const syncNativeOrder=group=>{[...group.querySelectorAll(':scope > [data-native-row]')].forEach((row,pos)=>{const f=overrides[Number(row.dataset.nativeRow)];if(!f)return;f.order=pos*10;const input=row.querySelector('[data-native-field="order"]');if(input)input.value=String(f.order);});dirty=true;};
 const moveNativeRow=(row,direction)=>{const group=row?.closest('.dp-native-group-fields');if(!group||$('dpNativeSearch').value.trim())return;const rows=[...group.querySelectorAll(':scope > [data-native-row]')],idx=rows.indexOf(row),target=rows[idx+direction];if(!target)return;if(direction<0)group.insertBefore(row,target);else group.insertBefore(target,row);syncNativeOrder(group);};
 nativeRoot.querySelectorAll('[data-native-move]').forEach(button=>button.onclick=()=>moveNativeRow(button.closest('[data-native-row]'),Number(button.dataset.nativeMove)));
 nativeRoot.querySelectorAll('.dp-native-group-fields').forEach(group=>{let dragged=null;
  group.addEventListener('dragstart',event=>{const row=event.target.closest('[data-native-row]');if(!row||!event.target.closest('.dp-native-drag')||$('dpNativeSearch').value.trim()){event.preventDefault();return;}dragged=row;row.classList.add('dp-native-dragging');if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',row.dataset.nativeRow);}});
  group.addEventListener('dragover',event=>{if(!dragged||$('dpNativeSearch').value.trim())return;const target=event.target.closest('[data-native-row]');if(!target||target===dragged)return;event.preventDefault();const rect=target.getBoundingClientRect();group.insertBefore(dragged,event.clientY<rect.top+rect.height/2?target:target.nextSibling);});
  group.addEventListener('drop',event=>{if(!dragged)return;event.preventDefault();syncNativeOrder(group);});
  group.addEventListener('dragend',()=>{if(dragged)dragged.classList.remove('dp-native-dragging');dragged=null;});
 });
 nativeRoot.querySelectorAll('[data-native-remove]').forEach(b=>b.onclick=()=>{overrides.splice(Number(b.dataset.nativeRemove),1);dirty=true;renderEditor();});
 }else{
 $('dpEditor').innerHTML='<div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Редактирование чек-листа</h3><button id="dpPreview" type="button">Предпросмотр формы</button></div><p class="dp-help">Изменяйте название, описание и проверки. Внутренние связи с оборудованием и сохранённые ответы сохраняются.</p><div class="dp-grid">'+fieldInput('Название чек-листа',item.title,'data-prop="title"')+fieldInput('Краткое описание',item.subtitle,'data-prop="subtitle"')+'</div><details class="dp-advanced"><summary>Дополнительные настройки оформления и Excel</summary><div class="dp-grid">'+fieldInput('Иконка',item.icon,'data-prop="icon"')+fieldInput('Лист Excel',item.sheet,'data-prop="sheet"')+'</div></details><div style="margin-top:12px"><label>Оборудование в чек-листе</label><div class="dp-checks">'+cfg.equipment.map(e=>'<label style="display:flex;gap:8px;align-items:center;color:inherit"><input type="checkbox" data-equipment="'+esc(e.id)+'" '+((item.equipment||[]).includes(e.id)?'checked':'')+'>'+esc(e.title)+'</label>').join('')+'</div></div></div><div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Общие поля чек-листа</h3><button id="dpAddChecklistField" type="button">＋ Добавить поле</button></div><label for="dpCustomFieldSearch">Найти проверку</label><input id="dpCustomFieldSearch" type="search" placeholder="Название, подсказка или вариант ответа" autocomplete="off"><div id="dpChecklistFields">'+(item.fields||[]).map((f,i)=>fieldHtml(f,i)).join('')+'</div><p class="muted">Эти поля отображаются в форме всем пользователям. Дополнительные поля оборудования выводятся в соответствующих блоках.</p></div><div class="dp-actions"><button id="dpDelete" type="button">Удалить чек-лист</button></div>';
 $('dpPreview').onclick=()=>renderChecklistPreview(item);
 $('dpEditor').querySelectorAll('[data-prop]').forEach(el=>el.addEventListener('change',()=>{item[el.dataset.prop]=el.value;dirty=true;}));
 $('dpEditor').querySelectorAll('[data-equipment]').forEach(el=>el.onchange=()=>{item.equipment=item.equipment||[];if(el.checked&&!item.equipment.includes(el.dataset.equipment))item.equipment.push(el.dataset.equipment);else item.equipment=item.equipment.filter(x=>x!==el.dataset.equipment);dirty=true;});
 const checklistFields=$('dpChecklistFields');
 checklistFields.querySelectorAll('[data-row]').forEach(row=>{const f=item.fields?.[Number(row.dataset.row)];const sel=row.querySelector('[data-field="type"]');if(sel)sel.value=f?.type||'select';const photo=row.querySelector('[data-field="photo"]');if(photo)photo.value=f?.photo||'deviation';});
 checklistFields.querySelectorAll('[data-field]').forEach(el=>el.addEventListener('change',()=>{const f=item.fields[Number(el.closest('[data-row]').dataset.row)],p=el.dataset.field;if(p==='options'||p==='ok')f[p]=el.value.split(',').map(s=>s.trim()).filter(Boolean);else if(p==='calc'||p==='required'||p==='hidden')f[p]=el.checked;else f[p]=el.value;dirty=true;}));
 $('dpCustomFieldSearch').oninput=()=>{const q=$('dpCustomFieldSearch').value.trim().toLocaleLowerCase('ru');checklistFields.querySelectorAll('[data-row]').forEach(row=>{const values=[...row.querySelectorAll('input,textarea,select')].map(el=>el.value).join(' ');row.hidden=!!q&&!(row.textContent+' '+values).toLocaleLowerCase('ru').includes(q);});};
 checklistFields.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{item.fields.splice(Number(b.dataset.remove),1);dirty=true;renderEditor();});
 $('dpAddChecklistField').onclick=()=>{item.fields=item.fields||[];item.fields.push({key:uid('f'),label:'Новое поле',type:'text',required:false,calc:false});dirty=true;renderEditor();};
 $('dpDelete').onclick=()=>{if(confirm('Удалить чек-лист?')){const customIndex=cfg.checklists.indexOf(item);if(customIndex>=0)cfg.checklists.splice(customIndex,1);selected=Math.max(0,selected-1);dirty=true;renderList();renderEditor();}};
 }
}
function nativeExtraFieldsHtml(fields,equipmentOverrides){
 if(!fields.length)return '<p class="muted">Дополнительных проверок пока нет.</p>';
 return fields.map((f,i)=>'<div class="dp-field" data-extra-row="'+i+'"><div class="dp-grid">'+fieldInput('Название проверки',f.label,'data-extra-field="label"')+fieldInput('Подсказка',f.hint,'data-extra-field="hint"')+'<div><label>Группа оборудования</label><select data-extra-field="equipmentId">'+equipmentOverrides.map(eq=>'<option value="'+esc(eq.equipmentId)+'" '+(eq.equipmentId===f.equipmentId?'selected':'')+'>'+esc(eq.title)+'</option>').join('')+'</select></div><div><label>Тип ответа</label><select data-extra-field="type"><option value="select" '+(f.type!=='text'?'selected':'')+'>Выбор из списка</option><option value="text" '+(f.type==='text'?'selected':'')+'>Текст</option></select></div>'+fieldInput('Варианты ответа через запятую',(f.options||[]).join(','),'data-extra-field="options"')+fieldInput('Какие ответы считаются нормой',(f.ok||[]).join(','),'data-extra-field="ok"')+'<div><label>Фото</label><select data-extra-field="photo"><option value="deviation" '+(f.photo==='deviation'?'selected':'')+'>При отклонении</option><option value="always" '+(f.photo==='always'?'selected':'')+'>Всегда</option><option value="never" '+(f.photo==='never'?'selected':'')+'>Не требуется</option></select></div></div><label class="dp-check-row"><input type="checkbox" data-extra-field="calc" '+(f.calc!==false?'checked':'')+'> Учитывать в результате проверки</label><label class="dp-check-row"><input type="checkbox" data-extra-field="hidden" '+(f.hidden===true?'checked':'')+'> Скрыть из формы и отчёта</label><p class="muted">Служебный ключ: '+esc(f.key)+' (не меняется)</p><div class="dp-actions"><button type="button" data-extra-remove="'+i+'">Удалить дополнительную проверку</button></div></div>').join('');
}
function nativeOverrideGroupsHtml(overrides,equipmentOverrides){
 const groups=new Map();
 overrides.forEach((f,i)=>{const id=f.equipmentId||'__unassigned';if(!groups.has(id))groups.set(id,[]);groups.get(id).push({field:f,index:i});});
 groups.forEach(items=>items.sort((a,b)=>(Number(a.field.order??a.index)-Number(b.field.order??b.index))||a.index-b.index));
 return [...groups.entries()].map(([id,items])=>{
  const equipment=equipmentOverrides.find(eq=>eq.equipmentId===id);
  const title=equipment?.title||(id==='__unassigned'?'Проверки без группы':'Оборудование');
  return '<details class="dp-native-group" open><summary><h4>'+esc(title)+' <span>'+items.length+'</span></h4></summary><div class="dp-native-group-fields">'+items.map(x=>nativeOverrideHtml(x.field,x.index,equipmentOverrides)).join('')+'</div></details>';
 }).join('')||'<p class="muted">Список проверок пока не загружен. Откройте нужную форму, запустите её и нажмите «Загрузить список проверок из формы».</p>';
}
function nativeOverrideHtml(f,i,equipmentOverrides){const groupOptions='<option value="">Без группы</option>'+equipmentOverrides.map(eq=>'<option value="'+esc(eq.equipmentId)+'" '+(eq.equipmentId===f.equipmentId?'selected':'')+'>'+esc(eq.title)+'</option>').join('');return '<div class="dp-field dp-native-sort-row" data-native-row="'+i+'" draggable="true"><div class="dp-native-sort-tools"><span class="dp-native-drag" draggable="false" title="Перетащите для изменения порядка">⠿ Перетащить</span><button type="button" data-native-move="-1" aria-label="Переместить выше" title="Выше">↑</button><button type="button" data-native-move="1" aria-label="Переместить ниже" title="Ниже">↓</button></div><div class="dp-grid">'+fieldInput('Как назвать проверку',f.label,'data-native-field="label"')+fieldInput('Подсказка для сотрудника',f.hint,'data-native-field="hint"')+'<div><label>Группа оборудования</label><select data-native-field="equipmentId">'+groupOptions+'</select></div><div><label>Фото</label><select data-native-field="photo"><option value="deviation">Требовать при отклонении</option><option value="never">Фото не требуется</option></select></div></div><details class="dp-advanced"><summary>Дополнительные настройки</summary><p class="muted">Эти параметры лучше не менять без необходимости: они связаны с сохранёнными ответами.</p><div class="dp-grid">'+fieldInput('Варианты ответа (через запятую)',(f.options||[]).join(','),'data-native-field="options"')+fieldInput('Какие ответы считаются нормой',(f.ok||[]).join(','),'data-native-field="ok"')+'<div><label>Порядок отображения</label><input type="number" min="0" data-native-field="order" value="'+esc(f.order??i)+'"></div>'+fieldInput('Служебный ID оборудования',f.equipmentId,'data-native-field="equipmentId" readonly')+fieldInput('Служебный ключ поля',f.key,'data-native-field="key" readonly')+'</div></details><label class="dp-check-row"><input type="checkbox" data-native-field="calc" '+(f.calc!==false?'checked':'')+'> Учитывать эту проверку в результате</label><label class="dp-check-row"><input type="checkbox" data-native-field="hidden" '+(f.hidden===true?'checked':'')+'> Скрыть проверку из формы, статистики и Excel</label><div class="dp-actions"><button type="button" data-native-remove="'+i+'">Удалить настройку</button></div></div>';}
function fieldHtml(f,i){return '<div class="dp-field" data-row="'+i+'"><div class="dp-grid">'+fieldInput('Название проверки',f.label,'data-field="label"')+'<div><label>Как сотрудник отвечает</label><select data-field="type"><option value="select">Выбирает из списка</option><option value="text">Вводит текст</option></select></div>'+fieldInput('Подсказка (необязательно)',f.hint,'data-field="hint"')+'</div><details class="dp-advanced"><summary>Дополнительные настройки проверки</summary><div class="dp-grid">'+fieldInput('Варианты ответа через запятую',(f.options||[]).join(','),'data-field="options"')+fieldInput('Какие ответы считаются нормой',(f.ok||[]).join(','),'data-field="ok"')+'<div><label>Фото</label><select data-field="photo"><option value="deviation">При отклонении</option><option value="always">Всегда</option><option value="never">Не требуется</option></select></div>'+fieldInput('Пояснение',f.explain,'data-field="explain"')+fieldInput('Служебный ключ (не менять)',f.key,'data-field="key"')+'</div></details><label class="dp-check-row"><input type="checkbox" data-field="calc" '+(f.calc?'checked':'')+'> Учитывать проверку в результате</label><label class="dp-check-row"><input type="checkbox" data-field="hidden" '+(f.hidden===true?'checked':'')+'> Скрыть проверку из формы, статистики и Excel</label><div class="dp-actions"><button type="button" data-remove="'+i+'">Удалить проверку</button></div></div>';}
function renderHome(){
 const check=validateConfig(),eq=cfg.equipment.length,cks=cfg.checklists.length;
 const localDraft=!!localStorage.getItem(KEY),hasIssues=check.errors.length>0;
 const cards=[
  {kind:'equipment',icon:'⚙️',title:'Оборудование',desc:'Настройка блоков, полей и точек осмотра',value:eq+' поз.',meta:'элементов в конфигурации'},
  {kind:'checklists',icon:'📋',title:'Чек-листы',desc:'Состав форм и связь с оборудованием',value:(cfg.nativeChecklists?.length||0)+cks+' форм',meta:'встроенных и пользовательских шаблонов'},
  {kind:'examples',icon:'🖼️',title:'Фото-примеры',desc:'Фотографии нормы и отклонений',value:'Открыть',meta:'библиотека изображений'},
  {kind:'risk',icon:'🚆',title:'Зоны риска и локомотивы',desc:'Правила узлов, серии, номера и приписки',value:riskWb?'Книга загружена':'Не загружена',meta:'редактор книги Excel'}
 ];
 const issueText=hasIssues?'<div class="dp-home-issue"><b>Найдены ошибки конфигурации: '+check.errors.length+'</b><p>'+esc(check.errors.slice(0,4).join(' · '))+(check.errors.length>4?' · и ещё '+(check.errors.length-4):'')+'</p><button type="button" id="dpHomeFix">Перейти к исправлению</button></div>':check.warnings.length?'<div class="dp-home-warning"><b>Есть предупреждения: '+check.warnings.length+'</b><p>'+esc(check.warnings.slice(0,3).join(' · '))+'</p><button type="button" id="dpHomeFix">Проверить конфигурацию</button></div>':'<div class="dp-home-ok"><b>Ошибок конфигурации не найдено</b><p>Базовая проверка оборудования и чек-листов пройдена.</p></div>';
 $('dpEditor').innerHTML='<div class="dp-home-head"><div><div class="dp-home-eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</div><h2>Меню разработчика</h2><p>Управление содержимым личного кабинета в одном месте.</p></div><div class="dp-home-mark">🛠️</div></div><div class="dp-home-stats"><div class="dp-home-stat"><span>Оборудование</span><b>'+eq+'</b></div><div class="dp-home-stat"><span>Чек-листы</span><b>'+cks+'</b></div><div class="dp-home-stat"><span>Ошибки проверки</span><b>'+check.errors.length+'</b></div><div class="dp-home-stat"><span>Предупреждения</span><b>'+check.warnings.length+'</b></div></div><div class="dp-home-section-title">РАЗДЕЛЫ</div><div class="dp-home-grid">'+cards.map(c=>'<button type="button" class="dp-home-card" data-home-kind="'+c.kind+'"><span class="dp-home-card-icon">'+c.icon+'</span><span class="dp-home-card-title">'+c.title+'</span><span class="dp-home-card-desc">'+c.desc+'</span><span class="dp-home-card-bottom"><b>'+c.value+'</b><small>'+c.meta+'</small><span class="dp-home-arrow">→</span></span></button>').join('')+'</div><div class="dp-home-section-title">СОСТОЯНИЕ ПРОЕКТА</div><div class="dp-home-status-grid"><div class="dp-home-status-card"><span class="dp-home-dot '+(dirty?'is-warn':'is-ok')+'"></span><div><b>'+(dirty?'Есть несохранённые изменения':'Черновик не изменён')+'</b><small>'+(dirty?'Сохраните изменения локально перед закрытием.':'Локальные изменения конфигурации не ожидают сохранения.')+'</small></div></div><div class="dp-home-status-card"><span class="dp-home-dot '+(riskDirty?'is-warn':'is-neutral')+'"></span><div><b>'+(riskDirty?'Книга Excel изменена':'Книга Excel не изменена')+'</b><small>'+(riskDirty?'Изменения книги ещё не опубликованы.':riskWb?'Книга загружена в редактор.':'Состояние книги ещё не проверялось.')+'</small></div></div><div class="dp-home-status-card"><span class="dp-home-dot '+(localDraft?'is-neutral':'is-ok')+'"></span><div><b>'+(localDraft?'Локальный черновик найден':'Локальный черновик отсутствует')+'</b><small>Сохранение черновика действует только на этом устройстве.</small></div></div></div>'+issueText+'<div class="dp-home-actions"><button type="button" class="primary" id="dpHomeValidate">Проверить конфигурацию</button><button type="button" id="dpHomeSave">Сохранить черновик</button></div>';
 $('dpEditor').querySelectorAll('[data-home-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.homeKind;selected=0;render();if(kind==='examples')$('dpKindExamples').click();if(kind==='risk')$('dpKindRisk').click();});
 $('dpHomeValidate').onclick=()=>{const result=validateConfig();const lines=[...result.errors.map(x=>'ОШИБКА: '+x),...result.warnings.map(x=>'ПРЕДУПРЕЖДЕНИЕ: '+x)];alert(lines.length?'Результат проверки конфигурации:\n\n'+lines.join('\n'):'Ошибок и предупреждений нет.');renderHome();};
 $('dpHomeFix').onclick=()=>{kind='equipment';selected=0;render();};
 $('dpHomeSave').onclick=()=>{save();renderHome();};
}
function updateKindNav(){const home=$('dpKindHome');if(home){home.classList.toggle('active',kind==='home');home.setAttribute('aria-current',kind==='home'?'page':'false');}['Equipment','Checklists','Examples','Risk'].forEach(s=>{const el=$('dpKind'+s);if(el){const active=kind===({Equipment:'equipment',Checklists:'checklists',Examples:'examples',Risk:'risk'}[s]);el.classList.toggle('active',active);el.setAttribute('aria-current',active?'page':'false');}});}
function render(){updateKindNav();if(kind==='home'){renderList();renderHome();return;}renderList();renderEditor();}
function open(){if(!auth()){alert('Панель доступна только пользователю с ролью developer.');return;}kind='home';$('devPanel').classList.add('open');render();}
function close(){if(dirty&&!confirm('Есть несохранённые изменения. Закрыть панель?'))return;$('devPanel').classList.remove('open');}
function download(){const blob=new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='oborudovanie.json';a.click();URL.revokeObjectURL(url);}
function importFile(file){const r=new FileReader();r.onload=()=>{try{cfg=normalize(JSON.parse(r.result));selected=0;dirty=true;render();status('Импортирован файл. Сохраните черновик.');}catch(e){alert('Не удалось прочитать конфигурацию: '+e.message);}};r.readAsText(file);}
function bind(){
 $('dpClose').onclick=close;
 const panel=$('devPanel'),mobileMenu=$('dpMobileMenu');
 const mobileActions=$('dpMobileActions'),topbar=panel.querySelector('.dp-top');
 const actionButtons=['dpSave','dpPublish','dpExport','dpImport'].map(id=>$(id));
 const mobileQuery=window.matchMedia('(max-width:720px)');
 const placeToolbarActions=()=>{const target=mobileQuery.matches?mobileActions:topbar;actionButtons.forEach(btn=>target.appendChild(btn));};
 placeToolbarActions();
 if(mobileQuery.addEventListener)mobileQuery.addEventListener('change',placeToolbarActions);else mobileQuery.addListener(placeToolbarActions);
 const closeMobileNav=()=>{panel.classList.remove('mobile-nav-open');mobileMenu.setAttribute('aria-expanded','false');};
 mobileMenu.onclick=()=>{const opened=panel.classList.toggle('mobile-nav-open');mobileMenu.setAttribute('aria-expanded',opened?'true':'false');};
 panel.addEventListener('click',e=>{if(e.target===panel&&panel.classList.contains('mobile-nav-open'))closeMobileNav();if(e.target.closest('.dp-nav-item,#dpList button,#dpAdd'))closeMobileNav();});
 $('dpKindHome').onclick=()=>{kind='home';render();};
 $('dpKindEquipment').onclick=()=>{kind='equipment';selected=0;render();};
 $('dpKindChecklists').onclick=()=>{kind='checklists';selected=0;render();};
 $('dpKindExamples').onclick=async()=>{kind='examples';render();status('Загрузка фото-примеров…');try{await loadExamples();renderExamples();status('Фото-примеры загружены');}catch(e){status('Ошибка загрузки примеров: '+e.message);}};
 $('dpKindRisk').onclick=async()=>{kind='risk';render();if(!riskWb)try{status('Загрузка книги Excel…');await loadRiskWorkbook();}catch(e){status('Ошибка загрузки книги: '+e.message);$('dpEditor').innerHTML='<div class=\"dp-card\"><p>Не удалось загрузить книгу: '+esc(e.message)+'</p><button id=\"dpRiskRetry\">Повторить</button></div>';$('dpRiskRetry').onclick=()=>loadRiskWorkbook().catch(x=>alert(x.message));}};
 $('dpAdd').onclick=()=>{if(kind==='equipment'){cfg.equipment.push({id:uid('eq'),title:'Новое оборудование',checklists:[],layout:{scope:'all',blocks:['Точка 1'],count:1},fields:[]});selected=list().length-1;dirty=true;render();}else renderChecklistWizard();};
 $('dpSave').onclick=save;$('dpPublish').onclick=publish;$('dpExport').onclick=download;$('dpImport').onclick=()=>$('dpFile').click();
 $('dpFile').onchange=()=>{if($('dpFile').files[0])importFile($('dpFile').files[0]);$('dpFile').value='';};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('devPanel').classList.contains('open')){if($('devPanel').classList.contains('mobile-nav-open')){ $('devPanel').classList.remove('mobile-nav-open');$('dpMobileMenu').setAttribute('aria-expanded','false');}else close();}});
}
function mount(){
 if(!$('devPanel')){document.body.insertAdjacentHTML('beforeend','<section id="devPanel" role="dialog" aria-modal="true" aria-label="Панель разработчика"><div class="dp-top"><strong>Панель разработчика · Конструктор</strong><button id="dpMobileMenu" type="button" aria-expanded="false" aria-controls="dpSide">☰ Разделы</button><span class="dp-status" id="dpStatus"></span><button id="dpSave" class="primary">Сохранить черновик</button><button id="dpPublish" class="primary">Опубликовать на GitHub</button><button id="dpExport">Экспорт JSON</button><button id="dpImport">Импорт JSON</button><button id="dpClose">Закрыть</button><input id="dpFile" type="file" accept=".json,application/json" hidden></div><div class="dp-layout"><aside id="dpSide" class="dp-side"><div class="dp-nav"><button id="dpKindHome" class="dp-nav-item" type="button"><span class="dp-nav-icon">⌂</span><span><b>Главная</b><small>Обзор и состояние проекта</small></span></button><div class="dp-nav-caption">КОНСТРУКТОР</div><button id="dpKindEquipment" class="dp-nav-item" type="button"><span class="dp-nav-icon">⚙️</span><span><b>Оборудование</b><small>Поля и блоки осмотра</small></span></button><button id="dpKindChecklists" class="dp-nav-item" type="button"><span class="dp-nav-icon">📋</span><span><b>Чек-листы</b><small>Формы и состав проверок</small></span></button><div class="dp-nav-caption dp-nav-caption-spaced">МАТЕРИАЛЫ И СПРАВОЧНИКИ</div><button id="dpKindExamples" class="dp-nav-item" type="button"><span class="dp-nav-icon">🖼️</span><span><b>Фото-примеры</b><small>Норма и отклонения</small></span></button><button id="dpKindRisk" class="dp-nav-item" type="button"><span class="dp-nav-icon">🚆</span><span><b>Зоны риска и локомотивы</b><small>Правила, серии и приписки</small></span></button></div><div class="dp-side-divider"></div><h3 id="dpListTitle">Оборудование</h3><div id="dpList" class="dp-list"></div><button id="dpAdd" class="primary" style="width:100%;margin-top:8px">＋ Добавить</button><div id="dpMobileActions" class="dp-mobile-actions"></div></aside><main id="dpEditor" class="dp-main"></main></div></section>');}
 bind();load().then(()=>{status('Конфигурация готова');});
 window.__OPEN_DEVELOPER_PANEL=open;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
