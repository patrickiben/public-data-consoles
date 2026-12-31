// Run with node tests/composites-browser.mjs after installing the project test dependencies.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const {consoles} = JSON.parse(await readFile(new URL('../response-plans/manifest.json', import.meta.url)));
assert.equal(consoles.length, 36);
assert.equal(new Set(consoles.map(c => c.slug)).size, 36);
assert(consoles.some(c => c.slug === 'resilience-telemetry'));

const prompts = new Map([
  ['coastal-water-resilience', /choose a scenario level/i],
  ['community-resilience', /choose a place/i],
  ['food-desert-oases', /tract with all three/i],
  ['free-clinic-finder', /complete HRSA/i],
  ['prescription-savings', /distinct brand matches/i],
  ['public-bathroom-finder', /OpenStreetMap/i],
  ['quake-consequence', /complete PAGER/i],
  ['river-flood-network', /reporting gauge in the network/i],
  ['river-flood-propagation', /reporting gauge in the corridor/i],
  ['us-grid-strain', /balancing authority/i],
  ['us-local-hazards', /choose a location/i],
]);

// Keep the real Wasm instance. Re-read its total from the submitted rows so a
// stale dial, rounded label or weighting switch cannot pass on visibility alone.
async function checkTotal(panel, alternative) {
  const total = await panel.evaluate((host, alt) => {
    const count = host.shadowRoot.querySelectorAll('#rows li').length;
    return window.compositeKernel.score(count, Number(alt));
  }, alternative);
  assert(Number.isFinite(total) && total >= 0 && total <= 100);
  assert.equal(await panel.locator('#score').textContent(), total.toFixed(1));
  assert.equal(await panel.locator('#arc').getAttribute('stroke-dasharray'), total + ' 100');
  assert(await panel.locator('#rows li').count() >= 2);
  for (const row of await panel.locator('#rows li').all()) {
    assert.match(await row.locator('b').innerText(), /^\d+\.\d points · \d+\.\d% weight$/);
    assert.match(await row.locator('.omit').innerText(), /\d+\.\d$/);
  }
}

// A display can report the right number while implying the opposite meaning.
// Verify the actual painted value and matching text after changes in both themes.
const special = new Map([
  ['global-demographic-transition','context'], ['global-ntds','context'],
  ['human-trafficking','context'], ['medical-debt-assistant','progress'],
  ['free-clinic-finder','access'], ['prescription-savings','access'],
  ['public-bathroom-finder','access']
]);
async function verifyMeaning(panel,slug) {
  const scored = (await panel.locator('#score').textContent()) !== '–';
  const tone = scored ? special.get(slug) || 'burden' : 'missing';
  assert.equal(await panel.getAttribute('data-tone'), tone);
  const direction = panel.locator('#direction');
  assert.equal(await direction.isVisible(),scored);
  if (!scored) {
    assert.equal(await panel.locator('#arc').getAttribute('stroke-dasharray'),'0 100');
    assert.equal(await panel.locator('#rows .track').count(),0);
    const missing = await panel.evaluate(host=>{
      const root=host.shadowRoot;
      const style=q=>getComputedStyle(root.querySelector(q));
      return {night:host.hasAttribute('data-night'),ink:style('#score').color,
        label:style('#outof').color,ring:style('circle').stroke,stale:root.querySelector('section').hasAttribute('data-band')};
    });
    assert.equal(missing.ink,missing.night?'rgb(135, 204, 255)':'rgb(21, 93, 166)');
    assert.equal(missing.label,missing.ink);
    assert.equal(missing.ring,missing.night?'rgb(96, 159, 219)':'rgb(57, 122, 195)');
    assert(!missing.stale);
    assert.equal(await panel.locator('#outof').textContent(),'No score');
    assert.equal(await panel.locator('#driver').textContent(),'');
    assert.match(await panel.locator('.announce').textContent(),/No score/);
    return;
  }
  assert.match(await direction.innerText(),/^Higher score · .+/);
  const paints = await panel.evaluate(host => {
    const select = q => host.shadowRoot.querySelector(q);
    return [getComputedStyle(select('#arc')).stroke,getComputedStyle(select('#score')).color,
      getComputedStyle(select('#direction')).color,...Array.from(host.shadowRoot.querySelectorAll('.track i'),bar=>getComputedStyle(bar).backgroundColor)];
  });
  assert.equal(paints[0],paints[1]);
  assert.equal(paints[0],paints[2]);
  const night = await panel.evaluate(h=>h.hasAttribute('data-night'));
  const expected = night
    ? ['rgb(100, 222, 156)','rgb(255, 222, 83)','rgb(255, 163, 83)','rgb(255, 133, 144)']
    : ['rgb(0, 110, 65)','rgb(121, 96, 0)','rgb(166, 67, 0)','rgb(188, 22, 54)'];
  const values = [await panel.locator('#score').innerText(),
    ...await panel.locator('.track + b + small').allTextContents()];
  assert.equal(paints.length,values.length+2);
  for (const [i,reading] of values.entries()) {
    const v = parseFloat(reading);
    assert(v>=0 && v<=100);
    const k = v<25?0:v<50?1:v<75?2:3;
    const ink = tone==='context' ? (night?'rgb(201, 181, 255)':'rgb(96, 74, 159)') :
      tone==='progress' ? (night?'rgb(116, 218, 192)':'rgb(0, 108, 94)') :
      expected[tone==='access'?3-k:k];
    assert.equal(paints[i?i+2:0],ink,slug+' '+reading+' '+tone+' '+(night?'night':'day'));
  }
}

