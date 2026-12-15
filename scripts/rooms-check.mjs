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
const origin = process.env.VERIFY_URL || 'http://127.0.0.1:4400';
const url = `${origin}/rooms/`;

async function scenario(label, options, check) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  try {
    await check(page);
    assert.deepEqual(errors, [], 'no console or page errors');
    console.log(`${label} passed`);
  } catch (error) {
    const state = await page.evaluate(() => {
      const rooms = window.__rooms;
      return { url: location.href, ready: rooms?.ready, room: rooms?.room(), position: rooms?.position(), panelOpen: rooms?.panelOpen() };
    }).catch(() => ({ url: page.url() }));
    throw new Error(`${label}: ${error.message}\nState: ${JSON.stringify(state)}\nBrowser errors: ${JSON.stringify(errors)}`, { cause: error });
  } finally {
    await context.close();
  }
}

async function openRooms(page, hash = '') {
  const response = await page.goto(url + hash);
  assert.ok(response?.ok(), `rooms request succeeded (status ${response?.status()})`);
  await page.waitForFunction(() => window.__rooms?.ready === true, null, { timeout: 10_000 });
}

const position = page => page.evaluate(() => window.__rooms.position());

async function walkForward(page, until) {
  await page.keyboard.down('ArrowUp');
  try {
    await until();
  } finally {
    await page.keyboard.up('ArrowUp');
  }
}

async function approachExhibit(page) {
  await walkForward(page, () => page.locator('#read').waitFor({ state: 'visible', timeout: 5_000 }));
}

async function checkCanvas(page) {
  const screenshot = await page.locator('#scene').screenshot({
    style: '.hud, #help, #read, #detail { visibility: hidden !important; }',
  });
  const diversity = await page.evaluate(async src => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const sample = document.createElement('canvas');
    sample.width = 64;
    sample.height = 40;
    const context = sample.getContext('2d');
    context.drawImage(picture, 0, 0, sample.width, sample.height);
    const { data } = context.getImageData(0, 0, sample.width, sample.height);
    const colors = new Set();
    for (let offset = 0; offset < data.length; offset += 4) {
      colors.add((data[offset] >> 4) * 256 + (data[offset + 1] >> 4) * 16 + (data[offset + 2] >> 4));
    }
    return colors.size;
  }, `data:image/png;base64,${screenshot.toString('base64')}`);
  assert.ok(diversity >= 4, `canvas screenshot contains a rendered scene (${diversity} sampled colors)`);
}

async function checkFrame(page, touch) {
  await openRooms(page, '#projects');
  const { width, height } = page.viewportSize();
  // Back up almost to the doorway and lower the view to see the far wall below the HUD.
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(() => window.__rooms.position().z >= -7.5);
  await page.keyboard.up('ArrowDown');
  for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown');
  await page.waitForTimeout(600);
  const x = width / 2, y = height * (touch ? .24 : .23);
  if (touch) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y);
    assert.equal(await page.locator('#scene').evaluate(el => getComputedStyle(el).cursor), 'pointer');
    await page.mouse.click(x, y);
  }
  const link = page.locator('#detail a[href="/work/bokkeh/"]');
  await link.waitFor({ state: 'visible', timeout: 4000 });
  assert.ok(await page.evaluate(() => window.__rooms.position().z < -14.4));
  if (touch) {
    await page.locator('#close').tap();
    await page.locator('#read').tap();
    assert.ok(await link.isVisible(), 'prompt also opens Bokkeh');
  }
}

