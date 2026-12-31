const plainLanguage="The score measures cuts in funding. Half counts each country equally. Half gives more weight to countries that received more money in 2024. A gain in one country does not erase a cut in another.";
const publicStep="For a service you rely on, contact the local provider to check whether it is operating, its hours and where to get help if it has closed. A funding cut alone cannot show what changed locally.";
const nextStep="Check each country’s funding in both full years before drawing conclusions about services.";
function read(){
  const base={title:'Recipient funding contraction',watch:['#ctrybars'],scope:'Selected recipients · FY2024 to FY2025 · 19 Jun 2026 snapshot',
    meaning:'Higher scores mean larger proportional cuts. Half the score weights recipients equally and half weights them by their FY2024 funding.',
    limit:'Historical obligations in the listed countries only. Excludes partial FY2026. Service losses and health outcomes cannot be inferred.'};
  const list=DATA.countries;
  if(!Array.isArray(list)||list.length!==SNAP.countries.length||!list.length||new Set(list.map(x=>x.c)).size!==list.length||
    list.some(x=>!x.c||!SNAP.countries.some(v=>v.c===x.c)||!Number.isFinite(x.fy24)||x.fy24<=0||!Number.isFinite(x.fy25)||x.fy25<0)){
    return {...base,blocked:true,rows:[],message:'Both completed years must be present for every listed country.'};
  }
  const before=list.reduce((s,x)=>s+x.fy24,0),after=list.reduce((s,x)=>s+x.fy25,0);
  const fewer=list.filter(x=>x.fy25<x.fy24).length;
  const loss=x=>Math.max(0,x.fy24-x.fy25);
  const meanCut=list.reduce((s,x)=>s+loss(x)/x.fy24,0)/list.length;
  const totalCut=list.reduce((s,x)=>s+loss(x),0);
  return {...base,caption:fewer+' of '+list.length+' recipients received less. Obligations went from $'+before.toLocaleString('en-US')+' million to $'+after.toLocaleString('en-US')+' million. Increases elsewhere do not offset these cuts.',rows:[
    {label:'Mean recipient cut',value:meanCut*100,unit:'%',min:0,max:100,note:'Average of each recipient’s percentage cut, with increases counted as zero cuts.'},
    {label:'Funding removed',value:totalCut,unit:'million USD',min:0,max:before,note:'Gross cuts divided by total FY2024 obligations. Larger recipients count more here.'}
  ]};
}
