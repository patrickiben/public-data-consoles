const planNote="The plan covers US reports. The score follows the area you picked.";
const plainLanguage="Half compares the number of overdose deaths with other areas. Half shows the share involving synthetic opioids. If other overdose deaths rise, that share can fall. A lower score can still go with more deaths.";
const publicStep="If you suspect an overdose in the US, call 911 now. For local overdose prevention resources, contact a community health center or health department. The totals here cover past months.";
const nextStep="Check both death counts and the end date of the 12-month report.";
function read(){
  const name=document.querySelector('.pdRead[aria-label="Selected record"] h3')?.textContent;
  const entries=Object.entries(SNAP.states||{});
  const chosen=entries.find(([code,d])=>name===(code==='NY'?'New York excluding NYC':code==='YC'?'New York City':d.name||code));
  const d=chosen?.[1],period=d?.totalPeriod;
  const base={title:'Overdose volume and mix',watch:['.pdRead','#stlead'],scope:d?name:'Select a jurisdiction',
    meaning:'Higher scores reflect a larger death count relative to peers or a higher share involving synthetic opioids.',
    limit:'Provisional CDC estimates. This is a mix of volume and composition. More deaths from other drugs can lower the synthetic share. Larger jurisdictions tend to report more deaths. This comparison does not adjust for population or estimate individual risk.'};
  const peers=entries.filter(([,x])=>x.totalPeriod===period&&x.synPeriod===period&&Number.isFinite(x.tot)&&x.tot>0&&Number.isFinite(x.syn)&&x.syn>=0&&x.syn<=x.tot);
  if(!d||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!(Date.parse(period+'-01')<=Date.now())||!peers.includes(chosen)||peers.length<3){
    return {...base,blocked:true,rows:[],message:'Both estimates must cover the same 12 months, with at least three comparable jurisdictions.'};
  }
  const retained=SNAP.responseRetainedStateSeries?.some(key=>key===chosen[0]+'|syn'||key===chosen[0]+'|total');
  return {...base,caption:'Half reflects total volume rank. Half reflects the synthetic opioid share. Read both separately when comparing jurisdictions.',scope:name+' · 12 months ending '+period+' · '+(LIVE&&!retained?'downloaded report':'saved report'),rows:[
    {label:'All overdose deaths',value:d.tot,unit:'deaths',peers:peers.map(([,x])=>x.tot),note:'Compared with '+peers.length+' jurisdictions reporting both estimates for this period.'},
    {label:'Synthetic opioid share',value:d.syn,unit:'of '+d.tot+' deaths',min:0,max:d.tot,note:d.syn+' of '+d.tot+' deaths involved synthetic opioids. Each death enters the total once.'}
  ]};
}