try {
  await scenario('Mouse — far gallery frame', { viewport: { width: 1440, height: 900 } }, page => checkFrame(page, false));
  await scenario('Touch — far gallery frame and prompt', {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  }, page => checkFrame(page, true));
  await scenario('1440×900 desktop', { viewport: { width: 1440, height: 900 } }, async page => {
    await openRooms(page);
    assert.equal(await page.locator('h1').count(), 1, 'exactly one h1');
    await checkCanvas(page);
    const hud = page.locator('.hud');
    assert.equal(await hud.getByRole('link', { name: 'Exit' }).getAttribute('href'), '/');
    assert.equal(await hud.getByText('Classic view').count(), 0);
    await checkStageTools(page, hud);
    const contact = await page.locator('#rooms-data').evaluate(el => JSON.parse(el.textContent).find(r => r.id === 'contact'));
    assert.equal(contact.exhibits[2].title, 'Exit');
    assert.deepEqual(contact.exhibits[2].links, [{ label: 'Exit', href: '/' }]);
    const pitch = () => page.evaluate(() => window.__rooms.pitch() * 180 / Math.PI);
    const initial = await pitch();
    await page.mouse.move(720, 500);
    await page.mouse.down();
    await page.mouse.move(728, 250, { steps: 10 });
    await page.mouse.up();
    const tilted = await pitch();
    assert.ok(tilted > initial && tilted <= 72 && tilted >= 28);
    await page.keyboard.press('PageDown');
    assert.ok(Math.abs(await pitch() - tilted + 6) < .001);
    await page.keyboard.press('PageUp');
    assert.ok(Math.abs(await pitch() - tilted) < .001);

    const start = await position(page);
    await walkForward(page, () => page.waitForTimeout(600));
    const moved = await position(page);
    assert.ok(Math.hypot(moved.x - start.x, moved.z - start.z) > 0.1, 'holding ArrowUp changes the position');

    await page.getByRole('button', { name: 'Rooms', exact: true }).click();
    await page.getByRole('button', { name: 'Project gallery', exact: true }).click();
    await page.waitForFunction(() => window.__rooms.room() === 'projects' && location.hash === '#projects',
      null, { timeout: 12_000 });
    await page.waitForFunction(() => Math.abs(window.__rooms.position().z + 10) < 0.15,
      null, { timeout: 5_000 });

    await approachExhibit(page);
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__rooms.panelOpen());
    assert.ok(await page.locator('#detail a[href="/work/bokkeh/"]').isVisible(), 'Bokkeh case study link is visible');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__rooms.panelOpen());
    assert.ok(await page.locator('#detail').isHidden(), 'Escape hides the panel');

    // The close button must stay clickable after scrolling the panel past screenshots and stamps.
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__rooms.panelOpen());
    await page.evaluate(() => { const d = document.getElementById('detail'); d.scrollTop = d.scrollHeight; });
    await page.locator('#close').click({ timeout: 3_000 });
    await page.waitForFunction(() => !window.__rooms.panelOpen(), null, { timeout: 3_000 });

    await page.goto('about:blank');
    await openRooms(page, '#education');
    assert.equal(await page.evaluate(() => window.__rooms.room()), 'education', 'deep link spawns in Education & awards');
  });

  await scenario('390×844 touch', {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  }, async page => {
    await openRooms(page);
    assert.ok(await page.locator('#scene').isVisible(), 'canvas is visible on touch devices');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'no horizontal scroll');
    const start = await position(page);
    const canvas = await page.locator('#scene').boundingBox();
    assert.ok(canvas, 'canvas has dimensions');
    // Aim just beside the ring to exercise floor walking without auto-opening the exhibit.
    await page.touchscreen.tap(canvas.x + canvas.width * .65, canvas.y + canvas.height * .47);
    await page.waitForFunction(({ x, z }) => {
      const next = window.__rooms.position();
      return Math.hypot(next.x - x, next.z - z) > 0.2;
    }, start, { timeout: 5_000 });

    await page.locator('#read').waitFor({ state: 'visible', timeout: 5_000 });
    await page.locator('#read').tap();
    await page.waitForFunction(() => window.__rooms.panelOpen());
    const detail = await page.locator('#detail').boundingBox();
    assert.ok(detail && Math.abs(detail.x) <= 1 && Math.abs(detail.width - 390) <= 1 &&
      Math.abs(detail.y + detail.height - 844) <= 1 && detail.y > 0,
    `panel is a full-width bottom sheet (${JSON.stringify(detail)})`);
    await page.evaluate(() => { const d = document.getElementById('detail'); d.scrollTop = d.scrollHeight; });
    await page.locator('#close').tap({ timeout: 3_000 });
    await page.waitForFunction(() => !window.__rooms.panelOpen(), null, { timeout: 3_000 });
  });

  await scenario('Reduced motion', { reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } }, async page => {
    await openRooms(page);
    const start = await position(page);
    await walkForward(page, () => page.waitForFunction(({ x, z }) => {
      const next = window.__rooms.position();
      return Math.hypot(next.x - x, next.z - z) > 0.2;
    }, start, { timeout: 5_000 }));
  });

  await scenario('JavaScript disabled', {
    javaScriptEnabled: false, viewport: { width: 1440, height: 900 },
  }, async page => {
    await page.goto(url);
    const fallback = page.locator('noscript');
    assert.ok(await fallback.getByText("This browser can't show the 3D rooms", { exact: true }).isVisible(),
      'fallback message is visible');
    assert.ok(await fallback.locator('a[href="/"]').isVisible(), 'fallback has a visible link to the classic view');
  });
} finally {
  await browser.close();
}
