import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const browser = await launch();
try {
  const { page, errors, network } = await load(browser, { width: 960, height: 540 });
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
      gl.readPixels(480, 270, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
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
      description:
        'Opening frame, fixed Balanced. Seven interleaved CPU wall-time samples per condition, including one synchronous WebGL pixel readback. Marginal costs overlap. This is not display FPS.',
      glError: gl.getError(),
      costs,
      raw,
    };
  });
  assert.equal(result.glError, 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  console.table(result.costs);
  await writeFile(process.argv[2] ?? '.tmp/profile.json', JSON.stringify(result, null, 2) + '\n');
} finally {
  await browser.close();
}
