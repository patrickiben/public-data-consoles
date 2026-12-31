let scoreCountry, scorePeriod;
function setupControls(parent,refresh){
  function menu(label,name){
    const wrap=document.createElement('label');
    const select=document.createElement('select');
    select.id=name;
    wrap.append(label,select);
    parent.append(wrap);
    return select;
  }
  scoreCountry=menu('Country','score-country');
  scorePeriod=menu('Score period','score-period');
  scorePeriod.append(new Option('Latest complete','latest'),new Option('Chart year','chart'));
  scoreCountry.addEventListener('change',()=>{
    const country=document.getElementById('cysel');
    if(country&&country.value!==scoreCountry.value){
      country.value=scoreCountry.value;
      country.dispatchEvent(new Event('change',{bubbles:true}));
    }
    refresh();
  });
  scorePeriod.addEventListener('change',()=>refresh());
}
function syncControls(app){
  const country=document.getElementById('cysel');
  if(!scoreCountry||!scorePeriod)return;
  scoreCountry.disabled=!country?.options.length;
  if(country){
    const options=Array.from(country.options);
    if(options.length!==scoreCountry.options.length||options.some((o,i)=>
      o.value!==scoreCountry.options[i].value||o.text!==scoreCountry.options[i].text)){
      scoreCountry.replaceChildren(...options.map(o=>new Option(o.text,o.value)));
    }
    if(scoreCountry.value!==country.value)scoreCountry.value=country.value;
  }
  const date=document.getElementById('annualDate')?.textContent.trim();
  const label=date?'Chart year · '+date:'Chart year';
  if(scorePeriod.options[1].text!==label)scorePeriod.options[1].text=label;
}
function readAnnual(title,meaning,limit,columns,latestOnly=false){
  const gap=slug==='global-immunization'||slug==='global-wash';
  const persistent=slug==='global-road-safety';
  const chart=!latestOnly&&scorePeriod?.value==='chart';
  const date=document.getElementById('annualDate')?.textContent.trim();
  const caption=chart
    ?'The score follows the chart year.'
    :'Choose Chart year to follow the slider. Changing the chart indicator or comparison does not change the score.';
  const watch = ['#annualLegend','#annualAsOf','#annualDate','#srcchip'];
  const iso = document.getElementById('cysel')?.value;
  const bank = typeof SNAP !== 'undefined' && SNAP;
  const source = bank?.cty;
  const years = bank?.years;
  const name = source?.[iso]?.name;
  function blocked(message){
    const latest=chart?readAnnual(title,meaning,limit,columns,true):null;
    return {title,scope:(name||'Country comparison')+(chart&&date?' · chart year '+date:''),
      caption:latest?.period?'Latest complete period for '+name+' · '+latest.period:caption,
      meaning,limit,rows:[],watch,blocked:true,message};
  }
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
  const ix=chart?years.findIndex(y=>String(y)===date):years.length-1;
  if(chart&&ix<0)return blocked('Select a year on the comparison chart.');
  let needsPeers=false;
  for(let end=ix;end>=(chart?ix:0);end--){
    const selected=columns.map(col=>pick(source[iso],col,end));
    if(selected.includes(null)){
      if(chart){
        const missing=columns.filter((col,i)=>selected[i]===null).map(col=>col[5]===0?'Period end':col[2]);
        return blocked('No score for '+date+'. Missing data for '+missing.join(', ')+'. Try another year or choose Latest complete.');
      }
      continue;
    }
    const matched=COUNTRIES.map(code=>columns.map(col=>pick(source[code],col,end))).filter(row=>!row.includes(null));
    if(!gap&&matched.length<3){
      needsPeers=true;
      if(chart)return blocked('Fewer than three countries have complete records for '+date+'. Choose another year or Latest complete.');
      continue;
    }
    const rows=columns.map((col,j)=>({
      label:chart&&col[5]===0?'Period end':col[2],unit:col[3],reverse:col[4],value:selected[j],...(gap?{min:0,max:100}:{peers:matched.map(row=>row[j])}),
      note:'World Bank · '+years[end-(col[5] || 0)]+' · '+bank.indMeta[col[0]].ind
    }));
    if(!gap&&rows.some(row=>row.peers.every(value=>value===row.value))){
      if(chart)return blocked('One measure has no spread among countries with complete data in '+years[end]+'.');
      needsPeers=true;
      continue;
    }
    const first=years[end-(columns.at(-1)[5] || 0)];
    const period=first===years[end]?first:first+'–'+years[end];
    const retained=(bank.responseRetainedSeries||[]).filter(r=>r.scope==='country'&&
      (gap?r.code===iso:COUNTRIES.includes(r.code))&&columns.some(col=>col[0]===r.indicator));
    const compare=gap?'Mean shortfall from 100% coverage. No country ranking.':
      'Ranks use '+matched.length+' of '+COUNTRIES.length+' countries. The group can change between periods.';
    const older=end<years.length-1?' Later years lack a usable comparison.':'';
    const kept=retained.length?' The source retained earlier records for at least one of these indicators.':'';
    return {title,meaning,limit,rows,paired:!gap&&!persistent,watch,period,
      caption:compare+(!chart?older:'')+kept+' '+caption,
      scope:name+(chart?' · chart period ':' · latest match ')+period+(gap?' · coverage gaps':' · '+matched.length+' countries with complete data')};
  }
  // Only diagnose gaps after exhausting the selected country's reporting periods.
  if(needsPeers)return blocked('The comparison needs at least three countries with complete records and variation in each measure. Try another country.');
  if(columns.some(col=>col[5]>0))
    return blocked('This source has no complete three-year run of road death rates for this country.');
  const available=columns.map(col=>years.filter((_,i)=>pick(source[iso],col,i)!==null));
  const absent=columns.filter((_,i)=>!available[i].length).map(col=>col[2]);
  if(absent.length)return blocked('Missing in every available year · '+absent.join(' · ')+'. Choose another country to compare.');
  const spans=available.map((dates,i)=>{
    const period=dates.length===1?dates[0]:dates[0]+'–'+dates.at(-1);
    return columns[i][2]+' ('+period+')';
  });
  return blocked('No common reporting year. '+spans.join(' · ')+'.');
}
