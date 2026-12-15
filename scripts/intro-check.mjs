import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { checkStageTools } from './stage-check.mjs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Use installed automation or an external temporary installation; no project dependency.
const require = createRequire(import.meta.url);
const candidates = [process.env.PLAYWRIGHT_MODULE,
  path.join(tmpdir(), 'adam-portfolio-browser/node_modules/playwright/index.mjs'),
  path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')].filter(Boolean);
let modulePath;
try { modulePath = require.resolve('playwright'); } catch { modulePath = candidates.find(existsSync); }
if (!modulePath) throw new Error('Install Playwright outside this project and set PLAYWRIGHT_MODULE to its index.mjs. See README.');
const { chromium } = await import(pathToFileURL(modulePath).href);
const installedChromium = path.join(homedir(), 'AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || (existsSync(installedChromium) ? installedChromium : undefined) });
const origin = new URL(process.env.VERIFY_URL || 'http://127.0.0.1:4400').origin;
const desktop = { viewport: { width: 1440, height: 900 } };
const reduced = { ...desktop, reducedMotion: 'reduce' };
const intro = page => page.locator('section#intro');
const canvas = page => intro(page).locator('canvas');
const button = (page, name) => intro(page).getByRole('button', { name, exact: true });
const readBook = page => button(page, 'Read the book');
const enterRooms = page => button(page, 'Enter the rooms');

async function scenario(label, options, check) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', request => requests.push(request.url()));
  try {
    await check(page, requests);
    assert.deepEqual(errors, [], 'no console or page errors');
    console.log(`${label} passed`);
  } catch (error) {
    const state = await page.evaluate(() => ({
      url: location.href,
      ready: window.__intro?.ready,
      state: window.__intro?.state(),
      rotation: window.__intro?.rotation(),
      active: document.activeElement?.textContent?.trim().slice(0, 80),
    })).catch(() => ({ url: page.url() }));
    throw new Error(`${label}: ${error.message}\nState: ${JSON.stringify(state)}\nBrowser errors: ${JSON.stringify(errors)}`, { cause: error });
  } finally {
    await context.close();
  }
}

async function openHome(page, suffix = '') {
  const response = await page.goto(`${origin}/${suffix}`);
  assert.ok(response?.ok(), `homepage request succeeded (status ${response?.status()})`);
}

async function openIntro(page) {
  await openHome(page);
  await intro(page).waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.__intro?.ready === true, null, { timeout: 10_000 });
}

async function checkCanvas(page) {
  const screenshot = await canvas(page).screenshot({
    style: '#intro :not(canvas):not(:has(canvas)) { visibility: hidden !important; }',
  });
  const colors = await page.evaluate(async src => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const sample = document.createElement('canvas');
    sample.width = 64;
    sample.height = 40;
    const context = sample.getContext('2d');
    context.drawImage(picture, 0, 0, sample.width, sample.height);
    const { data } = context.getImageData(0, 0, sample.width, sample.height);
    const palette = new Set();
    for (let offset = 0; offset < data.length; offset += 4) {
      palette.add((data[offset] >> 4) * 256 + (data[offset + 1] >> 4) * 16 + (data[offset + 2] >> 4));
    }
    return palette.size;
  }, `data:image/png;base64,${screenshot.toString('base64')}`);
  assert.ok(colors >= 4, `canvas contains a rendered scene (${colors} sampled colors)`);
}

async function revealBook(page, action, timeout) {
  await Promise.all([intro(page).waitFor({ state: 'detached', timeout }), action()]);
  const bookAvailable = await page.locator('.book').evaluate(book => !book.closest('[inert]'));
  assert.ok(bookAvailable, 'book is available for interaction');
}

async function arriveInRooms(page, timeout) {
  await Promise.all([
    page.waitForFunction(
      () => location.pathname === '/rooms/' && location.hash === '#lobby' && window.__rooms?.ready === true,
      null, { timeout },
    ),
    enterRooms(page).click(),
  ]);
}

async function checkContents(page) {
  assert.equal(await page.locator('.book-tabs a[aria-current]').getAttribute('data-tab'), 'work',
    'book opens on the contents');
}

async function checkNoIntro(page, requests) {
  await page.waitForLoadState('networkidle');
  assert.ok(await intro(page).isHidden(), 'intro is hidden');
  assert.equal(await page.evaluate(() => window.__intro), undefined, 'intro scene did not start');
  const sceneScripts = requests.filter(url => /\/(?:scene|props|avatar|music|three)(?:[.-][^/]*)?\.(?:m?js|ts)$/i.test(new URL(url).pathname));
  assert.deepEqual(sceneScripts, [], 'no intro scene or Three.js request');
}

