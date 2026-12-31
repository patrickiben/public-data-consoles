let coastLevel,coastScope,customLevel;
function setupControls(parent,refresh){
  const plan=window.CWR.planning;
  function field(id,name,choices,apply){
    const label=document.createElement('label'),select=document.createElement('select');
    label.htmlFor=id;
    select.id=id;
    for(const [value,text] of choices)select.add(new Option(text,value));
    select.addEventListener('change',()=>{
      apply(select.value);
      refresh();
    });
    label.append(name,select);
    parent.append(label);
    return select;
  }
  coastLevel=field('coast-level','Water level (ft MLLW)',[
    ['ofs','NOAA peak'],...plan.levels.map(n=>[String(n),'Scenario · '+n+' ft'])
  ],plan.setLevel);
  coastScope=field('coast-scope','Planning stations',[
    ['city','City only'],['all','All agencies']
  ],plan.setScope);
}
function syncControls(app){
  if(!coastLevel||!app.planning)return;
  const {level,scope}=app.planning;
  if(customLevel&&customLevel.value!==level){
    customLevel.remove();
    customLevel=null;
  }
  if(level!=='ofs'&&!customLevel&&!window.CWR.planning.levels.some(n=>String(n)===level)){
    customLevel=new Option('Custom · '+level+' ft',level);
    coastLevel.add(customLevel);
  }
  if(coastLevel.value!==level)coastLevel.value=level;
  if(coastScope.value!==scope)coastScope.value=scope;
}
const planNote="The plan uses your water level and station group for planning only.";
const plainLanguage="Think of a map with a dot for each station. Half the score counts how many dots the water level reaches. The other half counts how many drainage areas have at least one such dot. A dot can count even if the pump still works.";
const publicStep="Check your local utility’s notices for your street. Look for service interruptions and instructions about water use. A station on the map cannot tell you whether your home has lost service.";
const nextStep="Check the affected stations and local notices. Even one station can matter to your area.";
function read(){
  const watch=['#cwr-plan-summary','#impact-results','#gauge','.feedbar','#ladder2'];
  const view=window.CWR.scoreInputs(),w=view.water,a=view.analysis,c=a.coverage;
  const selected=w.waterSource==='selected',ready=c.completeScreen;
  const all=a.stationRows,hit=all.filter(r=>r.screenStatus==='screened');
  const basins=rows=>new Set(rows.map(r=>r.basin)).size;
  const known=ready && all.every(r=>typeof r.basin==='string'&&r.basin.trim()!=='');
  const frontier=ready && hit.length && hit.length!==all.length ? a.metrics.find(m=>m.n===9)?.value : null;
  const proximity=known&&Number.isFinite(frontier)?
    'Among the '+c.aboveCount+' stations above this level, average proximity to a reached station is '+(100*frontier).toFixed(1)+'% across radii from 0.5 to 5 km. This comparison adds no exposure points.':'';
  const loading=window.CWR.FEEDS.ofs.state==='loading';
  const when=selected?'Scenario':w.forecastValidAt?'NOAA peak '+w.forecastValidAt.slice(0,16).replace('T',' ')+' UTC':
    loading?'Checking NOAA forecast':'NOAA forecast unavailable';
  const planning={level:selected?String(w.levelFtMLLW):'ofs',scope:window.CWR.planning.scope()};
  const message=!selected&&!w.forecastValidAt?
    (loading?'Wait for the forecast or choose a scenario level.':'No usable NOAA peak in the next 48 hours. Choose a scenario level to test station exposure.'):
    'The score needs terrain and basin IDs for every planning station.';
  const exposure=hit.length?
    'This level reaches terrain at '+hit.length+' of '+all.length+' stations in '+basins(hit)+' of '+basins(all)+' basins.':
    'All '+all.length+' stations are above this level. Zero means no station terrain is reached.';
  return {watch,planning,title:'Coastal exposure',scope:when+' · '+all.length+' stations'+(ready?' · '+window.CWR.planning.precisionFt(w.levelFtMLLW)+' ft MLLW':''),
    caption:proximity,meaning:exposure+' Each share carries half the weight.',
    limit:'A basin counts once when the level reaches at least one of its stations. Nearby stations above the level add no points. Settings also apply to Priorities, Impact and Plan. A terrain screen cannot establish flooding, pump failure or who loses service. Follow official advisories.',
    message,
    blocked:!known,rows:[
      {label:'Station terrain',value:ready?hit.length:null,unit:'of '+all.length+' sites',min:0,max:all.length,weight:1,note:'USGS station terrain at or below the shared water level after conversion to NAVD88.'},
      {label:'Basin coverage',value:known?basins(hit):null,unit:'of '+basins(all)+' basins',min:0,max:basins(all),weight:1,note:'Distinct source basin IDs with a screened station. Each basin counts once regardless of station density.'}
    ]};
}
