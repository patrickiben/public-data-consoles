// node tests/resident-guide.mjs reads local files. RESIDENT_LIVE=1 verifies the
// same interactions against the signed-out Pages copy. No data feeds are needed.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const { consoles } = JSON.parse(await readFile(new URL('response-plans/manifest.json', root)));
const live = process.env.RESIDENT_LIVE === '1';
// Use the same origin for each page and download. Full Chrome treats local
// file URLs differently from HTTP, including opening some PDFs in its viewer.
const prefix = '/public-data-consoles/';
const files = new Map();
function localFile(name) {
  const pathname = prefix + name;
  if (!files.has(pathname)) files.set(pathname, new URL(name, root));
}
for (const asset of ['index.html','reader.js','reader.css','resident-guide.pdf'])
  localFile('resident-guide/' + asset);
for (const { slug } of consoles) {
  assert.match(slug, /^[a-z0-9-]+$/);
  localFile('consoles/' + slug + '/index.html');
  localFile('resident-guide/' + slug + '.pdf');
  localFile('resident-guide/audio/' + slug + '.mp3');
}
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mp3: 'audio/mpeg', pdf: 'application/pdf' };
const server = createServer(async (req, res) => {
  const file = files.get(req.url);
  if (!file || req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + server.address().port) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    const type = types[req.url.split('.').pop()];
    const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (match) {
      const start = Number(match[1]), end = match[2] ? Math.min(Number(match[2]),body.length-1) : body.length-1;
      if (start > end) return res.writeHead(416).end();
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges':'bytes', 'Content-Range': 'bytes '+start+'-'+end+'/'+body.length, 'Content-Length':end-start+1 });
      res.end(body.subarray(start,end+1));
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges':'bytes', 'Content-Length':body.length });
    res.end(body);
  } catch { res.writeHead(500).end(); }
});
if (!live) {
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  server.unref();
}
const site = live ? new URL('https://patrickiben.github.io/public-data-consoles/') :
  new URL('http://127.0.0.1:' + server.address().port + prefix);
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
  allowed.add(new URL('audio/' + slug + '.mp3', guide).href);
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
  const mp3 = expected.href.endsWith('.mp3');
  assert.match(file.suggestedFilename(), mp3 ? /\.mp3$/i : /\.pdf$/i);
  assert.equal(await file.failure(), null);
  const bytes = await readFile(await file.path());
  if (mp3) assert.equal(bytes.toString('ascii', 0, 3), 'ID3');
  else assert.equal(bytes.toString('ascii', 0, 5), '%PDF-');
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

async function verifyAudio(page, section, slug) {
  const player = section.locator('audio');
  const url = new URL('audio/' + slug + '.mp3', guide);
  const recording = await readFile(new URL('resident-guide/audio/' + slug + '.mp3', root));
  const times = (await readFile(new URL('scripts/guide/audio/' + slug + '.txt', root),'utf8')).trim().split(',').map(Number);
  assert.equal(times.length, 12);
  assert(times.every((v,i) => Number.isFinite(v) && (i ? v > times[i-1] : v === 0)));
  assert.equal(await player.evaluate(p => p.src), url.href);
  assert(await player.evaluate(p => p.controls && p.preload === 'none' && p.paused && !p.autoplay));
  assert(await player.getAttribute('aria-label'));
  assert.deepEqual(await section.locator('.from option').evaluateAll(opts => opts.map(o => Number(o.value))), times.slice(0,11));
  await download(section.locator('.listen a[download]'), url, recording);
  await section.getByRole('combobox', {name:'Speed', exact:true}).selectOption('0.75');
  const seek = section.getByRole('combobox', {name:'Start at question', exact:true});
  for (const step of [9, 1, 10, 2, 3, 4, 5, 6, 7, 8, 0]) {
    await seek.selectOption({ index: step });
    if (step) assert.equal(await section.locator('.from option').nth(step).getAttribute('aria-label'),
      await section.locator('article h2').nth(step - 1).textContent());
    await section.locator('.playFrom').press('Enter');
    await page.waitForFunction(({slug, time}) => {
      const p = document.getElementById(slug).querySelector('audio');
      return !p.paused && !p.seeking && p.readyState >= 2 && Math.abs(p.currentTime - time) < 1.5;
    }, { slug, time: times[step] });
    assert(Math.abs(await player.evaluate(p => p.duration) - times.at(-1)) < 0.2);
    assert.equal(await player.evaluate(p => p.playbackRate), 0.75);
    if (!step) {
      await player.press('Space');
      await page.waitForFunction(slug => document.getElementById(slug).querySelector('audio').paused, slug);
      await player.press('Space');
      await page.waitForFunction(slug => !document.getElementById(slug).querySelector('audio').paused, slug);
    }
  }
  await section.locator('.topicNav a').first().press('Enter');
  await page.waitForURL(guide.href + '#topics');
  await page.waitForFunction(() => [...document.querySelectorAll('audio')].every(p => p.paused));
  await page.goBack();
  await section.waitFor({ state:'visible' });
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
  await verifyAudio(page, section, slug);
  const back = section.locator('a[href$="consoles/' + slug + '/index.html"]');
  await checkLink(back, entry);
  await back.click();
  await page.waitForURL(url => url.href.split('#')[0] === entry.href, { waitUntil: 'load' });
  await checkLink(read, target);
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
try {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block',
    reducedMotion: 'reduce', viewport: { width: 320, height: 820 } });
  context.setDefaultTimeout(live ? 30000 : 8000);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(/^https?:/, async route => {
    const request = route.request();
    if (request.method() !== 'GET' || !allowed.has(request.url())) return route.abort();
    if (!live) return route.continue();
    // A redirect must never take the test outside the fixed Pages allowlist.
    const response = await route.fetch({ maxRedirects: 0 });
    try {
      if (response.status() !== 200 && !(request.url().endsWith('.mp3') && response.status() === 206)) return await route.abort();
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
      console.log('PASS', slug, 'guide, both PDFs, MP3, speed, seeking, stop and return');
    } catch (error) {
      throw new Error('Resident guide failed for ' + slug, { cause: error });
    } finally { await page.close(); }
  }
  await context.close();
} finally {
  await browser.close();
  if (server.listening) server.close();
}
assert.equal(chapters.size, 36);
console.log('PASS 36 guide round trips, 360 visible questions with 73 matching PDF and 36 matching MP3 downloads');
