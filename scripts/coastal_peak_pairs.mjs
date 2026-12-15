// Rebuild from a retained CO-OPS / TBOFS snapshot, without forecasts or results from the UI.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [archive,output]=process.argv.slice(2);
assert.equal(resolve(archive),archive); assert.equal(resolve(output),output);
const sha=b=>createHash('sha256').update(b).digest('hex');
function read(name,digest){
  const bytes=readFileSync(archive+'/'+name);
  if(digest) assert.equal(sha(bytes),digest,name);
  return JSON.parse(bytes);
}
const manifest=read('manifest.json','6b0382e46e78f56b70f287c3e7e5c0ab8d08399cb1805c64b5087cd33838de13');
const runs=read('step7/run_list.json','98ac4af9ba4f7796e3fa3aac6dd6488c3a3ea0c16aecd5491994466ec9c202b2');
const hour=3600000, measured=new Map(), offsets=new Map();
for(let year=2015;year<=2026;year++){
  const name='hourly_height_'+year+'.json';
  const source=manifest.files.find(f=>f.file===name);
  const data=read('raw/'+name,source.sha256);
  assert.equal(data.metadata.id,'8726520');
  assert.match(source.url,/product=hourly_height&datum=MLLW&units=english&time_zone=gmt/);
  for(const {t,v} of data.data){
    const h=Date.parse(t.replace(' ','T')+'Z')/hour;
    assert.ok(Number.isInteger(h)&&t.startsWith(String(year))&&!measured.has(h));
    if(v==null||v==='') continue;
    assert.ok(Number.isFinite(+v)&&Math.abs(+v)<100);
    measured.set(h,+v);
  }
}
const raw=archive+'/step7/raw/';
assert.deepEqual(readdirSync(raw).filter(n=>n.endsWith('.json')).sort(),runs.map(([date])=>date+'.json'));
const fingerprints=[],pairs=[],excluded={offset:0,model:0,observations:0};
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const ft=.3048,epoch=Date.UTC(2009,0,1)/hour;
for(const [date,url] of runs){
  const bytes=readFileSync(raw+date+'.json');
  fingerprints.push(date+'.json:'+sha(bytes));
  const run=JSON.parse(bytes);
  assert.equal(run.date,date);assert.equal(run.urlPath,url);
  assert.ok(url.includes('t00z')&&run.stationIndex===11&&Math.abs(run.lon+82.6229)<.001&&Math.abs(run.lat-27.7602)<.001);
  const start=Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6))/hour;
  const z=Array(49).fill(null),init=[],obs=[];
  assert.equal(run.oceanTime.length,run.zeta_m.length);
  const seen=new Set();
  run.oceanTime.forEach((t,i)=>{
    assert.ok(Number.isFinite(t));
    const k=epoch+t/3600-start;
    if(k<0||k>48||!Number.isInteger(k))return;
    assert.ok(!seen.has(k));seen.add(k);
    const v=run.zeta_m[i];
    assert.ok(v===null||Number.isFinite(v)&&Math.abs(v)<30);
    z[k]=v;
  });
  for(let h=0;h<=48;h++){
    const v=measured.get(start+h);
    if(v===undefined) continue;
    if(h>=4) obs.push(v);
    else if(z[h]!==null) init.push(z[h]-ft*v);
  }
  if(init.length) offsets.set(start,mean(init));
  const prior=Array.from({length:30},(_,i)=>offsets.get(start-24*(i+1))).filter(Number.isFinite);
  if(prior.length<15){excluded.offset++;continue;}
  if(z.slice(3).includes(null)){excluded.model++;continue;}
  if(obs.length<42){excluded.observations++;continue;}
  pairs.push([+date,(Math.max(...z.slice(3))-mean(prior))/ft,Math.max(...obs)]);
}
const digest=sha(fingerprints.join('\n'));
assert.equal(digest,'fa1ba888ec2feef1eb00eb358c4d551da8d9192429c47dcb7f6887c1a80d2c91');
const result={gauge:'8726520',units:'ft MLLW',cycle:'00 UTC',retrieved:'2026-11-14',runs:runs.length,excluded,pairs};
writeFileSync(output,JSON.stringify(result)+'\n',{flag:'wx'});
console.log({runs:runs.length,excluded,usable:pairs.length,first:pairs[0],last:pairs.at(-1),digest});
