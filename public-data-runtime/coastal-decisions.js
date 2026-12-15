/* Local, deterministic decision analysis for St. Petersburg. */
(function(root){
 'use strict';
 const {minus,distance}=root.CWRPublicPlanning;
 const rules=root.CWRFrozenRules;
 const add=(x,y)=>minus(x,-y);
 const classes=['screened','margin','above'];
 const status=(margin)=>margin<=0?0:margin<=1?1:2;
 const bound=r=>r.statedErrorFt??0;
 const size=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1);
 const different=(a,b,which)=>(a===which)!==(b===which);

 // For each level the attainable joint classifications are a Cartesian product
 // over stations. Intersecting two or three such products is coordinate-wise.
 // Inclusion-exclusion counts distinct outcomes even when levels overlap.
 function questions(rows,band){
  const shifts=[-band,0,band];
  const grid=rows.map(row=>shifts.map(delta=>[-bound(row),0,bound(row)].map(h=>status(minus(add(row.marginFt,h),delta)))));
  const masks=grid.map(levels=>levels.map(a=>a.reduce((m,c)=>m|(1<<c),0)));
  function count(fixedRow=-1,height=-1,only=-1){
   let total=0n;
   for(let set=1;set<=7;set++){
    if(only!==-1&&set!==(1<<only))continue;
    let product=1n;
    for(let i=0;i<grid.length&&product;i++){
     let m=7;
     for(let j=0;j<3;j++)if(set&(1<<j))m&=i===fixedRow?1<<grid[i][j][height]:masks[i][j];
     product*=BigInt(size(m));
    }
    total+=size(set)%2?product:-product;
   }
   return total;
  }
  const candidates=[];
  function candidate(id,canChange,after){
   const screened=canChange(0),watch=canChange(1);
   if(!screened&&!watch)return;
   const worst=[0,1,2].map(after).reduce((a,b)=>a>b?a:b);
   candidates.push({id,screened,watch,worst:worst.toString()});
  }
  candidate('level',k=>grid.some(levels=>levels.some(a=>a.some((c,h)=>different(c,levels[0][h],k)))),j=>count(-1,-1,j));
  grid.forEach((levels,i)=>candidate(rows[i].id,k=>levels.some(a=>a.some(c=>different(c,a[0],k))),h=>count(i,h)));
  const score=x=>2*Number(x.screened)+Number(x.watch);
  candidates.sort((a,b)=>score(b)-score(a)||(BigInt(a.worst)<BigInt(b.worst)?-1:BigInt(a.worst)>BigInt(b.worst)?1:0));
  return {outcomes:count().toString(),first:candidates[0]||null,candidates};
 }

 // Two-sided geographic diagnostic. Neither side is a proxy for hydraulic flow.
 function frontier(rows,stations){
  const byId=new Map(stations.map(s=>[s.id,s]));
  const groups=[rows.filter(r=>r.status==='screened'),rows.filter(r=>r.status!=='screened')];
  if(groups.some(g=>!g.length)||stations.some(s=>!validPoint(s.lat,s.lon)))return null;
  const sides=groups.map((g,i)=>{
   const distances=g.map(a=>Math.min(...groups[1-i].map(b=>distance(byId.get(a.id),byId.get(b.id)))));
   return {count:g.length,within:distances.filter(d=>d<=5).length,
     auc:distances.reduce((sum,d)=>sum+Math.max(0,5-Math.max(.5,d)),0)/(4.5*g.length)};
  });
  return {screened:sides[0],other:sides[1],pooled:sides.reduce((s,g)=>s+g.count*g.auc,0)/rows.length};
 }
 const validPoint=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
 function historical(data){
  if(data?.gauge!=='8726520'||data.units!=='ft MLLW'||data.cycle!=='00 UTC'||!Array.isArray(data.pairs)||!data.pairs.length)throw new Error('Missing gauge record');
  const errors=[];
  let last=0;
  for(const [date,f,o] of data.pairs){
   if(!Number.isInteger(date)||date<=last||![f,o].every(x=>Number.isFinite(x)&&Math.abs(x)<100))throw new Error('Invalid peak pair');
   if(Math.max(f,o)>=3)errors.push(Math.abs(o-f));
   last=date;
  }
  if(!errors.length)throw new Error('No planning-level peak pairs');
  errors.sort((a,b)=>a-b);
  const p90=errors[Math.floor(.9*errors.length)],band=Math.round(p90*20)/20;
  return {band,p90,n:errors.length,covered:errors.filter(e=>e<=band).length,total:data.pairs.length,first:data.pairs[0][0],last};
 }
 function crossings(pairs,level){
  const out={both:0,missed:0,modelOnly:0,neither:0};
  for(const [,f,o] of pairs)out[f>=level?o>=level?'both':'modelOnly':o>=level?'missed':'neither']++;
  return out;
 }
 function assess(stations,levelFtMLLW,band){
  if(!Number.isFinite(levelFtMLLW)||levelFtMLLW===-9999)return {status:'no_level'};
  if(!Number.isFinite(band)||band<0||band>2)throw new Error('Choose a band from 0 to 2 ft.');
  const verdicts=rules.frozenVerdicts({stations,levelFtMLLW});
  const protection=rules.protectionMap(verdicts);
  if(protection.summary.unknownMargin)return {status:'missing_terrain',unknown:protection.summary.unknownMargin};
  const ranks=new Map(protection.stations.map(r=>[r.id,r]));
  const rows=verdicts.stations.map(r=>{
   const rank=ranks.get(r.id);
   return {...r,rank:rank.rank,best:rank.bestRank,worst:rank.worstRank,
    threshold:add(r.groundElevationFtNAVD88,rules.RULES.datum.navd88MinusMllwFt),
    low:classes[status(add(r.marginFt,band))],high:classes[status(minus(r.marginFt,band))],
    always:add(add(r.marginFt,band),bound(r))<=0,possible:minus(minus(r.marginFt,band),bound(r))<=0};
  }).sort((a,b)=>a.rank-b.rank);
  const counts=['low','status','high'].map((field,i)=>({level:add(levelFtMLLW,[-band,0,band][i]),
    screened:rows.filter(r=>r[field]==='screened').length,watch:rows.filter(r=>r[field]==='margin').length}));
  return {status:'ok',levelFtMLLW,band,counts,rows,protection:protection.summary,
    questions:questions(rows,band),frontier:frontier(rows,stations),rulesHash:verdicts.rulesSha256};
 }
 function allocate(result,stations,inventory,forbidden=[]){
  if(result.status!=='ok')throw new Error('A complete terrain screen is needed.');
  if(!inventory.length)return {status:'no_inventory'};
  const ids=new Set();
  for(const s of inventory){
   if(!/^[A-Za-z0-9_-]{1,30}$/.test(s.id)||ids.has(s.id)||!['pump','generator','crew'].includes(s.needType)||
     !Number.isSafeInteger(s.quantity)||s.quantity<=0||!validPoint(s.depotLat,s.depotLon))throw new Error('Check depot positions, unique IDs and whole quantities.');
   ids.add(s.id);
  }
  if(stations.some(s=>!validPoint(s.lat,s.lon)))throw new Error('Missing station coordinates.');
  if(forbidden.some(([id,s])=>!ids.has(id)||!stations.some(x=>x.id===s)))throw new Error('Unknown pairing restriction.');
  const criticalIds=result.rows.filter(r=>r.always).map(r=>r.id);
  return root.CWRAllocation.coastalAllocation({stations:result.rows},stations,inventory,{criticalIds,forbidden,range:true});
 }
 root.CWRDecisions={assess,questions,allocate,historical,crossings};
})(window);
