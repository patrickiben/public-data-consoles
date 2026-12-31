function read(){
  const s=window.LocalHazardsResponse||{},a=s.alerts,q=s.air,f=s.fire;
  const base={title:'Local review signals',watch:['#place','#chips','#alerts','#air','#fire'],scope:s.location?s.context:'Choose a location',
    meaning:'Higher scores mean more of three feeds flag a reason to check local guidance. Each flag counts once.',
    limit:'The sources cover different areas and may describe the same event. Zero flags do not establish safety. Follow official instructions.'};
  const fresh=(t,h)=>{const age=Date.now()-Date.parse(t);return age>=-3600000&&age<=h*3600000;};
  if(!s.location||s.loading||!fresh(s.checkedAt,0.5)||!fresh(a?.checkedAt,0.5)||!Array.isArray(a.features)||
    !a.features.every(x=>x?.properties&&(!x.properties.expires||Number.isFinite(Date.parse(x.properties.expires))))||
    q?.quality!=='current'||!Number.isFinite(q.aqi)||q.aqi<0||!fresh(q.observedAt,6)||
    f?.quality!=='current'||!fresh(f.checkedAt,0.5)||!Number.isSafeInteger(f.count)||f.count<0||f.count>0&&!fresh(f.observedAt,72)){
    return {...base,blocked:true,rows:[],message:'Choose a location with current weather alerts, air quality and wildfire coverage. A missing feed cannot count as clear.'};
  }
  const alerts=a.features.filter(({properties:p})=>(!p.status||p.status==='Actual')&&p.messageType!=='Cancel'&&(!p.expires||Date.parse(p.expires)>Date.now()));
  const flag=(label,yes,note)=>({label,value:yes?1:0,unit:'flag',min:0,max:1,note});
  return {...base,scope:s.context+' · checked '+new Date(s.checkedAt).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    flag('Weather alerts',alerts.length>0,'NWS active alerts at this location · '+alerts.length),
    flag('Air quality',q.aqi>100,'AirNow AQI '+q.aqi+' within 60 miles · flagged above 100.'),
    flag('Wildfire reports',f.count>0,'NIFC incident reports within 80 miles and 72 hours · '+f.count)
  ]};
}
