// Decision support only: every suggested inspection must be traceable to a
// matching row in zona_riska.xlsx. No default "all locomotives" recommendation.
(function(root){
  "use strict";
  function recommend(core,locomotive,modes){
    const type=core?.normSeries?.(locomotive?.series)||"";
    const number=String(locomotive?.number??"").replace(/\s+/g,"").trim();
    if(!type||!number)return {status:"incomplete",required:[],unmatched:[],unknown:[],series:type,number};
    if(!core?.store?.data)return {status:"unavailable",required:[],unmatched:[],unknown:[],series:type,number};
    const required=[],unmatched=[],unknown=[],seen=new Set();
    for(const mode of modes||[]){
      if(!mode||!mode.id||seen.has(mode.id))continue;
      seen.add(mode.id);
      const sheet=core.SHEET_BY_MODE?.[mode.id];
      const actual=sheet&&core.findSheet(core.store.data,sheet);
      if(!actual){unknown.push({id:mode.id,title:mode.title||mode.id,reason:"Лист отсутствует в источнике",sheet:sheet||""});continue;}
      const rows=core.entriesFor(mode.id);
      if(!Array.isArray(rows)||rows.length===0){unknown.push({id:mode.id,title:mode.title||mode.id,reason:"Нет правил для этого чек-листа",sheet:actual});continue;}
      const matching=rows.filter(row=>{
        if(!row||!row.series||core.normSeries(row.series)!==type)return false;
        return core.numberMatches(row.number,number);
      });
      if(!matching.length){unmatched.push({id:mode.id,title:mode.title||mode.id,sheet:actual});continue;}
      required.push({
        id:mode.id,title:mode.title||mode.id,sheet:actual,
        rows:matching.map(row=>({row:row.row,depot:row.depot||"",place:row.place||"",comment:row.comment||"",
          numberRule:row.number||"Вся серия",source:core.FILE}))
      });
    }
    return {status:"ready",required,unmatched,unknown,series:type,number,source:core.FILE};
  }
  root.__TMH_RISK_ASSISTANT__={recommend};
})(window);
