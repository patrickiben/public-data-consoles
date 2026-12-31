const planNote="The plan covers the outbreak reports as a group. The score compares the selected country.";
const plainLanguage="This compares total mpox cases and deaths among the listed countries reporting on the same date. A low score can still mean thousands of cases. Past totals cannot show whether the outbreak is growing today.";
const publicStep="Check your local health authority’s latest notice for the disease and place you are concerned about. Check its date and who the notice covers.";
const nextStep="Check the report date and local public health updates for recent changes.";
function read(){
  const name=document.querySelector('.pdRead h3')?.textContent;
  const b={caption:'Select a country in either OWID list. This is a shortlist of countries with high reported case counts. A zero rank can still mean thousands of cases.',title:'Reported mpox counts',scope:name||'Country comparison',watch:['.pdRead','#mpLead'],
    meaning:'Higher readings combine larger cumulative case and death reports among listed countries on the same date.',
    limit:'Reported totals depend on population and surveillance. They cannot describe current transmission.'};
  const hold=message=>({...b,blocked:true,message,rows:[]});
  if(document.querySelectorAll('.pdSwitch button')[2]?.getAttribute('aria-pressed')==='true')
    return hold('This WHO table provides cases only. Choose an OWID column for paired counts.');
  const list=typeof SNAP!=='undefined' && SNAP?.mpox?.countries;
  if(!Array.isArray(list) || new Set(list.map(x=>x.n)).size!==list.length)
    return hold('The OWID country list is unavailable or ambiguous.');
  const rec=list.find(x=>x.n===name);
  if(!rec || !/^\d{4}-\d{2}-\d{2}$/.test(rec.asof))return hold('Select a country with a dated OWID report.');
  const matched=list.filter(x=>x.asof===rec.asof&&Number.isSafeInteger(x.cases)&&Number.isSafeInteger(x.deaths)&&x.deaths>=0&&x.cases>=x.deaths);
  if(!matched.includes(rec) || matched.length<3)
    return hold('Fewer than three complete OWID country reports match this record on '+rec.asof+'. Try another listed country.');
  return {...b,paired:true,scope:name+' · '+rec.asof+' · '+matched.length+' listed countries from '+list.length,
    rows:[{label:'Cases',value:rec.cases,unit:'cases',peers:matched.map(x=>x.cases),reverse:false,note:'OWID · cumulative mpox cases'},
          {label:'Deaths',value:rec.deaths,unit:'deaths',peers:matched.map(x=>x.deaths),reverse:false,note:'OWID · cumulative mpox deaths'}]};
}
