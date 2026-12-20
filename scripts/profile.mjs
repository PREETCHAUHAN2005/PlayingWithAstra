import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const args = process.argv.slice(2);
const economy = args.includes('--economy');
const width = economy ? 1280 : args.includes('--balanced') ? 1920 : 960;
const height = (width * 9) / 16;
const output = args.find((s) => !s.startsWith('--')) ?? '.tmp/profile.json';
const browser = await launch();
try {
  const { page, errors, network } = await load(browser, { width, height });
  if (economy) await page.selectOption('#quality', 'Economy', { force: true });
  const result = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    const groups = [
      'full',
      'reflection',
      'market',
      'village',
      'pier',
      'rain',
      'sea',
      'paving',
      'shore',
      'ferry',
    ];
    const raw = Object.fromEntries(groups.map((name) => [name, []]));
    const counts = {};
    const pixel = new Uint8Array(4);
    const sample = () => {
      window.drive(0);
      gl.readPixels(
        gl.drawingBufferWidth / 2,
        gl.drawingBufferHeight / 2,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixel,
      );
    };
    for (let i = 0; i < 6; i++) sample();
    for (let rep = 0; rep < 7; rep++) {
      // Interleave conditions and alternate order to reduce time and warm-up bias.
      for (const name of rep % 2 ? [...groups].reverse() : groups) {
        window.ferryTest.isolateCost(name);
        const start = performance.now();
        sample();
        const ms = performance.now() - start;
        raw[name].push(ms);
        const s = window.ferryTest.snapshot();
        counts[name] = { drawCalls: s.calls, triangles: s.triangles };
      }
    }
    const median = (array) => [...array].sort((a, b) => a - b)[3];
    const baseline = median(raw.full);
    const costs = groups.map((omit) => ({
      omit,
      medianMs: median(raw[omit]),
      differenceMs: baseline - median(raw[omit]),
      ...counts[omit],
    }));
    return {
      renderer,
      browser: navigator.userAgent,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      quality: document.querySelector('#quality').value,
      description:
        'Opening frame at fixed resolution. Seven interleaved CPU wall-time samples per condition, including one synchronous WebGL pixel readback. Omission costs can overlap. Timings measure rendering work, including the readback.',
      glError: gl.getError(),
      costs,
      raw,
    };
  });
  assert.deepEqual(result.buffer, [width, height]);
  assert.equal(result.quality, economy ? 'Economy' : 'Balanced');
  assert.equal(result.glError, 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  console.table(result.costs);
  await writeFile(output, JSON.stringify(result, null, 2) + '\n');
} finally {
  await browser.close();
}
