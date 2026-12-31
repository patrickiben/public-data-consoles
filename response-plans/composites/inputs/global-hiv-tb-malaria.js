function read(){
  const title = "Infectious disease burden";
  const meaning = "Higher readings indicate heavier combined burdens of HIV, TB and malaria.";
  const limit = "HIV measures prevalence. TB and malaria measure incidence in different populations. Only ranks are combined.";
  const columns = [["hiv","hiv","HIV prevalence","% ages 15–49",false],["tb","tb","TB incidence","per 100,000",false],["mal","mal","Malaria incidence","per 1,000 at risk",false]];
  const watch = ['#annualLegend','#annualAsOf'];
  const iso = document.getElementById('cysel')?.value;
  const bank = typeof SNAP !== 'undefined' && SNAP;
  const source = bank?.cty;
  const years = bank?.years;
  const name = source?.[iso]?.name;
  const blocked = message => ({title,scope:name || 'Country comparison',meaning,limit,rows:[],watch,blocked:true,message});
  if(!name || !Array.isArray(years) || typeof COUNTRIES === 'undefined' || !Array.isArray(COUNTRIES) ||
      !COUNTRIES.includes(iso) || new Set(COUNTRIES).size !== COUNTRIES.length ||
      years.some((y,i)=>!/^\d{4}$/.test(y) || (i && Number(y)!==Number(years[i-1])+1)))
    return blocked('Select a country with a dated record.');
  function pick(record,[key,field,label,unit,reverse,offset=0],end){
    const i=end-offset;
    if(i<0 || !record) return null;
    const last=record.latest?.[key];
    const v=record[field]?.[i] ?? (String(last?.y)===String(years[i]) ? last.v : null);
    return Number.isFinite(v) && v>=0 && (!unit.startsWith('%') || v<=100) ? v : null;
  }
  for(let end=years.length-1;end>=0;end--){
    const selected=columns.map(col=>pick(source[iso],col,end));
    if(selected.includes(null))continue;
    const matched=COUNTRIES.map(code=>columns.map(col=>pick(source[code],col,end))).filter(row=>!row.includes(null));
    if(matched.length<3)continue;
    const rows=columns.map((col,j)=>({
      label:col[2],unit:col[3],reverse:col[4],value:selected[j],peers:matched.map(row=>row[j]),
      note:'World Bank · '+years[end-(col[5] || 0)]+' · '+bank.indMeta[col[0]].ind
    }));
    if(rows.some(row=>row.peers.every(value=>value===row.value)))
      return blocked('One measure has no spread among countries with complete data in '+years[end]+'.');
    const first=years[end-(columns.at(-1)[5] || 0)];
    const period=first===years[end]?first:first+'–'+years[end];
    return {title,meaning,limit,rows,paired:true,watch,
      scope:name+' · latest match '+period+' · '+matched.length+' countries with complete data',
      message:'Latest complete comparison for this country, independent of the chart year.'};
  }
  return blocked('No complete comparison for this country. Each measure needs the same reporting period and at least three countries.');
}
