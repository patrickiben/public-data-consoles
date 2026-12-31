const plainLanguage="Half comes from the water category at your gauge. Half comes from how many other gauges along the river show at least minor flooding. The score cannot tell you when water will reach another place.";
const publicStep="Choose a gauge on your stretch of the river. Check the observation time and official flood notices for your location. An upstream reading alone cannot tell you when flooding will arrive.";
const nextStep="Read the warning and water level for your location before comparing other gauges.";
function read(){
  const s=window.RiverPropagationResponse||{},list=s.nodes||[],lid=document.querySelector('#gauge-pick')?.value;
  const base={title:'Corridor flood activity',watch:['#status','#gauge-pick','#gauge-value','#chain'],scope:s.context||'Choose a river location',
    meaning:'Higher scores reflect a higher category at the selected gauge or more other gauges at flood stage or above.',
    limit:'Half the score follows the selected gauge, half the other reporting gauges. Category steps are ordinal. A major flood at one gauge can coincide with a midrange score. A gauge sequence cannot establish wave travel time or a forecast.'};
  const ranks={no_flooding:0,action:1,minor:2,moderate:3,major:4};
  const fresh=t=>{const age=Date.now()-Date.parse(t);return age>=-3600000&&age<=6*3600000;};
  const valid=list.filter(n=>n.lid&&Object.hasOwn(ranks,n.obs)&&fresh(n.observedAt));
  const selected=valid.find(n=>n.lid===lid),other=valid.filter(n=>n.lid!==lid);
  if(s.loading||s.lastRefreshError||!fresh(s.checkedAt)||!selected||!other.length||new Set(valid.map(n=>n.lid)).size!==valid.length){
    return {...base,blocked:true,rows:[],message:'Choose a gauge with a current category and at least one other reporting gauge in the corridor.'};
  }
  const flagged=other.filter(n=>ranks[n.obs]>=2).length;
  const caption=(valid.length<list.length?'Partial coverage. '+(list.length-valid.length)+' gauges have no current category. ':'')+lid+' · '+selected.obs.replace('_',' ')+' · '+flagged+' of '+other.length+' other reporting gauges at minor flood stage or above. Gauges in the same category can give the same score.';
  return {...base,caption,scope:s.context+' · '+lid+' · '+valid.length+' of '+list.length+' gauges · checked '+new Date(s.checkedAt).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    {label:'Selected gauge',value:ranks[selected.obs],unit:'level',min:0,max:4,note:lid+' · '+selected.obs.replace('_',' ')+' · 0 for no flooding through 4 for major flooding.'},
    {label:'Other gauges',value:flagged,unit:'of '+other.length+' gauges',min:0,max:other.length,note:flagged+' of '+other.length+' other reporting gauges at minor flood stage or above.'}
  ]};
}
