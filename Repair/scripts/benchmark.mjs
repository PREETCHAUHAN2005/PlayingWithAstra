// Drive the built-in benchmark through its controls and check its real JSON download.
// The production animation loop supplies all timestamps. No virtual clock is used.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const hardware = process.argv.includes('--headed');
const count = process.argv.includes('--once') ? 1 : 3;
const output = process.argv.includes('--record') ? 'verification' : '.tmp/benchmarks';
const refresh = Number(process.env.DISPLAY_HZ) || null;
const browser = await launch({ headed: hardware });
try {
  await mkdir(output, { recursive: true });
  for (const [quality, width, height] of [
    ['Balanced', 1920, 1080],
    ['Economy', 1280, 720],
  ]) {
    if (process.argv.includes('--economy') && quality !== 'Economy') continue;
    if (process.argv.includes('--balanced') && quality !== 'Balanced') continue;
    const { context, page, errors, network } = await load(browser, { width, height, controlled: false });
    await page.bringToFront();
    await page.locator('#settings').click();
    await page.selectOption('#quality', quality);
    if (refresh) await page.locator('#refresh').fill(String(refresh));
    console.log('Recording', quality, width, height, '×', count, 'on', browser.version());
    await page.locator(count === 1 ? '#once' : '#triple').click();
    for (let i = 1; i <= count; i++) {
      await page.waitForFunction(
        (n) =>
          window.ferryTest.snapshot().benchmark.completed >= n ||
          !window.ferryTest.snapshot().benchmark.active,
        i,
        { polling: 1000, timeout: 120000 },
      );
      const state = await page.evaluate(() => window.ferryTest.snapshot().benchmark);
      assert.ok(state.completed >= i, 'Interrupted benchmark. Keep this window in the foreground.');
      console.log(
        await page
          .locator('#reports p')
          .nth(i - 1)
          .textContent(),
      );
    }
    const event = page.waitForEvent('download');
    await page.locator('#download').click();
    const dl = await event;
    assert.equal(await dl.failure(), null);
    assert.equal(dl.suggestedFilename(), 'Last-Ferry-benchmark.json');
    const records = JSON.parse(await readFile(await dl.path(), 'utf8'));
    assert.equal(records.length, count);
    const type = records[0].softwareRendererDetected ? 'software' : 'desktop';
    for (const [index, r] of records.entries()) {
      assert.equal(r.run, index + 1);
      assert.equal(r.quality, quality);
      assert.deepEqual(r.buffer, [width, height]);
      assert.equal(r.pixelRatio, 1);
      assert.equal(r.adaptiveResolution, false);
      assert.ok(r.foreground && r.warmupSeconds >= 10 && r.overall.elapsedSeconds >= 60);
      assert.equal(r.samples.length, r.overall.count);
      assert.ok(r.walking && r.map && r.inspection);
      const ms = r.samples.reduce((sum, s) => sum + s.ms, 0);
      assert.ok(Math.abs(r.overall.fps - (r.samples.length * 1000) / ms) < 1e-7);
      assert.ok(r.called, 'F-07 received the request');
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    const path = output + '/' + type + '-' + quality.toLowerCase() + '.json';
    await writeFile(path, JSON.stringify(records, null, 2) + '\n');
    console.log('PASS', path, records[0].renderer);
    await context.close();
  }
} finally {
  await browser.close();
}
