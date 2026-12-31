// Exercise the actual standalone files. Network feeds stay offline so a cache
// or changing third-party response cannot mask an unavailable reading.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const src = new URL('response-plans/residents/', root);
const { consoles } = JSON.parse(await readFile(new URL('response-plans/manifest.json', root)));
const slugs = consoles.map(c => c.slug);
assert.equal(new Set(slugs).size, 36);
assert.equal(slugs.length, 36);
assert.deepEqual((await readdir(src)).filter(n => n.endsWith('.tsv')).sort(), slugs.map(s => s + '.tsv').sort());
const script = await readFile(new URL('reader.js', src), 'utf8');
const css = await readFile(new URL('reader.css', src), 'utf8');
const notices = new Map((await readFile(new URL('priority.txt', src),'utf8')).trimEnd().split('\n').map(line=>line.split('\t')));
assert.equal(notices.size,10);
for(const slug of notices.keys()) assert(slugs.includes(slug));
const digest = data => createHash('sha256').update(data).digest('hex');
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const live = process.env.RESIDENT_LIVE === '1';
const sites = new Set();
let count = 0;

function sourceRows(tsv) {
  const rows = tsv.trimEnd().split('\n').map(line => line.split('\t'));
  assert.equal(rows.length, 10);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.length, 7);
    assert.equal(row[0], String(i + 1));
    assert.match(row[1], /\?$/);
    for (const field of row.slice(2,5)) assert.match(field, /\.$/);
    const link = new URL(row[6]);
    assert.equal(link.protocol, 'https:');
    assert(!link.username && !link.password && !/utm_/i.test(row[6]));
    assert.notEqual(row[3],row[4]);
    assert.doesNotMatch(row.slice(1,5).join(' '), /this would (measure|trace|count)|evidence revision|review notes reset/i);
    for (const [j, field] of row.slice(1).entries()) {
      assert.equal(field, field.trim());
      assert.doesNotMatch(field, /[<>;\r]/);
      assert(field.split(/\s+/).length <= [15,32,24,24,10,1][j]);
    }
  }
  for (const field of [1,3,4]) assert.equal(new Set(rows.map(row => row[field])).size, 10);
  return rows.map(row => row.slice(1));
}

// Measure the painted content, including the nested action and its background.
function layout(mode) {
  function luminance(color) {
    const channels = color.match(/[\d.]+/g).slice(0,3).map(value => {
      const x = Number(value)/255;
      return x <= 0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4;
    });
    return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
  }
  const issues = [];
  const cards = document.querySelectorAll('[data-resident-check]');
  if (cards.length !== 10) issues.push('missing checks');
  for (const card of cards) {
    const n = card.dataset.residentCheck;
    const bounds = card.getBoundingClientRect();
    if (!bounds.height || bounds.left < -1 || bounds.right > innerWidth+1) issues.push([n, 'offscreen', bounds.left, bounds.right]);
    let bottom = -Infinity;
    for (const node of card.children) {
      const rect = node.getBoundingClientRect();
      if (rect.top < bottom-1) issues.push([n, 'overlap', node.tagName]);
      bottom = rect.bottom;
    }
    for (const el of card.querySelectorAll(':scope > h3,:scope > h4,.resident-state,.resident-meaning,.resident-action li,.resident-resource,summary,button')) {
      const cs = getComputedStyle(el), box = el.getBoundingClientRect();
      if (!box.width || !box.height || el.scrollWidth > el.clientWidth + 2 && cs.display !== 'inline')
        issues.push([n, 'clipped', el.tagName, el.scrollWidth, el.clientWidth]);
      if (el.matches('button,summary,a') && (box.width < 44 || box.height < 44)) issues.push([n, 'small target', el.tagName]);
      if (el.matches('.resident-meaning,.resident-action li,.resident-resource') && parseFloat(cs.fontSize) < 16) issues.push([n, 'small type']);
      let bg = el;
      while (bg && getComputedStyle(bg).backgroundColor === 'rgba(0, 0, 0, 0)') bg = bg.parentElement;
      const ink = luminance(cs.color), paper = bg ? luminance(getComputedStyle(bg).backgroundColor) : 1;
      if ((Math.max(ink,paper)+0.05)/(Math.min(ink,paper)+0.05) < 4.5 || (mode === 'dark') !== (ink > paper))
        issues.push([n, 'contrast', el.tagName, cs.color, bg && getComputedStyle(bg).backgroundColor]);
    }
  }
  return issues;
}