async function earthquakeCases(page,panel) {
  // Controlled source bins. Lower probability in the smallest band means
  // more potential loss. They are fixtures, never added to the app.
  for (const night of [false,true]) {
    await page.evaluate(night=>document.documentElement.dataset.pd=night?'dark':'light',night);
    await page.waitForFunction(night=>document.getElementById('console-composite').hasAttribute('data-night')===night,night);
    let previous;
    for (const [prob,expected] of [[0.964,'3.6'],[0.75,'25.0'],[0.5,'50.0'],[0.25,'75.0'],
      [0.501,'49.9'],[0.751,'24.9'],[0.251,'74.9'],[0.01,'99.0'],[null,'–'],[0,'100.0'],[1,'0.0']]) {
      await page.evaluate(p=>{
        const time=Date.now()-3600000;
        const event={id:'test-event',properties:{time,place:'Synthetic example'}};
        const bins=[{min:0,max:1,probability:p},{min:1,max:10,probability:1-p}];
        const pager={eventId:event.id,updatedAt:new Date(time).toISOString(),fatalityBins:bins,economicBins:bins};
        window.QuakeResponse={read:()=>({event,pager:p===null?null:pager})};
        document.getElementById('pager').replaceChildren(document.createTextNode('Test input'));
      },prob);
      await page.waitForFunction(x=>document.getElementById('console-composite').shadowRoot.getElementById('score').textContent===x,expected);
      await verifyMeaning(panel,'quake-consequence');
      const arc=await panel.locator('#arc').evaluate(x=>getComputedStyle(x).stroke);
      if (expected!=='–') {
        assert.match(await panel.locator('#direction').textContent(),/Higher chance of crossing loss thresholds/);
        assert.match(await panel.locator('#driver').textContent(),/At least one fatality/);
        if (previous) assert.notEqual(previous,arc);
      }
      previous=arc;
    }
  }
}

