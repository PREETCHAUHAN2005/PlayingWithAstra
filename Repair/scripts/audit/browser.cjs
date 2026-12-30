const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  fs = require('node:fs');
async function launch({
  headed = false,
  width = 1366,
  height = 768,
  extra = [],
  motion = 'no-preference',
  ...options
} = {}) {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: !headed,
    args: [
      '--no-first-run',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--disable-features=msEdgeSidebarV2',
      '--enable-unsafe-swiftshader',
      ...extra,
    ],
  });
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: motion,
    serviceWorkers: 'block',
    ...options,
  });
  const log = { requests: [], errors: [], warnings: [], version: browser.version() };
  await ctx.route(/^https?:/, (route) => {
    log.requests.push(route.request().url());
    return route.abort();
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => log.errors.push(String(e)));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) log.warnings.push(m.text().slice(0, 350));
  });
  const go = async (suffix = '') =>
    p.goto(pathToFileURL(path.resolve('extract/dist/index.html')).href + suffix);
  return { p, ctx, browser, log, go };
}
module.exports = { launch };
