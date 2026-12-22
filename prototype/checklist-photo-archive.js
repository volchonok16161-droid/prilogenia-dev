// Shared lossless photo archive for the worker Excel export.
// This function is also embedded as source into the standalone legacy checklists.
export async function createPhotoArchive(workbook, values, equipment=[]) {
  const photos=[];
  for(const [instance, fields] of Object.entries(values||{})){
    if(!fields||typeof fields!=="object")continue;
    for(const [field, data] of Object.entries(fields)){
      if(!field.endsWith("_photo")||!data)continue;
      if(typeof data!=="string")throw new Error("Фото "+instance+" / "+field+" не является изображением");
      const match=/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(data);
      if(!match)throw new Error("Фото "+instance+" / "+field+" повреждено или имеет неподдерживаемый формат. Экспорт отменён.");
      const base64=match[2];
      if(base64.length<32||base64.length%4!==0)throw new Error("Фото "+instance+" / "+field+" не полностью загружено. Экспорт отменён.");
      const eq=Array.isArray(equipment)?equipment.find(x=>instance===x?.id||instance.startsWith(x?.id+"|")):null;
      const fieldEntry=Array.isArray(eq?.fields)?eq.fields.find(x=>x.key+"_photo"===field):null;
      const isAct=instance==="__tmh_locomotive_act"&&field==="act_photo";
      photos.push({
        instance:isAct?"Документ по локомотиву":instance,
        field,
        equipmentName:isAct?"Акт осмотра":String(eq?.title||""),
        operation:isAct?"Приложенный акт":String(fieldEntry?.label||field.replace(/_photo$/,"")),
        base64,
        extension:match[1].toLowerCase()==="png"?"png":match[1].toLowerCase()==="webp"?"webp":"jpeg"
      });
    }
  }
  const sheet=workbook.addWorksheet("Все фото");
  sheet.columns=[
    {header:"№",key:"index",width:9},
    {header:"Оборудование",key:"equipment",width:31},
    {header:"Позиция / экземпляр",key:"instance",width:39},
    {header:"Контрольная операция",key:"operation",width:52},
    {header:"Фотография",key:"photo",width:25}
  ];
  sheet.getRow(1).font={bold:true};
  let written=0;
  for(const photo of photos){
    const row=sheet.addRow({index:written+1,equipment:photo.equipmentName,instance:photo.instance,operation:photo.operation,photo:""});
    let imageData=photo.base64,extension=photo.extension;
    if(extension==="webp"){
      // ExcelJS supports JPEG and PNG, but restored cloud photos can be WebP.
      // Convert WebP in memory without altering the photograph stored in the checklist.
      if(typeof Image!=="function"||typeof document==="undefined")throw new Error("Для экспорта WebP нужен браузер с поддержкой изображений");
      const image=new Image();
      const dataUrl="data:image/webp;base64,"+photo.base64;
      await new Promise((resolve,reject)=>{
        image.onload=resolve;
        image.onerror=()=>reject(new Error("Не удалось прочитать WebP: "+photo.instance+" / "+photo.field));
        image.src=dataUrl;
      });
      const canvas=document.createElement("canvas");
      const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext("2d");
      if(!ctx)throw new Error("Нет памяти для преобразования WebP в JPEG");
      ctx.fillStyle="#ffffff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL("image/jpeg",.92);
      if(!encoded.startsWith("data:image/jpeg;base64,"))throw new Error("Не удалось преобразовать WebP: "+photo.instance+" / "+photo.field);
      imageData=encoded.split(",")[1];extension="jpeg";
    }
    const imageId=workbook.addImage({base64:imageData,extension});
    sheet.addImage(imageId,{tl:{col:4.1,row:row.number-1+0.07},ext:{width:125,height:100}});
    row.height=82;
    written++;
  }
  if(written!==photos.length)throw new Error("В Excel перенесено не всё: "+written+" из "+photos.length+" фотографий");
  if(typeof sheet.getImages==="function"&&sheet.getImages().length!==written){
    throw new Error("Excel не сохранил все изображения на листе «Все фото»");
  }
  const summary=workbook.getWorksheet("Сводная");
  if(summary){summary.addRow([]);summary.addRow(["Фотографий в листе «Все фото»",written]);}
  return written;
}
export const PHOTO_ARCHIVE_RUNTIME=createPhotoArchive.toString().replace("function createPhotoArchive","function __tmhCreatePhotoArchive");
