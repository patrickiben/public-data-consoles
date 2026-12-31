// node tests/resident-guide.mjs reads local files. RESIDENT_LIVE=1 verifies the
// same interactions against the signed-out Pages copy. No data feeds are needed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const { consoles } = JSON.parse(await readFile(new URL('response-plans/manifest.json', root)));
const live = process.env.RESIDENT_LIVE === '1';
const site = live ? new URL('https://patrickiben.github.io/public-data-consoles/') : root;
const guide = new URL('resident-guide/index.html', site);
const book = new URL('resident-guide.pdf', guide);
const readerFiles = ['reader.css', 'reader.js'].map(name => new URL(name, guide));
const topics = await readFile(new URL('scripts/guide/topics.tsv', root), 'utf8');
const starts = new Map(topics.trimEnd().split(/\r?\n/).map(line => {
  const [, slug, , start] = line.split('\t');
  assert.match(start, /^[1-9][0-9]*$/);
  return [slug, '#page=' + start];
}));
const slugs = consoles.map(entry => entry.slug);
assert.equal(slugs.length, 36);
assert.equal(new Set(slugs).size, 36);
assert.deepEqual(new Set(starts.keys()), new Set(slugs));
const consoleURL = slug => new URL('consoles/' + slug + '/index.html', site);
const pdfURL = slug => new URL(slug + '.pdf', guide);
const allowed = new Set([guide.href, book.href, ...readerFiles.map(url => url.href)]);
for (const slug of slugs) {
  assert.match(slug, /^[a-z0-9-]+$/);
  allowed.add(consoleURL(slug).href);
  allowed.add(pdfURL(slug).href);
}
const indexBytes = await readFile(new URL('resident-guide/index.html', root));
const chapters = new Set();

async function checkLink(link, expected) {
  await link.waitFor({ state: 'visible' });
  assert.equal(await link.evaluate(a => a.href), expected.href);
  assert(await link.evaluate(a => a.tabIndex >= 0), 'Unreachable by keyboard ' + expected);
  assert.equal(await link.and(link.page().getByRole('link', { name: /\S/ })).count(), 1,
    'Missing accessible link name ' + expected);
}

async function download(link, expected, source) {
  await checkLink(link, expected);
  assert.notEqual(await link.getAttribute('download'), null);
  const [file] = await Promise.all([link.page().waitForEvent('download'), link.click()]);
  assert.equal(file.url(), expected.href);
  assert.match(file.suggestedFilename(), /\.pdf$/i);
  assert.equal(await file.failure(), null);
  const bytes = await readFile(await file.path());
  assert.equal(bytes.toString('ascii', 0, 5), '%PDF-');
  assert(bytes.equals(source), 'Downloaded bytes differ for ' + expected);
  await file.delete();
}

// Measure the landing position before Playwright scrolls any link into view.
function landing(section) {
  const heading = section.querySelector('h1,h2,h3');
  if (!heading || !section.matches(':target')) return 'Missing target or heading';
  const rect = heading.getBoundingClientRect();
  if (rect.height <= 0 || rect.top < -1 || rect.bottom > innerHeight)
    return 'Heading outside viewport at ' + rect.top;
  if (!heading.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)))
    return 'Heading covered at the destination';
  if (document.documentElement.scrollWidth > innerWidth + 1) return 'Page wider than viewport';
  for (const el of [section, ...section.querySelectorAll('article,h2,h3,p,li,a')]) {
    const box = el.getBoundingClientRect();
    if (box.width && (box.left < -1 || box.right > innerWidth + 1 ||
        (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1))) return 'Overflow in ' + el.tagName;
  }
  return '';
}

