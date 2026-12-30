import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const core = await readFile(resolve(root,'response-plans/core.js'),'utf8');
const style = await readFile(resolve(root,'response-plans/style.css'),'utf8');
const manifest = JSON.parse(await readFile(resolve(root,'response-plans/manifest.json'),'utf8'));
const browser = await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined});
let passed=0;
function plan(value=80, quality='current') {
  return {slug:'test',title:'Test response plan',context:'Public fixture A',
    evidence:[{id:'load',label:'Verified workload',value,unit:'MW',basis:'measured',quality,measuredAt:'2026-10-23T12:00:00Z',checkedAt:'2026-10-23T13:00:00Z',source:'https://www.eia.gov/'}],
    diagnostics:[{id:'balance',metricId:1,label:'Declared workload proxy',status:value>70?'triggered':'clear',evidenceIds:['load'],rule:'Workload >70 in this fixture.',requiredInputs:'Same-hour workload and verified capacity.',analyticalMitigation:'Check source, denominator and period.'}],
    actions:[
      {id:'verify',track:'public',phase:'verify',when:'always',title:'Verify local official information',nextStep:'Open the official source.',authorityUrl:'https://www.eia.gov/'},
      {id:'watch',track:'public',phase:'prepare',when:'triggered',metricIds:[1],title:'Review the workload trigger',nextStep:'Review the measured report and local instructions.',escalateWhen:'If the responsible authority issues instructions.',authorityUrl:'https://www.eia.gov/'},
      {id:'unknown',track:'public',phase:'verify',when:'unknown',metricIds:[1],title:'Acquire missing workload evidence',nextStep:'Check the source and reporting time.'},
      {id:'operator',track:'operator',phase:'prepare',when:'triggered',metricIds:[1],title:'Review operator capacity',nextStep:'Confirm telemetry against the approved SOP.',authorityUrl:'https://www.eia.gov/'},
    ],limitations:['Fixture conditions are not a validated transfer.']};
}
async function offline(context){
  await context.route('**/*', async route=>{
    const u=new URL(route.request().url());
    if(u.protocol==='file:'||u.protocol==='data:'||u.protocol==='blob:')return route.continue();
    // No provider, OSM tile, CDN or other external request leaves the browser.
    return route.fulfill({status:503,contentType:'text/plain',body:'Offline response fixture'});
  });
}
// Exercise the theme after the plan has been opened and its audience changed.
// A working header switch can still leave the plan in a fixed color scheme.
async function checkPlanTheme(page, entry) {
  const community = entry.slug === 'community-resilience';
  const control = page.locator([
    '#annualTheme', '#theme', '#rs-theme', '.pd-tools button:last-child',
    'button[aria-label$=" theme"]', 'button[aria-label$=" mode"]'
  ].join(', ')).first();
  const heading = community ? '#rs-plan-title' :
    entry.native ? '#cwr-ten-register > summary' : '#console-response-title';
  const audience = community ? '#rs-track-public' :
    entry.native ? '#cwr-operator-track' : '#cr-track-operator';

  async function check(mode) {
    await page.waitForFunction(expected =>
      getComputedStyle(document.documentElement).colorScheme === expected,
      mode, {timeout: 5000});
    const colors = await page.locator(heading).evaluate(el => {
      const rgb = value => value.match(/[\d.]+/g).map(Number);
      let surface = el;
      while (surface && rgb(getComputedStyle(surface).backgroundColor)[3] === 0)
        surface = surface.parentElement;
      return {
        visible: el.getClientRects().length > 0,
        ink: rgb(getComputedStyle(el).color).slice(0, 3),
        paper: surface && rgb(getComputedStyle(surface).backgroundColor).slice(0, 3)
      };
    });
    const sum = values => values.reduce((a,b) => a+b, 0);
    const message = entry.slug+' '+mode+' plan '+JSON.stringify(colors);
    assert(colors.visible && colors.paper, message);
    assert(mode === 'dark' ? sum(colors.ink) > sum(colors.paper) :
      sum(colors.ink) < sum(colors.paper), message);
    assert.equal(await page.locator(audience).getAttribute('aria-pressed'), 'true', message);
  }
  await check('light');
  await page.emulateMedia({colorScheme:'dark'});
  await check('dark');
  await control.click();
  await check('light');
  await page.emulateMedia({colorScheme:'light'});
  await page.emulateMedia({colorScheme:'dark'});
  await check('light');
  await control.press('Space');
  await check('dark');
  await control.press('Enter');
  await check('light');
}