try {
  await scenario('1440×900 intro, spin, and Read the book', desktop, async page => {
    await openIntro(page);
    assert.equal(await page.locator('h1').count(), 1, 'exactly one h1');
    assert.ok(await enterRooms(page).evaluate(button => document.activeElement === button),
      'the first intro button receives focus');
    await checkCanvas(page);
    await checkStageTools(page, intro(page));
    await enterRooms(page).focus();

    for (const key of ['ArrowLeft', 'ArrowRight']) {
      const before = await page.evaluate(() => window.__intro.rotation());
      await page.keyboard.press(key);
      await page.waitForFunction(rotation => Math.abs(window.__intro.rotation() - rotation) > 0.01,
        before, { timeout: 1_000 });
    }

    const beforeDrag = await page.evaluate(() => window.__intro.rotation());
    const bounds = await canvas(page).boundingBox();
    assert.ok(bounds, 'canvas has dimensions');
    const beforeTilt = await page.evaluate(() => window.__intro.pitch());
    await page.mouse.move(720, 480);
    await page.mouse.down();
    await page.mouse.move(729, 400, { steps: 8 });
    await page.mouse.up();
    const tilted = await page.evaluate(() => window.__intro.pitch());
    assert.notEqual(tilted, beforeTilt);
    assert.equal(await page.evaluate(() => window.__intro.rotation()), beforeDrag);
    await page.keyboard.press('ArrowDown');
    assert.ok(Math.abs(await page.evaluate(() => window.__intro.pitch()) - tilted + Math.PI / 30) < 1e-6);
    await page.keyboard.press('ArrowUp');
    await page.mouse.move(bounds.x + bounds.width * 0.4, bounds.y + bounds.height * 0.48);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.6, bounds.y + bounds.height * 0.48, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(rotation => Math.abs(window.__intro.rotation() - rotation) > 0.05,
      beforeDrag, { timeout: 1_000 });
    assert.ok(Math.abs(await page.evaluate(() => window.__intro.pitch()) - tilted) < 1e-6);

    await revealBook(page, () => readBook(page).click(), 5_000);
    await checkContents(page);
  });

  await scenario('Enter the rooms', desktop, async page => {
    await openIntro(page);
    await arriveInRooms(page, 5_000);
  });

  await scenario('Skip intro', desktop, async page => {
    await openIntro(page);
    await revealBook(page, () => intro(page).getByRole('link', { name: 'Skip intro', exact: true }).click(), 1_000);
  });

  await scenario('Escape skips the intro', desktop, async page => {
    await openIntro(page);
    await revealBook(page, () => page.keyboard.press('Escape'), 1_000);
  });

  for (const suffix of ['#page-bokkeh', '?no-intro']) {
    await scenario(`Direct load of /${suffix}`, desktop, async (page, requests) => {
      await openHome(page, suffix);
      await checkNoIntro(page, requests);
      if (suffix === '#page-bokkeh') {
        assert.equal(await page.locator('.book-tabs a[aria-current]').getAttribute('title'), 'Bokkeh',
          'deep link opens directly to Bokkeh');
      }
    });
  }

  await scenario('No WebGL2', desktop, async (page, requests) => {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
        if (kind === 'webgl2') return null;
        return getContext.call(this, kind, ...options);
      };
    });
    await openHome(page);
    await checkNoIntro(page, requests);
    await page.locator('.book.is-book:not(.is-closed)').waitFor({ state: 'visible', timeout: 4_000 });
    assert.ok(await page.locator('.book').evaluate(book => !book.closest('[inert]')),
      'book remains available without WebGL2');
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.waitForURL('**/#page-bokkeh', { timeout: 3_000 });
  });

  await scenario('390×844 touch', {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  }, async page => {
    await openIntro(page);
    await checkCanvas(page);
    const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      'no horizontal scroll');
    for (const action of [enterRooms(page), readBook(page)]) {
      const bounds = await action.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
        bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height,
      'both buttons fit within the viewport without scrolling');
    }
    await revealBook(page, () => readBook(page).tap(), 5_000);
    assert.ok(await page.evaluate(() => scrollY <= 1 && document.activeElement === document.querySelector('h1')),
      'Read the book reveals and focuses the page top');
  });

  await scenario('Reduced motion Read the book', reduced, async page => {
    await openIntro(page);
    await revealBook(page, () => readBook(page).click(), 1_000);
    await checkContents(page);
  });

  await scenario('Reduced motion Enter the rooms', reduced, async page => {
    await openIntro(page);
    await arriveInRooms(page, 1_000);
  });
} finally {
  await browser.close();
}
