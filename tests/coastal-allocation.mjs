// Lexicographic min-cost allocation: known answers against brute force, no browser or network.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const sandbox={window:{crypto:globalThis.crypto},TextEncoder};
for(const f of ['coastal-frozen-rules.js','coastal-allocation.js'])vm.runInNewContext(await readFile(new URL('../public-data-runtime/'+f,import.meta.url),'utf8'),sandbox);
const A=sandbox.window.CWRAllocation,R=sandbox.window.CWRFrozenRules;
let passed=0;function check(name,test){test();console.log('PASS Coastal allocation: '+name);passed++;}
const K=(s,d)=>s+'\u0001'+d;
let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};

check('critical demand is met first, then the most demand, then the lowest cost',()=>{
 const r=A.allocateResources([{id:'p',capacity:1}],[{id:'crit',amount:1,safetyCritical:true},{id:'cheap',amount:1}],new Map([[K('p','crit'),9],[K('p','cheap'),1]]));
 assert.equal(r.assignments.length,1);assert.equal(r.assignments[0].demandId,'crit');assert.equal(r.objective.criticalUnmet,0);assert.equal(r.objective.totalUnmet,1);
 const r2=A.allocateResources([{id:'p',capacity:2}],[{id:'a',amount:1},{id:'b',amount:1}],new Map([[K('p','a'),5],[K('p','b'),7]]));
 assert.equal(r2.objective.totalUnmet,0);assert.equal(r2.objective.assignmentCost,12);
});

check('a missing edge is forbidden, not expensive',()=>{
 const r=A.allocateResources([{id:'p',capacity:5}],[{id:'a',amount:1},{id:'b',amount:1}],new Map([[K('p','a'),1]]));
 assert.deepEqual(Array.from(r.unmet,u=>u.demandId),['b']);assert.ok(r.assignments.every(x=>x.demandId!=='b'));
});

check('matches brute force on 300 random small problems (lexicographic objective)',()=>{
 for(let t=0;t<300;t++){
  const ns=1+Math.floor(rnd()*3),nd=1+Math.floor(rnd()*4);
  const sup=Array.from({length:ns},(_,i)=>({id:'s'+i,capacity:1+Math.floor(rnd()*2)}));
  const dem=Array.from({length:nd},(_,j)=>({id:'d'+j,amount:1,safetyCritical:rnd()<0.4}));
  const costs=new Map();for(const s of sup)for(const d of dem)if(rnd()<0.7)costs.set(K(s.id,d.id),Math.round(rnd()*10));
  const r=A.allocateResources(sup,dem,costs);
  let best=null;const choice=Array(nd).fill(-1);
  const rec=j=>{ if(j===nd){const used=Array(ns).fill(0);let crit=0,un=0,cost=0;for(let k=0;k<nd;k++){const c=choice[k];if(c<0){un++;if(dem[k].safetyCritical)crit++;}else{used[c]++;cost+=costs.get(K(sup[c].id,dem[k].id));}}
     if(used.some((u,i)=>u>sup[i].capacity))return;const v=[crit,un,cost];if(!best||v[0]<best[0]||(v[0]===best[0]&&(v[1]<best[1]||(v[1]===best[1]&&v[2]<best[2]))))best=v;return;}
   choice[j]=-1;rec(j+1);for(let i=0;i<ns;i++)if(costs.has(K(sup[i].id,dem[j].id))){choice[j]=i;rec(j+1);}choice[j]=-1;};
  rec(0);
  assert.deepEqual([r.objective.criticalUnmet,r.objective.totalUnmet,r.objective.assignmentCost],best,'instance '+t);
 }
});

check('input order does not change the result',()=>{
 const sup=[{id:'a',capacity:1},{id:'b',capacity:1}],dem=[{id:'x',amount:1},{id:'y',amount:1}];
 const costs=new Map([[K('a','x'),1],[K('a','y'),1],[K('b','x'),1],[K('b','y'),1]]);
 const one=JSON.stringify(A.allocateResources(sup,dem,costs)),two=JSON.stringify(A.allocateResources(sup.slice().reverse(),dem.slice().reverse(),new Map([...costs].reverse())));
 assert.equal(one,two);
});

check('rejects bad inputs and models past the limits',()=>{
 assert.throws(()=>A.allocateResources([{id:'a',capacity:-1}],[],new Map()),/nonnegative/);
 assert.throws(()=>A.allocateResources([{id:'a',capacity:1},{id:'a',capacity:1}],[],new Map()),/unique/);
 assert.throws(()=>A.allocateResources([{id:'a',capacity:1}],[{id:'x',amount:1}],new Map([[K('a','z'),1]])),/unknown/);
 const many=Array.from({length:129},(_,i)=>({id:'d'+i,amount:1}));assert.throws(()=>A.allocateResources([{id:'a',capacity:1}],many,new Map()),/limits/);
});

check('coastal: no inventory assigns nothing; entered inventory serves consistently screened stations first',()=>{
 const st=(id,elev,lat,lon)=>({id,groundElevationFt:elev,elevationVerticalDatum:'NAVD88',elevationAcquisitionDate:'3/4/2019',lat,lon});
 const stations=[st('sure',0.5,27.70,-82.60),st('maybe',1.3,27.71,-82.61),st('dry',9,27.72,-82.62)];
 const v=R.frozenVerdicts({stations,levelFtMLLW:3}),robust=R.frozenVerdicts({stations,levelFtMLLW:2.55});
 const none=A.coastalAllocation(v,stations,[],{});assert.equal(none.status,'no_inventory');assert.equal(none.assignments.length,0);
 const inv=[{id:'pump1',needType:'pumping',quantity:1,depotLat:27.80,depotLon:-82.70}];
 const r=A.coastalAllocation(v,stations,inv,{robustVerdicts:robust});
 assert.equal(r.demandCount,2);assert.equal(r.criticalCount,1);
 assert.equal(r.assignments.length,1);assert.equal(r.assignments[0].demandId,'sure|pumping');assert.equal(r.objective.criticalUnmet,0);
 const f=A.coastalAllocation(v,stations,inv,{robustVerdicts:robust,forbidden:[['pump1','sure']]});
 assert.equal(f.assignments[0].demandId,'maybe|pumping');assert.equal(f.objective.criticalUnmet,1);
 // 70 act-now stations with two need types stay inside the node limit (one flow problem per type).
 const many=Array.from({length:70},(_,k)=>st('s'+k,0.2,27.6+k*0.002,-82.6));
 const vm2=R.frozenVerdicts({stations:many,levelFtMLLW:3});
 const inv2=[{id:'pumps',needType:'pumping',quantity:40,depotLat:27.7,depotLon:-82.7},{id:'gens',needType:'power',quantity:30,depotLat:27.7,depotLon:-82.7}];
 const r2=A.coastalAllocation(vm2,many,inv2,{});
 assert.equal(r2.demandCount,140);assert.equal(r2.objective.totalUnmet,70);assert.equal(r2.assignments.length,70);
});

console.log(passed+'/6 Coastal allocation checks passed');
