import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { launch } from './chromium.mjs';

const [file = 'dist/index.html', output = '.tmp/cold.json'] = process.argv.slice(2);
await mkdir('.tmp', { recursive: true });
const runs = [];
for (const hash of ['', '#test', '#test']) {
  const browser = await launch();
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 1024, height: 768 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.addInitScript(() => {
      const timing = (window.measurement = { first: [], gaps: [], hidden: 0, gl: {}, n: 0 });
      // Attribute startup stalls separately in the third run only.
      if (window.location.search) {
        for (const name of [
          'compileShader',
          'linkProgram',
          'getProgramParameter',
          'getShaderParameter',
          'getUniformLocation',
          'getActiveUniform',
          'getAttribLocation',
          'bufferData',
          'texImage2D',
          'texSubImage2D',
          'drawArrays',
          'drawElements',
          'readPixels',
        ]) {
          const proto = WebGL2RenderingContext.prototype,
            original = proto[name];
          const stat = (timing.gl[name] = { n: 0, totalMs: 0, worstMs: 0 });
          proto[name] = function (...args) {
            if (timing.n > 2) return original.apply(this, args);
            const start = performance.now(),
              value = original.apply(this, args),
              duration = performance.now() - start;
            stat.n++;
            stat.totalMs += duration;
            stat.worstMs = Math.max(duration, stat.worstMs);
            return value;
          };
        }
      }
      addEventListener('DOMContentLoaded', () => {
        timing.domMs = performance.now();
        let last;
        const observe = (ms) => {
          const s = window.ferryTest?.snapshot();
          const sample = {
            ms,
            gap: last === undefined ? 0 : ms - last,
            observedMs: performance.now(),
            tick: s?.tick,
            dropped: s?.dropped,
            draws: s?.calls,
          };
          last = ms;
          if (timing.n++ < 6) timing.first.push(sample);
          if (document.hidden) timing.hidden++;
          if (sample.gap > 100) timing.gaps.push(sample);
          timing.maxGap = Math.max(timing.maxGap || 0, sample.gap);
          if (ms - timing.first[0].ms < 4000) requestAnimationFrame(observe);
          else {
            timing.end = sample;
            timing.paint = performance.getEntriesByType('paint').map((e) => [e.name, e.startTime]);
          }
        };
        requestAnimationFrame(observe);
      });
    });
    await page.goto(pathToFileURL(resolve(file)).href + (runs.length === 2 ? '?trace' : '') + hash);
    await page.waitForFunction(() => measurement.end, undefined, { timeout: 35000 });
    const timing = await page.evaluate(() => measurement);
    const result = { hash, browser: browser.version(), errors, ...timing };
    console.log(hash, result.domMs, result.first[0], result.maxGap, result.end);
    runs.push(result);
    await writeFile(output, JSON.stringify(runs, null, 2) + '\n');
  } finally {
    await browser.close();
  }
}
for (const r of runs) {
  assert.deepEqual(r.errors, []);
  assert.equal(r.hidden, 0);
  assert.ok(r.maxGap <= 500, 'First four seconds exceeded 500 ms between frames');
  if (r.hash) assert.equal(r.end.dropped, 0);
}