async function verify(page, slug) {
  const entry = consoleURL(slug);
  const target = new URL('#' + slug, guide);
  const pdf = pdfURL(slug);
  const bytes = await readFile(new URL('resident-guide/' + slug + '.pdf', root));
  const panel = page.locator('#console-composite');
  const read = panel.locator('a#guideSection');
  const save = panel.locator('a#guideDownload');
  const response = await page.goto(entry.href, { waitUntil: 'load' });
  assert.equal(response.status(), 200);
  assert.equal(response.url(), entry.href);
  await checkLink(read, target);
  assert(await panel.evaluate(host => ['guideSection','guideDownload'].every(id => {
    const a = host.shadowRoot?.getElementById(id);
    const r = a?.getBoundingClientRect();
    return r && r.width && r.height && r.left >= -1 && r.right <= innerWidth + 1;
  })), 'Composite guide controls offscreen or outside the shadow root');
  await download(save, pdf, bytes);
  const [guideResponse] = await Promise.all([
    page.waitForResponse(r => r.request().isNavigationRequest() && r.url().split('#')[0] === guide.href),
    read.press('Enter')
  ]);
  await page.waitForURL(target.href, { waitUntil: 'load' });
  assert.equal(guideResponse.status(), 200);
  assert((await guideResponse.body()).equals(indexBytes), 'Guide HTML differs from checkout');
  const section = page.locator('section#' + slug);
  await section.waitFor({ state: 'visible' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.equal(await section.evaluate(landing), '');
  assert.equal(await section.locator('article').count(), 10);
  assert.equal(await section.locator('article:visible').count(), 10);
  const chapter = section.locator('a[href*="resident-guide.pdf#page="]');
  const chapterURL = new URL(starts.get(slug), book);
  await checkLink(chapter, chapterURL);
  assert(!chapters.has(chapterURL.hash), 'Two sections link to ' + chapterURL.hash);
  chapters.add(chapterURL.hash);
  await page.locator('#toggle').press('Enter');
  await page.locator('#size').selectOption('200');
  await page.locator('#space').selectOption('wide');
  await page.locator('#colors').selectOption('contrast');
  await page.locator('#single').press('Space');
  await page.locator('#done').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'toggle');
  assert.equal(await section.locator('article:visible').count(), 1);
  await section.locator('.next').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'q-' + slug + '-2');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await section.locator('.previous').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'q-' + slug + '-1');
  await page.locator('#toggle').press('Enter');
  await page.locator('#reset').press('Enter');
  await page.locator('#done').press('Escape');
  assert.equal(await section.locator('article:visible').count(), 10);
  assert.equal(await page.locator('#size').inputValue(), '100');
  await download(section.locator('a[download][href$="' + slug + '.pdf"]'), pdf, bytes);
  const back = section.locator('a[href$="consoles/' + slug + '/index.html"]');
  await checkLink(back, entry);
  await back.click();
  await page.waitForURL(url => url.href.split('#')[0] === entry.href, { waitUntil: 'load' });
  await checkLink(read, target);
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const failures = [];
try {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block',
    reducedMotion: 'reduce', viewport: { width: 320, height: 820 } });
  context.setDefaultTimeout(live ? 30000 : 8000);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(/^https?:/, async route => {
    const request = route.request();
    if (!live || request.method() !== 'GET' || !allowed.has(request.url())) return route.abort();
    // A redirect must never take the test outside the fixed Pages allowlist.
    const response = await route.fetch({ maxRedirects: 0 });
    try {
      if (response.status() !== 200) return await route.abort();
      await route.fulfill({ response });
    } finally { await response.dispose(); }
  });
  const home = await context.newPage();
  const responses = await Promise.all([
    ...readerFiles.map(url => home.waitForResponse(url.href)), home.goto(guide.href)
  ]);
  for (const response of responses) {
    const filename = response.url().split('/').pop();
    assert.equal(response.status(), 200);
    assert((await response.body()).equals(await readFile(new URL('resident-guide/' + filename, root))),
      'Different guide asset ' + filename);
  }
  await download(home.locator('#topics a[download][href$="resident-guide.pdf"]'), book,
    await readFile(new URL('resident-guide/resident-guide.pdf', root)));
  await home.close();
  for (const slug of slugs) {
    const page = await context.newPage();
    try {
      await verify(page, slug);
      console.log('PASS', slug, 'guide, both downloads, mobile landing and return');
    } catch (error) {
      failures.push(slug);
      console.error(slug, error);
    } finally { await page.close(); }
  }
  await context.close();
} finally { await browser.close(); }
assert.deepEqual(failures, []);
assert.equal(chapters.size, 36);
console.log('PASS 36 guide round trips, 360 visible questions and 73 matching PDF downloads');
