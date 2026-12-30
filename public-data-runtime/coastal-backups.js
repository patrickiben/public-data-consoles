/* Pinellas utility reports and dated Florida DEP inventories for Coastal.
   Keep the two power populations separate. Each archive replaces an entire
   unusable query, never individual records from another edition. */
(function(root){
 'use strict';
 const inventory = {
  'layer-5': {
   name:'WAFR-Pinellas-2026-11-02',count:36,date:'November 2, 2026',
   digest:'59b60ced287f8314278eb9d72f5eb93a33445e5ce81e9088c08bf9e76603a443',
   credit:'Florida DEP via UF GeoPlan',page:'https://fgdl.org/zips/metadata/htm/wafr_nov26.html',
   note:'Pinellas facilities. Capacities are in million gallons per day. Blank capacities are unknown. The inventory cannot confirm current operations.'
  },
  'layer-19': {
   name:'IWR-Run-68',count:15058,date:'August 25, 2026',
   digest:'b8e40a1a8ad6b85f9bd82cb8f88398f9be20d48c598d22081964dbb1573c5f0b',
   credit:'Florida DEP · IWR Run 68',page:'https://floridadep.gov/dear/watershed-assessment-section/content/basin-411-0',
   note:'15,022 station IDs in the map area, including neighboring counties. Repeated IDs are retained. Sampling history cannot establish current water safety.'
  },
  subsidence: {
   name:'FGS-Pinellas-2026-12-19',count:122,date:'December 19, 2026',
   digest:'7cde059d96ddcfbef5ed55e2fa6fcce99424bbe229d5c26b32b8480d37f7a96f',
   credit:'Florida Geological Survey',page:'https://floridadep.gov/fgs/sinkholes/content/subsidence-incident-reports',
   note:'119 mapped reports. Three positions need review. The latest dated event was November 30, 2026. A report alone does not confirm a sinkhole.'
  }
 };
 function owns(id){return Object.hasOwn(inventory,id);}
 async function readArchive(id){
  const item=inventory[id],tag=document.getElementById('dep-'+item.name);
  let bytes;
  if(tag && typeof DecompressionStream==='function'){
   const encoded=atob(tag.textContent.trim());
   const packed=Uint8Array.from(encoded,c=>c.charCodeAt(0));
   const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
   bytes=await new Response(stream).arrayBuffer();
  } else {
   const response=await fetch('data/dep/'+item.name+'.geojson',{credentials:'omit',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error('Inventory unavailable');
   bytes=await response.arrayBuffer();
  }
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==item.digest)throw Error('Inventory verification failed');
  const j=JSON.parse(new TextDecoder().decode(bytes));
  if(j.type!=='FeatureCollection'||j.name!==item.name||j.features.length!==item.count)throw Error('Inventory does not match');
  return j.features;
 }
 // Request stable object IDs so a service with a smaller page limit cannot silently skip rows.
 async function dep(source,json,current){
  let reason='Florida DEP did not respond.';
  try{
   const u=new URL(source.url),p=u.searchParams;
   p.set('f','json');p.set('where',p.get('where')||'1=1');
   p.set('returnIdsOnly','true');p.set('returnGeometry','false');
   const index=await json(u.href,6000);
   const ids=index?.objectIds,key=index?.objectIdFieldName;
   reason='The primary inventory was empty or incomplete.';
   if(index?.error||index?.exceededTransferLimit||!Array.isArray(ids)||!ids.length||ids.length>30000||
      !ids.every(Number.isSafeInteger)||new Set(ids).size!==ids.length||typeof key!=='string'||!/^\w+$/.test(key))throw Error(reason);
   p.delete('returnIdsOnly');p.set('returnGeometry','true');p.set('outSR','4326');
   const fields=source.id==='layer-5'?'COUNTY_NAME,FACILITY_ID,FACILITY_NAME,ENVIRONMENTAL_INTEREST,DESIGN_CAPACITY,PERMITTED_CAPACITY':
    source.id==='subsidence'?'COUNTY,REF_NUM,EVENT_DATE,TRUE_SINK,LATDD,LONGDD,SINDEPTH':p.get('outFields');
   p.set('outFields',key+','+fields);
   const idsSeen=new Set(ids),features=[],start=Date.now();
   for(let at=0;at<ids.length;at+=1000){
    if(!current())throw Error('Superseded');
    const wait=18000-(Date.now()-start);
    if(wait<=0)throw Error('Timed out');
    p.set('resultOffset',String(at));p.set('resultRecordCount','1000');p.set('orderByFields',key+' ASC');
    const j=await json(u.href,Math.min(wait,6500));
    if(j.error||!Array.isArray(j.features)||j.features.length!==Math.min(1000,ids.length-at)||
       (j.exceededTransferLimit&&at+j.features.length===ids.length))throw Error(reason);
    for(const row of j.features){
     const a=row.attributes,g=row.geometry;
     if(!a||!idsSeen.delete(a[key]))throw Error(reason);
     if(source.id==='layer-5'&&(!a.FACILITY_NAME||String(a.COUNTY_NAME).toUpperCase()!=='PINELLAS'))throw Error(reason);
     if(source.id==='subsidence'&&(!a.REF_NUM||String(a.COUNTY).toUpperCase()!=='PINELLAS'))throw Error(reason);
     if(source.id==='layer-19'&&(!('STATION_NAME' in a)||!('RESULT_COUNT' in a)||!('WATERBODY_ID' in a)))throw Error(reason);
     const xy=g&&Number.isFinite(g.x)&&Number.isFinite(g.y)&&g.x>=-83&&g.x< -82.5&&g.y>=27.5&&g.y<28.3;
     if(!xy&&source.id!=='subsidence')throw Error(reason);
     if(!xy)a.COORDINATE_REVIEW=true;
     features.push({type:'Feature',properties:a,geometry:xy?{type:'Point',coordinates:[g.x,g.y]}:null});
    }
   }
   if(idsSeen.size)throw Error(reason);
   const excluded=features.filter(f=>!f.geometry).length;
   return {features,note:source.note+(excluded?' '+excluded+' positions need review and are omitted from the map.':'')};
  }catch(error){
   if(!current())throw Error('Superseded');
   const item=inventory[source.id];
   try{
    const features=await readArchive(source.id);
    return {features,archive:item.name,status:'Dated backup · '+item.date,page:item.page,credit:item.credit,
     note:reason+' '+item.note};
   }catch(archiveError){throw Error(reason+' The dated backup could not be verified.');}
  }
 }
 async function power(source,json,current,prior){
  let problem;
  try{
   const j=await json(source.url,5500),rows=j.results;
   if(!Array.isArray(rows)||!rows.length)throw Error('No Pinellas records: outage coverage is unavailable, not zero outages');
   if(!current())throw Error('Superseded');
   const meta=await json(source.url.split('/records?')[0],5000);
   const raw=meta.metas?.default?.data_processed;
   const stamp=typeof raw==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(raw)?Date.parse(raw):NaN;
   if(!Number.isFinite(stamp)||stamp>Date.now()||stamp<(prior.odin||0))throw Error('Cannot verify the time of the outage data.');
   if(Date.now()-stamp>3600000)throw Error('ODIN last processed records outside the one-hour window.');
   if(j.total_count!==rows.length||rows.some(o=>o.state!=='Florida'||o.county!=='Pinellas'||!Number.isSafeInteger(o.metersaffected)||o.metersaffected<0))throw Error('Incomplete or invalid Pinellas outage records');
   return {features:rows.map(o=>({type:'Feature',geometry:null,properties:{utility:o.name,metersaffected:o.metersaffected,county:o.county}})),
    provider:'odin',stamp,credit:'ORNL ODIN',status:'ODIN reports',note:'ODIN aggregates may omit providers. Power at individual facilities is unknown.'};
  }catch(e){problem=e.name==='AbortError'?'ODIN timed out.':e.message;}
  if(!current())throw Error('Superseded');
  const api=root.DukePinellas;
  let d;
  try{d=api.parse(await json(api.url,7000));}catch(e){d=null;}
  if(!d||d.updatedMs<(prior.duke||0)||(d.updatedMs===prior.duke&&
   (d.out!==prior.out||d.served!==prior.served)))throw Error(problem+' Duke Energy could not provide a current count. County outages are unknown.');
  return {features:[{type:'Feature',geometry:null,properties:{utility:'Duke Energy',customersOut:d.out,customersServed:d.served}}],
   provider:'duke',stamp:d.updatedMs,duke:d,credit:'Duke Energy',page:api.url.split('/query?')[0],
   status:'Duke Energy only · Pinellas',partial:true,
   note:'ODIN coverage is unavailable. This report excludes Tampa Electric and cannot establish power at any facility. Duke Energy data is not for resale.'};
 }
 root.CoastalBackups={owns,dep,power};
})(globalThis);
