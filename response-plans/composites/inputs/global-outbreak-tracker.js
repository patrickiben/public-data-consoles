function read(){
  const name=document.querySelector('.pdRead h3')?.textContent;
  const b={caption:'Select a country in either OWID list. The score uses both cases and deaths from the same reporting date.',title:'Reported mpox burden',scope:name||'Country comparison',watch:['.pdRead','#mpLead'],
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
  return {...b,paired:true,scope:name+' · '+rec.asof+' · '+matched.length+' listed countries',
    rows:[{label:'Cases',value:rec.cases,unit:'cases',peers:matched.map(x=>x.cases),reverse:false,note:'OWID · cumulative mpox cases'},
          {label:'Deaths',value:rec.deaths,unit:'deaths',peers:matched.map(x=>x.deaths),reverse:false,note:'OWID · cumulative mpox deaths'}]};
}
