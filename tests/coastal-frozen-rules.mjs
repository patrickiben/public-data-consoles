// Official-rules-first layer and rank protection: pure regressions, no browser or network.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const code=await readFile(new URL('../public-data-runtime/coastal-frozen-rules.js',import.meta.url),'utf8');
const sandbox={window:{crypto:globalThis.crypto},TextEncoder};vm.runInNewContext(code,sandbox);
const R=sandbox.window.CWRFrozenRules;
const register=JSON.parse(await readFile(new URL('../consoles/coastal-water-resilience/data/public-stations.json',import.meta.url),'utf8'));
let passed=0;async function check(name,test){await test();console.log('PASS Coastal frozen rules: '+name);passed++;}

const st=(id,elev,date='3/4/2019',extra={})=>({id,name:'Station '+id,groundElevationFt:elev,elevationVerticalDatum:'NAVD88',elevationAcquisitionDate:date,officialZone:'A',zoneMatchStatus:'matched',...extra});
const verdictsOf=(stations,level=1.48,extra={})=>R.frozenVerdicts({stations,levelFtMLLW:level,...extra});
let seed=20261114;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const randomStations=n=>Array.from({length:n},(_,i)=>st('s'+String(i).padStart(2,'0'),Math.round((rnd()*3-0.5)*100)/100,pick(['3/4/2019','3/4/2019','7/20/2007'])));
const scoreOf=(order,id)=>order.find(r=>r.id===id).score;

await check('pinned rule table verifies, and any change to it is refused',async()=>{
 const v=await R.verifyRules();assert.equal(v.ok,true);assert.equal(v.actual,R.RULES_SHA256);
 assert.equal(await R.ready(),R);
 const changed=JSON.parse(JSON.stringify(R.RULES));changed.marginClasses[1].maxMarginFt=1.5;
 assert.equal((await R.verifyRules(changed)).ok,false);
 const datum=JSON.parse(JSON.stringify(R.RULES));datum.datum.navd88MinusMllwFt=1.5;
 assert.equal((await R.verifyRules(datum)).ok,false);
 assert.throws(()=>{R.RULES.marginClasses[0].maxMarginFt=5;});
});

await check('classes follow the app rule exactly at its boundaries',()=>{
 const v=verdictsOf([st('a',0),st('b',1),st('c',1.0001),st('d',-0.8)],1.48);
 assert.equal(v.planeFtNAVD88,0);
 assert.deepEqual(Array.from(v.stations,r=>r.status),['screened','margin','above','screened']);
 const w=verdictsOf([st('a',4)],5.48);assert.equal(w.stations[0].marginFt,0);assert.equal(w.stations[0].status,'screened');
});

await check('missing, sentinel or wrong-datum terrain is unknown, never a class',()=>{
 const bad=[st('a',null),st('b',-9999),st('c',NaN),st('d',3,undefined,{elevationVerticalDatum:'NGVD29'}),st('e','3')];
 const v=verdictsOf(bad);for(const r of v.stations){assert.equal(r.status,'unknown');assert.equal(r.marginFt,null);}
 assert.equal(R.protectionMap(v).count,0);assert.equal(R.protectionMap(v).summary.unknownMargin,5);
});

await check('fails closed on missing or duplicate ids, empty lists and non-finite levels',()=>{
 assert.throws(()=>verdictsOf([st('a',1),st('a',2)]),/Duplicate/);
 assert.throws(()=>verdictsOf([st('',1)]),/id/);
 assert.throws(()=>verdictsOf([]),/non-empty/);
 assert.throws(()=>R.frozenVerdicts({stations:[st('a',1)],levelFtMLLW:NaN}),/finite/);
});

await check('each station takes the bound its survey states; a survey that states none gives no adjustment',()=>{
 const v=verdictsOf([st('new',1,'3/4/2019'),st('old',1,'7/20/2007'),st('none',1,'1/1/2012'),st('iso',1,'2019-04-25')]);
 assert.deepEqual(Array.from(v.stations,r=>[r.survey,r.statedErrorFt]),[['FL_Peninsular_2018_D18',0.2],['FL_PINELLASCO_2007',null],[null,null],['FL_Peninsular_2018_D18',0.2]]);
 const order=R.rankWithAdjustments(v,{new:5,old:5,none:-5,iso:-0.05});
 assert.deepEqual(Object.fromEntries(Array.from(order,r=>[r.id,r.appliedFt])),{new:0.2,old:0,none:0,iso:-0.05});
});

await check('official facts pass through unchanged and nothing learned is an input',()=>{
 const warnings=[{event:'Storm Surge Warning',id:'urn:oid:x',expiresAt:1},{event:''},null];
 const v=verdictsOf([st('a',2)],3,{officialWarnings:warnings,forecastPeakFtMLLW:3.2});
 assert.deepEqual(JSON.parse(JSON.stringify(v.officialWarnings)),[{event:'Storm Surge Warning',id:'urn:oid:x',expiresAt:1}]);
 assert.equal(v.scenario.forecastReachesLevel,true);
 assert.equal(verdictsOf([st('a',2)],3,{forecastPeakFtMLLW:2.9}).scenario.forecastReachesLevel,false);
 assert.equal(verdictsOf([st('a',2)],3).scenario.forecastReachesLevel,null);
 assert.equal(R.frozenVerdicts.length,1);
});