// Follow both routes on the real page, including unavailable starts.
// A matching title can hide an old plan or a collapsed ten-part register.
async function visitPlan(page,panel,slug) {
  const coastal=slug==='coastal-water-resilience', community=slug==='community-resilience';
  const plan=page.locator(coastal?'#c-check':community?'#rs-plan':'#console-response');
  const target=plan.locator(coastal?'h2':community?'#rs-plan-title':'[data-cr-section="actions"] > summary').first();
  const group=plan.locator(coastal?'#cwr-ten-register':community?'[data-keep="plan-dims"]':'[data-cr-section="diagnostics"]');
  const attribute=coastal?'data-cwr-metric':community?'data-rs-dimension':'data-cr-metric';
  const before=await panel.locator('#score').innerText();
  const routes=panel.getByRole('button',{name:'Open response plan',exact:true});
  await routes.focus();
  await routes.press('Enter');
  await target.waitFor({state:'visible',timeout:6000});
  // Resolve the current element and inspect focus in one browser turn.
  // A feed update can replace a previously returned element handle.
  assert(await page.evaluate(selector => {
    const liveTarget = document.querySelector(selector);
    return liveTarget?.isConnected && liveTarget === document.activeElement;
  }, coastal ? '#c-check h2' : community ? '#rs-plan-title' : '#console-response [data-cr-section="actions"] > summary'));
  const start=plan.locator('[data-public-start]');
  await start.waitFor({state:'visible',timeout:3000});
  assert.equal(await start.count(),1);
  assert.match(await start.innerText(),/^For the public/);
  const audience = track=>page.locator(coastal?'#cwr-'+track+'-track':community?'#rs-track-'+track:'#cr-track-'+track);
  await audience('operator').click();
  await start.waitFor({state:'detached',timeout:3000});
  await audience('public').click();
  await start.waitFor({state:'visible',timeout:3000});
  assert.equal(await start.count(),1);
  if (!coastal&&!community) {
    assert.equal(await page.evaluate(()=>ConsoleResponse.exportPlan().plan.slug),slug);
    assert(await plan.locator('[data-cr-section="actions"][open] [data-cr-priority]').first().isVisible());
  }
  if(coastal){
    assert.equal(await page.locator('#plan-data-scope').inputValue(),await panel.locator('#coast-scope').inputValue());
    assert.equal(await page.locator('#plan-water-source').inputValue(),'selected');
  }
  await panel.getByRole('button',{name:'View all 10 checks',exact:true}).click();
  await group.locator(':scope > summary').waitFor({state:'visible',timeout:6000});
  assert(await page.evaluate(selector => {
    const liveGroup = document.querySelector(selector);
    return liveGroup?.open && liveGroup.querySelector('summary') === document.activeElement;
  }, coastal ? '#cwr-ten-register' : community ? '[data-keep="plan-dims"]' : '[data-cr-section="diagnostics"]'));
  for(let i=1;i<=10;i++){
    const check=group.locator('['+attribute+'="'+i+'"]');
    assert.equal(await check.count(),1);
    assert(await check.isVisible(),slug+' check '+i);
  }
  assert.equal(await panel.locator('#planStatus').innerText(),'');
  assert.equal(await panel.locator('#score').innerText(),before);
}

