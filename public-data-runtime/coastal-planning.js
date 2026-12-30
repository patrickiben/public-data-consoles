/* Public-source Coastal planning calculations. No network, DOM or dependencies.
   Geographic/terrain context is not service loss, hydraulic flow or flood extent. */
(function(root){
 'use strict';
 const finite=v=>typeof v==='number'&&Number.isFinite(v),safe=v=>Number.isSafeInteger(v)&&v>=0;
 const names=['Population Balance','Wasserstein Distance (Shape Imbalance)','Density Symmetry','Euler Characteristic (Contiguity)','Persistence Gap','Spatial Mixing (scale-stability)','Variational Free Energy','Contamination AUC','Frontier Risk (Buffer Depth AUC)','Mobility Network Leakage'];
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const xy=s=>finite(s.lat)&&Math.abs(s.lat)<=90&&finite(s.lon)&&Math.abs(s.lon)<=180;
 const terrain=s=>finite(s.groundElevationFt)&&s.groundElevationFt!==-9999&&(s.elevationVerticalDatum||s.verticalDatum||s.datum)==='NAVD88';
 // Decimal gauge and survey feeds have at most six fractional digits.
 // Work in integer millionths for those readings. Preserve finer input as supplied.
 function minus(a,b){
  const x=Math.round(a*1e6),y=Math.round(b*1e6);
  return x/1e6===a&&y/1e6===b&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&Number.isSafeInteger(x-y)?(x-y)/1e6:a-b;
 }
 function distance(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad,x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371.0088*2*Math.asin(Math.sqrt(clamp(x)));}
 function w1(a,b){if(!a.length||!b.length)return null;const fast=globalThis.ConsoleKernels?.distance?.(a,b);if(fast!==undefined)return fast;const x=a.slice().sort((a,b)=>a-b),y=b.slice().sort((a,b)=>a-b),points=[...new Set(x.concat(y))].sort((a,b)=>a-b);let i=0,j=0,total=0;for(let k=0;k<points.length-1;k++){while(i<x.length&&x[i]<=points[k])i++;while(j<y.length&&y[j]<=points[k])j++;total+=Math.abs(i/x.length-j/y.length)*(points[k+1]-points[k]);}return finite(total)?total:null;}
 // Keep only one geometry snapshot. Reuse the exact browser haversine
 // distances across level changes, never a prior screen or its outputs.
 let spatialCache=null;
 function spatialMetrics(rows,radius,lo,hi){
  const n=rows.length;
  const kernel=globalThis.ConsoleKernels;
  if(!kernel?.api?.spatial||n<1||n>700||!finite(radius)||!finite(hi)||!finite(lo)||!(radius>0&&hi>lo&&lo>=0))return null;
  try{
   const {api,data}=kernel;
   if(!spatialCache||spatialCache.points.length!==n||rows.some((r,i)=>{
    const old=spatialCache.points[i];return old.lat!==r.lat||old.lon!==r.lon;
   })){
    const pairs=n*(n-1)/2;
    if(typeof api.pack_distances!=='function'||data.length<Math.max(n*2,3+n+pairs))return null;
    for(let i=0;i<n;i++){data[i*2]=rows[i].lat;data[i*2+1]=rows[i].lon;}
    if(api.pack_distances(n)!==1)return null;
    const km=data.slice(0,pairs);
    spatialCache={points:rows.map(r=>({lat:r.lat,lon:r.lon})),km};
   }
   if(data.length<3+n+spatialCache.km.length)return null;
   for(let i=0;i<n;i++)data[3+i]=rows[i].screenStatus==='screened'?1:0;
   data.set(spatialCache.km,3+n);
   if(api.spatial(n,radius,lo,hi)!==1)return null;
   return {sym:data[0]===-1?null:data[0],components:data[1],frontier:data[2]===-1?null:data[2]};
  }catch{return null;}
 }
 function nn(rows){if(rows.length<2)return null;const value=mean(rows.map((a,i)=>Math.min(...rows.filter((_,j)=>j!==i).map(b=>distance(a,b)))));return finite(value)&&value>0?value:null;}
 function components(rows,radius){const seen=new Set();let n=0;for(let i=0;i<rows.length;i++){if(seen.has(i))continue;n++;const q=[i];seen.add(i);for(let k=0;k<q.length;k++)for(let j=0;j<rows.length;j++)if(!seen.has(j)&&distance(rows[q[k]],rows[j])<=radius){seen.add(j);q.push(j);}}return n;}
 function population(rows,context,now){
  const fail=reason=>({value:null,status:'unknown',reason,method:'Deduplicated geographic source-basin comparison; no station service-population allocation'});
  if(!context||!Array.isArray(context.areas)||!Array.isArray(context.populationBlocks))return fail('Source basin/Census context is unavailable');
  const areas=new Map(),blocks=new Map();
  for(const a of context.areas){if(a?.id==null||areas.has(String(a.id))||!Array.isArray(a.blockIds)||a.geometryComplete===false||new Set(a.blockIds).size!==a.blockIds.length)return fail('Duplicate/incomplete source basin geometry or block identities');areas.set(String(a.id),a);}
  for(const b of context.populationBlocks){if(typeof b?.id!=='string'||blocks.has(b.id)||!safe(b.population)||(!Number.isInteger(b.referenceYear)||b.referenceYear<1900||b.referenceYear>new Date(finite(now)?now:Date.now()).getUTCFullYear()))return fail('Duplicate/invalid Census population records');blocks.set(b.id,b);}
  const all=new Set(),selected=new Set();for(const r of rows){const id=r.basin==null?'':String(r.basin);if(!id||!areas.has(id))return fail('A station lacks an exact source basin match');all.add(id);if(r.screenStatus==='screened')selected.add(id);}
  if(!all.size)return fail('No source basins are in scope');
  const selectedBlocks=new Set(),otherBlocks=new Set(),years=new Set(),sourceIds=new Set();
  for(const id of all){const a=areas.get(id);for(const key of a.blockIds){if(!blocks.has(String(key)))return fail('A referenced Census population block is missing');(selected.has(id)?selectedBlocks:otherBlocks).add(String(key));}for(const id of a.sourceIds||[])sourceIds.add(id);}
  const overlap=[...selectedBlocks].filter(id=>otherBlocks.has(id));
  if(overlap.length)return {...fail('Selected and comparison source-basin footprints share Census blocks; no arbitrary population apportionment is made'),overlappingBlockIds:overlap};
  const union=new Set([...selectedBlocks,...otherBlocks]);let total=0,selectedPopulation=0;
  for(const id of union){const b=blocks.get(id);years.add(b.referenceYear);if(!safe(total+b.population))return fail('Population sum exceeds exact integer range');total+=b.population;for(const id of b.sourceIds||[])sourceIds.add(id);if(selectedBlocks.has(id))selectedPopulation+=b.population;}
  if(years.size!==1||!total)return fail('One common Census reference year and a positive geographic denominator are required');
  const populationShare=selectedPopulation/total,basinShare=selected.size/all.size,value=100*(populationShare-basinShare);
  return {value,status:'context',referenceYear:[...years][0],selectedPopulation,totalPopulation:total,selectedBasinCount:selected.size,totalBasinCount:all.size,selectedBlockCount:selectedBlocks.size,totalBlockCount:union.size,populationShare,basinShare,sourceIds:[...sourceIds],overlappingBlockIds:[],method:'100×[population in the union of source basins containing a screened station / population in all in-scope source basins − fraction of distinct in-scope source basins containing a screened station]. Each Census block counted once. No service, customer, outage or flooded-population interpretation.'};
 }
 function forecast(rows,stations,offset,now){
  const fail=reason=>({status:'unknown',reason,sampleCount:0,samples:[],everScreenedIds:[],alwaysScreenedIds:[],switchingIds:[]});
  if(!Array.isArray(rows)||!rows.length||rows.length>10000||!finite(now)||!finite(offset)||offset===-9999)return fail('Bounded future model samples with explicit ft/MLLW units are required');
  const byTime=new Map();
  for(const row of rows){const t=typeof row?.t==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(row.t)?Date.parse(row.t):row?.t;
   if(!finite(t)||!finite(row?.v)||row.v===-9999||row.unit!=='ft'||row.datum!=='MLLW')return fail('Invalid model value, UTC time or explicit ft/MLLW units');
   if(t<=now||t>now+48*3600000)continue;
   if(byTime.has(t)&&byTime.get(t)!==row.v)return fail('Conflicting model samples at one validity time');byTime.set(t,row.v);
  }
  const ordered=[...byTime].sort((a,b)=>a[0]-b[0]);if(!ordered.length)return fail('No remaining next 48 h forecast sample; no scenario or zero is substituted');
  const valid=stations.filter(r=>r.terrainValid),unknown=stations.length-valid.length;
  if(!valid.length)return fail('No compatible NAVD88 terrain is available');
  const sets=ordered.map(([t,v])=>new Set(valid.filter(s=>s.groundElevationFt<=minus(v,offset)).map(s=>s.id))),ever=new Set(sets.flatMap(s=>[...s])),always=[...sets[0]].filter(id=>sets.every(s=>s.has(id))),switching=[...ever].filter(id=>!always.includes(id));
  const peak=ordered.reduce((a,b)=>b[1]>a[1]?b:a),gaps=ordered.slice(1).map((r,i)=>(r[0]-ordered[i][0])/3600000);
  return {status:unknown?'unknown':'context',partial:!!unknown,terrainKnown:valid.length,terrainUnknown:unknown,sampleCount:ordered.length,start:new Date(ordered[0][0]).toISOString(),end:new Date(ordered.at(-1)[0]).toISOString(),maxGapHours:gaps.length?Math.max(...gaps):null,peak:{at:new Date(peak[0]).toISOString(),levelFtMLLW:peak[1]},samples:ordered.map(([t,v],i)=>({at:new Date(t).toISOString(),levelFtMLLW:v,planeFtNAVD88:minus(v,offset),screenedCount:sets[i].size,terrainUnknown:unknown})),everScreenedIds:[...ever],alwaysScreenedIds:always,switchingIds:switching,method:'Independent terrain classification at each available future NOAA model sample. Gaps and sample spacing are explicit; no interpolation, flooded hours, continuous exceedance duration, outages or hydraulic routing is inferred. Caller must verify the official model source/run; valid sample times alone do not prove current issue time.'};
 }
 function analyze(options={}){
  const source=Array.isArray(options.stations)?options.stations:[],level=options.levelFtMLLW,offset=options.datumOffsetFt,plane=finite(level)&&level!==-9999&&finite(offset)&&offset!==-9999?minus(level,offset):null;
  const ids=new Set(),duplicates=new Set();let invalidIds=0;
  const stationRows=source.map(s=>{const id=typeof s?.id==='string'&&s.id.trim()?s.id:null;if(!id)invalidIds++;else if(ids.has(id))duplicates.add(id);else ids.add(id);const tv=terrain(s||{}),spatial=xy(s||{}),margin=tv&&finite(plane)?minus(s.groundElevationFt,plane):null;
   return {id,facilityId:s?.facilityId??null,displayAssetId:s?.displayAssetId??null,name:s?.name??null,owner:s?.owner??null,isCityOwned:s?.isCityOwned??null,basin:s?.basin??null,officialZone:s?.officialZone??null,zoneMatchStatus:s?.zoneMatchStatus??null,lat:s?.lat,lon:s?.lon,groundElevationFt:s?.groundElevationFt,elevationVerticalDatum:s?.elevationVerticalDatum||s?.verticalDatum||s?.datum||null,terrainValid:tv,geometryValid:spatial,marginFt:margin,screenStatus:margin==null?'unknown':margin<=0?'screened':margin<=1?'margin':'above',withinMarginBand:margin==null?null:Math.abs(margin)<=1};});
  const terrainRows=stationRows.filter(r=>r.terrainValid),T=stationRows.filter(r=>r.screenStatus==='screened'),C=stationRows.filter(r=>r.terrainValid&&finite(plane)&&r.groundElevationFt>plane),identityGood=source.length>0&&!invalidIds&&!duplicates.size;
  const coverage={stationCount:source.length,uniqueStationIds:ids.size,invalidIdCount:invalidIds,duplicateIds:[...duplicates],terrainKnown:terrainRows.length,terrainUnknown:source.length-terrainRows.length,coordinateKnown:stationRows.filter(r=>r.geometryValid).length,screenedCount:terrainRows.length&&finite(plane)?T.length:null,aboveCount:terrainRows.length&&finite(plane)?C.length:null,levelFtMLLW:finite(level)?level:null,datumOffsetFt:finite(offset)?offset:null,planeFtNAVD88:finite(plane)?plane:null,completeTerrain:identityGood&&terrainRows.length===source.length,completeScreen:identityGood&&terrainRows.length===source.length&&finite(plane),completeGeometry:identityGood&&stationRows.every(r=>r.geometryValid),note:'Inventory/terrain completeness only; not complete sewer-service, equipment-height, access, flood or operational coverage.'};
  const metrics=[],terrainIds=['public-station-register','usgs-epqs','noaa-8726520-datum'],complete=coverage.completeScreen;
  function metric(n,value,display,review,anal,oper,required,{spatial=false,needsLevel=true,evidenceIds=terrainIds,threshold='Descriptive planning context; no validated operating or safety cutoff',extra={}}={}){
   const sufficient=needsLevel?complete:coverage.completeTerrain&&finite(offset)&&offset!==-9999,known=sufficient&&(!spatial||coverage.completeGeometry)&&finite(value),status=!known?'unknown':review?'review':'context';
   metrics.push({n,name:names[n-1],value:known?value:null,display:known?display:'Not assessable: '+(!sufficient?'complete unique-ID compatible terrain and required water-level/datum inputs are required':spatial&&!coverage.completeGeometry?'complete valid coordinates are required':required),bad:known?!!review:null,status,threshold,method:anal,anal,oper,evidenceIds:known?evidenceIds:[],requiredInputs:required,scope:'planning',unit:['percentage points','ft','dimensionless','components','points','additional points',null,'fraction of declared level range','fraction of declared distance range',null][n-1],...extra,method:extra.method||anal});
  }
  const populationBalance=complete?population(stationRows,options.context,options.now):{value:null,status:'unknown',reason:'Complete compatible station terrain and a declared level are required before assigning source basins'};
  metric(1,populationBalance.value,populationBalance.value==null?'Not assessable':populationBalance.value.toFixed(2)+' pp geographic population-share minus distinct-basin-share contrast',finite(populationBalance.value)&&Math.abs(populationBalance.value)>1e-10,'Compare distinct source-basin footprints, deduplicate Census blocks and report the common Census year. '+(populationBalance.method||populationBalance.reason),'Review whether preparedness communications cover the named geographic footprints. Verify actual service customers separately; do not allocate pumping, crews or clinical resources from this contrast.','Complete exact basin matches, disjoint selected/comparison Census-block footprints, one reference year and positive geographic population denominator',{evidenceIds:populationBalance.sourceIds||[],threshold:'Any nonzero descriptive geographic-share contrast prompts evidence review; not a service-loss or equity alarm',extra:{method:populationBalance.method}});
  // Use the same engine for the first terrain comparison and its spatial screen.
  if(complete&&coverage.completeGeometry&&stationRows.length<=700&&!globalThis.ConsoleKernels)globalThis.prepareSpatialKernel?.();
  const w=w1(T.map(r=>r.groundElevationFt),C.map(r=>r.groundElevationFt));
  metric(2,w,w==null?'':w.toFixed(3)+' ft exact empirical terrain W1',false,'Compare exact terrain CDFs of screened and above-plane points. The split itself is defined by elevation; separation is descriptive, not evidence of a new event.','Review low-terrain public records and current official warnings; obtain surveyed equipment heights before station protection decisions.','Both terrain groups must be nonempty');
  const spatial=complete&&coverage.completeGeometry?spatialMetrics(stationRows,1.5,.5,5):null;
  const a=!spatial&&coverage.completeGeometry?nn(T):null,b=!spatial&&coverage.completeGeometry?nn(C):null,sym=spatial?spatial.sym:a&&b?1-Math.abs(1/a-1/b)/(1/a+1/b):null;
  metric(3,sym,sym==null?'':sym.toFixed(3)+' inverse-nearest-neighbor point-density symmetry',false,'Report mean nearest-neighbor distances in km within both groups; public station sampling density is not resident density, road travel or access.','Verify local access and service-area coverage using official sources; a dispersed map does not identify a route or crew requirement.','At least two distinct noncoincident points in each group',{spatial:true});
  const componentCount=spatial?spatial.components:coverage.completeGeometry?components(T,1.5):null;
  metric(4,componentCount,componentCount+' geometric screened-point components at declared 1.5 km radius',false,'Count weak components of the geometric radius graph, not connected sewer assets or a full Euler characteristic. The 1.5 km radius is an analytical scale, not a validated response boundary.','Review spatially separated inspection questions against official roads and agency access instructions; do not infer isolated islands or pipe paths.','Valid point geometry and declared 1.5 km proximity scale',{spatial:true});
  const band=terrainRows.filter(r=>finite(plane)&&Math.abs(r.marginFt)<=1).length;
  metric(5,band,band+' points within declared ±1 ft terrain-plane band',band>0,'Recompute under a declared ±1 ft level perturbation. This is classification sensitivity, not survey uncertainty, forecast error probability or persistent homology.','Check forecast revisions and surveyed asset/equipment elevations before decisions involving points near the screen.','Complete terrain and declared ±1 ft sensitivity band',{threshold:'Any point in the declared sensitivity band prompts verification, not emergency activation'});
  const higher=terrainRows.filter(r=>finite(plane)&&r.marginFt<=2).length,added=higher-T.length;
  metric(6,added,added+' additional points under declared +2 ft perturbation ('+T.length+'→'+higher+')',added>0,'Report added points and the explicit +2 ft water-level perturbation; this is level sensitivity, not a spatial-mixing estimator or a calibrated forecast-error model.','Review which actual public records change classification and verify current official guidance; no priority, capacity or dispatch is implied.','Complete terrain and declared +2 ft level perturbation',{threshold:'Any additional screened point under the declared perturbation prompts scenario review',extra:{ratio:T.length?higher/T.length:null}});
  metric(7,null,'',false,'A variational-free-energy value requires a specified probabilistic model, energy/entropy terms and validation; basin IDs and point proximity cannot supply it.','Use verified cross-agency/utility communication procedures and actual service reports; do not infer independent basin operations.','Calibrated probabilistic dependence model and verified operational inputs');
  const levels=options.levels,ladder=Array.isArray(levels)&&levels.length>=2&&levels.every(v=>finite(v)&&v!==-9999)&&levels.every((v,i)=>!i||v>levels[i-1])&&finite(levels.at(-1)-levels[0])&&levels.at(-1)>levels[0],span=ladder?levels.at(-1)-levels[0]:null;
  const auc=ladder&&terrainRows.length?mean(terrainRows.map(r=>clamp((levels.at(-1)-(r.groundElevationFt+offset))/span))):null;
  metric(8,auc,auc==null?'':(100*auc).toFixed(2)+'% normalized point-screen AUC over '+levels[0]+'–'+levels.at(-1)+' ft MLLW',false,'Use the exact integral of the empirical terrain CDF over the declared level range; no trapezoidal approximation to a step curve. It is neither event probability nor contaminated/affected flow or population.','Review long-term terrain-screen sensitivity alongside official hazard maps and actual engineering information; no automatic incident trigger follows.','At least two strictly ordered finite MLLW levels defining a positive finite span',{needsLevel:false,extra:{method:'mean(clamp((upperMLLW − (terrainNAVD88 + datumOffsetFt)) / (upperMLLW−lowerMLLW),0,1))'}});
  const distances=!spatial&&coverage.completeGeometry&&T.length&&C.length?C.map(c=>Math.min(...T.map(t=>distance(c,t)))):null,frontier=spatial?spatial.frontier:distances?mean(distances.map(d=>clamp((5-Math.max(.5,d))/4.5))):null;
  metric(9,frontier,frontier==null?'':(100*frontier).toFixed(2)+'% exact unweighted nearest-screened-distance AUC over 0.5–5 km',false,'Integrate the empirical nearest-screened-point distance CDF over the declared 0.5–5 km radius range. This is geometric proximity, not a flood frontier, upstream dependence or a consequence weight.','Review local warning and access information for nearby areas; do not interpret distances as travel times, routing, service dependence or safe buffers.','Both terrain groups nonempty; complete coordinates and declared 0.5–5 km range',{spatial:true});
  metric(10,null,'',false,'No verified directed station flow, capacity or operating state is available. Terrain slope, basin membership and nearest-neighbor points cannot establish pumped flow or hydraulic leakage.','Follow actual utility service notices and approved escalation channels; route verification and field response require the responsible operator.','Verified directed pipe/pump connectivity, capacities and timestamped operating observations');
  const forecastExposure=identityGood?forecast(options.forecastRows,stationRows,offset,options.now==null?Date.now():options.now):{status:'unknown',reason:'Complete unique station identities required',samples:[],sampleCount:0};
  return {metrics,stationRows,coverage,populationBalance,forecastExposure,settings:{marginFt:1,levelPerturbationFt:2,componentRadiusKm:1.5,frontierRadiusKm:[.5,5]},limitations:['All outputs are descriptive planning context or review questions, never a station safety/all-clear determination.','A station-point terrain screen and local gauge datum transfer do not establish connected inundation, equipment flooding, damage, outage, customers affected or measured sewage volume.','Geographic Census basin context is independent of hydraulic service dependence. VFE and directed leakage remain unknown.']};
 }
 root.CWRPublicPlanning={analyze,minus,distance};
})(window);