await check('verdicts are frozen: extreme adjustments change the order at most, never a class',()=>{
 const v=verdictsOf(randomStations(12),2.5),before=JSON.stringify(v);
 assert.ok(Object.isFrozen(v)&&Object.isFrozen(v.stations)&&v.stations.every(r=>Object.isFrozen(r)));
 for(let t=0;t<200;t++){const adj={};for(const r of v.stations)adj[r.id]=(rnd()*2-1)*10;R.rankWithAdjustments(v,adj);}
 assert.equal(JSON.stringify(v),before);
 assert.throws(()=>{v.stations[0].status='above';});
});

await check('locked pairs keep their order under every adjustment within the bounds (2,000 instances)',()=>{
 for(let t=0;t<2000;t++){
  const v=verdictsOf(randomStations(2+Math.floor(rnd()*8)),2),map=R.protectionMap(v),rows=Array.from(map.stations);
  const adj={};for(const r of v.stations)adj[r.id]=(rnd()*2-1)*(rnd()<0.3?3:0.25);
  const order=R.rankWithAdjustments(v,adj),pos=Object.fromEntries(Array.from(order,r=>[r.id,r.rank]));
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const a=rows[i],b=rows[j],locked=!a.canSwapWith.includes(b.id);
   if(locked)assert.ok(pos[a.id]<pos[b.id],'locked pair '+a.id+'/'+b.id+' reversed');
  }
 }
});

await check('the protection is exact: every pair inside the margin can be reversed or tied',()=>{
 let reversed=0,tied=0;
 for(let t=0;t<2000;t++){
  const v=verdictsOf(randomStations(2+Math.floor(rnd()*6)),2),map=R.protectionMap(v),rows=Array.from(map.stations);
  for(let i=0;i<rows.length;i++)for(const id of rows[i].canSwapWith){
   const b=rows.find(r=>r.id===id);if(b.rank<rows[i].rank)continue;
   const order=R.rankWithAdjustments(v,{[rows[i].id]:-1,[b.id]:1}),sa=scoreOf(order,rows[i].id),sb=scoreOf(order,b.id);
   assert.ok(sb>=sa-1e-12,'pair '+rows[i].id+'/'+b.id+' inside the margin could not be moved');
   if(sb>sa+1e-12)reversed++;else tied++;
  }
 }
 assert.ok(reversed>0);
});

await check('no adjustment within the bounds moves a station outside its best-to-worst range (all corners)',()=>{
 for(let t=0;t<300;t++){
  const v=verdictsOf(randomStations(2+Math.floor(rnd()*5)),2),map=R.protectionMap(v),rows=Array.from(map.stations),n=rows.length;
  const seen=Object.fromEntries(rows.map(r=>[r.id,[Infinity,-Infinity]]));
  for(let mask=0;mask<3**n;mask++){let m=mask;const adj={};for(const r of rows){adj[r.id]=[-1,0,1][m%3];m=Math.floor(m/3);}
   for(const r of R.rankWithAdjustments(v,adj)){const s=seen[r.id];s[0]=Math.min(s[0],r.rank);s[1]=Math.max(s[1],r.rank);}}
  for(const r of rows){assert.ok(r.bestRank<=seen[r.id][0]&&seen[r.id][1]<=r.worstRank,'observed ranks outside the stated range');
   assert.ok(r.bestRank<=r.rank&&r.rank<=r.worstRank);assert.equal(r.lockedInPlace,r.bestRank===r.worstRank);}
 }
});

await check('the real public register: every station gets a verdict and a stated or zero bound',()=>{
 const v=R.frozenVerdicts({stations:register.stations,levelFtMLLW:3}),map=R.protectionMap(v);
 assert.equal(v.stations.length,register.stations.length);
 for(const r of v.stations){assert.notEqual(r.status,'unknown');assert.ok(r.statedErrorFt===null||r.statedErrorFt===0.2);
  if(r.statedErrorFt===0.2)assert.equal(r.survey,'FL_Peninsular_2018_D18');}
 const s=map.summary;assert.equal(s.stationsWithStatedBound+s.stationsWithoutStatedBound,map.count);
 assert.equal(s.adjacentLocked+s.adjacentSwappable,map.count-1);
 const atLevel=R.protectionMap(R.frozenVerdicts({stations:register.stations,levelFtMLLW:6}));
 assert.deepEqual(Array.from(atLevel.stations,r=>[r.id,r.bestRank,r.worstRank]),Array.from(map.stations,r=>[r.id,r.bestRank,r.worstRank]));
});

console.log(passed+'/11 Coastal frozen-rules checks passed');
