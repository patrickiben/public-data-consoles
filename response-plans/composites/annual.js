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
  const chart=!latestOnly&&scorePeriod?.value==='chart';
  const date=document.getElementById('annualDate')?.textContent.trim();
  const caption=chart
    ?'The score follows the chart year and compares all countries with complete records.'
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
    if(matched.length<3){
      if(chart)return blocked('Fewer than three countries have complete records for '+date+'. Choose another year or Latest complete.');
      continue;
    }
    const rows=columns.map((col,j)=>({
      label:chart&&col[5]===0?'Period end':col[2],unit:col[3],reverse:col[4],value:selected[j],peers:matched.map(row=>row[j]),
      note:'World Bank · '+years[end-(col[5] || 0)]+' · '+bank.indMeta[col[0]].ind
    }));
    if(rows.some(row=>row.peers.every(value=>value===row.value)))
      return blocked('One measure has no spread among countries with complete data in '+years[end]+'.');
    const first=years[end-(columns.at(-1)[5] || 0)];
    const period=first===years[end]?first:first+'–'+years[end];
    return {title,meaning,limit,rows,paired:true,watch,caption,period,
      scope:name+(chart?' · chart period ':' · latest match ')+period+' · '+matched.length+' countries with complete data'};
  }
  return blocked('No complete comparison for this country. Each measure needs the same reporting period and at least three countries.');
}
