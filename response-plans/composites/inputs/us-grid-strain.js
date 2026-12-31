function read(){
  const code=window.GridResponseSelection,b=STATE?.ba?.[code];
  const base={title:'Grid operating pressure',watch:['#kpis','#lead','#dname','#dsub'],scope:b?.code||'Choose a balancing authority',
    meaning:'Higher scores reflect heavier demand relative to peak, more imports or demand above forecast compared with peers.',
    limit:'EIA hourly comparisons. Imports can reflect routine scheduling. This score does not estimate reserve margins or predict outages.'};
  const age=Date.now()-Date.parse(STATE?.capturedAt),hour=Date.now()-Date.parse(b?.period+':00:00Z');
  if(b&&!(age>=0&&age<48*3600000&&hour>=0&&hour<=72*3600000)){
    return {...base,blocked:true,rows:[],message:'This balancing authority has no recent EIA report. Check the report date before comparing areas.'};
  }
  if(!b)return {...base,blocked:true,rows:[],message:'Select a balancing authority to compare it with others reporting the same hour.'};
  const cohort=Object.values(STATE.ba).filter(x=>!AGG.has(x.code)&&x.period===b.period&&
    [x.D,x.peak,x.DF,x.TI,x.pct,x.surp,x.imp].every(Number.isFinite)&&x.D>0&&x.DF>0&&x.peak>0&&x.pct>=0&&x.imp>=0);
  if(!cohort.includes(b)||cohort.length<3){
    return {...base,blocked:true,rows:[],message:'At least three authorities, including the selection, need a demand history, forecast and reported interchange for the same hour.'};
  }
  const metric=(key,unit,label,note)=>({label,note,value:b[key],unit,peers:cohort.map(x=>x[key])});
  return {...base,paired:true,scope:b.code+' · '+b.period.replace('T',' ')+':00 UTC · '+cohort.length+' authorities',rows:[
    metric('pct','%','Demand vs. peak','Demand as a share of the recent peak in the reported history.'),
    metric('imp','fraction','Import share','Net imports from reported interchange divided by demand. Exporters count as zero.'),
    metric('surp','fraction','Forecast difference','Demand above or below forecast as a share of forecast.')
  ]};
}