async function checkAnnualSelection(page) {
  const year = page.locator('#annualYear');
  const latest = await page.locator('#annualDate').textContent();
  await year.press(await year.inputValue() === '0' ? 'End' : 'Home');
  assert.notEqual(await page.locator('#annualDate').textContent(), latest);
  await page.locator('#annualLatest').click();
  assert.equal(await page.locator('#annualDate').textContent(), latest);
  assert(await year.evaluate(el => el === document.activeElement));
  const country = page.locator('#cysel');
  const sync=await page.evaluate(()=>{
    const indicator=document.getElementById('annualMetric');
    const target=[...indicator.options].find(o=>o.value!==indicator.value);
    if(!target)throw new Error('Missing alternative indicator');
    indicator.value=target.value;
    indicator.dispatchEvent(new Event('change',{bubbles:true}));
    const selected=JSON.parse(ConsoleResponse.exportPlan().plan.selectionKey);
    return [selected[1],selected[2],document.getElementById('cysel').value,indicator.value];
  });
  assert.deepEqual(sync.slice(0,2),sync.slice(2),'A same-turn export must use the selected country and indicator');
  const direct=await page.evaluate(()=>{
    const indicator=document.getElementById('annualMetric');
    const btn=[...document.querySelectorAll('#cmpind button')].find(b=>b.dataset.k!==indicator.value);
    if(!btn)throw new Error('Missing profile indicator');
    btn.click();
    return [JSON.parse(ConsoleResponse.exportPlan().plan.selectionKey)[2],indicator.value,btn.dataset.k];
  });
  assert.deepEqual(direct,[direct[2],direct[2],direct[2]],'Profile and export follow the same indicator');
  const selected = await country.inputValue();
  const target = page.locator('.rank-country').filter({visible:true});
  const destination = await target.evaluateAll((buttons, current) =>
    buttons.find(el => el.dataset.country !== current)?.dataset.country, selected);
  assert(destination);
  const row=page.locator('.rank-country[data-country="'+destination+'"]:visible').first();
  await row.evaluate(button=>button.addEventListener('click',()=>{
    window.rankResult=[JSON.parse(ConsoleResponse.exportPlan().plan.selectionKey).slice(1,3),document.getElementById('annualMetric').value];
  },{once:true}));
  await row.click();
  const rank=await page.evaluate(()=>window.rankResult);
  assert.deepEqual(rank[0],[destination,rank[1]],'Ranked row and immediate export agree');
  assert.equal(await country.inputValue(), destination);
  assert.equal(new URL(page.url()).hash, '#annualHero');
}

async function checkCoastalSelection(page) {
  await page.locator('#tab-backtest').click();
  const chart = page.locator('#rec-chart .ov');
  await chart.press('End');
  const end = Number(await chart.getAttribute('aria-valuenow'));
  assert(end > 0);
  await chart.press('ArrowLeft');
  assert.equal(Number(await chart.getAttribute('aria-valuenow')), end - 1);
  await chart.press('Home');
  assert.equal(await chart.getAttribute('aria-valuenow'), '0');
  await chart.press('Escape');
  assert(await page.locator('#rec-chart .tip').isHidden());
  await page.locator('#tab-impact').click();
  await page.locator('#impact-mode').selectOption('manual');
  await page.locator('#impact-sensitivity').fill('1.5');
  await page.locator('#impact-clear').click();
  assert.equal(await page.locator('#impact-sensitivity').inputValue(), '0');
}