async function check(browser, slug, disabled = false) {
  const page = await browser.newPage({offline: true, serviceWorkers: 'block'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route(/^https?:/, route => route.abort());
    await page.addInitScript(disable => {
      if (disable) { window.WebAssembly = undefined; return; }
      const instantiate = WebAssembly.instantiate.bind(WebAssembly);
      WebAssembly.instantiate = async (...args) => {
        const result = await instantiate(...args);
        const api = result.instance?.exports;
        if (api?.score && api.buffer) window.compositeKernel = api;
        return result;
      };
    }, disabled);
    await page.goto(new URL('../consoles/' + slug + '/index.html', import.meta.url).href);
    const panel = page.locator('#console-composite');
    const summary = panel.locator('summary');
    await summary.waitFor({state: 'visible'});
    assert.equal(await panel.count(), 1);
    const missing = disabled ? /needs WebAssembly/i : prompts.get(slug);
    // Nothing above should focus, resize, open or otherwise refresh the app.
    if (missing) {
      await panel.locator('#hint').filter({hasText: missing}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), '–');
      assert.equal(await panel.locator('#outof').textContent(), 'No score');
    } else {
      await panel.locator('#score').filter({hasText: /^\d+\.\d$/}).waitFor();
      assert.equal(await panel.locator('#outof').textContent(), 'of 100');
    }
    if (!disabled) assert(await page.evaluate(() => !!window.compositeKernel), 'Missing score engine');
    if (slug === 'human-trafficking') {
      assert.equal(await page.locator('#help + #console-composite').count(), 1);
    } else if (await page.locator('.pdFrame').count()) {
      assert.equal(await page.locator('.pdFrame > .pdStatus + #console-composite').count(), 1);
    }
    if (slug === 'resilience-telemetry') {
      assert.equal(await panel.locator('#name').textContent(), 'Market stress');
      assert.match(await panel.locator('#scope').textContent(), /^Historical · \d{4}-\d{2}-\d{2} · \d+ non-crypto markets$/);
      assert.deepEqual(await panel.locator('#rows li strong').allTextContents(),
        ['Widespread strain', 'Shared movement', 'Unusual returns']);
    }
    await verifyMeaning(panel,slug);
    const initial = await panel.locator('#score').textContent();
    if (slug === 'global-ntds') {
      assert.equal(initial, '25.0');
      const filter = page.locator('.pdSearch');
      await filter.fill('Leishmaniasis');
      await panel.locator('#scope').filter({hasText: /Leishmaniasis/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), '66.7');
      const oldLabel = await page.evaluate(()=>{
        const cell=BURDEN.find(r=>r[0]==='Leishmaniasis'), original=cell[2];
        cell[2]+=' (2022)';
        document.querySelector('.pdSearch').dispatchEvent(new Event('change',{bubbles:true}));
        return original;
      });
      await panel.locator('#score').filter({hasText:/^100\.0$/}).waitFor();
      await page.evaluate(value=>{BURDEN.find(r=>r[0]==='Leishmaniasis')[2]=value},oldLabel);
      await filter.fill('no matching label');
      await panel.locator('#hint').filter({hasText: /Clear the filter/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), '–');
      await filter.clear();
      await panel.locator('#scope').filter({hasText: /Eight disease estimates/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), initial);
    }
    if (slug === 'coastal-water-resilience') {
      await panel.locator('#coast-level').selectOption('3');
      await panel.locator('#score').filter({hasText:/^1\.6$/}).waitFor();
      await verifyMeaning(panel,slug);
      await panel.locator('#coast-level').selectOption('8');
      await panel.locator('#score').filter({hasText:/^42\.2$/}).waitFor();
      await panel.locator('#coast-scope').selectOption('all');
      await panel.locator('#score').filter({hasText:/^48\.4$/}).waitFor();
      assert.equal(await page.locator('#plan-water-source').inputValue(),'selected');
      await verifyMeaning(panel,slug);
      await panel.locator('#scope').filter({hasText: /Scenario · .*ft MLLW/}).waitFor();
    }
    const details = panel.locator('.inside');
    assert(!await details.isVisible());
    await summary.press('Enter');
    await details.waitFor({state: 'visible'});
    assert(await panel.locator('#plain').isVisible());
    assert((await panel.locator('#plain').innerText()).length>50);
    assert((await panel.locator('#step').innerText()).length>15);
    assert(await panel.locator('#openPlan').isVisible());
    assert(!await panel.locator('#technical').isVisible());
    await panel.getByRole('button',{name:'Show calculation details'}).press('Enter');
    assert(await panel.locator('#technical').isVisible());
    if (!missing || slug === 'coastal-water-resilience') {
      await checkTotal(panel, false);
      const compare = panel.locator('#compare');
      if (slug.startsWith('global-')) {
        const fixed = ['global-ntds','global-road-safety','global-immunization','global-wash'];
        assert.equal(await compare.isVisible(),!fixed.includes(slug));
      }
      if (await compare.isVisible()) {
        await compare.check();
        await checkTotal(panel, true);
        await compare.uncheck();
        await checkTotal(panel, false);
      }
    }
    await summary.press('Enter');
    await details.waitFor({state: 'hidden'});
    if (slug==='quake-consequence') await earthquakeCases(page,panel);
    if (slug==='global-outbreak-tracker') {
      // A second source arrives after the paired series. This must leave
      // the current selection intact and still allow a deliberate switch.
      await page.evaluate(()=>{
        SNAP.who={asof:SNAP.mpox.asof,countries:SNAP.mpox.countries};
        document.getElementById('mpLead').append(document.createTextNode(' '));
      });
      const who = page.locator('.pdSwitch button').nth(2);
      await who.waitFor({state:'visible'});
      assert.equal(await who.getAttribute('aria-pressed'),'false');
      assert.equal(await panel.locator('#score').textContent(),initial);
      await who.click();
      await panel.locator('#hint').filter({hasText:/cases only/}).waitFor();
      await verifyMeaning(panel,slug);
      await page.locator('.pdSwitch button').first().click();
      await panel.locator('#score').filter({hasText:/^\d+\.\d$/}).waitFor();
    }
    if (!disabled && await panel.locator('#score-period').count()) {
      await panel.locator('#score-period').selectOption('chart');
      await panel.locator('#scope').filter({hasText:/chart (year|period)/}).waitFor();
      await verifyMeaning(panel,slug);
      await panel.locator('#score-period').selectOption('latest');
      await panel.locator('#scope').filter({hasText:/latest match/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(),initial);
      if(slug==='global-immunization'||slug==='global-wash'){
        const selected=await panel.locator('#score-country').inputValue();
        const keys=slug==='global-immunization'?['dtp','mcv']:['s_smdw','s_smss'];
        await page.evaluate(({keys})=>{
          for(const iso of COUNTRIES)for(const key of keys)SNAP.cty[iso][key]=SNAP.years.map(()=>99);
          document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));
        },{keys,selected});
        await panel.locator('#score').filter({hasText:/^1\.0$/}).waitFor();
        await verifyMeaning(panel,slug);
        await page.evaluate(({keys,selected})=>{
          const row=SNAP.cty[selected];
          row[keys[0]]=SNAP.years.map(()=>null);
          delete row.latest[keys[0].replace(/^s_/,'')];
          document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));
        },{keys,selected});
        await panel.locator('#score').filter({hasText:'–'}).waitFor();
        await verifyMeaning(panel,slug);
        await page.evaluate(({keys,selected})=>{
          for(const key of keys)SNAP.cty[selected][key]=SNAP.years.map(()=>100);
          document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));
        },{keys,selected});
        await panel.locator('#score').filter({hasText:/^0\.0$/}).waitFor();
        await verifyMeaning(panel,slug);
      }
      if (slug === 'global-nutrition') {
        // Controlled local records avoid assuming future World Bank coverage.
        const country = panel.locator('#score-country');
        const original = await country.inputValue();
        const other = await country.evaluate(s => [...s.options].find(o => !o.selected).value);
        const saved = await page.evaluate(iso => structuredClone(SNAP.cty[iso]),other);
        await page.evaluate(iso => {
          const record = SNAP.cty[iso];
          record.und = SNAP.years.map((_,i) => i === 0 ? 10 : null);
          record.uw = SNAP.years.map(() => null);
          delete record.latest?.und;
          delete record.latest?.uw;
        },other);
        await country.selectOption(other);
        const gap = async pattern => {
          await panel.locator('#hint').filter({hasText:pattern}).waitFor();
          assert.match(await panel.locator('.announce').textContent(),pattern);
          assert.equal(await panel.locator('#score').textContent(),'–');
          await verifyMeaning(panel,slug);
        };
        await gap(/Missing in every available year · Underweight children/);
        const years = await page.evaluate(iso => {
          SNAP.cty[iso].uw[1] = 12;
          document.getElementById('cysel').dispatchEvent(new Event('change',{bubbles:true}));
          return SNAP.years.slice(0,2);
        },other);
        await gap(/No common reporting year/);
        const hint = await panel.locator('#hint').innerText();
        assert(hint.includes('Undernourishment (' + years[0] + ')'));
        assert(hint.includes('Underweight children (' + years[1] + ')'));
        await page.evaluate(({iso,record}) => { SNAP.cty[iso] = record; },{iso:other,record:saved});
        await country.selectOption(original);
        await panel.locator('#scope').filter({hasText:/latest match/}).waitFor();
        assert.equal(await panel.locator('#score').textContent(),initial);
      }
    }
    if (slug==='global-cancer') {
      await panel.locator('#score-select').selectOption('Breast');
      await panel.locator('#basis').filter({hasText:/Plan for Breast/}).waitFor();
    }
    if (slug==='global-ntds') {
      await page.locator('.pdSearch').fill('Leishmaniasis');
      await panel.locator('#basis').filter({hasText:/Plan for Leishmaniasis/}).waitFor();
    }
    await visitPlan(page,panel,slug);
    if(slug==='global-cancer'||slug==='global-ntds'){
      const focus=await page.evaluate(()=>ConsoleResponse.exportPlan().plan.context);
      assert(focus.startsWith(slug==='global-cancer'?'Breast':'Leishmaniasis'));
    }
    assert.deepEqual(errors, []);
    console.log(disabled ? 'Wasm disabled' : 'Initial', slug, initial);
    if (slug === 'coastal-water-resilience') console.log('Scenario', slug, await panel.locator('#score').textContent());
  } catch (error) {
    const state = await page.locator('#console-composite summary').allTextContents();
    throw new Error(slug + ' · ' + state.join(' ') + ' · ' + error.message, {cause: error});
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || undefined});
try {
  for (const {slug} of consoles) await check(browser, slug);
  await check(browser, 'global-air-pollution', true);
} finally {
  await browser.close();
}
