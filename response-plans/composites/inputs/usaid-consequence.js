function read(){
  const base={title:'Recipient funding contraction',watch:['#ctrybars'],scope:'Selected recipients · FY2024 to FY2025 · 19 Jun 2026 snapshot',
    meaning:'Higher scores mean obligations fell in more countries or by a larger share of their combined prior total.',
    limit:'Historical obligations in the listed countries only. Excludes partial FY2026. Service losses and health outcomes cannot be inferred.'};
  const list=DATA.countries;
  if(!Array.isArray(list)||list.length!==SNAP.countries.length||!list.length||new Set(list.map(x=>x.c)).size!==list.length||
    list.some(x=>!x.c||!SNAP.countries.some(v=>v.c===x.c)||!Number.isFinite(x.fy24)||x.fy24<=0||!Number.isFinite(x.fy25)||x.fy25<0)){
    return {...base,blocked:true,rows:[],message:'Both completed years must be present for every listed country.'};
  }
  const before=list.reduce((s,x)=>s+x.fy24,0),after=list.reduce((s,x)=>s+x.fy25,0);
  const fewer=list.filter(x=>x.fy25<x.fy24).length;
  return {...base,caption:'Fixed comparison of '+list.length+' recipients. Country details and partial-year updates do not change the two completed years.',rows:[
    {label:'Countries with a decline',value:fewer,unit:'of '+list.length+' countries',min:0,max:list.length,note:fewer+' of '+list.length+' countries received less in FY2025.'},
    {label:'FY2025 obligations',value:after,unit:'million USD',min:0,max:before,reverse:true,note:'From $'+before.toLocaleString('en-US')+' million to $'+after.toLocaleString('en-US')+' million. Lower retention means a larger decline.'}
  ]};
}
