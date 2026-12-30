// Freeze selected points on the original benchmark path. Interleave layers
// and force GPU completion for each observation. These are NOT FPS estimates.
import { launch, load } from './chromium.mjs';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const [file = 'dist/index.html', output = '.tmp/costs.json'] = process.argv.slice(2);
await mkdir('.tmp', { recursive: true });
const browser = await launch();
try {
  const { page, errors, network } = await load(browser, { file, width: 1920, height: 1080 });
  const result = await page.evaluate(() => {
    document.querySelector('#settings').click();
    document.querySelector('#once').click();
    drive(0);
    const gl = document.querySelector('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const groups = [
      'full',
      'reflection',
      'sea',
      'paving',
      'rain',
      'ferry',
      'pier',
      'market',
      'shore',
      'village',
    ];
    const pixel = new Uint8Array(4);
    function draw() {
      drive(0);
      gl.readPixels(960, 540, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }
    const samples = [];
    let at = 0;
    for (const ms of [0, 13000, 20400, 35000, 54200, 64500]) {
      while (at < ms) {
        drive(100);
        at += 100;
      }
      const s = ferryTest.snapshot();
      const raw = Object.fromEntries(groups.map((n) => [n, []])),
        draws = {};
      for (let i = 0; i < 6; i++) draw();
      for (let i = 0; i < 9; i++) {
        for (const layer of i % 2 ? [...groups].reverse() : groups) {
          ferryTest.isolateCost(layer);
          const start = performance.now();
          draw();
          raw[layer].push(performance.now() - start);
          const { calls, triangles } = ferryTest.snapshot();
          draws[layer] = { calls, triangles };
        }
      }
      ferryTest.isolateCost('');
      draw();
      const median = (a) => a.slice().sort((a, b) => a - b)[4];
      const costs = groups.map((omit) => ({
        omit,
        median: median(raw[omit]),
        savedMs: median(raw.full) - median(raw[omit]),
        ...draws[omit],
      }));
      samples.push({ ms, mode: s.mode, tick: s.tick, state: s.state, costs, raw });
    }
    return {
      renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      quality: document.querySelector('#quality').value,
      glError: gl.getError(),
      samples,
    };
  });
  assert.deepEqual(result.size, [1920, 1080]);
  assert.equal(result.glError, 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  await writeFile(output, JSON.stringify(result, null, 2) + '\n');
  for (const { ms, mode, costs } of result.samples)
    console.log(
      ms,
      mode,
      costs[0].median,
      costs
        .slice(1)
        .map((c) => c.omit + ' ' + c.savedMs.toFixed(2))
        .join(', '),
    );
} finally {
  await browser.close();
}
