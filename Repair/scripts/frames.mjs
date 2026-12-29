// Same walk, request tick and camera input in both releases. The controlled
// clock is for frame matching only. Timings come from benchmark.mjs.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const [file = 'dist/index.html', output = '.tmp/frames'] = process.argv.slice(2);
await mkdir(output, { recursive: true });
const browser = await launch();
const frames = [];
try {
  const { page, network, errors, step, snapshot } = await load(browser, { file });
  let tick = 0;
  const to = async (t) => {
    await step(1000 / 60, t - tick);
    tick = t;
    assert.equal((await snapshot()).tick, t);
  };
  const capture = async (t, name) => {
    await to(t);
    const { mode, ship, state, camera, fov, progress, player } = await snapshot();
    frames.push({ name, tick: t, mode, state, progress, ship, camera, fov, player });
    await page.screenshot({ path: output + '/' + name + '.jpg', quality: 86 });
  };
  await capture(0, 'street');
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await to(60);
  await page.keyboard.up('d');
  await to(114);
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  assert.equal((await snapshot()).state, 'Called');
  await page.keyboard.press('1');
  await capture(235, 'chart');
  await capture(365, 'approach');
  await page.keyboard.press('3');
  await capture(400, 'descent');
  await capture(540, 'inbound');
  await capture(622, 'close');
  await capture(659, 'berth');
  assert.equal((await snapshot()).state, 'Called');
  await capture(667, 'arrival');
  assert.equal((await snapshot()).state, 'Docked');
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  await writeFile(
    output + '/frames.json',
    JSON.stringify({ browser: browser.version(), frames }, null, 2),
  );
} finally {
  await browser.close();
}
