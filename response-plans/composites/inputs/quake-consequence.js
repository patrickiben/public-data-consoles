const plainLanguage="The model asks two questions. How likely is at least one death? How likely is at least $1 million in damage? The score averages the two chances. For example, 10% and 30% give 20 points. That does not mean a 20% chance of both.";
const publicStep="Match the earthquake’s location and time to the event you felt. Check local emergency notices for instructions where you are. Loss estimates cannot tell you if a building is safe.";
const nextStep="Check the official earthquake report and local safety instructions first. The score cannot tell you if a building is safe.";
function read(){
  const {event,pager}=window.QuakeResponse?.read()||{},time=event?.properties?.time;
  const base={title:'Earthquake loss thresholds',watch:['#event','#pager','#evsel'],scope:event?.id||'Select an earthquake',
    meaning:'Each probability counts half. The score measures how likely losses are to cross two thresholds. Check the separate USGS alert for severity.',
    limit:'Large and very large losses can give the same reading. This is a mean of two USGS PAGER probabilities. It is neither a joint probability nor an official alert. Actual losses may differ.'};
  const bound=x=>(typeof x==='number'||typeof x==='string'&&x.trim()!=='')&&Number.isFinite(+x)&&+x>=0;
  const complete=bins=>Array.isArray(bins)&&bins.length>1&&bins.every((b,i)=>bound(b?.min)&&bound(b.max)&&+b.max>+b.min&&
      +b.min===(i?+bins[i-1].max:0)&&Number.isFinite(b.probability)&&b.probability>=0&&b.probability<=1)&&
      Math.abs(bins.reduce((s,b)=>s+b.probability,0)-1)<=1e-4;
  const model=Date.parse(pager?.updatedAt);
  if(!event?.id||!Number.isFinite(time)||time>Date.now()||pager?.eventId!==event.id||!(model>=time-3600000&&model<=Date.now())||
    !complete(pager.fatalityBins)||!complete(pager.economicBins)||+pager.fatalityBins[0].max!==1||+pager.economicBins[0].max!==1){
    return {...base,blocked:true,rows:[],message:'Select an event with complete PAGER fatality and economic loss estimates.'};
  }
  const fatal=pager.fatalityBins[0],economic=pager.economicBins[0];
  const place=event.properties.place||event.id;
  const caption=place+' · '+new Date(time).toISOString().slice(0,10)+' · The model estimates shaking losses. Actual losses may differ.';
  return {...base,caption,scope:event.id+' · '+(Date.now()-time>7*86400000?'historical event · ':'')+'model '+new Date(model).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    {label:'Lowest fatality range',driver:'Fatality estimate',above:+fatal.max===1?'At least one fatality':fatal.max+' or more fatalities',value:fatal.probability,unit:'probability',min:0,max:1,reverse:true,note:'A lower probability here puts more weight on losses starting at '+fatal.max+(+fatal.max===1?' fatality.':' fatalities.')},
    {label:'Lowest economic range',driver:'Economic loss estimate',above:'At least $'+economic.max+' million in losses',value:economic.probability,unit:'probability',min:0,max:1,reverse:true,note:'A lower probability here puts more weight on losses starting at $'+economic.max+' million.'}
  ]};
}
