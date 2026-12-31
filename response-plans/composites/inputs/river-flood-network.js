const plainLanguage="Half the score comes from the water category at the gauge you picked. The other half counts nearby gauges at or above the level where officials begin watching for flooding. One gauge can show major flooding while the overall score is only 50.";
const publicStep="Find the river gauge closest to the area you are concerned about. Check when it last reported and read current local warnings. Conditions at other gauges can differ.";
const nextStep="Check your gauge and local warnings first. A low average can hide a serious local problem.";
function read(){
  const s=window.RiverNetworkResponse||{},list=s.nodes||[],lid=document.querySelector('#gauge-pick')?.value;
  const base={title:'Network flood activity',watch:['#status','#gauge-pick','#gauge-value','#verdict'],scope:s.context||'Choose a river location',
    meaning:'Higher scores reflect a higher category at the selected gauge or more other gauges at action stage or above.',
    limit:'Half the score follows the selected gauge, half the other reporting gauges. Category steps are ordinal. A major flood at one gauge can coincide with a midrange score. A nearby gauge does not prove a river connection or contribution.'};
  const ranks={no_flooding:0,action:1,minor:2,moderate:3,major:4};
  const fresh=t=>{const age=Date.now()-Date.parse(t);return age>=-3600000&&age<=6*3600000;};
  const valid=list.filter(n=>n.lid&&Object.hasOwn(ranks,n.cat)&&fresh(n.observedAt));
  const selected=valid.find(n=>n.lid===lid),other=valid.filter(n=>n.lid!==lid);
  if(s.loading||s.lastRefreshError||!fresh(s.checkedAt)||!selected||!other.length||new Set(valid.map(n=>n.lid)).size!==valid.length){
    return {...base,blocked:true,rows:[],message:'Choose a gauge with a current category and at least one other reporting gauge in the network.'};
  }
  const flagged=other.filter(n=>ranks[n.cat]>=1).length;
  const caption=(valid.length<list.length?'Partial coverage. '+(list.length-valid.length)+' gauges have no current category. ':'')+lid+' · '+selected.cat.replace('_',' ')+' · '+flagged+' of '+other.length+' other reporting gauges at action stage or above. Gauges in the same category can give the same score.';
  return {...base,caption,scope:s.context+' · '+lid+' · '+valid.length+' of '+list.length+' gauges · checked '+new Date(s.checkedAt).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    {label:'Selected gauge',value:ranks[selected.cat],unit:'level',min:0,max:4,note:lid+' · '+selected.cat.replace('_',' ')+' · 0 for no flooding through 4 for major flooding.'},
    {label:'Other gauges',value:flagged,unit:'of '+other.length+' gauges',min:0,max:other.length,note:flagged+' of '+other.length+' other reporting gauges at action stage or above.'}
  ]};
}
