// Only controls presentation of the existing act button; never creates an act.
export const ACT_READY_STYLE = `
@keyframes tmhActReadyPulse{
  0%,100%{box-shadow:0 0 0 0 rgba(244,178,35,.75);filter:brightness(1)}
  50%{box-shadow:0 0 0 6px rgba(244,178,35,0);filter:brightness(1.16)}
}
#actPrintBtnV5.tmh-act-ready{
  animation:tmhActReadyPulse 1.15s ease-in-out infinite!important;
  border:2px solid #f4b223!important;
  font-weight:800!important;
}
@media (prefers-reduced-motion:reduce){
  #actPrintBtnV5.tmh-act-ready{animation:none!important;outline:3px solid #f4b223}
}
@media print{#actPrintBtnV5.tmh-act-ready{animation:none!important}}
`;
// Inject into native checklist's updateStats call: same completion metric as
// the displayed percentage and Excel export readiness.
export const ACT_READY_UPDATE = `
function __tmhSyncActReady(stats){
  var ready=!!stats&&Number(stats.technicalPercent??stats.percent)>=100&&Number(stats.totalInstances)>0&&
    (typeof __tmhActTechnicalReady==='function'?__tmhActTechnicalReady():false);
  var button=document.getElementById('actPrintBtnV5');
  if(button){
    button.classList.toggle('tmh-act-ready',ready);
    button.title=ready?'Все операции и фото заполнены — сформируйте акт':'Сначала завершите операции и обязательные фото';
  }
  window.__TMH_ACT_READY__=ready;
}
`;
export const ACT_READY_MOUNT = `(function(){
 var act=document.getElementById('actPrintBtnV5');
 // Capture prevents opening the original document modal even if another
 // legacy/admin patch forcibly re-enables its button.
 document.addEventListener('click',function(event){
   var target=event.target&&event.target.closest&&event.target.closest('#actPrintBtnV5');
   if(!target)return;
   if(typeof __tmhActTechnicalReady!=='function'||!__tmhActTechnicalReady()){
     event.preventDefault();event.stopImmediatePropagation();
     if(typeof showToast==='function')showToast('Сначала завершите все операции и обязательные фото');
     else window.alert('Сначала завершите все операции и обязательные фото');
   }
 },true);
 function refresh(){
   var btn=document.getElementById('actPrintBtnV5');
   if(btn){
     btn.classList.toggle('tmh-act-ready',window.__TMH_ACT_READY__===true);
     btn.title=window.__TMH_ACT_READY__===true?'Все операции и фото заполнены — сформируйте акт':'Сначала завершите операции и обязательные фото';
     return true;
   }
   return false;
 }
 if(!refresh()){
   var obs=new MutationObserver(function(){if(refresh())obs.disconnect()});
   obs.observe(document.body,{childList:true,subtree:true});
   window.addEventListener('pagehide',function(){obs.disconnect()},{once:true});
 }
})();`;
