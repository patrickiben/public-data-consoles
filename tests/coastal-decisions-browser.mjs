// Exercise the real portable artifact, including missing and corrupted inputs.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
const file=new URL('../consoles/coastal-water-resilience/index.html',import.meta.url);
const snapshot=JSON.parse(await readFile(new URL('data/public-stations.json',file),'utf8'));
const real=snapshot.stations;
const count=(rows,mils)=>rows.filter(r=>Math.round(r.groundElevationFt*1000)+1480<=mils).length;
const evidence=process.env.COASTAL_QA;
if(evidence)await mkdir(evidence);
const browser=await chromium.launch({headless:true,...(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})});
const six='#dp-levels button[value="6"]';
async function compare(p,scope,mils){
  const plan=await p.evaluate(()=>CWR.exportPlan()), result=plan.stationPriorities.analysis;
  const rows=real.filter(r=>scope==='all'||r.isCityOwned);
  assert.equal(plan.dataset,scope);
  assert.equal(result.levelFtMLLW,mils/1000);
  assert.equal(plan.planeFtNAVD88,(mils-1480)/1000);
  assert.equal(plan.coverage.screenedCount,count(rows,mils));
  assert.deepEqual(result.counts.map(c=>c.screened),[-450,0,450].map(d=>count(rows,mils+d)));
  assert.deepEqual(result.rows.map(r=>[r.id,r.status]).sort(),plan.stationResults.map(r=>[r.id,r.screenStatus]).sort());
  for(const r of rows){
    const gap=Math.round(r.groundElevationFt*1000)+1480-mils;
    assert.equal(result.rows.find(o=>o.id===r.id).status,gap<=0?'screened':gap<=1000?'margin':'above');
  }
  return result;
}
async function run(width,bad=false){
  const context=await browser.newContext({viewport:{width,height:width>900?980:844},acceptDownloads:true});
  const page=await context.newPage(), errors=[], traffic=[];
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(e.message));
  const fake='https://coastal-fixture.invalid/';
  await context.route(/^https?:/,async route=>{
    const u=route.request().url();
    if(u===fake){
      const html=await readFile(file,'utf8');
      const mutation=html.replace('20150116,2.022197924207068','20150116,1.022197924207068');
      assert.notEqual(mutation===html,true);
      return route.fulfill({contentType:'text/html',body:mutation});
    }
    traffic.push(u+(route.request().postData()||''));
    return route.abort();
  });
  await page.goto(bad?fake:file.href);
  await page.waitForFunction(()=>window.CWR&&CWR.FEEDS.ofs.state==='unavailable'&&!document.querySelector('#dp-history').textContent.includes('Checking'));
  if(!bad){
    const labels=async selector=>(await page.locator(selector).allTextContents()).map(x=>x.trim());
    await page.waitForFunction(()=>Object.values(CWR.FEEDS).every(feed=>feed.state==='unavailable'));
    assert.deepEqual(await labels('#strip .chip'),
      ['Water Level','Tide Predictions','OFS Forecast','NHC','NWS Alerts'].map(name=>name+' Unavailable'));
    assert.equal(await page.innerText('#c-public-inventory .legend b'),'County Zones');
    assert.deepEqual(await labels('#public-station-detail > dl dt'),['County Zone','Basin','Ownership','Ground Height','Terrain Acquired']);
    assert.equal(await page.innerText('#public-station-detail summary'),'Agency IDs and Survey Dates');
    assert.equal(await page.innerText('#c-public-station-detail > details > summary'),'Sources and Zone Totals');
    assert.equal(await page.innerText('#inventory-priorities').then(s=>s.split('→')[0].trim()),'Compare Station Priorities');
    assert.match(await page.innerText('#public-station-detail'),/ft NAVD88/);
    assert.match(await page.innerText('#public-station-detail'),/Equipment height is unknown\./);
    await page.locator('#theme').press('Enter');
    assert.equal(await page.getAttribute('#theme','aria-pressed'),'true');
    await page.locator('#feed-detail').press('Space');
    assert.match(await page.innerText('#feed-list'),/NHC .*Unavailable/);
    await page.click('#feed-detail');
    await page.locator('#tab-inventory').press('ArrowRight');
    assert.equal(await page.getAttribute('#tab-priorities','aria-selected'),'true');
    await page.locator('#tab-priorities').press('Home');
    await page.selectOption('#public-ownership','all');
    await page.fill('#public-station-search',real[0].id);
    assert.equal(await page.locator('#public-station-map circle').count(),1);
    await page.click('#inventory-priorities');
    assert.equal(await page.inputValue('#dp-scope'),'all');
    await page.selectOption('#dp-scope','city');
    await page.click('#theme');
    assert.equal(await page.getAttribute('#theme','aria-pressed'),'false');
  }
  await page.click('#tab-priorities');
  assert.match(await page.innerText('#dp-status'),/Forecast unavailable/);
  assert.ok(await page.isHidden('#dp-stations'));
  await page.locator(six).press('Enter');
  if(bad){
    assert.match(await page.innerText('#dp-history'),/Archive unavailable/);
    assert.equal(await page.evaluate(()=>CWR.exportPriorities().archive),null);
    await compare(page,'city',6000);
    await context.close();
    return;
  }
  await page.waitForFunction(()=>CWR.exportPriorities().archive?.total===4121);
  assert.match((await page.innerText('#dp-history')).replaceAll(',',''),/1403 of 1585/);
  const city=await compare(page,'city',6000);
  assert.ok((await page.innerText('#dp-first')).includes('Check First'));
  if(evidence){
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:evidence+'/priorities-'+width+'.png',fullPage:true});
    await page.locator('#dp-main').screenshot({path:evidence+'/detail-'+width+'.png'});
  }
  await page.selectOption('#dp-filter','all');
  assert.equal(await page.locator('#dp-table tbody tr').count(),city.rows.length);
  const pick=page.locator('#dp-table [data-review-station]').first();
  const id=await pick.getAttribute('data-review-station');
  await pick.click();
  assert.equal(await page.inputValue('#public-station-pick'),id);
  await page.click('#tab-priorities');
  await page.selectOption('#dp-scope','all');
  for(const mils of [5430,8458]){
    await page.fill('#dp-value',String(mils/1000));
    await page.click('#dp-exact button');
    await compare(page,'all',mils);
  }
  await page.click('#dp-plan');
  assert.match(await page.innerText('#cwr-plan-summary'),/8\.458 ft MLLW.*6\.978 ft NAVD88/);
  await page.click('#plan-priorities');
  await page.click(six);
  const analysis=await compare(page,'all',6000);
  await page.click('#dp-add');
  await page.click('#dp-solve');
  assert.match(await page.innerText('#dp-matches'),/Check depot/);
  for(const [k,v] of [['qty','2'],['lat','27.771854'],['lon','-82.649177']])await page.fill('#dp-depots .'+k,v);
  await page.click('#dp-solve');
  assert.match(await page.innerText('#dp-matches'),/2 of \d+ units placed/);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(overflow<=1,'page exceeds viewport by '+overflow+'px at '+width);
  const save=page.waitForEvent('download');
  await page.click('#dp-export');
  const contents=await readFile(await (await save).path(),'utf8');
  assert.doesNotMatch(contents,/27\.771854|82\.649177|pool1|depotLat/);
  assert.deepEqual(JSON.parse(contents).analysis,analysis);
  await page.selectOption('#dp-depots .skip',analysis.rows.filter(r=>r.status==='screened').map(r=>r.id));
  assert.doesNotMatch(await page.innerText('#dp-matches'),/units placed/);
  await page.click('#dp-solve');
  assert.match(await page.innerText('#dp-matches'),/0 of \d+ units placed/);
  await page.selectOption('#dp-band','0');
  assert.doesNotMatch(await page.innerText('#dp-matches'),/units placed/);
  await page.click('#dp-clear');
  assert.equal(await page.locator('#dp-depots fieldset').count(),0);
  await page.click('#dp-levels button[value="ofs"]');
  await page.click('#tab-plan');
  await page.click('#tab-priorities');
  assert.ok(await page.isHidden('#dp-stations'));
  assert.ok(await page.isHidden('#dp-results'));
  assert.equal(await page.evaluate(()=>CWR.exportPriorities().analysis.status),'unavailable');
  assert.ok(traffic.every(t=>!/27\.771854|82\.649177/.test(t)));
  assert.deepEqual(errors,[]);
  console.log({width,overflow,counts:city.counts.map(c=>c.screened),outcomes:city.questions.outcomes});
  await context.close();
}
try{
  for(const width of [1440,390,320])await run(width);
  await run(1280,true);
  const p=await browser.newPage();
  let hasForecast=true;
  const noticeId='urn:oid:2.49.0.1.840.0.'+'abc123'.repeat(10)+'.001.1';
  await p.route(/^https?:/,route=>{
    if(route.request().url().startsWith('https://api.weather.gov/alerts/active?')){
      const properties={id:noticeId,status:'Actual',messageType:'Alert',severity:'Severe',event:'Flood Watch',
        sent:new Date(Date.now()-60000).toISOString(),expires:new Date(Date.now()+3600000).toISOString()};
      return route.fulfill({json:{features:[{properties}]},headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(hasForecast&&route.request().url().includes('product=ofs_water_level')){
      const t=new Date(Date.now()+2*3600000).toISOString().slice(0,16).replace('T',' ');
      return route.fulfill({json:{data:[{t,v:'5.430'}]},headers:{'Access-Control-Allow-Origin':'*'}});
    }
    return route.abort();
  });
  await p.goto(file.href+'#priorities');
  await p.waitForFunction(()=>CWR.FEEDS.ofs.state==='live'&&CWR.exportPriorities().analysis.status==='ok');
  await compare(p,'city',5430);
  assert.ok(await p.isVisible('#dp-stations'));
  await p.click('#tab-monitor');
  await p.waitForSelector('#nws .al');
  assert.ok((await p.innerText('#nws')).includes(noticeId));
  for(const width of [1440,1024,768,390,320]){
    await p.setViewportSize({width,height:884});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      [...document.querySelectorAll('#nws .al .m')].every(el=>el.scrollWidth<=el.clientWidth)),
      'long NWS identifiers must fit the notice and page at '+width+'px');
  }
  console.log('PASS Monitor wraps the entire NWS notice identifier at five widths');
  await p.click('#tab-priorities');
  hasForecast=false;
  await p.click('#refresh');
  await p.waitForFunction(()=>CWR.FEEDS.ofs.retained&&document.querySelector('#dp-results').hidden);
  assert.equal(await p.evaluate(()=>CWR.exportPriorities().analysis.status),'unavailable');
  await p.click(six);
  await compare(p,'city',6000);
  await p.close();
  console.log('PASS scenario, identity, keyboard, map, filter, plan, constraints, privacy, download, unavailable forecast and corrupted archive');
}finally{await browser.close();}
