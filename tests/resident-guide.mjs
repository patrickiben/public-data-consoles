// node tests/resident-guide.mjs reads local files. RESIDENT_LIVE=1 verifies the
// same interactions against the signed-out Pages copy. No data feeds are needed.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const { consoles } = JSON.parse(await readFile(new URL('response-plans/manifest.json', root)));
const live = process.env.RESIDENT_LIVE === '1';
// The release sweep downloads and plays every file. CI checks every name
// and destination, then exercises playback in each topic.
const allClips = process.env.RESIDENT_CLIPS === 'all';
const priority = new Set((await readFile(new URL('response-plans/residents/priority.txt', root), 'utf8'))
  .trimEnd().split('\n').map(line => line.split('\t')[0]));
assert.equal(priority.size, 10);
const keys = slug => [
  ...(priority.has(slug) ? ['safety'] : []),
  ...Array.from({ length:10 }, (_, i) => {
    const id = 'q' + String(i + 1).padStart(2, '0');
    return [id + '-steps', id];
  }).flat()
];
const track = (slug, key) => 'audio/' + slug + '-' + key + '.mp3';
const played = new Set();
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
  for (const key of keys(slug)) localFile('resident-guide/' + track(slug,key));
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
  for (const key of keys(slug)) allowed.add(new URL(track(slug,key), guide).href);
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

async function verifyClips(page, section, slug) {
  const items = section.locator('.clip');
  const questions = (await readFile(new URL('response-plans/residents/' + slug + '.tsv', root), 'utf8'))
    .trimEnd().split('\n').map(line => line.split('\t')[1]);
  assert.equal(questions.length, 10);
  assert.equal(await section.locator('article .clip').count(), 20);
  assert.equal(await items.count(), keys(slug).length);
  assert.equal(await section.locator('.clip audio').count(), 0);
  const title = await section.locator('h1').textContent();
  const expected = keys(slug).map(key => {
    const n = Number(key.slice(1,3));
    const q = 'Question ' + n + '. ' + questions[n - 1];
    const [label, save] = key === 'safety' ? ['safety steps. ' + title, 'Download MP3 for safety steps. ' + title] :
      key.endsWith('-steps') ? ['steps. ' + q, 'Steps MP3. ' + q] :
      ['answer ' + n + '. ' + questions[n - 1], 'Answer MP3. ' + q];
    return ['Play ' + label, save, new URL(track(slug, key), guide).href];
  });
  assert.deepEqual(await items.evaluateAll(nodes => nodes.map(item => {
    const play = item.querySelector('.playClip'), src = item.querySelector('.openClip').href;
    const card = item.closest('article');
    const save = [...(card || item.parentElement).querySelectorAll('a[download]')].find(a => a.href === src);
    if (card && card.querySelector('h2').nextElementSibling !== item.parentElement)
      throw Error('Player is separated from its question');
    if (!play.getClientRects().length || play.disabled || !save) throw Error('Missing answer control');
    return [play.getAttribute('aria-label'), save.getAttribute('aria-label'), save.href];
  })), expected);
  const speed = section.getByRole('combobox', { name:'Speed', exact:true });
  await speed.selectOption('1.25');
  for (const [i,key] of keys(slug).entries()) {
    if (!allClips && !['safety','q01-steps','q01'].includes(key)) continue;
    const clip = items.nth(i);
    const [playName, saveName, href] = expected[i];
    const play = clip.getByRole('button', { name:playName, exact:true });
    const save = section.getByRole('link', { name:saveName, exact:true });
    const audio = clip.locator('audio');
    const index = Number(key.slice(1,3)) - 1;
    const steps = key.endsWith('-steps');
    if (steps) {
      await section.locator('.chooser summary').press('Enter');
      await section.locator('.chooser button').nth(index).press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'q-' + slug + '-' + (index + 1));
      await page.keyboard.press('Tab');
    } else if (key === 'safety') {
      assert.equal(await section.locator('.urgent + .quick .clip').count(), 1);
      await play.focus();
    } else {
      await section.locator('article h2').nth(index).focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
    }
    assert(await play.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await page.waitForFunction(src => {
      const p = document.querySelector('.clip audio');
      return p && p.src === src && !p.paused && p.readyState >= 2 && p.currentTime > 0;
    }, href);
    assert(await audio.evaluate(a => a.duration > 1 && a.playbackRate === 1.25 && !a.loop));
    assert.equal(await page.locator('audio').evaluateAll(list => list.filter(a => !a.paused).length), 1);
    const command = verb => clip.getByRole('button', {name:playName.replace(/^Play/,verb),exact:true});
    await command('Pause').press('Space');
    await command('Resume').waitFor();
    assert(await audio.evaluate(a => a.paused));
    await command('Resume').press('Enter');
    await audio.evaluate(a => { a.currentTime = a.duration / 2; });
    await command('Restart').press('Enter');
    await page.waitForFunction(() => {
      const p = document.querySelector('.clip audio');
      return p && !p.paused && !p.seeking && p.currentTime < 1;
    });
    await audio.evaluate(a => new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(new Error('Answer did not stop')), 6000);
      a.addEventListener('ended', () => { clearTimeout(timer); resolve(true); }, {once:true});
      a.currentTime = a.duration - 0.08;
    }));
    await command('Replay').waitFor();
    assert.equal(await page.locator('.clip audio').count(), 0);
    assert(await page.locator('audio').evaluateAll(list => list.every(a => a.paused)));
    await command('Replay').press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.clip audio').count(), 0);
    if (steps) await section.locator('.offline summary').nth(index).press('Enter');
    await download(save, new URL(href), await readFile(new URL('resident-guide/' + track(slug,key), root)));
    assert(!played.has(href));
    played.add(href);
  }
  await section.locator('.goFormats').press('Enter');
  assert(await section.locator('.formats').evaluate(el => el === document.activeElement));
  await section.locator('.continuous summary').press('Enter');
}

