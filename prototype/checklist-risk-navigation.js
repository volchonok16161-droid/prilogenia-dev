// Navigation context passed from Zone of Risk to an existing native checklist.
// Never overwrite a saved draft that belongs to a different locomotive.
export function readRiskSelection(search) {
  const params=new URLSearchParams(String(search||""));
  const series=(params.get("riskSeries")||"").trim();
  const number=(params.get("riskNumber")||"").trim();
  if(!/^[0-9A-Za-zА-Яа-яЁё -]{2,24}$/.test(series)||!/^[0-9]{1,6}$/.test(number))return null;
  return {series,number};
}
export function applyRiskSelection(state,selection,resolveDepot) {
  if(!selection||!state||!state.general)return {status:"invalid"};
  const general=state.general,oldSeries=String(general.type||"").trim(),oldNumber=String(general.number||"").trim();
  if(oldSeries===selection.series&&oldNumber===selection.number)return {status:"same"};
  const hasAnswers=state.values&&Object.keys(state.values).length>0;
  if(oldNumber||hasAnswers)return {status:"conflict",currentSeries:oldSeries,currentNumber:oldNumber};
  // A partially selected equipment or a mileage may describe an ongoing draft.
  if((oldSeries&&oldSeries!==selection.series)&&
     ((state.selected||[]).length||(state.selectedSections||[]).length||general.mileage||general.place))
    return {status:"conflict",currentSeries:oldSeries,currentNumber:oldNumber};
  general.type=selection.series;
  general.number=selection.number;
  general.depot="";
  general.place="";
  if(typeof resolveDepot==="function"){
    const rec=resolveDepot(selection.series,selection.number);
    general.depot=rec&&rec.depot||"";
  }
  // Existing type-only draft must not carry equipment/sections to a new series.
  if(oldSeries!==selection.series){
    if(Array.isArray(state.selected))state.selected=[];
    if(Array.isArray(state.selectedSections))state.selectedSections=[];
  }
  return {status:"applied"};
}
export const RISK_SELECTION_RUNTIME=readRiskSelection.toString()+"\n"+applyRiskSelection.toString();
