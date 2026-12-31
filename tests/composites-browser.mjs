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
    const initial = await panel.locator('#score').textContent();
    if (slug === 'global-ntds') {
      assert.equal(initial, '25.0');
      const filter = page.locator('.pdSearch');
      await filter.fill('Leishmaniasis');
      await panel.locator('#scope').filter({hasText: /Leishmaniasis/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), '66.7');
      await filter.fill('no matching label');
      await panel.locator('#hint').filter({hasText: /Clear the filter/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), '–');
      await filter.clear();
      await panel.locator('#scope').filter({hasText: /Eight disease estimates/}).waitFor();
      assert.equal(await panel.locator('#score').textContent(), initial);
    }
    if (slug === 'coastal-water-resilience') {
      await page.locator('#plan-water-source').selectOption('selected', {force: true});
      await panel.locator('#scope').filter({hasText: /Scenario · .*ft MLLW/}).waitFor();
    }
    const details = panel.locator('.inside');
    assert(!await details.isVisible());
    await summary.press('Enter');
    await details.waitFor({state: 'visible'});
    if (!missing || slug === 'coastal-water-resilience') {
      await checkTotal(panel, false);
      const compare = panel.locator('#compare');
      if (slug.startsWith('global-') && slug !== 'global-ntds') assert(await compare.isVisible());
      if (await compare.isVisible()) {
        await compare.check();
        await checkTotal(panel, true);
        await compare.uncheck();
        await checkTotal(panel, false);
      }
    }
    await summary.press('Enter');
    await details.waitFor({state: 'hidden'});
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
