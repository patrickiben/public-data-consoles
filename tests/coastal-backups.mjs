// Exercise the embedded inventories with the network disabled, then check recovery.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=new URL('../consoles/coastal-water-resilience/',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
const origin='https://coastal-test.invalid/';
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
try {
 for(const [width,colorScheme] of [[390,'dark'],[1280,'light']]){
  const page=await browser.newPage({viewport:{width,height:880},colorScheme,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const now=Date.now();
  await page.clock.install({time:new Date(now)});
  let duke=4,stamp=now-60000,odin=false,primary=false,partial=false;
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url()),json=data=>route.fulfill({json:data});
   if(url.origin+'/'===origin&&url.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(url.hostname==='services3.arcgis.com'&&url.pathname.includes('Duke_Energy_Distribution')){
    return json({features:[{attributes:{COUNTY_NAME:'PINELLAS',STATE_NAME:'FLORIDA',CUSTOMER_OUT:duke,CUSTOMER_WITH_POWER:100-duke,CUSTOMER_SERVED:100,PERCENT_OUT:duke,last_edited_date:stamp}}]});
   }
   if(url.hostname==='ornl.opendatasoft.com')return json(url.pathname.endsWith('/records')?
    {total_count:1,results:[{county:'Pinellas',state:'Florida',metersaffected:3,name:'Fixture utility'}]}:
    {metas:{default:{data_processed:new Date(now-(odin?30000:9000000)).toISOString()}}});
   if(primary&&url.pathname.includes('WAFR')){
    if(url.searchParams.has('returnIdsOnly'))return json({objectIdFieldName:'OBJECTID',objectIds:[1,2]});
    return json({features:[1,partial?1:2].map(id=>({geometry:{x:-82.7,y:27.8},attributes:{OBJECTID:id,COUNTY_NAME:'Pinellas',FACILITY_NAME:'Test '+id}}))});
   }
   return route.fulfill({status:503,body:'Unavailable'});
  });
  await page.goto(origin+'#context',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.CWR);
  await page.evaluate(()=>CWR.setPage('context'));
  const status=()=>page.locator('#context-status').innerText();
  const result=()=>page.locator('#context-result').innerText();
  const load=async id=>{
   await page.locator('#context-source').selectOption(id);
   await page.waitForFunction(id=>CWR.contextState[id]?.status&&CWR.contextState[id].status!=='Loading',id);
  };
  const retry=()=>page.evaluate(()=>CWR.loadContext(document.getElementById('context-source').value));
  for(const [id,count,points,date] of [['layer-5',36,36,'November 2'],['subsidence',122,119,'December 19'],['layer-19',15058,15058,'August 25']]){
   await load(id);assert.match(await status(),new RegExp('Dated backup.*'+date));
   const snapshot=await page.evaluate(id=>{const s=CWR.contextState[id];return [s.archive,s.dataRetrievedAt,s.features.length]},id);
   assert.equal(snapshot[2],count);
   const file=JSON.parse(await readFile(new URL('data/dep/'+snapshot[0]+'.geojson',root),'utf8'));
   assert.deepEqual(await page.evaluate(id=>CWR.contextState[id].features,id),file.features);
   assert.equal(await page.locator('#context-map circle').count(),points);
   await retry();assert.equal(await page.evaluate(id=>CWR.contextState[id].dataRetrievedAt,id),snapshot[1]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
   if(id==='layer-5')assert.match(await result(),/MGD/);
   if(count>60){
    await page.locator('#ctx-next').focus();await page.keyboard.press('Enter');
    assert.match(await page.locator('#ctx-range').innerText(),/^61/);
    await page.locator('#ctx-prev').click();
    await page.locator('#ctx-query').fill('xyz_unmatched');
    assert.equal(await page.locator('#context-map circle').count(),0);
    const needle=String(file.features.at(-1).properties[id==='layer-19'?'STATION_ID':'REF_NUM']);
    await page.locator('#ctx-query').fill(needle);
    assert.ok(await page.locator('#ctx-list tbody tr').count()>=1);
   }
  }
  primary=true;partial=true;await load('layer-5');
  assert.match(await status(),/Dated backup/);
  partial=false;await retry();
  assert.match(await status(),/Downloaded public records/);assert.match(await result(),/Test 2/);
  primary=false;
  await page.evaluate(()=>document.querySelector('[id^="dep-WAFR"]').textContent='broken');
  await retry();assert.match(await status(),/could not be verified/);assert.match(await result(),/last successful retrieval/);
  await load('power');assert.match(await status(),/Duke Energy only/);
  assert.match(await page.locator('#context-map').innerText(),/4 customers without power/);
  assert.match(await result(),/excludes Tampa Electric/);
  await page.clock.fastForward(3601000);
  assert.match(await status(),/expired/i);assert.doesNotMatch(await page.locator('#context-map').innerText(),/customers without/);
  await retry();assert.match(await status(),/unknown/i);
  await page.clock.setSystemTime(new Date(now+60000));
  duke=0;await retry();assert.match(await status(),/unknown/i);
  stamp=now;await retry();assert.match(await page.locator('#context-map').innerText(),/0 customers without power/);
  odin=true;await retry();assert.match(await result(),/Fixture utility/);assert.doesNotMatch(await result(),/Duke Energy customers/);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('PASS: Coastal archives, all map points, records, source recovery, power scope and expiry');
}finally{await browser.close();}
