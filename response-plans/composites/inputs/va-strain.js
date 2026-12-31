const plainLanguage="This practice exercise looks at the four hospital units under the most strain. The first can add up to 55 points. The next three can add up to 15 each. All the patients and units are fictional.";
const publicStep="This is a training exercise. For actual care, contact your VA facility or use the official VA service directory. The simulated units cannot show whether beds are available.";
const nextStep="Review staffing and patient numbers for the top unit in this practice scenario.";
function read(){
  const base={title:'Simulated facility strain',watch:['#scen','#idxval','#scenout'],scope:'VA training example',
    meaning:'Higher scores mean more strain in the four highest-scoring units. The leading unit carries 55% of the weight.',
    limit:'Synthetic drill only. Unit scores reflect occupancy and nursing gaps, plus boarding in the emergency department. Outside the emergency department, the original drill assigns up to 80 points before status overrides. Omissions leave the remaining ranks fixed. No real facility is represented.'};
  if(Object.keys(STATUS_OVERRIDE).length)return {...base,blocked:true,rows:[],message:'The public training score is off when local overrides are present.'};
  const units=deepUnits().u;
  if(units.length<4||units.some(u=>![u.census,u.cap,u.rnAct,u.rnTgt,...(u.id==='ED'?[u.board]:[])].every(v=>Number.isFinite(v)&&v>=0)||!u.cap||!u.rnTgt)){
    return {...base,blocked:true,rows:[],message:'The drill needs complete unit data.'};
  }
  const scenario=SCEN==='none'?'Baseline':document.querySelector('#scen').selectedOptions[0].textContent;
  const ranked=units.map(u=>({u,score:unitStrain(u)})).sort((a,b)=>b.score-a.score);
  return {...base,scope:'Synthetic VA facility · '+scenario,rows:ranked.slice(0,4).map(({u,score},i)=>({
    label:u.name,value:score,unit:'points',min:0,max:100,weight:i?15:55,
    note:'Census '+u.census+'/'+u.cap+' · nurses '+u.rnAct+'/'+u.rnTgt+(u.id==='ED'?' · boarding '+u.board:'')
  }))};
}
