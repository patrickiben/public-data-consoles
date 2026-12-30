import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const root=new URL('../',import.meta.url),wb=['global-air-pollution','global-demographic-transition','global-health-atlas','global-health-systems','global-hiv-tb-malaria','global-immunization','global-maternal-child-health','global-mental-health','global-ncd-burden','global-nutrition','global-road-safety','global-wash'],slugs=[...wb,'us-respiratory-surveillance','us-overdose-surveillance'];
// Use the same capture-relative Playwright clock as the offline impact checks.
const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined});let passed=0;
try{for(const slug of slugs){const context=await browser.newContext({serviceWorkers:'block'}),origin='https://health-parameters.invalid/'+slug+'/',adapter=await readFile(new URL('response-plans/adapters/'+slug+'.js',root),'utf8');let html=await readFile(new URL('consoles/'+slug+'/index.html',root),'utf8');
 const fixture=slug.startsWith('us-')?'consoles/'+slug+'/data/cdc-context.json':'consoles/global-health-atlas/data/population-area.json';
 const now=Date.parse(JSON.parse(await readFile(new URL(fixture,root),'utf8')).capturedAt)+3600000;
 // Use the maintained adapter while development ownership prevents cross-agent generation.
 // CI also requires embed_response_plans.py --check, proving the published block is identical.
 html=html.replace(/<!-- CONSOLE_RESPONSE_ADAPTER_START -->[\s\S]*?<!-- CONSOLE_RESPONSE_ADAPTER_END -->/,()=>'<script>'+adapter+'</script>');const errors=[];
 try{await context.route('**/*',route=>route.request().url()===origin?route.fulfill({contentType:'text/html',body:html}):route.fulfill({status:503,body:'offline source fixture'}));const page=await context.newPage();await page.clock.install({time:new Date(now)});page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>!!window.ConsoleResponse?.exportPlan().plan.slug);const plan=await page.evaluate(()=>ConsoleResponse.exportPlan().plan),metric=id=>plan.diagnostics.find(d=>d.metricId===id);
  if(wb.includes(slug)&&slug!=='global-nutrition'){
   assert.notEqual(metric(1).status,'unknown',slug+' population fallback');
   assert.equal(metric(1).scope,'planning');assert.equal(metric(3).scope,'planning');
   assert.ok(Number.isFinite(metric(1).value));
   // The demographic indicators moved on a year before land area did.
   // Check the exact observation year independently from the raw backup.
   const selected=await page.evaluate(()=>({key:CMPK,iso:document.getElementById('cysel').value}));
   const raw=JSON.parse(html.match(/let SNAP=(.*?);\s*\n/)[1]),ctx=JSON.parse(await readFile(new URL(fixture,root),'utf8'));
   const year=raw.cty[selected.iso].latest[selected.key].y;
   const peers=Object.keys(raw.cty).filter(iso=>['HIC','UMC','LMC','LIC'].includes(raw.cty[iso].income)&&raw.cty[iso].latest[selected.key]?.y===year);
   const missing=peers.filter(iso=>!Number.isFinite(ctx.countries[iso].landArea[year]));
   assert.ok(peers.length>=4);
   if(!missing.length){
    assert.notEqual(metric(3).status,'unknown',slug+' land fallback');assert.ok(Number.isFinite(metric(3).value));
    assert.match(plan.evidence.find(e=>e.id==='density-symmetry').note,/not local spatial point density/);
   }else{
    assert.equal(metric(3).status,'unknown',slug+' must not fill land from another year');
    assert.equal(metric(3).value,null);
    assert.equal(plan.evidence.find(e=>e.id==='land-a').measuredAt,year);
   }
  }
  if(slug==='global-nutrition'){assert.equal(metric(1).status,'unknown');assert.equal(metric(3).status,'unknown');}
  if(slug==='global-air-pollution'){assert.notEqual(metric(8).status,'unknown');assert.ok(Number.isFinite(metric(8).value));await page.evaluate(()=>{const c=SNAP.cty[document.getElementById('cysel').value],i=c.pm25.findLastIndex(Number.isFinite);c.pm25[i-2]=null;document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));});await page.waitForFunction(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===8).status==='unknown');}
  if(slug==='global-health-atlas'){await page.evaluate(()=>{const c=WorldBankPublicData.comparisonContext(SNAP,CMPK,String(SNAP.cty[document.getElementById('cysel').value].latest[CMPK].y),SNAP.cty[document.getElementById('cysel').value].income);const code=c.aCodes[0];SNAP.responseAnnualContext.countries[code].population[c.year]=null;document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));});await page.waitForFunction(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===1).status==='unknown');assert.equal(await page.evaluate(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===3).status),'unknown');}
  if(slug==='global-demographic-transition'){
   const setYear=year=>page.evaluate(year=>{
    for(const c of Object.values(SNAP.cty))if(c.latest?.[CMPK])c.latest[CMPK].y=year;
    if(year==='2025')for(const c of Object.values(SNAP.responseAnnualContext.countries))c.landArea[year]=null;
    document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));
   },year);
   await setYear('2024');
   await page.waitForFunction(()=>Number.isFinite(ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===3).value));
   await setYear('2025');
   await page.waitForFunction(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===3).status==='unknown');
   assert.notEqual(await page.evaluate(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===1).status),'unknown');
  }
  if(slug.startsWith('us-')){const scale=plan.evidence.find(e=>e.id==='scale-disagreement');assert.equal(scale.quality,'current',slug+' before removing state data');assert.ok(Number.isFinite(scale.value));assert.match(scale.note,/missing pairs:/);assert.equal(metric(6).scope,'planning');assert.ok(plan.actions.every(a=>a.phase!=='respond'));await page.evaluate(slug=>{if(slug==='us-respiratory-surveillance')SNAP.wval_state_series={};else SNAP.stateMonthly={};document.getElementById('srcchip').textContent+=' · test missing source window';},slug);await page.waitForFunction(()=>ConsoleResponse.exportPlan().plan.diagnostics.find(d=>d.metricId===6).status==='unknown');}
  assert.equal(await page.locator('[data-cr-metric]').count(),10);await page.locator('#console-response-shortcut').click();await page.locator('#cr-track-operator').click();assert.match(await page.locator('#console-response').textContent(),/Required inputs/);assert.deepEqual(errors,[]);console.log('PASS public denominator/exposure/scale entrypoint '+slug);passed++;
 }finally{await context.close();}}
 console.log('PASS '+passed+' health parameter entrypoints with offline real snapshots and missing-input regressions');}finally{await browser.close();}
