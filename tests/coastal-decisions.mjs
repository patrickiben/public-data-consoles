// Independent decimal boundary checks, enumerated joint decisions and assignment extrema.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const sandbox={window:{crypto:globalThis.crypto},TextEncoder};
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const file of ['planning','frozen-rules','allocation','decisions'])
 vm.runInNewContext(read('public-data-runtime/coastal-'+file+'.js'),sandbox);
const {CWRPublicPlanning:P,CWRFrozenRules:R,CWRDecisions:D}=sandbox.window;
await R.ready();
const raw=read('consoles/coastal-water-resilience/data/peak-pairs.json'),archive=JSON.parse(raw);
assert.equal(createHash('sha256').update(raw).digest('hex'),'c22c6ebc48e7b14c5d26b3ce8628f77647fb7a589835b8a0ff769a5fad918a68');
const stats=D.historical(archive);console.log(stats,D.crossings(archive.pairs,3));
assert.equal(stats.total,4121);assert.equal(stats.n,1585);assert.equal(stats.band,.45);
assert.equal(stats.p90.toFixed(3),'0.471');assert.equal(stats.covered,1403);
assert.throws(()=>D.historical({...archive,pairs:[archive.pairs[0],archive.pairs[0]]}),/Invalid/);
const stations=JSON.parse(read('consoles/coastal-water-resilience/data/public-stations.json')).stations;
function inSurvey(date){
 if(!date)return false;
 const t=Date.parse(date.split('T')[0]+' 12:00 UTC');
 return t>=Date.UTC(2018,11,4)&&t<Date.UTC(2019,3,26);
}
const cents=v=>Math.round(v*100);
function boundary(s,offset){
 const ground=cents(s.groundElevationFt);
 for(const shift of [-201,-200,-199,-101,-100,-99,-1,0,1,99,100,101]){
  const levelFtMLLW=(ground+148+shift)/100;
  const arg={stations:[s],levelFtMLLW,datumOffsetFt:offset,forecastRows:[{v:levelFtMLLW,t:1,unit:'ft',datum:'MLLW'}],now:0};
  const v=P.analyze(arg), r=R.frozenVerdicts(arg).stations[0];
  const expected=shift>=0?'screened':shift>=-100?'margin':'above';
  assert.equal(v.stationRows[0].screenStatus,expected);
  assert.equal(r.status,expected);
  assert.equal(v.metrics[4].value,+(Math.abs(shift)<=100));
  assert.equal(v.metrics[5].value,+(shift>=-200&&shift<0));
  assert.equal(v.forecastExposure.everScreenedIds.length,+(shift>=0));
 }
}
for(const s of stations)if(s.elevationVerticalDatum==='NAVD88'&&Number.isFinite(s.groundElevationFt))boundary(s,1.48);
assert.throws(()=>boundary(stations[0],1.47),assert.AssertionError);
assert.equal(D.assess(stations,null,.45).status,'no_level');
assert.equal(D.assess([{...stations[0],groundElevationFt:null}],5,.45).status,'missing_terrain');
assert.throws(()=>D.assess([...stations,stations[0]],4,1),/Duplicate/);
for(const group of [stations.filter(s=>s.isCityOwned),stations])for(const level of [-10,3,4,5,6,7,8,10,12,30,5.43,8.458]){
 const a=D.assess(group,level,.45);
 assert.equal(a.status,'ok');
 const p=P.analyze({stations:group,levelFtMLLW:level,datumOffsetFt:1.48});
 assert.equal(a.counts[1].screened,p.coverage.screenedCount);
 if(a.frontier)assert.ok(Math.abs(a.frontier.other.auc-p.metrics[8].value)<1e-12);
 const ref=group.map(s=>({...s,g:cents(s.groundElevationFt),b:inSurvey(s.elevationAcquisitionDate)?20:0}));
 for(const r of a.rows){
  const x=ref.find(s=>s.id===r.id);
  for(const sign of [1,-1]){
   const ranked=ref.map(y=>[y.g+(x===y?-sign:sign)*y.b,y.id]).sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1]));
   assert.equal(r[sign===1?'best':'worst'],ranked.findIndex(a=>a[1]===r.id)+1);
  }
  assert.equal(r.always,(x.g+x.b+148+45)*10<=Math.round(level*1000));
  assert.equal(r.possible,(x.g-x.b+148-45)*10<=Math.round(level*1000));
 }
 for(const [i,offset] of [-450,0,450].entries()){
  const m=ref.map(s=>(s.g+148)*10-Math.round(level*1000)-offset);
  assert.equal(a.counts[i].screened,m.filter(v=>v<=0).length);
  assert.equal(a.counts[i].watch,m.filter(v=>v>0&&v<=1000).length);
 }
 console.log(group.length,level,JSON.stringify(a.counts.map(c=>c.screened)),a.questions.outcomes,a.questions.first?.id);
}
const product=(sets)=>sets.reduce((acc,set)=>acc.flatMap(x=>set.map(v=>[...x,v])),[[]]);
for(let seed=0;seed<75;seed++){
 const band=[0,15,45,100][seed%4];
 const rows=Array.from({length:4},(_,i)=>({id:'s'+i,marginFt:((seed*37+i*29)%49-12)/20,statedErrorFt:(i+seed)%3?.2:null}));
 const levels=[-band,0,band],choices=[levels,...rows.map(r=>r.statedErrorFt?[-20,0,20]:[0])];
 const cases=product(choices).map(x=>({x,s:rows.map((r,i)=>{const m=cents(r.marginFt)+x[i+1]-x[0];return m<=0?'S':m<=100?'W':'A';}).join('')}));
 const q=D.questions(rows,band/100);
 assert.equal(q.outcomes,String(new Set(cases.map(c=>c.s)).size));
 const expected=[];
 for(const [index,values] of choices.entries()){
  const byOther=new Map();
  for(const c of cases){const key=c.x.filter((_,j)=>j!==index).join();if(!byOther.has(key))byOther.set(key,[]);byOther.get(key).push(c.s);}
  const changes=letter=>[...byOther.values()].some(os=>new Set(os.map(s=>[...s].map(x=>Number(x===letter)).join(''))).size>1);
  const screened=changes('S'),watch=changes('W');
  const worst=String(Math.max(...values.map(v=>new Set(cases.filter(c=>c.x[index]===v).map(c=>c.s)).size)));
  if(screened||watch)expected.push({id:index?rows[index-1].id:'level',screened,watch,worst});
 }
 expected.sort((a,b)=>b.screened-a.screened||b.watch-a.watch||Number(a.worst)-Number(b.worst));
 assert.deepEqual(JSON.parse(JSON.stringify(q.candidates)),expected);
 assert.deepEqual(JSON.parse(JSON.stringify(q.first)),expected[0]||null);
}
// Independent angular distance from 3D unit vectors.
function km(a,b,rounded=true){
 const xyz=(lat,lon)=>{const t=lat*Math.PI/180,p=lon*Math.PI/180;return [Math.cos(t)*Math.cos(p),Math.cos(t)*Math.sin(p),Math.sin(t)];};
 const x=xyz(a.depotLat,a.depotLon),y=xyz(b.lat,b.lon);
 const d=2*6371.0088*Math.asin(Math.hypot(...x.map((c,i)=>c-y[i]))/2);
 return rounded?Math.round(d*1e4):d;
}
// Integrate the empirical nearest-neighbor CDF using its sorted jumps on either side.
for(const testLevel of [5.43,6,8,12,30]){
 const screened=x=>cents(x.groundElevationFt)+148<=cents(testLevel);
 const split=[stations.filter(screened),stations.filter(x=>!screened(x))];
 const f=D.assess(stations,testLevel,.45).frontier;
 if(split.some(g=>!g.length)){assert.equal(f,null);continue;}
 let total=0;
 for(const i of [0,1]){
  const ds=split[i].map(x=>Math.min(...split[1-i].map(y=>km({depotLat:x.lat,depotLon:x.lon},y,false)))).sort((a,b)=>a-b);
  const jumps=[.5,...ds.filter(d=>d>.5&&d<5),5];
  const integral=jumps.slice(1).reduce((sum,x,j)=>sum+(x-jumps[j])*ds.filter(d=>d<=jumps[j]).length,0)/4.5;
  const side=i?f.other:f.screened;
  assert.equal(side.within,ds.filter(d=>d<=5).length);
  assert.ok(Math.abs(side.auc-integral/ds.length)<1e-12);
  total+=integral;
 }
 assert.ok(Math.abs(f.pooled-total/stations.length)<1e-12);
}
const points=stations.slice(0,4).map((s,i)=>({...s,groundElevationFt:[2,3.2,4.1,4.5][i]}));
const a=D.assess(points,6,.45);
assert.equal(D.allocate(a,points,[]).status,'no_inventory');
const inv=[0,1].map(i=>({id:'p'+i,needType:'pump',quantity:1,depotLat:27.7+i*.1,depotLon:-82.65}));
assert.throws(()=>D.allocate(a,points,[{...inv[0],quantity:1.1}]),/whole/);
for(const level of [-10,30]){
 const all=D.assess(stations,level,2);
 const result=D.allocate(all,stations,[{...inv[0],quantity:150}]);
 const costs=stations.filter(s=>cents(s.groundElevationFt)+148<=cents(level)).map(s=>km(inv[0],s));
 const sum=costs.reduce((a,b)=>a+b,0)/1e4;
 assert.deepEqual(Array.from(result.distanceRangeKm),[sum,sum]);
 assert.equal(result.assignments.length,costs.length);
}
for(let mask=0;mask<256;mask++){
 const forbidden=[];
 for(let k=0;k<8;k++)if((mask>>k)&1)forbidden.push([inv[k%2].id,points[k>>1].id]);
 const costs=[];
 for(const [l,r] of product([[-1,0,1,2,3],[-1,0,1,2,3]])){
  if(l===r&&l>=0)continue;
  if([l,r].some((v,i)=>v>=0&&((mask>>(2*v+i))&1)))continue;
  const used=[l,r].filter(v=>v>=0);
  costs.push([2-used.filter(v=>v<2).length,4-used.length,(l<0?0:km(inv[0],points[l]))+(r<0?0:km(inv[1],points[r]))]);
 }
 costs.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
 const result=D.allocate(a,points,inv,forbidden),[critical,total,low]=costs[0];
 assert.equal(result.objective.criticalUnmet,critical);assert.equal(result.objective.totalUnmet,total);
 assert.deepEqual(Array.from(result.distanceRangeKm),[low/1e4,costs.filter(c=>c[0]===critical&&c[1]===total).at(-1)[2]/1e4]);
}
console.log('PASS decimal boundaries, rank endpoints, archive, spatial agreement, 75 full question grids and all 256 two-depot edge masks');
