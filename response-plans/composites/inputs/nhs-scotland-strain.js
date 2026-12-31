const plainLanguage="Waiting times count for 60 of the 100 possible points. Very long waits get extra weight. The rest reflects how full hospitals are and how many people are waiting to leave. Those reports may cover different dates.";
const publicStep="Use current NHS service information for your area to find where to get care. The waiting figures describe earlier visits and cannot tell you how long you would wait today.";
const nextStep="Check the dates and whether you are looking at a practice scenario.";
function read(){
  const base={title:'Scotland system strain',watch:['#scen','#comp','#idxnote'],scope:'Scotland',
    meaning:'Higher scores reflect longer waits, fuller beds and more patients awaiting discharge.',
    limit:'Illustrative system index. The weekly, quarterly and monthly reports cover different periods. Twelve-hour waits also contribute to the four-hour gap. Each health board carries the same weight in the occupancy mean.'};
  try{validateNHSContext(SNAP);}catch{
    return {...base,blocked:true,rows:[],message:'The Scotland reports failed the completeness or date checks.'};
  }
  const c=compute(),m=SNAP.meta,week=fmtWk(m.aeWeek);
  const scenario=SCEN==='none'?'Published baseline':'Model · '+document.querySelector('#scen').selectedOptions[0].textContent.split(' (')[0];
  return {...base,caption:'Waits · week ending '+week+' · beds · '+m.bedsQuarter+' · discharge · '+fmtMon(m.ddMonth)+'. The waiting measures share 60% of the score. The longer waits receive extra weight.',scope:'Scotland · '+scenario+' · reports captured '+m.fetched,rows:[
    {label:'Four-hour gap',value:c.aeS,unit:'fraction',min:0,max:1,weight:40,note:c.pct4.toFixed(1)+'% within four hours · 95% to 50% scale · week ending '+week},
    {label:'Long waits',value:c.waitS,unit:'fraction',min:0,max:1,weight:20,note:c.pct12.toFixed(1)+'% over 12 hours · 0–8% scale · week ending '+week},
    {label:'Bed occupancy',value:c.occS,unit:'fraction',min:0,max:1,weight:15,note:c.meanOcc.toFixed(1)+'% board mean · 80–95% scale · '+m.bedsQuarter},
    {label:'Delayed discharge',value:c.ddS,unit:'fraction',min:0,max:1,weight:25,note:c.delays+' patients · 0–2,500 scale · '+fmtMon(m.ddMonth)}
  ]};
}
