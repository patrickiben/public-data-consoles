/* Coastal resource allocation: lexicographic capacitated minimum-cost flow. No network, DOM or
   dependencies. Minimizes safety-critical unmet demand, then all unmet demand, then assignment
   cost. A missing edge is forbidden, never just expensive. Residual successive shortest paths with
   lexicographic Bellman-Ford; 1e-10 tolerance; at most 130 nodes and 4,096 edges; input order does
   not break ties. The coastal wrapper only allocates an inventory the operator enters: with none,
   it assigns nothing. */
(function(root){
 'use strict';
 const TOL=1e-10,MAX_NODES=130,MAX_EDGES=4096;
 const num=(v,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw new Error(label+' must be a finite nonnegative number');return v;};
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const less=(a,b)=>b==null||(a[0]!==b[0]||a[1]!==b[1]?(a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1])):a[2]<b[2]-TOL);

 /* supplies [{id, capacity}], demands [{id, amount, safetyCritical}], costs Map or object keyed
    supplyId + '\u0001' + demandId -> per-unit cost. */
 function allocateResources(supplies,demands,costs){
  const rows=(raw,field)=>{if(!Array.isArray(raw))throw new Error('Supplies and demands must be lists');const out=new Map();
   for(const r of raw){if(!r||typeof r.id!=='string'||!r.id||out.has(r.id))throw new Error('IDs must be nonempty and unique');out.set(r.id,{...r,[field]:num(r[field],field)});}return out;};
  const supply=rows(supplies,'capacity'),demand=rows(demands,'amount');
  for(const d of demand.values())if(d.safetyCritical!==undefined&&typeof d.safetyCritical!=='boolean')throw new Error('safetyCritical must be boolean');
  const isMap=Object.prototype.toString.call(costs)==='[object Map]';
  const entries=isMap?[...costs.entries()]:Object.entries(costs||{});
  if(supply.size+demand.size+2>MAX_NODES||entries.length>MAX_EDGES)throw new Error('Allocation model exceeds explicit node/edge limits');
  const clean=new Map();
  for(const [k,v] of entries){const [s,d]=k.split('\u0001');if(!supply.has(s)||!demand.has(d))throw new Error('Cost edge references an unknown supply or demand');clean.set(k,num(v,'assignment cost'));}
  const requested=[...demand.values()].reduce((a,d)=>a+d.amount,0);
  const sIds=[...supply.keys()].sort(),dIds=[...demand.keys()].sort(),count=sIds.length+dIds.length+2,source=0,sink=count-1;
  const sn=new Map(sIds.map((id,i)=>[id,i+1])),dn=new Map(dIds.map((id,i)=>[id,sIds.length+i+1]));
  const graph=Array.from({length:count},()=>[]),tracked=new Map(),gaps=new Map();
  const edge=(a,b,cap,cost)=>{const f=[b,graph[b].length,cap,cost,cap],r=[a,graph[a].length,0,cost.map(x=>-x),0];graph[a].push(f);graph[b].push(r);return f;};
  for(const id of sIds)edge(source,sn.get(id),supply.get(id).capacity,[0,0,0]);
  for(const k of [...clean.keys()].sort()){const [s,d]=k.split('\u0001');tracked.set(k,edge(sn.get(s),dn.get(d),Math.min(supply.get(s).capacity,demand.get(d).amount),[0,0,clean.get(k)]));}
  for(const id of dIds){const d=demand.get(id);gaps.set(id,edge(source,dn.get(id),d.amount,[d.safetyCritical?1:0,1,0]));edge(dn.get(id),sink,d.amount,[0,0,0]);}
  let flow=0,iterations=0;
  while(requested-flow>TOL){
   const dist=Array(count).fill(null),prev=Array(count).fill(null);dist[source]=[0,0,0];
   for(let round=0;round<count-1;round++){let changed=false;
    for(let a=0;a<count;a++){if(dist[a]==null)continue;graph[a].forEach((arc,i)=>{if(arc[2]<=TOL)return;const c=add(dist[a],arc[3]);if(less(c,dist[arc[0]])){dist[arc[0]]=c;prev[arc[0]]=[a,i];changed=true;}});}
    if(!changed)break;}
   if(prev[sink]==null)throw new Error('Allocation residual network could not route explicit unmet demand');
   let amount=requested-flow,node=sink;const route=[];
   while(node!==source){if(prev[node]==null||route.length>=count)throw new Error('Invalid residual augmenting path');const [a,i]=prev[node];route.push([a,i]);amount=Math.min(amount,graph[a][i][2]);node=a;}
   for(const [a,i] of route){const arc=graph[a][i];arc[2]-=amount;graph[arc[0]][arc[1]][2]+=amount;}
   flow+=amount;iterations++;
   if(iterations>(clean.size+demand.size+supply.size+1)*count)throw new Error('Allocation convergence guard exceeded; no partial result returned');
  }
  const assignments=[];for(const [k,arc] of [...tracked.entries()].sort()){const amt=arc[4]-arc[2];if(amt>TOL){const [s,d]=k.split('\u0001');assignments.push({supplyId:s,demandId:d,amount:amt,cost:clean.get(k)});}}
  const unmet=[];for(const [id,arc] of [...gaps.entries()].sort()){const amt=arc[4]-arc[2];if(amt>TOL)unmet.push({demandId:id,amount:amt,safetyCritical:!!demand.get(id).safetyCritical});}
  return {status:'optimal',method:'lexicographic_min_cost_flow',assignments,unmet,iterations,
   objective:{criticalUnmet:unmet.filter(u=>u.safetyCritical).reduce((a,u)=>a+u.amount,0),totalUnmet:unmet.reduce((a,u)=>a+u.amount,0),assignmentCost:assignments.reduce((a,x)=>a+x.amount*x.cost,0)},
   objectiveOrder:['criticalUnmet','totalUnmet','assignmentCost'],limits:{maxNodes:MAX_NODES,maxEdges:MAX_EDGES}};
 }

 const km=(a,b)=>{const r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r,x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,x)));};

 /* verdicts: CWRFrozenRules.frozenVerdicts at the planning level; stations: the register (for
    coordinates); inventory: [{id, needType, quantity, depotLat, depotLon}] entered by the operator;
    opts: {needs: [needType...], criticalIds?: [...], robustVerdicts?: verdicts at level - band,
    forbidden?: [[inventoryId, stationId]...]}. */
 function coastalAllocation(verdicts,stations,inventory,opts){
  const o=opts||{},inv=Array.isArray(inventory)?inventory:[];
  if(!inv.length)return {status:'no_inventory',reason:'Enter your own pumps, generators or crews to allocate; nothing is assumed.',assignments:[],unmet:[]};
  const needs=Array.isArray(o.needs)&&o.needs.length?o.needs:[...new Set(inv.map(r=>r.needType))];
  const where=new Map(stations.map(s=>[s.id,s]));
  const act=verdicts.stations.filter(r=>r.status==='screened');
  const robust=new Set(o.criticalIds||(o.robustVerdicts?o.robustVerdicts.stations.filter(r=>r.status==='screened').map(r=>r.id):[]));
  const forbidden=new Set((o.forbidden||[]).map(p=>p[0]+'\u0001'+p[1]));
  const demands=[],costs=new Map(),missingCoords=[];
  for(const r of act){const s=where.get(r.id);if(!s||!Number.isFinite(s.lat)||!Number.isFinite(s.lon)){missingCoords.push(r.id);continue;}
   for(const need of needs)demands.push({id:r.id+'|'+need,station:r.id,need,amount:1,safetyCritical:robust.has(r.id)});}
  const supplies=inv.map(r=>({id:r.id,capacity:r.quantity,needType:r.needType,depot:{lat:r.depotLat,lon:r.depotLon}}));
  for(const sup of supplies){if(!Number.isFinite(sup.depot.lat)||!Number.isFinite(sup.depot.lon))throw new Error('Each inventory row needs a depot location');
   for(const d of demands){if(d.need!==sup.needType||forbidden.has(sup.id+'\u0001'+d.station))continue;const s=where.get(d.station);costs.set(sup.id+'\u0001'+d.id,+km(sup.depot,s).toFixed(4));}}
  /* Need types never share a resource (edges join only matching types), so each type is its own
     flow problem: the same optimum, and each stays inside the node limit at storm levels. */
  // Subtract each rounded cost from a common per-unit ceiling to obtain
  // the upper endpoint. Total assigned units are fixed by objectives 1 and 2.
  const scale=10000,ceiling=21000*scale;
  const parts=needs.map(need=>{const ds=demands.filter(d=>d.need===need),ss=supplies.filter(s=>s.needType===need);
   const cs=new Map([...costs].filter(([k])=>ds.some(d=>k.endsWith('\u0001'+d.id))));
   const sources=ss.map(s=>({id:s.id,capacity:s.capacity})),targets=ds.map(d=>({id:d.id,amount:d.amount,safetyCritical:d.safetyCritical}));
   const solve=edges=>allocateResources(sources,targets,edges);
   // Solve in units of 0.1 m so residual paths and their reversals use the same integer costs.
   const units=new Map([...cs].map(([key,c])=>[key,Math.round(c*scale)]));
   const best=solve(units);
   best.objective.assignmentCost/=scale;
   for(const row of best.assignments)row.cost/=scale;
   if(o.range){
    const worst=solve(new Map([...units].map(([key,c])=>[key,ceiling-c])));
    if(worst.objective.totalUnmet!==best.objective.totalUnmet||worst.objective.criticalUnmet!==best.objective.criticalUnmet)throw new Error('Inconsistent coverage extrema');
    best.longest=worst.assignments.map(row=>({...row,cost:cs.get(row.supplyId+'\u0001'+row.demandId)}));
   }
   return best;});
  const merged={status:'optimal',method:'lexicographic_min_cost_flow',assignments:parts.flatMap(p=>p.assignments),unmet:parts.flatMap(p=>p.unmet),
   objective:{criticalUnmet:parts.reduce((a,p)=>a+p.objective.criticalUnmet,0),totalUnmet:parts.reduce((a,p)=>a+p.objective.totalUnmet,0),assignmentCost:parts.reduce((a,p)=>a+p.objective.assignmentCost,0)},
   objectiveOrder:['criticalUnmet','totalUnmet','assignmentCost'],perNeed:needs.map((need,k)=>({need,objective:parts[k].objective}))};
  if(o.range){
   const longest=parts.flatMap(p=>p.longest);
   merged.distanceRangeKm=[merged.assignments,longest].map(rows=>rows.reduce((sum,row)=>sum+Math.round(row.cost*10000)*row.amount,0)/10000);
   merged.longestWitness=longest;
  }
  return {...merged,demandCount:demands.length,criticalCount:demands.filter(d=>d.safetyCritical).length,stationsWithoutCoordinates:missingCoords};
 }

 root.CWRAllocation={allocateResources,coastalAllocation,MAX_NODES,MAX_EDGES};
})(typeof window!=='undefined'?window:globalThis);
