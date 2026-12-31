const plainLanguage="This compares demand with the area’s busiest hour in the last three days and with the forecast for this hour. The score rises when either measure is high compared with other power systems.";
const publicStep="For an outage at your home, check your local utility’s outage map or reporting line. A regional demand figure cannot confirm whether a street has power.";
const nextStep="Check the report hour and your utility’s outage notices. This score cannot tell you if power will fail.";
function read(){
  const code=window.GridResponseSelection,b=STATE?.ba?.[code];
  const base={title:'Grid demand pressure',watch:['#kpis','#lead','#dname','#dsub'],scope:b?.code||'Choose a balancing authority',
    meaning:'Higher scores mean demand closer to the 72-hour peak or farther above forecast relative to other authorities this hour.',
    limit:'Each demand comparison counts half. Routine imports are shown separately. This score does not estimate reserve margins or predict outages.'};
  const age=Date.now()-Date.parse(STATE?.capturedAt),hour=Date.now()-Date.parse(b?.period+':00:00Z');
  if(b&&!(age>=0&&age<48*3600000&&hour>=0&&hour<=72*3600000)){
    return {...base,blocked:true,rows:[],message:'This balancing authority has no recent EIA report. Check the report date before comparing areas.'};
  }
  if(!b)return {...base,blocked:true,rows:[],message:'Select a balancing authority to compare it with others reporting the same hour.'};
  const cohort=[];
  for(const x of Object.values(STATE.ba)){
    if(AGG.has(x.code)||x.period!==b.period||![x.D,x.DF,x.surp].every(Number.isFinite)||x.D<=0||x.DF<=0||!Array.isArray(x.history))continue;
    const end=Date.parse(x.period+':00:00Z');
    const rows=x.history.filter(r=>Date.parse(r.time)<=end&&Date.parse(r.time)>end-72*3600000);
    if(rows.length!==72||rows.some(r=>!Number.isFinite(r.value)||r.value<0))continue;
    const byTime=new Map(rows.map(r=>[Date.parse(r.time),r.value]));
    if(byTime.get(end)!==x.D||rows.some((_,i)=>!byTime.has(end-i*3600000)))continue;
    cohort.push({code:x.code,load:100*x.D/Math.max(...byTime.values()),surp:x.surp});
  }
  const selected=cohort.find(r=>r.code===code);
  if(!selected||cohort.length<3){
    return {...base,blocked:true,rows:[],message:'At least three authorities, including the selection, need a forecast and 72 consecutive demand reports ending for the same hour.'};
  }
  const metric=(key,unit,label,note)=>({label,note,value:selected[key],unit,peers:cohort.map(x=>x[key])});
  return {...base,paired:true,scope:b.code+' · '+b.period.replace('T',' ')+':00 UTC · '+cohort.length+' authorities',rows:[
    metric('load','%','Demand vs. peak','Unrounded share of the highest demand in the 72 hours ending at the common report time.'),
    metric('surp','fraction','Forecast difference','Demand above or below forecast as a share of forecast.')
  ]};
}