async function fixture(name, verify){
  const context=await browser.newContext({acceptDownloads:true});await offline(context);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
    await page.setContent('<!doctype html><html><head><style>'+style+'</style><script>'+core+'</script></head><body><div id="source">80</div><section id="console-response"></section><a id="console-response-shortcut" href="#console-response">Response plan</a></body></html>');
    await page.evaluate(p=>ConsoleResponse.set(p),plan());
    await page.waitForSelector('#console-response [data-cr-metric="10"]',{state:'attached'});
    await page.locator('#console-response-shortcut').click();
    await verify(page);
    assert.deepEqual(errors,[]);console.log('PASS response browser: '+name);passed++;
  }finally{await context.close();}
}
try{
  await fixture('shortcut opens the compact checklist and mobile panel fits the viewport',async page=>{
    assert.equal(await page.locator('[data-cr-section="actions"]').getAttribute('open'),'');
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await page.locator('[data-cr-section="actions"]').evaluate(el=>el.open=false);
    await page.locator('#console-response-shortcut').click();
    assert.equal(await page.locator('[data-cr-section="actions"]').getAttribute('open'),'');
  });
  await fixture('condition changes select different rendered plans and preserve ten dimensions',async page=>{
    assert.equal(await page.locator('[data-cr-metric]').count(),10);
    assert.equal(await page.locator('[data-cr-action="watch"]').count(),1);
    await page.evaluate(p=>ConsoleResponse.set(p),plan(20));
    assert.equal(await page.locator('[data-cr-action="watch"]').count(),0);
    assert.equal(await page.locator('[data-cr-action="verify"]').count(),1);
    assert.equal(await page.locator('[data-cr-metric="1"].cr-clear').count(),1);
    await page.evaluate(p=>ConsoleResponse.set(p),plan(null));
    assert.equal(await page.locator('[data-cr-metric="1"].cr-unknown').count(),1);
    assert.equal(await page.locator('[data-cr-action="unknown"]').count(),1);
  });
  await fixture('audience, ten-metric chain and self-reported review remain explicit',async page=>{
    await page.locator('#cr-track-operator').click();
    assert.equal(await page.locator('[data-cr-action="operator"]').count(),1);
    assert.equal(await page.locator('[data-cr-action="watch"]').count(),0);
    await page.locator('details[data-cr-section="diagnostics"]').evaluate(el=>el.open=true);
    await page.locator('#cr-assess-2').selectOption('review');
    assert.match(await page.locator('[data-cr-action="manual-review-2"]').textContent(),/SELF-REPORTED/);
    assert.equal(await page.locator('[data-cr-metric="2"].cr-unknown').count(),1,'Manual review never rewrites machine evidence');
    const exported=await page.evaluate(()=>ConsoleResponse.exportPlan());
    assert.equal(exported.plan.manualAssessments[0].metricId,2);
    assert.equal(exported.plan.actions.find(a=>a.id==='manual-review-2').phase,'verify');
    assert.match(await page.locator('[data-cr-metric="2"]').textContent(),/Required inputs:.*Analytical mitigation:.*How this parameter informs the plan.*Verify inputs.*Next:/s);
    const renewed=plan();renewed.evidence[0].checkedAt='2026-10-23T14:00:00Z';
    await page.evaluate(p=>ConsoleResponse.set(p),renewed);
    assert.equal(await page.locator('[data-cr-action="manual-review-2"]').count(),1);
    await page.evaluate(p=>ConsoleResponse.set(p),plan(20));
    assert.equal(await page.locator('[data-cr-action="manual-review-2"]').count(),0);
  });
  await fixture('acknowledgments survive check-only updates and reset for evidence/context changes',async page=>{
    await page.locator('[data-cr-ack="watch"]').check();
    const checked=plan();checked.evidence[0].checkedAt='2026-10-23T14:00:00Z';
    await page.evaluate(p=>ConsoleResponse.set(p),checked);
    assert.equal(await page.locator('[data-cr-ack="watch"]').isChecked(),true);
    checked.evidence[0].value=90;
    await page.evaluate(p=>ConsoleResponse.set(p),checked);
    assert.equal(await page.locator('[data-cr-ack="watch"]').isChecked(),false);
    await page.locator('[data-cr-ack="watch"]').check();checked.context='Public fixture B';
    await page.evaluate(p=>ConsoleResponse.set(p),checked);
    assert.equal(await page.locator('[data-cr-ack="watch"]').isChecked(),false);
  });
  await fixture('partial modules and missing mutation observation keep the fallback and clock active',async page=>{
    const result=await page.evaluate(p=>{
      const original=window.MutationObserver,modules=window.ConsoleKernels,interval=window.setInterval;
      let unsubscribe,tick,reads=0;
      try{
        window.MutationObserver=undefined;window.ConsoleKernels={api:{}};
        window.setInterval=(callback,delay)=>{if(delay===60000)tick=callback;return 0;};
        unsubscribe=ConsoleResponse.connect(()=>{reads++;return p;},[],{observeDom:false});
        tick();unsubscribe();tick();
        return [reads,ConsoleResponse.math.wasserstein1([1],[3]),ConsoleResponse.exportPlan().plan.diagnostics.length];
      }finally{
        if(unsubscribe)unsubscribe();
        window.MutationObserver=original;window.ConsoleKernels=modules;window.setInterval=interval;
      }
    },plan());
    assert.deepEqual(result,[2,2,10]);
  });
  await fixture('export downloads local structured evidence and print remains accessible',async page=>{
    await page.locator('[data-cr-ack="watch"]').check();
    const download=page.waitForEvent('download');await page.locator('#cr-export').click();
    const result=await download;assert.equal(result.suggestedFilename(),'console-response-plan.json');
    const exported=JSON.parse(await readFile(await result.path(),'utf8'));
    assert.equal(exported.plan.slug,'test');assert.deepEqual(exported.acknowledgments,['watch']);
    assert.equal(exported.plan.diagnostics.filter(d=>d.metricId).length,10);
    await page.evaluate(()=>{window.print=()=>{window.fixturePrinted=true;};});
    await page.locator('#cr-print').click();assert.equal(await page.evaluate(()=>window.fixturePrinted),true);
    await page.emulateMedia({media:'print'});
    await page.locator('[data-cr-metric="10"]').waitFor({state:'visible',timeout:3000});
    await page.emulateMedia({media:'screen'});
    await page.waitForFunction(()=>!document.querySelector('[data-cr-section="diagnostics"]').open);
  });
  await fixture('connect observes real source changes without feeding back on its own render',async page=>{
    await page.evaluate(p=>{
      window.fixturePayload=p;window.fixtureReads=0;
      ConsoleResponse.connect(()=>{window.fixtureReads++;return window.fixturePayload;},['#source']);
    },plan());
    const changed=plan(20);
    await page.evaluate(p=>{window.fixturePayload=p;document.querySelector('#source').textContent='20';},changed);
    await page.waitForFunction(()=>!document.querySelector('[data-cr-action="watch"]'));
    const reads=await page.evaluate(()=>window.fixtureReads);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>window.fixtureReads),reads,'Response writes must not create an observer loop');
    await page.evaluate(()=>{window.fixturePayload.evidence[0].quality='stale';document.dispatchEvent(new Event('visibilitychange'));});
    assert.equal(await page.locator('[data-cr-metric="1"].cr-unknown').count(),1);
  });
  await fixture('scenario, missing network and hostile text cannot become operational authority',async page=>{
    const p=plan();p.scenario=true;p.title='<img src=x onerror=alert(1)>';p.evidence[0].source='javascript:alert(1)';
    await page.evaluate(input=>ConsoleResponse.set(input),p);
    assert.equal(await page.locator('#console-response img').count(),0);
    assert.equal(await page.locator('[data-cr-action="watch"]').count(),0,'Unsafe evidence cannot support a conditional action, even in practice');
    assert.match(await page.locator('[data-cr-action="unknown"]').textContent(),/PRACTICE ONLY/);
    assert.match(await page.locator('details[data-cr-section="network"]').textContent(),/network information is unavailable.*No source\/sink/s);
    assert.equal(await page.locator('#console-response a[href^="javascript:"]').count(),0);
  });
  if(!process.argv.includes('--fixtures-only')){
    const only=process.argv.find(arg=>arg.startsWith('--console='))?.slice('--console='.length);
    for(const entry of manifest.consoles.filter(entry=>!only||entry.slug===only)){
      const context=await browser.newContext({acceptDownloads:true,colorScheme:'light'});await offline(context);
      const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
      try{
        // Sample before any page load handlers. A getter would make this
        // observation itself perform the work we want to exclude.
        await page.addInitScript(()=>{
          addEventListener('load',()=>{
            window.kernelAtLoad=!!Object.getOwnPropertyDescriptor(window,'ConsoleKernels');
          },{once:true});
        });
        await page.goto(pathToFileURL(resolve(root,'consoles',entry.slug,'index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
        await page.waitForLoadState('load');
        const deferred=entry.native||await page.evaluate(()=>Array.from(document.scripts).some(s=>s.textContent.includes('await WebAssembly.instantiate(bytes,')));
        assert.equal(await page.evaluate(()=>window.kernelAtLoad),!deferred,entry.slug+' startup policy');
        if(entry.slug==='community-resilience'){
          // Native community plan: its own panel renders offline before any search, with no shared response panel.
          await page.waitForFunction(()=>document.querySelectorAll('#rs-plan [data-rs-dimension]').length===10,{timeout:45000});
          assert.equal(await page.locator('#console-response').count(),0,'Native Community Resilience must not have a shared panel');
          assert.equal(await page.locator('#console-response-shortcut').count(),0);
          for(let metric=1;metric<=10;metric++)assert.equal(await page.locator('#rs-plan [data-rs-dimension="'+metric+'"] [data-metric-help="'+metric+'"]').count(),1,'Community Resilience offers help for parameter '+metric);
          assert.match(await page.locator('#rs-plan').textContent(),/Not available here/);
          for(const audience of ['operator','public']){
            await page.locator('#rs-track-'+audience).click();
            await page.waitForFunction(id=>document.getElementById(id).getAttribute('aria-pressed')==='true','rs-track-'+audience,{timeout:5000});
          }
          assert.equal(await page.locator('#rs-export-plan').count(),1);
          assert.equal(await page.evaluate(()=>window.CRPage.exportPlan()),null,'No plan is exported before a place is found');
          const sourceList=page.locator('[data-keep="sources-all"]');
          const sourceCount=await sourceList.locator('tbody tr').count();
          assert.ok(sourceCount>30,'Initial source list is ready before a search');
          const summary=sourceList.locator('summary');
          await summary.focus();await summary.press('Enter');
          assert.equal(await sourceList.getAttribute('open'),'');
          assert.equal(await sourceList.locator('tbody tr').count(),sourceCount);
          assert.ok(await summary.evaluate(el=>el===document.activeElement));
        }else if(entry.native){
          await page.locator('[data-tab="plan"]').click();
          await page.waitForFunction(()=>document.querySelectorAll('[data-cwr-metric] [data-metric-help]').length===10,{timeout:45000});
          assert.equal(await page.locator('#console-response').count(),0,'Native Coastal must not have a duplicate panel');
          assert.equal(await page.locator('[data-cwr-metric] [data-metric-help]').count(),10,'All ten real-data parameter labels offer help');
          await page.locator('#cwr-operator-track').click();assert.equal(await page.locator('#cwr-operator-track').getAttribute('aria-pressed'),'true');
          assert.equal(await page.locator('#cwr-export-plan').count(),1);
        }else{
          await page.waitForFunction(slug=>window.ConsoleResponse?.exportPlan().plan.slug===slug,entry.slug,{timeout:45000});
          assert.equal(await page.locator('#console-response').count(),1);
          assert.equal(await page.locator('[data-cr-metric]').count(),10,entry.slug+' needs all ten canonical dimensions');
          // Finder pages show the ten parts in plain words, with no research definition behind a help button.
          for(let metric=1;metric<=10;metric++)assert.equal(await page.locator('[data-cr-metric="'+metric+'"] [data-metric-help="'+metric+'"]').count(),entry.plainWording?0:1,entry.slug+(entry.plainWording?' shows no research help for parameter ':' offers help for parameter ')+metric);
          assert.equal(await page.locator('#console-response-shortcut').count(),1);
          const exported=await page.evaluate(()=>ConsoleResponse.exportPlan());
          assert.equal(exported.plan.diagnostics.filter(d=>d.metricId).length,10);
          assert.ok(exported.plan.limitations.length>0,'Domain limits must be supplied: '+entry.slug);
          assert.ok(exported.plan.actions.some(a=>a.track==='public'),'Public actions: '+entry.slug);
          assert.ok(exported.plan.actions.some(a=>a.track==='operator'),'Operator actions: '+entry.slug);
          assert.match(entry.prioritySource,/^priorities\/(hazards|health|tools)\.js$/);
          const prioritized=exported.plan.actions.filter(a=>a.featured&&a.selected);
          for(const audience of ['public','operator']){
            const list=prioritized.filter(a=>a.track===audience);
            assert.ok(list.length>=2,entry.slug+' prioritized '+audience+' actions: '+JSON.stringify(exported.plan.actions.filter(a=>a.featured).map(a=>({id:a.id,selected:a.selected,reasons:a.withheldReasons}))));
            assert.deepEqual(list.map(a=>a.position),list.map((_,i)=>i+1));
            for(const a of list){for(const field of ['target','reason','timing','nextStep','escalateWhen','escalateTo','reviewAfter'])assert.ok(a[field],entry.slug+' '+field);}
          }
          assert.ok(prioritized.every(a=>!a.id.startsWith('priority-reader-')),entry.slug+' must use its domain priorities');
          await page.setViewportSize({width:390,height:844});
          const layout=await page.evaluate(()=>{const h=document.querySelector('h1'),p=document.querySelector('#console-response');return {heading:h.getBoundingClientRect().top,panel:p.getBoundingClientRect().top,height:p.getBoundingClientRect().height,right:p.getBoundingClientRect().right,width:innerWidth};});
          assert.ok(layout.heading<layout.panel,entry.slug+' keeps its native heading before the response plan');
          assert.ok(layout.height<600,entry.slug+' compact mobile summary: '+layout.height);
          assert.ok(layout.right<=layout.width+1,entry.slug+' response panel fits mobile');
          await page.setViewportSize({width:1280,height:900});
          await page.locator('#cr-open-priorities').click();
          assert.ok(await page.locator('[data-cr-priority]').count()>=2);
          if(process.env.PRIORITY_PROOF&&['nhs-scotland-strain','river-flood-propagation','us-grid-strain','global-wash'].includes(entry.slug))await page.screenshot({path:process.env.PRIORITY_PROOF+'/'+entry.slug+'-offline-priorities.png'});
          const impacts=exported.plan.impacts;
          assert.ok(impacts.items.length+impacts.records.length>0,'Explicit public-data impact/reference coverage: '+entry.slug);
          assert.ok(impacts.limitations.length>0,'Impact limits: '+entry.slug);
          for(const item of impacts.items.concat(impacts.records).filter(item=>item.status==='available')){
            assert.ok(item.sources.length>0,entry.slug+' impact must retain its public evidence');
            for(const source of item.sources){assert.match(source.source,/^https?:\/\//);assert.ok(source.measuredAt);}
            assert.ok(['observed','forecast','context','scenario'].includes(item.kind));
            if(item.kind==='observed'||item.kind==='forecast')assert.equal(item.quality,'current');
            if(item.practice)assert.equal(item.kind,'scenario');
          }
          await page.locator('#cr-open-impacts').click();
          assert.equal(await page.locator('[data-cr-section="impacts"]').getAttribute('open'),'');
          await page.locator('#console-response-shortcut').click();
          if(['antimicrobial-resistance','global-outbreak-tracker','quake-consequence','resilience-telemetry','usaid-consequence'].includes(entry.slug)){
            const retained=await page.evaluate(()=>{
              const panel=document.querySelector('#console-response');
              const sections=['impacts','evidence','network'].map(s=>panel.querySelector('[data-cr-section="'+s+'"]'));
              const button=panel.querySelector('#cr-track-operator');
              button.focus();
              button.click();
              return [button===document.activeElement,...sections.map(s=>!!s&&s.isConnected),
                panel.querySelectorAll('[data-cr-assess]').length,ConsoleResponse.exportPlan().track];
            });
            assert.deepEqual(retained,[true,true,true,true,10,'operator'],entry.slug+' keeps focus and evidence');
            await page.locator('#cr-track-public').click();
            assert.equal(await page.locator('[data-cr-assess]').count(),0);
          }
          await page.locator('#cr-track-operator').click({timeout:60000});
          assert.equal(await page.locator('#cr-track-operator').getAttribute('aria-pressed'),'true');
          assert.equal(await page.locator('#cr-export').count(),1);
        }
        await page.waitForFunction(()=>typeof window.ConsoleKernels?.api?.index_metrics==='function',null,{timeout:10000});
        for(const width of [320,390]){
          await page.setViewportSize({width,height:844});
          const extent=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
          assert.ok(extent.document<=extent.viewport+1,entry.slug+' full page reflows at '+width+'px: '+JSON.stringify(extent));
        }
        if(entry.slug!=='resilience-telemetry')await checkPlanTheme(page,entry);
        if(entry.slug==='coastal-water-resilience')await checkCoastalSelection(page);
        if(await page.locator('#annualYear').count()){
          await checkAnnualSelection(page);
          const fallback=await page.evaluate(()=>{
            const by=id=>document.getElementById(id);
            function opens(button,section,shortcut=false){
              const box=document.querySelector('[data-cr-section="'+section+'"]');
              box.open=false;by(button).focus();by(button).click();
              return box.open&&document.activeElement===(shortcut?by('console-response-title'):box.querySelector('summary'));
            }
            const normal=opens('annualNext','actions')&&opens('annualImpact','impacts')&&opens('annualPlan','actions',true);
            const disconnect=ConsoleResponse.connect(()=>{throw new Error('Test missing evidence');},[],{observeDom:false});
            disconnect();
            const noPriority=!by('cr-open-priorities');
            const review=opens('annualNext','actions',true);
            const impacts=opens('annualImpact','impacts');
            by('cr-open-impacts').remove();
            return [normal,noPriority,review,impacts,opens('annualImpact','actions',true)];
          });
          assert.deepEqual(fallback,[true,true,true,true,true],entry.slug+' keeps a reachable plan when the reader fails');
        }
        assert.deepEqual(errors,[],entry.slug+' offline runtime errors');
        console.log('PASS response offline: '+entry.slug);passed++;
      }catch(error){
        console.error('FAIL response offline: '+entry.slug,errors);
        console.error(await page.evaluate(()=>({context:window.ConsoleResponse?.exportPlan().plan.context,slug:window.ConsoleResponse?.exportPlan().plan.slug,stage:document.querySelector('#splashmsg')?.textContent})).catch(()=>({state:'unavailable'})));
        throw error;
      }finally{await context.close();}
    }
  }
  console.log('PASS '+passed+' response browser/offline cases');
}finally{await browser.close();}
