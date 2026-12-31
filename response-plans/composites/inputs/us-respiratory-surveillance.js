const planNote="The plan covers US reports. The score uses wastewater reports for your chosen area.";
const plainLanguage="This averages signs of COVID-19, flu A and RSV in wastewater for one week. Each virus counts equally. A different set of sites may report each week, so a change can reflect who reported.";
const publicStep="Check the week and area shown. For guidance where you live, look for the latest update from your local health department. A wastewater result cannot diagnose an illness.";
const nextStep="Check how many sites reported each virus. Wastewater cannot tell you an exact number of infections.";
function read(){
  const name=document.querySelector('.pdRead[aria-label="Selected record"] h3')?.textContent;
  const record=SNAP.wval_states?.[name],keys=['covid','flu','rsv'],labels=['SARS-CoV-2','Influenza A','RSV'];
  const weeks=keys.map(k=>SNAP.wval_state_weeks?.[k]),week=weeks[0];
  const reports=keys.map(k=>SNAP.wval_state_site_counts?.[name]?.[k]?.[week]);
  const base={title:'Wastewater virus activity',watch:['.pdRead','#stlead'],scope:record?name:'Select a reporting area',
    meaning:'Higher scores reflect higher average wastewater activity across three viruses in the same week.',
    limit:'CDC site categories run from 1 to 5. Reporting sites can differ by virus. The score cannot estimate infections or hospital demand.'};
  if(!record||reports.some(n=>!Number.isSafeInteger(n)||n<1)||!weeks.every(w=>w===week)||!/^\d{4}-\d\d-\d\d$/.test(week)||!(Date.parse(week)<=Date.now())||
     keys.some(k=>!Number.isFinite(record[k])||record[k]<1||record[k]>5)){
    return {...base,blocked:true,rows:[],message:'Choose an area with reports for all three viruses in the same week.'};
  }
  return {...base,scope:name+' · week ending '+week+' · '+(feedStates.wastewater.state==='downloaded'?'downloaded report':'saved report'),
    caption:'Reporting sites · '+labels.map((label,i)=>label+' '+reports[i]).join(' · ')+'. Coverage changes can move the score even if conditions at individual sites stay the same.',
    rows:keys.map((k,i)=>({label:labels[i],value:record[k],unit:'level',min:1,max:5,note:'Equal steps between site categories. Each virus contributes one third regardless of its reporting count.'}))};
}
