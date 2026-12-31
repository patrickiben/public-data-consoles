function read(){
  const s=window.LocalHazardsResponse||{},a=s.alerts,q=s.air,f=s.fire;
  const base={title:'Local review signals',watch:['#place','#chips','#alerts','#air','#fire'],scope:s.location?s.context:'Choose a location',
    meaning:'Higher scores mean more of three feeds flag a reason to check local guidance. Each flag counts once.',
    limit:'The sources cover different areas and may describe the same event. Zero flags do not establish safety. Follow official instructions.'};
  const fresh=(t,h)=>{const age=Date.now()-Date.parse(t);return age>=-3600000&&age<=h*3600000;};
  const wait=(message,scope=base.scope)=>({...base,scope,blocked:true,rows:[],message});
  if(s.lookup==='pending')return wait('Waiting for a location before checking local reports.','Finding location');
  if(s.lookup==='missing')return wait('Enter a valid ZIP code or town to check local reports.','Location unavailable');
  if(!s.location)return wait('Choose a location with current weather alerts, air quality and wildfire coverage. A missing feed cannot count as clear.');
  const names={alerts:'weather alerts',air:'air quality',fire:'wildfire reports'};
  const run=s.scoreRun,pending=run?run.pending:s.loading?Object.keys(names):[];
  if(pending.length)return wait('Checking '+pending.map(id=>names[id]).join(', ')+'.');
  const checked=run?run.checkedAt:s.checkedAt;
  const missing=[];
  if(!fresh(a?.checkedAt,0.5)||!Array.isArray(a.features)||
    !a.features.every(x=>x?.properties&&(!x.properties.expires||Number.isFinite(Date.parse(x.properties.expires)))))missing.push(names.alerts);
  if(q?.quality!=='current'||!Number.isFinite(q.aqi)||q.aqi<0||!fresh(q.observedAt,6))missing.push(names.air);
  if(f?.quality!=='current'||!fresh(f.checkedAt,0.5)||!Number.isSafeInteger(f.count)||f.count<0||
    f.count>0&&!fresh(f.observedAt,72))missing.push(names.fire);
  if(missing.length)return wait('Missing or outdated '+missing.join(', ')+'. Refresh reports to try again. Missing data cannot count as clear.');
  if(!fresh(checked,0.5))return wait('Refresh reports to check this location again.');
  const alerts=a.features.filter(({properties:p})=>(!p.status||p.status==='Actual')&&p.messageType!=='Cancel'&&(!p.expires||Date.parse(p.expires)>Date.now()));
  const flag=(label,yes,note)=>({label,value:yes?1:0,unit:'flag',min:0,max:1,note});
  return {...base,scope:s.context+' · checked '+new Date(checked).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    flag('Weather alerts',alerts.length>0,'NWS active alerts at this location · '+alerts.length),
    flag('Air quality',q.aqi>100,'AirNow AQI '+q.aqi+' within 60 miles · flagged above 100.'),
    flag('Wildfire reports',f.count>0,'NIFC incident reports within 80 miles and 72 hours · '+f.count)
  ]};
}
