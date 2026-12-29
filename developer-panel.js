(function(){
'use strict';
const KEY='cabinet_developer_config_v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+(window.crypto&&crypto.randomUUID?crypto.randomUUID().replace(/-/g,'').slice(0,10):Math.random().toString(36).slice(2,12));
let cfg={version:2,equipment:[],checklists:[]},kind='equipment',selected=0,dirty=false;
function auth(){const a=window.__CABINET_AUTH__;return a&&a.userId&&a.role==='developer';}
function status(s){$('dpStatus').textContent=s;}
function clone(v){return JSON.parse(JSON.stringify(v));}
function normalize(x){if(!x||typeof x!=='object')throw Error('Некорректный JSON');return {version:2,equipment:Array.isArray(x.equipment)?x.equipment:[],checklists:Array.isArray(x.checklists)?x.checklists:[]};}
async function load(){
 let local=null;try{local=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
 try{
  const response=await fetch('./oborudovanie.json',{cache:'no-store'});
  if(!response.ok)throw Error('Файл конфигурации пока не опубликован');
  const remote=normalize(await response.json());
  if(local){
   const draft=normalize(local);
   const merge=(published,localItems)=>{
    const map=new Map((published||[]).map(x=>[x.id,x]));
    (localItems||[]).forEach(x=>map.set(x.id,x));
    return Array.from(map.values());
   };
   cfg={version:2,equipment:merge(remote.equipment,draft.equipment),checklists:merge(remote.checklists,draft.checklists),updated:draft.updated||remote.updated};
   status('Загружена публикация и объединён локальный черновик');
  }else{cfg=remote;status('Загружена опубликованная конфигурация');}
 }catch(e){
  if(local){cfg=normalize(local);status('Сеть недоступна: загружен локальный черновик');}
  else{cfg={version:2,equipment:[],checklists:[]};status('Создана пустая конфигурация');}
 }
}
function save(){cfg.version=2;cfg.updated=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(cfg));dirty=false;status('Черновик сохранён на этом устройстве');renderList();}
async function publish(){if(!auth()){alert('Публикация доступна только разработчику.');return;}const client=window.__CABINET_SUPABASE__;if(!client){status('Нет подключения к авторизации Supabase');return;}const button=$('dpPublish');button.disabled=true;status('Публикация…');try{const {data,error}=await client.functions.invoke('developer-config-publish',{body:{config:cfg}});if(error)throw error;if(!data?.ok)throw new Error(data?.error||'Не удалось опубликовать конфигурацию');cfg.updated=data.updatedAt||new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(cfg));dirty=false;status('Опубликовано в prilogenia-dev · '+(data.commit||'commit создан').slice(0,10));}catch(e){let message=e?.message||'Ошибка публикации';try{if(e?.context?.json){const body=await e.context.json();message=body.error||message;}}catch(_){}status('Публикация не выполнена: '+message);}finally{button.disabled=false;}}
function list(){return kind==='equipment'?cfg.equipment:cfg.checklists;}
function renderList(){
 const arr=list();$('dpListTitle').textContent=kind==='equipment'?'Оборудование':'Чек-листы';
 $('dpList').innerHTML=arr.map((x,i)=>'<button type="button" class="'+(i===selected?'active':'')+'" data-index="'+i+'"><span>'+(kind==='equipment'?'⚙️':'📋')+'</span><span>'+esc(x.title||'Без названия')+'</span></button>').join('');
 $('dpList').querySelectorAll('button').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.index);renderList();renderEditor();});
}
function fieldInput(label,value,attr){return '<div><label>'+label+'</label><input '+(attr||'')+' value="'+esc(value||'')+'"></div>';}
function renderEditor(){
 const arr=list(),item=arr[selected];
 if(!item){$('dpEditor').innerHTML='<div class="dp-card"><h3>Пока нет элементов</h3><p>Создайте первый элемент кнопкой слева.</p></div>';return;}
 if(kind==='equipment'){
 $('dpEditor').innerHTML='<div class="dp-card"><h3>Карточка оборудования</h3><div class="dp-grid">'+fieldInput('Название',item.title,'data-prop="title"')+fieldInput('Идентификатор',item.id,'data-prop="id"')+'</div><div class="dp-grid" style="margin-top:10px">'+
 '<div><label>Область применения</label><select data-prop="scope"><option value="all">Все</option><option value="cabins">Кабины</option><option value="boosters">Бустеры</option></select></div><div><label>Количество точек</label><input type="number" min="1" data-prop="count" value="'+esc(item.layout?.count||1)+'"></div></div><div style="margin-top:10px"><label>Названия блоков (каждое с новой строки)</label><textarea data-prop="blocks">'+esc((item.layout?.blocks||[]).join('\n'))+'</textarea></div></div><div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Поля проверки</h3><button id="dpAddField" type="button">＋ Добавить поле</button></div><div id="dpFields">'+(item.fields||[]).map((f,i)=>fieldHtml(f,i)).join('')+'</div></div><div class="dp-actions"><button id="dpDelete" type="button">Удалить оборудование</button></div>';
 const scope=$('dpEditor').querySelector('[data-prop="scope"]');scope.value=item.layout?.scope||'all';
 $('dpEditor').querySelectorAll('[data-prop]').forEach(el=>el.addEventListener('change',()=>{const p=el.dataset.prop;if(p==='scope')item.layout.scope=el.value;else if(p==='count')item.layout.count=Math.max(1,Number(el.value)||1);else if(p==='blocks')item.layout.blocks=el.value.split('\n').map(s=>s.trim()).filter(Boolean);else item[p]=el.value;dirty=true;}));
 $('dpAddField').onclick=()=>{item.fields=item.fields||[];item.fields.push({key:uid('f'),label:'Новое поле',type:'select',options:['Да','Нет'],ok:['Да'],photo:'deviation',calc:true});dirty=true;renderEditor();};
 $('dpFields').querySelectorAll('[data-row]').forEach(row=>{const f=item.fields[Number(row.dataset.row)];const sel=row.querySelector('[data-field="type"]');if(sel)sel.value=f?.type||'select';const photo=row.querySelector('[data-field="photo"]');if(photo)photo.value=f?.photo||'deviation';});
 $('dpFields').querySelectorAll('[data-field]').forEach(el=>el.addEventListener('change',()=>{const f=item.fields[Number(el.closest('[data-row]').dataset.row)],p=el.dataset.field;if(p==='options'||p==='ok')f[p]=el.value.split(',').map(s=>s.trim()).filter(Boolean);else if(p==='calc'||p==='required')f[p]=el.checked;else f[p]=el.value;dirty=true;}));
 $('dpFields').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{item.fields.splice(Number(b.dataset.remove),1);dirty=true;renderEditor();});
 $('dpDelete').onclick=()=>{if(confirm('Удалить оборудование?')){cfg.equipment.splice(selected,1);selected=Math.max(0,selected-1);dirty=true;renderList();renderEditor();}};
 }else{
 $('dpEditor').innerHTML='<div class="dp-card"><h3>Карточка чек-листа</h3><div class="dp-grid">'+fieldInput('Название',item.title,'data-prop="title"')+fieldInput('Подзаголовок',item.subtitle,'data-prop="subtitle"')+fieldInput('Иконка',item.icon,'data-prop="icon"')+fieldInput('Лист Excel',item.sheet,'data-prop="sheet"')+'</div><div style="margin-top:12px"><label>Оборудование в чек-листе</label><div class="dp-checks">'+cfg.equipment.map(e=>'<label style="display:flex;gap:8px;align-items:center;color:inherit"><input type="checkbox" data-equipment="'+esc(e.id)+'" '+((item.equipment||[]).includes(e.id)?'checked':'')+'>'+esc(e.title)+'</label>').join('')+'</div></div></div><div class="dp-card"><div class="dp-tabs"><h3 style="flex:1">Общие поля чек-листа</h3><button id="dpAddChecklistField" type="button">＋ Добавить поле</button></div><div id="dpChecklistFields">'+(item.fields||[]).map((f,i)=>fieldHtml(f,i)).join('')+'</div><p class="muted">Эти поля отображаются в форме всем пользователям. Дополнительные поля оборудования выводятся в соответствующих блоках.</p></div><div class="dp-actions"><button id="dpDelete" type="button">Удалить чек-лист</button></div>';
 $('dpEditor').querySelectorAll('[data-prop]').forEach(el=>el.addEventListener('change',()=>{item[el.dataset.prop]=el.value;dirty=true;}));
 $('dpEditor').querySelectorAll('[data-equipment]').forEach(el=>el.onchange=()=>{item.equipment=item.equipment||[];if(el.checked&&!item.equipment.includes(el.dataset.equipment))item.equipment.push(el.dataset.equipment);else item.equipment=item.equipment.filter(x=>x!==el.dataset.equipment);dirty=true;});
 const checklistFields=$('dpChecklistFields');
 checklistFields.querySelectorAll('[data-row]').forEach(row=>{const f=item.fields?.[Number(row.dataset.row)];const sel=row.querySelector('[data-field="type"]');if(sel)sel.value=f?.type||'select';const photo=row.querySelector('[data-field="photo"]');if(photo)photo.value=f?.photo||'deviation';});
 checklistFields.querySelectorAll('[data-field]').forEach(el=>el.addEventListener('change',()=>{const f=item.fields[Number(el.closest('[data-row]').dataset.row)],p=el.dataset.field;if(p==='options'||p==='ok')f[p]=el.value.split(',').map(s=>s.trim()).filter(Boolean);else if(p==='calc'||p==='required')f[p]=el.checked;else f[p]=el.value;dirty=true;}));
 checklistFields.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{item.fields.splice(Number(b.dataset.remove),1);dirty=true;renderEditor();});
 $('dpAddChecklistField').onclick=()=>{item.fields=item.fields||[];item.fields.push({key:uid('f'),label:'Новое поле',type:'text',required:false,calc:false});dirty=true;renderEditor();};
 $('dpDelete').onclick=()=>{if(confirm('Удалить чек-лист?')){cfg.checklists.splice(selected,1);selected=Math.max(0,selected-1);dirty=true;renderList();renderEditor();}};
 }
}
function fieldHtml(f,i){return '<div class="dp-field" data-row="'+i+'"><div class="dp-grid">'+fieldInput('Название поля',f.label,'data-field="label"')+fieldInput('Ключ',f.key,'data-field="key"')+'<div><label>Тип</label><select data-field="type"><option value="select">Список</option><option value="text">Текст</option></select></div>'+fieldInput('Варианты через запятую',(f.options||[]).join(','),'data-field="options"')+fieldInput('Допустимые значения через запятую',(f.ok||[]).join(','),'data-field="ok"')+'<div><label>Фото</label><select data-field="photo"><option value="deviation">При отклонении</option><option value="always">Всегда</option><option value="never">Не требуется</option></select></div>'+fieldInput('Подсказка',f.hint,'data-field="hint"')+fieldInput('Пояснение',f.explain,'data-field="explain"')+'</div><label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-field="calc" '+(f.calc?'checked':'')+'> Учитывать при расчёте результата</label><div class="dp-actions"><button type="button" data-remove="'+i+'">Удалить поле</button></div></div>';}
function render(){renderList();renderEditor();}
function open(){if(!auth()){alert('Панель доступна только пользователю с ролью developer.');return;}$('devPanel').classList.add('open');render();}
function close(){if(dirty&&!confirm('Есть несохранённые изменения. Закрыть панель?'))return;$('devPanel').classList.remove('open');}
function download(){const blob=new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='oborudovanie.json';a.click();URL.revokeObjectURL(url);}
function importFile(file){const r=new FileReader();r.onload=()=>{try{cfg=normalize(JSON.parse(r.result));selected=0;dirty=true;render();status('Импортирован файл. Сохраните черновик.');}catch(e){alert('Не удалось прочитать конфигурацию: '+e.message);}};r.readAsText(file);}
function bind(){
 $('devPanelFab').onclick=open;$('dpClose').onclick=close;
 $('dpKindEquipment').onclick=()=>{kind='equipment';selected=0;render();};
 $('dpKindChecklists').onclick=()=>{kind='checklists';selected=0;render();};
 $('dpAdd').onclick=()=>{if(kind==='equipment')cfg.equipment.push({id:uid('eq'),title:'Новое оборудование',checklists:[],layout:{scope:'all',blocks:['Точка 1'],count:1},fields:[]});else cfg.checklists.push({id:uid('ck'),title:'Новый чек-лист',subtitle:'',icon:'📋',sheet:'',equipment:[]});selected=list().length-1;dirty=true;render();};
 $('dpSave').onclick=save;$('dpPublish').onclick=publish;$('dpExport').onclick=download;$('dpImport').onclick=()=>$('dpFile').click();
 $('dpFile').onchange=()=>{if($('dpFile').files[0])importFile($('dpFile').files[0]);$('dpFile').value='';};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('devPanel').classList.contains('open'))close();});
}
function mount(){
 if(!$('devPanelFab')){document.body.insertAdjacentHTML('beforeend','<button id="devPanelFab" type="button">🛠 Разработчик</button><section id="devPanel" role="dialog" aria-modal="true" aria-label="Панель разработчика"><div class="dp-top"><strong>Панель разработчика · Конструктор</strong><span class="dp-status" id="dpStatus"></span><button id="dpSave" class="primary">Сохранить черновик</button><button id="dpPublish" class="primary">Опубликовать на GitHub</button><button id="dpExport">Экспорт JSON</button><button id="dpImport">Импорт JSON</button><button id="dpClose">Закрыть</button><input id="dpFile" type="file" accept=".json,application/json" hidden></div><div class="dp-layout"><aside class="dp-side"><div class="dp-tabs"><button id="dpKindEquipment" class="primary">Оборудование</button><button id="dpKindChecklists">Чек-листы</button></div><h3 id="dpListTitle">Оборудование</h3><div id="dpList" class="dp-list"></div><button id="dpAdd" class="primary" style="width:100%;margin-top:8px">＋ Добавить</button></aside><main id="dpEditor" class="dp-main"></main></div></section>');}
 bind();load().then(()=>{status('Конфигурация готова');});
 const update=()=>{$('devPanelFab').classList.toggle('show',auth());};
 update();setInterval(update,1500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
