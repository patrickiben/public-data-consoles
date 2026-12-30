import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

// Load the real console, with all providers offline. A second page on the same
// origin exercises actual storage events without a network or a running server.
const html = await readFile(new URL('../consoles/resilience-telemetry/index.html', import.meta.url));
const entry = 'https://market.test/index.html';
const peerURL = 'https://market.test/peer.html';
const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || undefined});

async function ready(page) {
  await page.locator('#splash').waitFor({state: 'hidden', timeout: 60000});
  await page.waitForFunction(() => marketRun === null && obiRun === null);
  await page.locator('#console-response-title').waitFor();
}

// Test the actual foreground and layered surface. Looking only at a class or
// the toggle caption misses a panel that always draws its own dark palette.
async function checkPaint(page, mode, selectors) {
  const issues = await page.evaluate(async ({mode, selectors}) => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const problems = [];
    const dark = mode === 'dark';
    if (document.documentElement.dataset.pd !== mode || getComputedStyle(document.documentElement).colorScheme !== mode)
      problems.push('Unexpected page theme');
    if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('Page scrolls sideways');
    // Let the browser resolve sRGB, color-mix and translucent layers.
    const paint = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
    const over = color => {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
    };
    const rgb = () => paint.getImageData(0, 0, 1, 1).data.slice(0, 3);
    const luminance = rgb => rgb.reduce((sum, byte, i) => {
      const c = byte / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (!el || !el.checkVisibility({visibilityProperty: true, opacityProperty: true})) {
        problems.push('Missing visible ' + selector);
        continue;
      }
      const chain = [];
      for (let p = el; p; p = p.parentElement) chain.unshift(getComputedStyle(p).backgroundColor);
      over('white');
      chain.forEach(over);
      const bg = rgb();
      const style = getComputedStyle(el);
      over(el instanceof SVGTextElement ? style.fill : style.color);
      const fg = rgb();
      const a = luminance(fg), b = luminance(bg);
      const contrast = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      if (dark ? b > .25 : b < .5) problems.push(selector + ' uses the wrong surface ' + bg);
      if (!(contrast >= 4.5)) problems.push(selector + ' contrast ' + contrast.toFixed(2));
    }
    return problems;
  }, {mode, selectors});
  assert.deepEqual(issues, [], mode + ' theme at ' + page.viewportSize().width + 'px: ' + issues.join(', '));
}

const common = ['body', 'h1', '#selasset', '#console-response', '#console-response-title',
  '.cr-summary', '.cr-priority-preview', '.cr-preview-target', '#cr-open-impacts'];
const toggle = (page, to) => page.getByRole('button', {name: 'Switch to ' + to + ' mode', exact: true});

async function checkHeader(page, mode) {
  const tools = page.locator('.pd-tools');
  await tools.getByRole('link', {name: 'All consoles', exact: true}).waitFor();
  const guide = tools.getByRole('button', {name: 'Guide', exact: true});
  await guide.waitFor();
  const fit = await tools.evaluate(row => {
    let edge = 0;
    if (row.children.length !== 3) return false;
    for (const item of row.children) {
      const box = item.getBoundingClientRect();
      const icon = item.querySelector('svg')?.getBoundingClientRect();
      if (box.left < edge || box.right > innerWidth + 1 || box.height < 32 || !icon ||
          icon.width < 14 || icon.height < 14 || icon.left < box.left || icon.right > box.right ||
          icon.top < box.top || icon.bottom > box.bottom) return false;
      if (parseFloat(getComputedStyle(item).fontSize) === 0) return false;
      edge = box.right;
    }
    return true;
  });
  assert.ok(fit, 'Header controls and icons remain visible, separate, and readable');
  await guide.click();
  await page.getByRole('dialog').waitFor();
  await checkPaint(page, mode, ['.pd-guide', '.pd-guide h2', '.pd-guide p']);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
}

async function switchTheme(page, to, touch) {
  const button = toggle(page, to);
  await button.scrollIntoViewIfNeeded();
  const hit = await button.evaluate(el => {
    const {x, y, width, height} = el.getBoundingClientRect();
    return width >= 32 && height >= 32 && x >= 0 && x + width <= innerWidth + 1 &&
      [.25, .5, .75].every(dx => [.25, .5, .75].every(dy =>
        el.contains(document.elementFromPoint(x + width * dx, y + height * dy))));
  });
  assert.ok(hit, 'Theme button must be tappable and unobstructed');
  if (touch) await button.tap();
  else {
    await button.focus();
    assert.ok(await button.evaluate(el => el === document.activeElement), 'Theme receives keyboard focus');
    await page.keyboard.press('Enter');
  }
  await toggle(page, to === 'dark' ? 'light' : 'dark').waitFor();
  await checkPaint(page, to, common);
}

