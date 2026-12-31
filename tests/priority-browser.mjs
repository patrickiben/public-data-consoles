import assert from 'node:assert/strict';
import {readFile, mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const core=await readFile(new URL('../response-plans/core.js',import.meta.url),'utf8'),style=await readFile(new URL('../response-plans/style.css',import.meta.url),'utf8');
const now=Date.now();
const payload=()=>({slug:'priority-fixture',context:'River corridor',evidence:['A','B'].map((id,i)=>({id,label:'Gauge '+id,value:10-i,unit:'ft',source:'https://water.noaa.gov/gauges/'+id,measuredAt:new Date(now-60000).toISOString(),checkedAt:new Date(now).toISOString(),quality:'current',basis:'measured'})),diagnostics:[{id:'balance',metricId:1,status:'triggered',scope:'current',evidenceIds:['A','B']}],actions:[{id:'detail',track:'public',phase:'verify',when:'always',title:'Compare source periods',nextStep:'Review the ten dimensions.'}]});
const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined});let count=0;
async function test(name,fn){const context=await browser.newContext({viewport:{width:1280,height:1000}});await context.route(/^https?:/,r=>r.abort());const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));try{await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#07141d}'+style+'</style><script>'+core+'</script></head><body><div id="source"></div><section id="console-response"></section><a id="console-response-shortcut" href="#console-response">Response plan</a></body></html>');await page.evaluate(({p,now})=>{window.priorityFixture=p;ConsoleResponse.registerPrioritizer('priority-fixture',input=>['public','operator'].flatMap(track=>input.evidence.map(f=>({id:track+'-'+f.id,track,phase:'verify',when:'always',priority:'next',rank:100-f.value,signal:'observed-condition',evidenceIds:[f.id],metricIds:[1],requiresCurrent:true,title:'Verify gauge '+f.id,target:f.label,reason:'Reported stage '+f.value+' ft; highest stage in this test fixture first.',nextStep:track==='operator'?'Compare with approved local telemetry and duty procedure.':'Check official location-specific instructions.',timing:'Before travel near the named river.',escalateWhen:'An official warning applies to this location or the reports conflict.',escalateTo:track==='operator'?'Your designated duty lead.':'Local emergency management.',reviewAfter:'After the next observation or official notice.',authorityUrl:'https://water.noaa.gov/',validUntil:f.id==='A'?new Date(Date.parse(f.checkedAt)+3600000).toISOString():null}))));ConsoleResponse.connect(()=>window.priorityFixture,['#source']);},{p:payload(),now});await page.waitForSelector('#cr-open-priorities');await fn(page);assert.deepEqual(errors,[]);console.log('PASS priority browser: '+name);count++;}finally{await context.close();}}
try{
await test('do-next preview opens ordered actions ahead of detailed metrics and impacts',async page=>{assert.match(await page.locator('.cr-priority-preview').textContent(),/Verify gauge A/);await page.locator('#cr-open-priorities').click();assert.equal(await page.locator('[data-cr-section="actions"]').getAttribute('open'),'');assert.deepEqual(await page.locator('[data-cr-priority] h4').allTextContents(),['Verify gauge A','Verify gauge B']);const a=page.locator('[data-cr-priority]').first();for(const label of ['Why this is prioritized:','When:','Next:','Escalate if:','Escalate to:','Recheck:','observed/reported:'])assert.match(await a.textContent(),new RegExp(label));assert.equal(await page.locator('[data-cr-section="followup"]').getAttribute('open'),null);assert.equal(await page.locator('[data-cr-metric]').count(),10);assert.ok((await page.locator('[data-cr-section="actions"]').boundingBox()).y<(await page.locator('[data-cr-section="impacts"]').boundingBox()).y);});
await test('changing data reorders steps; local notes survive timestamp-only checks and clear on rank change',async page=>{await page.locator('#cr-open-priorities').click();await page.locator('[data-cr-ack="public-A"]').check();await page.evaluate(()=>{window.priorityFixture.evidence[0].checkedAt=new Date(Date.parse(window.priorityFixture.evidence[0].checkedAt)+1000).toISOString();document.dispatchEvent(new Event('visibilitychange'));});assert.equal(await page.locator('[data-cr-ack="public-A"]').isChecked(),true);await page.evaluate(()=>{window.priorityFixture.evidence[1].value=15;document.querySelector('#source').textContent='changed';});await page.waitForFunction(()=>document.querySelector('[data-cr-priority] h4').textContent==='Verify gauge B');assert.equal(await page.locator('[data-cr-ack="public-A"]').isChecked(),false);assert.match(await page.locator('.cr-priority-preview').textContent(),/Verify gauge B/);});
await test('operator steps, export, mobile and print retain priority timing and sources',async page=>{await page.locator('#cr-open-priorities').click();await page.locator('#cr-track-operator').click();assert.match(await page.locator('[data-cr-priority]').first().textContent(),/approved local telemetry/);const plan=(await page.evaluate(()=>ConsoleResponse.exportPlan())).plan;assert.equal(plan.actions.filter(a=>a.featured&&a.selected&&a.track==='operator')[0].position,1);assert.equal(plan.actions[0].timing,'Before travel near the named river.');assert.ok(plan.actions[0].sources[0].measuredAt);await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.ok((await page.locator('#cr-open-priorities').boundingBox()).height>=44);await page.emulateMedia({media:'print'});await page.locator('[data-cr-metric="10"]').waitFor({state:'visible'});assert.equal(await page.locator('[data-cr-priority]').count(),2);await page.emulateMedia({media:'screen'});await page.waitForFunction(()=>!document.querySelector('[data-cr-section="diagnostics"]').open);if(process.env.PRIORITY_PROOF){await mkdir(process.env.PRIORITY_PROOF,{recursive:true});await page.setViewportSize({width:1100,height:1100});await page.locator('[data-cr-section="actions"]').screenshot({path:process.env.PRIORITY_PROOF+'/priority-checklist-fixture.png'});}});
await test('expiry while payload is unchanged removes stale action and clears its review note',async page=>{await page.locator('#cr-open-priorities').click();await page.locator('[data-cr-ack="public-A"]').check();await page.evaluate(n=>{Date.now=()=>n;document.dispatchEvent(new Event('visibilitychange'));},now+7200000);assert.equal(await page.locator('[data-cr-action="public-A"]').count(),0);assert.match(await page.locator('.cr-priority-preview').textContent(),/Verify gauge B/);assert.deepEqual((await page.evaluate(()=>ConsoleResponse.exportPlan())).acknowledgments,[]);});
await test('printing reconciles expiry even before a visibility or minute tick',async page=>{await page.locator('#cr-open-priorities').click();await page.locator('[data-cr-ack="public-A"]').check();await page.evaluate(n=>{Date.now=()=>n;},now+7200000);await page.emulateMedia({media:'print'});await page.waitForFunction(()=>!document.querySelector('[data-cr-action="public-A"]'));assert.deepEqual((await page.evaluate(()=>ConsoleResponse.exportPlan())).acknowledgments,[]);await page.locator('[data-cr-metric="10"]').waitFor({state:'visible'});});
await test('unsafe action descriptions render as inert text',async page=>{await page.evaluate(()=>{window.priorityFixture.evidence[0].label='<img src=x onerror=alert(1)>';document.dispatchEvent(new Event('visibilitychange'));});await page.locator('#cr-open-priorities').click();assert.equal(await page.locator('#console-response img').count(),0);assert.match(await page.locator('[data-cr-priority]').first().textContent(),/<img src=x/);});
await test('check-only refresh preserves summary and source-link keyboard focus',async page=>{
 await page.locator('[data-cr-section="plan"]>summary').focus();
 await page.evaluate(()=>{priorityFixture.evidence[0].checkedAt=new Date(Date.now()+1000).toISOString();ConsoleResponse.set(priorityFixture);});
 assert.equal(await page.evaluate(()=>document.activeElement.parentElement.dataset.crSection),'plan');
 await page.locator('#cr-open-priorities').click();
 const link=page.locator('[data-cr-action="public-A"] .cr-impact-sources a').first();await link.focus();const href=await link.getAttribute('href');
 await page.evaluate(()=>{priorityFixture.evidence[0].checkedAt=new Date(Date.now()+2000).toISOString();ConsoleResponse.set(priorityFixture);});
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),href);
});
await test('a delayed reading never adds a revision log to the reader view or its download',async page=>{
 const checkPublic=async()=>{
  assert.equal(await page.locator('[data-cr-section="changes"]').count(),0);
  assert.doesNotMatch(await page.locator('#console-response').textContent(),/review notes reset|previous evidence revision|what changed since/i);
  assert.equal('changesSincePreviousUpdate' in await page.evaluate(()=>ConsoleResponse.exportPlan()),false);
 };
 await page.evaluate(()=>{priorityFixture.evidence[1].value=null;priorityFixture.evidence[1].quality='missing';ConsoleResponse.set(priorityFixture);});
 await checkPublic();
 await page.evaluate(()=>{priorityFixture.evidence[1].value=14;priorityFixture.evidence[1].quality='current';ConsoleResponse.set(priorityFixture);});
 await checkPublic();
 await page.evaluate(()=>document.getElementById('cr-track-operator').click());
 assert.equal(await page.locator('[data-cr-section="changes"]').count(),0);
 await page.evaluate(()=>document.getElementById('cr-track-public').click());
 await checkPublic();
});
await test('operator export explains reordered actions without treating check-only refresh as new evidence',async page=>{
 await page.evaluate(()=>document.getElementById('cr-track-operator').click());
 await page.evaluate(()=>{priorityFixture.evidence[1].value=15;ConsoleResponse.set(priorityFixture);});
 let changes=(await page.evaluate(()=>ConsoleResponse.exportPlan())).changesSincePreviousUpdate;
 assert.equal(changes.evidence.length,1);assert.equal(changes.evidence[0].id,'B');assert.match(changes.evidence[0].after,/15 ft/);
 assert.ok(changes.priorities.some(a=>a.id==='public-B'&&a.change==='priority 2 → 1'&&a.reason.includes('15 ft')));
 await page.evaluate(()=>{priorityFixture.evidence[1].checkedAt=new Date(Date.now()+3000).toISOString();ConsoleResponse.set(priorityFixture);});
 assert.deepEqual((await page.evaluate(()=>ConsoleResponse.exportPlan())).changesSincePreviousUpdate,changes);
 await page.evaluate(()=>{priorityFixture.context='Different corridor';ConsoleResponse.set(priorityFixture);});
 changes=(await page.evaluate(()=>ConsoleResponse.exportPlan())).changesSincePreviousUpdate;
 assert.equal(changes.selectionChanged,true);assert.deepEqual(changes.evidence,[]);
});
await test('reduced-motion preference uses immediate navigation and focuses the opened section',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>{Element.prototype.scrollIntoView=function(options){window.scrollOptions=options;};});
 await page.locator('#cr-open-priorities').click();
 assert.equal(await page.evaluate(()=>scrollOptions.behavior),'auto');
 assert.equal(await page.evaluate(()=>document.activeElement.parentElement.dataset.crSection),'actions');
});
await test('identical source URLs retain the focused fact identity after refresh',async page=>{
 await page.evaluate(()=>{priorityFixture.evidence.forEach(f=>f.source='https://water.noaa.gov/');ConsoleResponse.set(priorityFixture);});
 await page.locator('[data-cr-section="plan"]>summary').click();await page.locator('[data-cr-section="evidence"]>summary').click();
 await page.locator('[data-cr-evidence="B"] a').focus();
 await page.evaluate(()=>{priorityFixture.evidence[0].checkedAt=new Date(Date.now()+5000).toISOString();ConsoleResponse.set(priorityFixture);});
 assert.equal(await page.evaluate(()=>document.activeElement.closest('[data-cr-evidence]')?.dataset.crEvidence),'B');
});
await test('operator export separates a new reporting period from a new location',async page=>{
 await page.evaluate(()=>document.getElementById('cr-track-operator').click());
 await page.evaluate(()=>{priorityFixture.selectionKey='corridor-A';priorityFixture.context='Corridor A · report one';ConsoleResponse.set(priorityFixture);priorityFixture.context='Corridor A · report two';priorityFixture.evidence[0].measuredAt=new Date(Date.now()-30000).toISOString();ConsoleResponse.set(priorityFixture);});
 let changes=(await page.evaluate(()=>ConsoleResponse.exportPlan())).changesSincePreviousUpdate;
 assert.equal(changes.selectionChanged,false);assert.equal(changes.evidence[0].id,'A');
 await page.evaluate(()=>{priorityFixture.selectionKey='corridor-B';ConsoleResponse.set(priorityFixture);});
 changes=(await page.evaluate(()=>ConsoleResponse.exportPlan())).changesSincePreviousUpdate;assert.equal(changes.selectionChanged,true);assert.deepEqual(changes.evidence,[]);
});
console.log('PASS '+count+' priority browser groups');
}finally{await browser.close();}