// An unavailable recording must leave both actions, the official resource
// and the other playback path usable. No late response may take over.
async function verifyInterruption(page, section, slug) {
  const card = section.locator('article').nth(2);
  const steps = card.locator('.clip').first();
  const answer = card.locator('.clip').last();
  const url = new URL(track(slug, 'q03-steps'), guide).href;
  const skip = route => route.abort();
  await page.route(url, skip);
  await steps.locator('button.playClip').press('Enter');
  await steps.getByRole('status').filter({hasText:'Audio unavailable'}).waitFor();
  assert.equal(await card.locator('li:visible').count(), 2);
  assert.equal(await card.locator(':scope > a[href^="https://"]:visible').count(), 1);
  await page.unroute(url, skip);
  await steps.getByRole('button', {name:/^Retry steps/}).press('Enter');
  await page.waitForFunction(() => document.querySelector('.clip audio')?.currentTime > 0);
  await answer.locator('button.playClip').press('Enter');
  await page.waitForFunction(src => {
    const p = document.querySelector('.clip audio');
    return p?.src === src && !p.paused && p.currentTime > 0;
  }, new URL(track(slug,'q03'),guide).href);
  assert.equal(await section.locator('.clip audio').count(), 1);
  await section.locator('.chooser summary').press('Enter');
  await page.waitForFunction(() => !document.querySelector('.clip audio'));
  await section.locator('.chooser button').nth(1).press('Enter');
  await section.locator('article').nth(1).locator('button.playClip').first().press('Enter');
  await page.locator('#toggle').press('Enter');
  await page.locator('#single').press('Space');
  await page.locator('#done').press('Enter');
  await section.locator('.next').press('Enter');
  assert.equal(await section.locator('.clip audio').count(), 0);
  await section.locator('.showAll').press('Enter');
  await section.locator('.playFrom').press('Enter');
  await page.waitForFunction(() => document.querySelector('.topic:target .listen audio').currentTime > 0);
  await steps.locator('button.playClip').press('Enter');
  assert(await section.locator('.listen audio').evaluate(a => a.paused));
  await section.locator('.playFrom').press('Enter');
  assert.equal(await section.locator('.clip audio').count(), 0);
  await section.locator('.continuous summary').press('Enter');
  await page.waitForFunction(() => document.querySelector('.topic:target .listen audio').paused);
  await steps.locator('button.playClip').press('Enter');
  await section.locator('.topicNav a').first().press('Enter');
  await page.waitForURL(guide.href + '#topics');
  await page.waitForFunction(() => !document.querySelector('.clip audio'));
  await page.goBack();
  await section.waitFor({state:'visible'});
}

async function verifyAudio(page, section, slug) {
  const player = section.locator('.listen audio');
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
  await verifyClips(page, section, slug);
  await verifyAudio(page, section, slug);
  if (slug === 'coastal-water-resilience') await verifyInterruption(page, section, slug);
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
  context.setDefaultTimeout(live ? 30000 : 12000);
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
  async function checkTopic(slug) {
    const page = await context.newPage();
    try {
      await verify(page, slug);
      console.log('PASS', slug, 'guide, both PDFs, MP3, speed, seeking, stop and return');
    } catch (error) {
      throw new Error('Resident guide failed for ' + slug, { cause: error });
    } finally { await page.close(); }
  }
  // Keep the regular CI run sequential. In a full offline release sweep,
  // allow up to three isolated pages and finish each batch before the next.
  const width = allClips && !live ? 3 : 1;
  for (let i = 0; i < slugs.length; i += width)
    await Promise.all(slugs.slice(i, i + width).map(checkTopic));
  if (!live) {
    const basic = await browser.newContext({ javaScriptEnabled:false, serviceWorkers:'block',
      viewport:{width:320,height:820} });
    await basic.route('**/*', r => allowed.has(r.request().url()) ? r.continue() : r.abort());
    const page = await basic.newPage();
    await page.goto(guide.href + '#' + slugs[0]);
    for (const slug of slugs) {
      await page.goto(guide.href + '#' + slug);
      const topic = page.locator('section#' + slug);
      await topic.waitFor({state:'visible'});
      assert.equal(await topic.locator('article:visible').count(), 10);
      assert.equal(await topic.locator('.playClip:visible').count(), 0);
      assert.deepEqual(await topic.locator('.openClip:visible').evaluateAll(a => a.map(l => l.href)),
        keys(slug).map(key => new URL(track(slug,key),guide).href));
      assert.equal(await topic.locator('article li:visible').count(), 20);
    }
    await basic.close();
  }
  await context.close();
} finally {
  await browser.close();
  if (server.listening) server.close();
}
assert.equal(chapters.size, 36);
assert.equal(played.size, allClips ? 730 : 82);
console.log('PASS 36 guides, 360 questions, 73 PDF downloads, 36 full MP3s and', played.size, 'individual MP3s played and downloaded');