async function checkMatrix(page, mode) {
  await page.getByRole('button', {name: 'Next panel', exact: true}).click();
  await page.locator('#heatcard').waitFor();
  assert.equal(await page.locator('#left > .card:visible').count(), 1);
  assert.match(await page.locator('#pd-read').getAttribute('href'), /wiki\.html#s7$/);
  await checkPaint(page, mode, ['#heatcard', '#heat text', '#netbars th', '#matrix-row', '#matrix-column']);
  const labels = await page.locator('#heat svg text').evaluateAll(nodes => nodes.map(el => {
    const {a, b} = el.getScreenCTM();
    return parseFloat(getComputedStyle(el).fontSize) * Math.hypot(a, b);
  }));
  assert.equal(labels.length, 2 * await page.locator('#selasset option').count(), 'Both matrix axes');
  assert.ok(labels.every(size => size >= 10), 'Matrix labels remain readable on narrow screens');

  await page.locator('#matrix-row').selectOption('NVDA');
  await page.locator('#matrix-column').selectOption('NVDA');
  assert.match(await page.locator('#pair-controls output').textContent(), /different markets/i);
  await page.locator('#matrix-column').selectOption('AAPL');
  assert.match(await page.locator('#pair-controls output').textContent(), /NVDA \/ AAPL .*A = -?\d+\.\d+/);
  assert.ok(await page.locator('#heat .rt-pair').evaluate(cell => {
    const bounds = cell.getBoundingClientRect();
    const frame = document.querySelector('#heat').getBoundingClientRect();
    return bounds.left >= frame.left && bounds.right <= frame.right &&
      bounds.top >= frame.top && bounds.bottom <= frame.bottom;
  }), 'Selected market pair scrolled into view');
}

async function network(page, mode) {
  await checkPaint(page, mode, ['#netcard', '#netcard h2', '#net .rt-market', '#net .rt-market small']);
  const line = page.locator('#net path[data-from]').first();
  await page.waitForFunction(() => document.querySelector('#net path[data-from]')?.getAttribute('d'));
  return line.evaluate(el => {
    const svg = el.ownerSVGElement;
    const width = svg.getBoundingClientRect().width;
    const path = el.getAttribute('d');
    const length = el.getTotalLength();
    const {stroke, strokeWidth} = getComputedStyle(el);
    if (!path || /NaN|Infinity/.test(path) || stroke === 'none' || !(parseFloat(strokeWidth) > 0) ||
        !(width > 60 && length > width * .8)) throw Error('Missing or collapsed network connection');
    return stroke;
  });
}

async function scenario(width, touch, scheme) {
  const context = await browser.newContext({viewport: {width, height: 844}, hasTouch: touch,
    colorScheme: scheme, serviceWorkers: 'block'});
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url === entry || url === peerURL)
      return route.fulfill({contentType: 'text/html', body: url === entry ? html : '<!doctype html><title>Peer</title>'});
    return route.abort();
  });
  const errors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(entry);
    await ready(page);
    await checkPaint(page, scheme, common);
    await checkHeader(page, scheme);
    const before = await network(page, scheme);
    const selected = scheme === 'light' ? 'dark' : 'light';
    await switchTheme(page, selected, touch);
    assert.equal(await page.evaluate(() => localStorage.getItem('pdc-theme')), selected);
    assert.notEqual(await network(page, selected), before, 'Network follows palette');
    await page.reload();
    await ready(page);
    await checkPaint(page, selected, common);
    await toggle(page, scheme).waitFor();
    await page.locator('#selasset').selectOption('NVDA');
    assert.match(await page.locator('#indicasset').textContent(), /NVDA|NVIDIA/i);

    for (const group of ['pred', 'risk', 'diag']) {
      const tab = page.locator('#pagetabs [data-pg="' + group + '"]');
      await tab.click();
      assert.equal(await tab.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#left > .card:visible').count(), 1);
      assert.equal(await page.locator('#left > .card:visible').getAttribute('data-page'), group);
      await checkPaint(page, selected, common);
    }

    await checkMatrix(page, selected);

    await page.locator('#modeseg [data-mode=backtest]').click();
    await page.locator('#scrub').waitFor();
    const date = await page.locator('#cursorlab').textContent();
    await page.locator('#scrub').press('ArrowLeft');
    await page.waitForFunction(date => document.querySelector('#cursorlab').textContent !== date, date);
    await checkPaint(page, selected, ['#btcard', '#cursorlab']);
    await page.locator('#modeseg [data-mode=live]').click();
    await page.locator('#scrub').waitFor({state: 'hidden'});
    await page.locator('#heatcard').waitFor();
    assert.equal(await page.locator('#left > .card:visible').count(), 1, 'Monitor restores the panel');
    await checkPaint(page, selected, ['#heatcard', '#heat text']);

    await page.locator('#pd-panel-choice').selectOption({label: 'Fragility thermometer'});
    await page.getByRole('button', {name: 'Open panel', exact: true}).click();
    await page.locator('#thsort').click();
    await checkPaint(page, selected, ['#thermocard', '#thermo .rank', '#thermo .sub3 .s']);
    await page.locator('#console-response-shortcut').click();
    await page.locator('#cr-track-operator').click();
    assert.equal(await page.locator('#cr-track-operator').getAttribute('aria-pressed'), 'true');
    await page.locator('#cr-open-priorities').click();
    await page.locator('#cr-open-impacts').click();
    const expanded = [...common, '[data-cr-priority]', '[data-cr-section="impacts"] > summary', '#pd-kind'];
    await checkPaint(page, selected, expanded);

    const peer = await context.newPage();
    await peer.goto(peerURL);
    await peer.evaluate(mode => localStorage.setItem('pdc-theme', mode), scheme);
    await page.waitForFunction(mode => document.documentElement.dataset.pd === mode, scheme);
    await checkPaint(page, scheme, expanded);
    assert.equal(await page.locator('#cr-track-operator').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#selasset').inputValue(), 'NVDA');
    // Simulate a browser refusing storage, then exercise both switch directions.
    if (touch) {
      await page.evaluate(() => Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Blocked for this test', 'SecurityError'); }
      }));
      await switchTheme(page, selected, true);
      await switchTheme(page, scheme, true);
      await checkPaint(page, scheme, expanded);
    }
    assert.deepEqual(errors, []);
    console.log('PASS Market Stress Telemetry themes, interactions and charts at ' + width + 'px');
  } finally {
    await context.close();
  }
}

try {
  await scenario(1366, false, 'light');
  await scenario(375, true, 'dark');
} finally {
  await browser.close();
}
