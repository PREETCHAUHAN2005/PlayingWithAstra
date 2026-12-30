import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';
const out = process.argv.includes('--record') ? 'verification/after' : '.tmp/perspective';
await mkdir(out, { recursive: true });
const browser = await launch();
const report = [];
try {
  const { page, errors, network, snapshot, step, context } = await load(browser);
  const shot = async (name) => {
    const { mode, thirdPerson, walker, camera, player, tick, near } = await snapshot();
    report.push({ name, tick, mode, thirdPerson, walker, camera, player, near });
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 86 });
  };
  const start = await snapshot();
  assert.ok(!start.walker && !start.thirdPerson);
  await page.keyboard.press('v');
  assert.deepEqual((await snapshot()).camera, start.camera);
  await step(1000 / 60, 25);
  const follow = await snapshot();
  assert.deepEqual(follow.player, start.player);
  assert.ok(follow.thirdPerson && follow.walker && follow.camera[14] > start.camera[14] + 1);
  await shot('third-person');
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await step(1000 / 60, 24);
  await shot('stride');
  await step(1000 / 60, 36);
  await page.keyboard.up('d');
  await step(1000 / 60, 54);
  await page.keyboard.up('w');
  const arrived = await snapshot();
  assert.ok(arrived.near && arrived.walker);
  await shot('switch');
  await page.keyboard.press('e');
  assert.equal((await snapshot()).eventId, 1);
  for (const [key, mode] of [
    ['1', 'map'],
    ['3', 'inspect'],
    ['2', 'walk'],
  ]) {
    await page.keyboard.press(key);
    await step(100, 18);
    const s = await snapshot();
    assert.equal(s.mode, mode);
    assert.equal(s.walker, mode === 'walk');
    assert.deepEqual(s.player, arrived.player);
  }
  await page.locator('#perspective').click();
  await step(100, 5);
  assert.equal((await snapshot()).walker, false);
  assert.deepEqual((await snapshot()).player, arrived.player);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  await context.close();
  const mobile = await load(browser, { touch: true, width: 390, height: 844 });
  await mobile.page.evaluate(() => document.querySelector('#reduce').click());
  await mobile.page.locator('#perspective').tap();
  await mobile.step();
  assert.equal((await mobile.snapshot()).walker, true);
  await mobile.page.screenshot({ path: out + '/phone.jpg', quality: 84 });
  await mobile.page.locator('#perspective').tap();
  await mobile.step();
  assert.equal((await mobile.snapshot()).walker, false);
  assert.deepEqual(mobile.errors, []);
  assert.deepEqual(mobile.network, []);
  await writeFile(
    out + '/perspective.json',
    JSON.stringify({ report, return: true, touch: true }, null, 2) + '\n',
  );
  console.log('PASS FPP / TPP, WASD, call, chart, inspection, return, touch and reduced motion');
} finally {
  await browser.close();
}
