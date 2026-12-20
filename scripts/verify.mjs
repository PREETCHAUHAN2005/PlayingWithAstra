import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';
import { launch, load } from './chromium.mjs';
import { filename, inspectArchive, releaseFiles } from './archive.mjs';

const bytes = await readFile(filename);
const info = inspectArchive(bytes);
const expected = await releaseFiles();
const paths = Object.keys(expected);
assert.deepEqual(
  info.entries.map((e) => e.name).sort(),
  paths,
  'Archive inventory differs from project',
);
const files = unzipSync(bytes);
await mkdir('.tmp', { recursive: true });
const folder = await mkdtemp('.tmp/extracted-');
for (const path of paths) {
  assert.ok(Buffer.from(files[path]).equals(expected[path]), 'Unexpected contents: ' + path);
  const dest = join(folder, path);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, files[path]);
}
console.log('PASS', info.count, 'verified files in', folder);
const browser = await launch();
try {
  // No test fragment, input hooks, time substitution, server or online context.
  const { page, network, errors } = await load(browser, {
    file: join(folder, 'dist/index.html'),
    controlled: false,
    testMode: false,
  });
  const environment = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    return {
      scheme: location.protocol,
      fragment: location.hash,
      offline: !navigator.onLine,
      webGL2: gl instanceof WebGL2RenderingContext,
      debug: 'ferryTest' in window,
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    };
  });
  assert.deepEqual(environment, {
    scheme: 'file:',
    fragment: '',
    offline: true,
    webGL2: true,
    debug: false,
    size: [1366, 768],
  });
  await page.locator('#switch').waitFor({ state: 'visible' });
  const capture = await page.screenshot({
    type: 'jpeg',
    quality: 90,
    path: '.tmp/extracted-opening.jpg',
  });
  assert.ok(capture.length > 40_000, 'Expected a rendered harbour');
  await page.keyboard.press('1');
  await page.locator('#app[data-view=map] #compass').waitFor({ state: 'visible' });
  await page.locator('[data-target=Signal]').click();
  await page.locator('#subject').filter({ hasText: 'Signal' }).waitFor({ state: 'visible' });
  await page.keyboard.press('3');
  await page
    .locator('#app[data-view=inspect] #subject[data-current=Signalinspect]')
    .waitFor({ state: 'visible' });
  assert.match(await page.locator('#subject').textContent(), /Signal/);
  await page.keyboard.press('Escape');
  await page.locator('#app[data-view=walk] #switch').waitFor({ state: 'visible' });
  assert.deepEqual(network, []);
  assert.deepEqual(errors, []);
  assert.equal(
    await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getError()),
    0,
  );
  const smoke = {
    browser: browser.version(),
    environment,
    network,
    errors,
    views: ['walk', 'map', 'inspect', 'walk'],
    selected: 'Signal',
  };
  // A repository checkout includes the playable page and ZIP. Build
  // attribution is available when this machine produced the bundle.
  const bundle = existsSync('.tmp/build.json')
    ? JSON.parse(await readFile('.tmp/build.json', 'utf8'))
    : null;
  await writeFile('.tmp/release.json', JSON.stringify({ ...info, smoke, bundle }, null, 2) + '\n');
  console.log('PASS offline file launch, WebGL2 drawing, map, signal inspection and walk return');
  console.log('PASS', info.filename, info.bytes, 'bytes, SHA-256', info.sha256);
} finally {
  await browser.close();
}
