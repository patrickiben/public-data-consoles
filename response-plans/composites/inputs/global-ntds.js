function read(){
  const b={caption:'Filter the list to change which estimates count. Selecting a row only opens its details.',watch:['.pdChart'],title:'Estimate documentation',scope:'Eight disease estimates · about 2022–23',
    meaning:'Higher means more of the listed estimates explain what was counted and when.',
    limit:'This describes the source labels. The estimates mix infections, treatment needs and cases and cannot measure a combined burden.'};
  const measures=new Set(['requiring treatment','infected','in endemic areas','new cases / year']);
  const timing=new Set(['at any given time','new cases / year']);
  const qualifiers=['roundworm, whipworm, hookworm','requiring treatment','at any given time','infected','in endemic areas','river blindness','mostly Latin America','new cases / year'];
  if(typeof BURDEN==='undefined'||!Array.isArray(BURDEN)||BURDEN.length!==qualifiers.length ||
     BURDEN.some((r,i)=>r?.[2]!==qualifiers[i]||!Number.isFinite(r[1])||r[1]<0))
    return {...b,rows:[],blocked:true,message:'The reference labels have changed. Check their definitions before comparing documentation.'};
  const names=Array.from(document.querySelectorAll('.pdChart .pdRow .pdName'),x=>x.firstChild?.textContent?.trim());
  const chosen=BURDEN.filter(r=>names.includes(r[0]));
  if(!names.length||new Set(names).size!==names.length||chosen.length!==names.length||
      new Set(chosen.map(r=>r[0])).size!==names.length)
    return {...b,scope:'Condition filter · about 2022–23',rows:[],blocked:true,message:'Clear the filter or choose a condition with an estimate.'};
  const total=chosen.length;
  if(total<8)b.scope=(total===1?chosen[0][0]:total+' filtered estimates')+' · about 2022–23';
  const item=(label,predicate,note)=>({label,value:chosen.filter(r=>predicate(r[2])).length,min:0,max:total,reverse:false,unit:total===1?'of 1 entry':'of '+total+' entries',note});
  return {...b,rows:[
    item('Count type',s=>measures.has(s),'The chart label identifies infections, treatment need, residents of endemic areas or new cases.'),
    item('Time basis',s=>timing.has(s),'The label specifies a point in time or a yearly count.'),
    item('Observation year',s=>/\b(?:19|20)\d{2}\b/.test(s),'The estimate gives an exact year. The 2024 headline is separate.')
  ]};
}
