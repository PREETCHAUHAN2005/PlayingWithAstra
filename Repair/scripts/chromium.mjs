import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

export async function launch({ headed = false } = {}) {
  const executablePath = [
    process.env.CHROME_PATH,
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    chromium.executablePath(),
  ].find((p) => p && existsSync(p));
  if (!executablePath) throw Error('Set CHROME_PATH to a local Chromium or Chrome executable.');
  return chromium.launch({
    executablePath,
    headless: !headed,
    args: headed ? [] : ['--enable-unsafe-swiftshader', '--no-first-run', '--disable-dev-shm-usage'],
  });
}

export async function load(
  browser,
  {
    file = 'dist/index.html',
    width = 1366,
    height = 768,
    controlled = true,
    denied = false,
    testMode = true,
    touch = false,
    disableAudio = false,
  } = {},
) {
  const errors = [],
    network = [];
  const context = await browser.newContext({
    viewport: { width, height },
    offline: true,
    deviceScaleFactor: 1,
    hasTouch: touch,
  });
  const page = await context.newPage();
  page.on('request', (req) => {
    if (/^https?:/i.test(req.url())) network.push(req.url());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript(
    ({ controlled, denied, disableAudio }) => {
      if (disableAudio) window.AudioContext = undefined;
      if (denied)
        HTMLCanvasElement.prototype.requestPointerLock = () =>
          Promise.reject(new DOMException('Denied', 'NotAllowedError'));
      if (!controlled) return;
      let callbacks = [],
        time = 0;
      window.requestAnimationFrame = (fn) => callbacks.push(fn);
      window.drive = (ms) => {
        const frame = callbacks;
        time += ms;
        callbacks = [];
        for (const fn of frame) fn(time);
        return callbacks.length;
      };
    },
    { controlled, denied, disableAudio },
  );
  await page.goto(pathToFileURL(resolve(file)).href + (testMode ? '#test' : ''));
  const step = async (ms = 1000 / 60, count = 1) =>
    page.evaluate(
      ([elapsed, n]) => {
        let pending = 0;
        for (let i = 0; i < n; i++) pending = window.drive(elapsed);
        return pending;
      },
      [ms, count],
    );
  const snapshot = () => page.evaluate(() => window.ferryTest.snapshot());
  if (errors.length) throw Error(errors.join('\n'));
  if (controlled) await step(0);
  return { page, context, errors, network, snapshot, step };
}