async function verify(slug) {
  const file = new URL('consoles/' + slug + '/index.html', root);
  const html = await readFile(file, 'utf8');
  const rows = sourceRows(await readFile(new URL(slug + '.tsv', src), 'utf8'));
  assert(!sites.has(JSON.stringify(rows)));
  sites.add(JSON.stringify(rows));
  const literal = '[' + rows.map(r => JSON.stringify(r)).join(',\n') + ']';
  const expected = script.replace('__SLUG__', slug).replace('__PRIORITY__', () => notices.get(slug) || '').replace('__ROWS__', () => literal);
  assert.equal(html.split('<!-- RESIDENT_CHECKS_START -->').length, 2);
  assert(html.includes('<!-- RESIDENT_CHECKS_START -->\n<style>\n' + css + '</style>\n<script>\n' + expected +
    '</script>\n<!-- RESIDENT_CHECKS_END -->'), 'Rebuild resident checks for ' + slug);
  const page = await browser.newPage({ colorScheme:'light', serviceWorkers:'block', reducedMotion:'reduce',
    viewport:{width:1280,height:900}, acceptDownloads:true });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const coastal = slug === 'coastal-water-resilience', community = slug === 'community-resilience';
  const track = name => page.locator(coastal ? '#cwr-'+name+'-track' : community ? '#rs-track-'+name : '#cr-track-'+name);
  const group = page.locator(coastal ? '#cwr-ten-register' : community ? '[data-keep="plan-dims"]' : '[data-cr-section="diagnostics"]');
  const cards = group.locator('[data-resident-check]');
  const records = group.locator(coastal ? '[data-cwr-metric]' : community ? '[data-rs-dimension]' : '[data-cr-metric]');
  const url = live ? 'https://patrickiben.github.io/public-data-consoles/consoles/' + slug + '/' : file.href;
  try {
    await page.route(/^https?:/, route => live && route.request().url() === url && route.request().isNavigationRequest()
      ? route.continue() : route.abort());
    const response = await page.goto(url, { waitUntil:'load',timeout:30000 });
    assert.equal(response.status(), 200);
    assert.equal(response.url(),url);
    assert.equal(page.url(),coastal ? url+'#inventory' : url);
    assert.equal(digest(await response.body()), digest(html), 'Different page bytes for ' + slug);
    await page.locator('#console-composite').getByRole('button', {name:'View all 10 checks'}).press('Enter');
    await cards.last().waitFor({state:'visible'});
    assert.equal(await track('public').getAttribute('aria-pressed'), 'true');
    assert.equal(await records.count(), 10);
    assert.equal(await page.evaluate(() => window.ResidentChecks.slug), slug);
    const shown = await cards.evaluateAll(els => els.map(el => {
      const owner = el.parentElement.dataset;
      const heading = el.querySelector('h3,h4');
      return {
        key:owner.crMetric || owner.cwrMetric || owner.rsDimension, id:el.dataset.residentCheck,
        fields:[(heading.querySelector('[data-metric-term] > span') || heading).textContent.trim(),
          el.querySelector('.resident-meaning').textContent, ...[...el.querySelectorAll('.resident-action li')].map(step => step.textContent),
          el.querySelector('a.resident-resource').textContent,el.querySelector('a.resident-resource').getAttribute('href')]
      };
    }));
    assert.equal(shown.length,10);
    for (let i=0; i<10; i++) {
      assert.equal(shown[i].id, String(i+1));
      assert.equal(shown[i].key, shown[i].id);
      assert.deepEqual(shown[i].fields, rows[i]);
    }
    for (const [width,mode] of [[1280,'light'],[320,'dark'],[390,'light'],[768,'dark']]) {
      await page.setViewportSize({ width,height:900 });
      await page.emulateMedia({colorScheme:mode});
      await page.waitForFunction(color => getComputedStyle(document.documentElement).colorScheme === color, mode);
      await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
      assert.deepEqual((await page.evaluate(layout,mode)).slice(0,5), [], slug+' '+width+' '+mode);
      assert.equal(await page.getByRole('button',{name:'Print 10 checks',exact:true}).count(),1);
      // Observe identity, geometry and attachment in the same render. The
      // initial health refresh can replace the plan between browser calls.
      const fits = await page.evaluate(() => {
        const button = document.getElementById('resident-print'), box = button?.getBoundingClientRect();
        return button?.isConnected && box.height>=44 && box.x>=0 && box.right<=innerWidth;
      });
      assert(fits,slug+' '+width+' handout control');
      if (width===320 && slug==='coastal-water-resilience') {
        const frozen = await page.addStyleTag({content:'.resident-check > .resident-meaning{color:#111!important;background:white!important}'});
        assert((await page.evaluate(layout,mode)).some(i => i[1]==='contrast'), 'reject a nested light palette in dark mode');
        await frozen.evaluate(s => s.remove());
        assert.deepEqual(await page.evaluate(layout,mode),[]);
      }
    }
    assert.deepEqual(await group.locator('.resident-first').allTextContents(), notices.has(slug) ? [notices.get(slug)] : []);
    const index = group.locator('.resident-index');
    await index.locator('summary').press('Enter');
    assert.deepEqual(await index.locator('button').allTextContents(),rows.map(r => r[0]));
    const jumps = await index.evaluate(menu => [...menu.querySelectorAll('button')].map((button,i) => {
      menu.open = true;
      button.click();
      return !menu.open && document.activeElement.dataset.residentCheck === String(i+1);
    }));
    assert.deepEqual(jumps,Array(10).fill(true));
    assert.equal(await page.locator('[data-cr-section="changes"]').count(),0);
    assert.doesNotMatch(await group.textContent(),/previous evidence revision|review notes reset|what changed since the previous update/i);
    for(const [i, row] of rows.entries()){
      const link=cards.nth(i).getByRole('link',{name:row[4],exact:true}).first();
      assert(await link.isVisible());
      assert.equal(await link.getAttribute('referrerpolicy'),'no-referrer');
      assert.equal(await link.getAttribute('href'),row[5]);
    }
    const first = cards.first().locator('summary');
    await first.press('Enter');
    assert(await first.evaluate(s => s.parentElement.open));
    await first.press('Space');
    assert(!await first.evaluate(s => s.parentElement.open));
    // Operate each disclosure independently and verify that the explanation exists.
    const opened = await cards.evaluateAll(els => els.map(el => {
      const detail = el.querySelector('details'), summary = detail.querySelector('summary');
      summary.click();
      const ok = detail.open && detail.innerText.length > summary.innerText.length+25 &&
        detail.scrollWidth <= detail.clientWidth+2 && summary.innerText.includes(el.dataset.residentCheck);
      summary.click();
      return ok && !detail.open;
    }));
    assert.deepEqual(opened, Array(10).fill(true));
    await page.evaluate(() => { window.print=()=>window.dispatchEvent(new Event('beforeprint')); });
    await page.locator('#resident-print').press('Enter');
    await page.emulateMedia({media:'print'});
    const handout = page.locator('#resident-handout');
    assert.equal(await handout.locator('h2:visible').count(),10);
    assert.equal(await cards.locator('.resident-action:visible').count(),0);
    const printed = await handout.locator(':scope > div > div').evaluateAll(boxes => boxes.map(el => [
      el.querySelector('h2').textContent.replace(/^\d+\. /,''),el.querySelector('p').textContent,
      ...[...el.querySelectorAll('li')].map(li=>li.textContent),el.querySelector('a').textContent,
      el.querySelector('p:last-child').textContent]));
    assert.deepEqual(printed,rows);
    assert.deepEqual(await handout.locator('.resident-priority').allTextContents(), notices.has(slug) ? [notices.get(slug)] : []);
    assert.deepEqual(await handout.locator('a').evaluateAll(links=>links.map(link=>link.getAttribute('href'))),rows.map(r=>r[5]));
    assert.equal(await handout.locator('input,button,[data-resident-check]').count(),0);
    assert.equal(await handout.locator('h1').first().textContent(),await page.evaluate(() => document.title.split(/\s+[\u2014|]\s+|: /)[0]));
    await page.emulateMedia({media:'screen'});
    await page.waitForFunction(() => !matchMedia('print').matches);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.equal(await handout.count(),0);
    assert(await group.evaluate(d => d.open));
    await group.locator(':scope > summary').press('Enter');
    assert(!await group.evaluate(d => d.open));
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({media:'print'});
    await cards.last().locator('.resident-action').waitFor({state:'visible'});
    assert.equal(await cards.locator('.resident-action:visible').count(), 10);
    await page.emulateMedia({media:'screen'});
    await page.waitForFunction(() => !matchMedia('print').matches);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.waitForFunction(sel => !document.querySelector(sel).open,
      coastal ? '#cwr-ten-register' : community ? '[data-keep="plan-dims"]' : '[data-cr-section="diagnostics"]');
    if (community) {
      assert.equal(await page.evaluate(() => CRPage.exportPlan()), null);
      assert(await page.locator('#rs-export-plan').isDisabled());
    } else {
      const save = page.waitForEvent('download');
      await page.locator(coastal?'#cwr-export-plan':'#cr-export').click();
      const data = JSON.parse(await readFile(await (await save).path(),'utf8'));
      const record = coastal ? data.plan : data;
      assert.equal(record.track, 'public');
      const metrics = coastal ? record.metrics : record.plan.diagnostics.filter(d => d.metricId);
      assert.equal(record.publicChecks.length, 10);
      // Initial market reads can finish while a user reviews a plan.
      // Bind the comparison to the evidence reconciled at export.
      const readings = await cards.locator('.resident-state').allTextContents();
      for (const [i, item] of record.publicChecks.entries()) {
        assert.equal(item.metricId, metrics[i].metricId);
        assert.equal(item.status, metrics[i].status);
        assert.deepEqual([item.question,item.meaning,item.action,item.followUp,item.resourceName,item.resourceUrl], rows[i]);
        assert.equal('changesSincePreviousUpdate' in record,false);
        assert(readings[i].includes(item.reading), JSON.stringify([slug,i+1,readings[i],item.reading]));
        if (item.status === 'unknown') assert.match(item.reading, /More information needed/);
        if (metrics[i].practice || record.plan?.scenario) assert.match(item.reading, /Practice only/);
      }
    }
    await track('operator').click();
    await page.waitForFunction(el => el.getAttribute('aria-pressed') === 'true', await track('operator').elementHandle());
    assert.equal(await track('operator').getAttribute('aria-pressed'),'true');
    assert.equal(await cards.count(),0);
    assert.equal(await page.locator('#resident-print').count(),0);
    assert.equal(await records.count(),10);
    if (!community) {
      assert.equal(await page.evaluate(() => (window.CWR?.exportPlan() ?? ConsoleResponse.exportPlan()).publicChecks), undefined);
      if (!coastal) assert.equal(await group.locator('[data-cr-assess]').count(),10);
    }
    await track('public').click();
    await cards.last().waitFor({state:'attached'});
    assert.equal(await cards.count(),10);
    assert.deepEqual(errors,[]);
    count += 10;
    console.log('PASS',slug,'10 checks, both audiences, print, export and four layouts',digest(html));
  } finally { await page.close(); }
}

const failures = [];
try {
  for (const slug of slugs) {
    try { await verify(slug); }
    catch (e) { console.error(slug,e); failures.push(slug); }
  }
} finally { await browser.close(); }
assert.deepEqual(failures,[]);
assert.equal(count,360);
console.log('PASS 360 resident questions and actions on 36 consoles');
