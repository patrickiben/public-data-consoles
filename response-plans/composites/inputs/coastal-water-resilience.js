function read(){
  const watch=['#cwr-plan-summary','#impact-results','#gauge','.feedbar','#ladder2'];
  const view=window.CWR.scoreInputs(),w=view.water,a=view.analysis,c=a.coverage;
  const selected=w.waterSource==='selected',ready=c.completeScreen && c.completeGeometry;
  const all=a.stationRows,hit=all.filter(r=>r.screenStatus==='screened');
  const basins=rows=>new Set(rows.map(r=>r.basin)).size;
  const known=ready && all.every(r=>typeof r.basin==='string'&&r.basin.trim()!=='');
  const frontier=ready && hit.length && hit.length!==all.length ? a.metrics.find(m=>m.n===9)?.value : null;
  const reach=!ready?null:hit.length===0?0:hit.length===all.length?all.length:
    Number.isFinite(frontier)?hit.length+frontier*c.aboveCount:null;
  const when=selected?'Scenario':w.forecastValidAt?'NOAA peak '+w.forecastValidAt.slice(0,16).replace('T',' ')+' UTC':'NOAA forecast unavailable';
  return {watch,title:'Coastal exposure',scope:when+' · '+all.length+' stations'+(ready?' · '+w.levelFtMLLW.toFixed(2)+' ft MLLW':''),
    meaning:'Higher means the water level reaches more station terrain, basin areas or nearby sites.',
    limit:'A terrain screen cannot establish flooding, pump failure or who loses service. Follow official advisories.',
    message:'Choose a scenario level in Projected Impact or wait for a usable forecast. Complete terrain, location and basin data are required.',
    blocked:!known,rows:[
      {label:'Station terrain',value:ready?hit.length:null,unit:'of '+all.length+' sites',min:0,max:all.length,weight:1,note:'USGS station terrain at or below the shared water level after conversion to NAVD88.'},
      {label:'Basin coverage',value:known?basins(hit):null,unit:'of '+basins(all)+' basins',min:0,max:basins(all),weight:2,note:'Distinct source basin IDs with a screened station. Each basin counts once regardless of station density.'},
      {label:'Spatial reach',value:reach,unit:'of '+all.length+' site equivalents',min:0,max:all.length,weight:1,note:'Spatial CRT frontier measure. Screened sites count fully. For the rest, average proximity across radii from 0.5 to 5 km. Terrain and reach share half the total weight.'}
    ]};
}
