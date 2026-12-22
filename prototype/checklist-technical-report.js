// Generic offline Word (.docx) technical inspection report for any
// constructor checklist with reportType === "technical".
// No external images, libraries, servers or hard-coded operation results.
export const TECHNICAL_REPORT_BOOT = String.raw`
function __tmhReportEscape(v){
 return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
   .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
function __tmhReportParagraph(v,style){
 var txt=String(v==null?'':v);
 var runs=txt.split(/\r?\n/).map(function(line){return '<w:r><w:t xml:space="preserve">'+__tmhReportEscape(line)+'</w:t></w:r>';}).join('<w:r><w:br/></w:r>');
 return '<w:p>'+(style?'<w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>':'')+runs+'</w:p>';
}
function __tmhReportBounds(field){
 if(field.type!=='number')return '';
 var min=field.min,max=field.max,unit=field.unit||'';
 if(min==null&&max==null)return 'норматив не задан';
 if(min!=null&&max!=null)return String(min)+'–'+String(max)+' '+unit;
 if(min!=null)return 'не менее '+String(min)+' '+unit;
 return 'не более '+String(max)+' '+unit;
}
function __tmhReportU8(s){return new TextEncoder().encode(s);}
function __tmhReportPack(items){
 var table=null;
 function crc(buf){
  if(!table){table=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}}
  var c=0xffffffff;
  for(var i=0;i<buf.length;i++)c=table[(c^buf[i])&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
 }
 function u16(n){return Uint8Array.of(n&255,n>>>8&255);}
 function u32(n){return Uint8Array.of(n&255,n>>>8&255,n>>>16&255,n>>>24&255);}
 function cat(parts){
  var size=parts.reduce(function(a,b){return a+b.length;},0),out=new Uint8Array(size),i=0;
  parts.forEach(function(p){out.set(p,i);i+=p.length;});return out;
 }
 var locals=[],centrals=[],offset=0;
 items.forEach(function(item){
  var name=__tmhReportU8(item[0]),data=item[1],sum=crc(data),flags=2048;
  var local=cat([u32(0x04034b50),u16(20),u16(flags),u16(0),u16(0),u16(0),
    u32(sum),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data]);
  locals.push(local);
  centrals.push(cat([u32(0x02014b50),u16(20),u16(20),u16(flags),u16(0),u16(0),u16(0),
    u32(sum),u32(data.length),u32(data.length),u16(name.length),u16(0),
    u16(0),u16(0),u16(0),u32(0),u32(offset),name]));
  offset+=local.length;
 });
 var central=cat(centrals),end=cat([u32(0x06054b50),u16(0),u16(0),u16(items.length),
   u16(items.length),u32(central.length),u32(offset),u16(0)]);
 return new Blob(locals.concat([central,end]),{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
async function __tmhReportImageInfo(data){
 return new Promise(function(resolve){
  var i=new Image();i.onload=function(){resolve({width:i.naturalWidth||800,height:i.naturalHeight||600});};
  i.onerror=function(){resolve({width:800,height:600});};i.src=data;
 });
}
function __tmhReportImageXml(id,index,size){
 var w=5000000,h=Math.max(300000,Math.min(6000000,Math.round(w*size.height/size.width)));
 return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>'+
  '<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0">'+
  '<wp:extent cx="'+w+'" cy="'+h+'"/><wp:docPr id="'+index+'" name="Фото '+index+'"/>'+
  '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'+
  '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
  '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
  '<pic:nvPicPr><pic:cNvPr id="'+index+'" name="Фото '+index+'"/><pic:cNvPicPr/></pic:nvPicPr>'+
  '<pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
  '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm>'+
  '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'+
  '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
}
async function __tmhDownloadTechnicalReport(){
 try{
  var chk=typeof CUSTOM_CHECKLIST!=='undefined'?CUSTOM_CHECKLIST:null;
  if(!chk||chk.reportType!=='technical')return;
  var ready=typeof __tmhActTechnicalReady==='function'&&__tmhActTechnicalReady();
  var general=STATE.general||{},head=chk.reportTitle||'Акт проверки технических параметров оборудования';
  var parts=[__tmhReportParagraph(head,'Title')];
  if(!ready)parts.push(__tmhReportParagraph('ЧЕРНОВИК — результаты заполнены не полностью'));
  parts.push(__tmhReportParagraph('Дата осмотра: '+(general.date||'не указана')+
   '    Место: '+(general.place||'не указано')));
  parts.push(__tmhReportParagraph('Электровоз '+(general.type||'—')+' № '+(general.number||'—')+
   '. Приписка: '+(general.depot||'—')+'. Пробег: '+(general.mileage||'—')+' км.'));
  parts.push(__tmhReportParagraph('Акт составлен по результатам проверки и испытаний с использованием электронного чек-листа.'));
  var pictures=[],findings=[],itemNo=0;
  var active=EQUIPMENT.filter(function(e){return chk.equipment.indexOf(e.id)!==-1;});
  active.sort(function(a,b){return chk.equipment.indexOf(a.id)-chk.equipment.indexOf(b.id);});
  for(var eq of active){
   parts.push(__tmhReportParagraph(eq.title,'Heading1'));
   var instances=eq.instances(),sections=STATE.selectedSections||[];
   for(var j=0;j<instances.length;j++){
    var inst=instances[j];
    if(sections.length&&sections.indexOf(inst.section)<0)continue;
    var iid=instId(eq.id,inst,j);
    if(instances.length>1)parts.push(__tmhReportParagraph('Секция: '+(inst.section||'')+(inst.block?' · '+inst.block:'')));
    for(var f of eq.fields){
     itemNo++;
     var val=getVal(iid,f.key)||'';
     var value=val?String(val):'не заполнено';
     if(f.type==='number'&&val)value+=' '+(f.unit||'');
     var norm=f.type==='number'?' Норма: '+__tmhReportBounds(f)+'.':'';
     var verdict='';
     if(f.type==='number'&&val&&f.calc!==false){
      var ok=__tmhNumericStatus(f,val);
      verdict=ok===true?' Соответствует.':' НЕСООТВЕТСТВИЕ.';
      if(ok!==true)findings.push(eq.title+': '+f.label+' — '+value+' ('+__tmhReportBounds(f)+')');
     }else if(f.type==='select'&&val&&f.calc!==false){
      var yes=(f.ok||[]).indexOf(val)!==-1;
      verdict=yes?' Соответствует.':' НЕСООТВЕТСТВИЕ.';
      if(!yes)findings.push(eq.title+': '+f.label+' — '+value);
     }
     parts.push(__tmhReportParagraph(itemNo+'. '+f.label+': '+value+'.'+norm+verdict));
     var imageData=getVal(iid,f.key+'_photo');
     if(typeof imageData==='string'&&/^data:image\/(?:jpeg|png);base64,/i.test(imageData)){
      pictures.push({label:eq.title+' — '+f.label,data:imageData});
     }
    }
   }
  }
  parts.push(__tmhReportParagraph('Выявленные несоответствия','Heading1'));
  if(findings.length)findings.forEach(function(x,i){parts.push(__tmhReportParagraph((i+1)+'. '+x));});
  else parts.push(__tmhReportParagraph('По заполненным операциям несоответствия не выявлены.'));
  parts.push(__tmhReportParagraph('Заключение','Heading1'));
  parts.push(__tmhReportParagraph('Техническое заключение формируется специалистом на основании результатов измерений, осмотра и испытаний. Выводы из раздела «Техническое заключение» приведены выше и требуют экспертного подтверждения.'));
  var relationships=[],imageFiles=[],iNo=0;
  if(pictures.length)parts.push(__tmhReportParagraph('Приложение. Фотоматериалы','Heading1'));
  for(var picture of pictures){
   iNo++;
   var mime=picture.data.slice(5,picture.data.indexOf(';')),ext=mime==='image/png'?'png':'jpeg',bin=atob(picture.data.split(',')[1]);
   var bytes=new Uint8Array(bin.length);for(var k=0;k<bin.length;k++)bytes[k]=bin.charCodeAt(k);
   var id='rIdImage'+iNo,name='image'+iNo+'.'+ext;
   imageFiles.push(['word/media/'+name,bytes]);
   relationships.push('<Relationship Id="'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+name+'"/>');
   parts.push(__tmhReportParagraph('Фото '+iNo+'. '+picture.label));
   parts.push(__tmhReportImageXml(id,iNo,await __tmhReportImageInfo(picture.data)));
  }
  parts.push(__tmhReportParagraph('Подписи участников проверки','Heading1'));
  parts.push(__tmhReportParagraph('Должность ______________________  Ф.И.О. ______________________  Подпись __________'));
  parts.push(__tmhReportParagraph('Должность ______________________  Ф.И.О. ______________________  Подпись __________'));
  var xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '+
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+
    '<w:body>'+parts.join('')+
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>'+
    '</w:body></w:document>';
  var types='<?xml version="1.0" encoding="UTF-8"?>'+
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+
    '<Default Extension="jpeg" ContentType="image/jpeg"/>'+
    '<Default Extension="png" ContentType="image/png"/>'+
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
    '</Types>';
  var styles='<?xml version="1.0" encoding="UTF-8"?>'+
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
    '<w:style w:type="paragraph" w:styleId="Normal" w:default="1"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:style>'+
    '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>'+
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>'+
    '</w:styles>';
  var rels='<?xml version="1.0" encoding="UTF-8"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships.join('')+
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
  var rootRel='<?xml version="1.0" encoding="UTF-8"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'+
    '</Relationships>';
  var files=[
   ['[Content_Types].xml',__tmhReportU8(types)],['_rels/.rels',__tmhReportU8(rootRel)],
   ['word/document.xml',__tmhReportU8(xml)],['word/styles.xml',__tmhReportU8(styles)],
   ['word/_rels/document.xml.rels',__tmhReportU8(rels)]
  ].concat(imageFiles);
  var blob=__tmhReportPack(files),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;
  a.download='Акт_испытаний_'+String(general.type||'МК9').replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]/g,'_')+
    '_'+String(general.number||'').replace(/[^0-9a-zA-Z_-]/g,'_')+'.docx';
  a.style.display='none';document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},15000);
  if(typeof showToast==='function')showToast(ready?'Акт испытаний Word сформирован':'Сформирован черновик Word — заполните чек-лист');
 }catch(e){console.error('Акт испытаний',e);if(typeof showToast==='function')showToast('Не удалось создать Word: '+String(e.message||e));}
}
function __tmhMountTechnicalReport(){
 var chk=typeof CUSTOM_CHECKLIST!=='undefined'?CUSTOM_CHECKLIST:null;
 var btn=document.getElementById('tmhTechnicalReportButton');
 if(!btn)return;
 btn.hidden=!chk||chk.reportType!=='technical';
 if(!btn.hidden)btn.addEventListener('click',__tmhDownloadTechnicalReport);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',__tmhMountTechnicalReport,{once:true});
else __tmhMountTechnicalReport();
`;
export function installTechnicalReport(source){
 if(typeof source!=='string')throw new Error('Нет шаблона чек-листа');
 if(source.includes('id="tmhTechnicalReportButton"'))return source;
 const exportMarker='async function exportWithPhotos()';
 if(source.split(exportMarker).length!==2)throw new Error('Нет точки подключения акта испытаний');
 source=source.replace(exportMarker,TECHNICAL_REPORT_BOOT+'\n'+exportMarker);
 const footer='<div class="footbar">';
 if(!source.includes(footer))throw new Error('Нет панели действий');
 source=source.replace(footer,footer+'\n<button class="btn" type="button" id="tmhTechnicalReportButton" hidden>📄 Акт испытаний Word</button>');
 source=source.replace('</head>','<style>#tmhTechnicalReportButton[hidden]{display:none!important}</style></head>');
 return source;
}
