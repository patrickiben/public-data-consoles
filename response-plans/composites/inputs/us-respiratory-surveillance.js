function read(){
  const name=document.querySelector('.pdRead[aria-label="Selected record"] h3')?.textContent;
  const record=SNAP.wval_states?.[name],keys=['covid','flu','rsv'],labels=['SARS-CoV-2','Influenza A','RSV'];
  const weeks=keys.map(k=>SNAP.wval_state_weeks?.[k]),week=weeks[0];
  const base={title:'Wastewater virus activity',watch:['.pdRead','#stlead'],scope:record?name:'Select a reporting area',
    meaning:'Higher scores reflect higher average wastewater activity across three viruses in the same week.',
    limit:'CDC site categories run from 1 to 5. Reporting sites can differ by virus. The score cannot estimate infections or hospital demand.'};
  if(!record||!weeks.every(w=>w===week)||!/^\d{4}-\d\d-\d\d$/.test(week)||!(Date.parse(week)<=Date.now())||
     keys.some(k=>!Number.isFinite(record[k])||record[k]<1||record[k]>5)){
    return {...base,blocked:true,rows:[],message:'Choose an area with reports for all three viruses in the same week.'};
  }
  return {...base,scope:name+' · week ending '+week+' · '+(feedStates.wastewater.state==='downloaded'?'downloaded report':'saved report'),
    rows:keys.map((k,i)=>({label:labels[i],value:record[k],unit:'level',min:1,max:5,note:'Mean CDC category, with equal weight for each reporting site.'}))};
}
