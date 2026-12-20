import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const out = process.argv.includes('--record') ? 'verification' : '.tmp/interactions';
await mkdir(out, { recursive: true });
const browser = await launch();
const report = {
  browser: browser.version(),
  method:
    'Offline file, controlled timestamps, mouse and keyboard events plus Chromium emulated touch. No AudioContext in mobile check.',
  checks: [],
};
const pass = (message) => {
  report.checks.push(message);
  console.log('PASS', message);
};
const capture = (page, name) =>
  page.screenshot({ path: out + '/' + name + '.jpg', type: 'jpeg', quality: 91 });
try {
  {
    const { context, page, step, snapshot, errors, network } = await load(browser);
    const hold = async (key, ticks) => {
      await page.keyboard.down(key);
      while (ticks > 0) {
        const count = Math.min(ticks, 12);
        await step((1000 * count) / 60);
        ticks -= count;
      }
      await page.keyboard.up(key);
      await step(1000 / 60);
    };
    const area = () => page.locator('#locale').textContent();
    await hold('ArrowLeft', 49);
    await hold('w', 86);
    assert.match(await area(), /Fish market/);
    report.market = (await snapshot()).player;
    await capture(page, 'market');
    await hold('w', 59);
    await hold('ArrowLeft', 53);
    await hold('w', 57);
    await hold('ArrowLeft', 53);
    await hold('w', 60);
    await hold('ArrowRight', 53);
    await hold('w', 125);
    assert.match(await area(), /Market lane/);
    await hold('ArrowLeft', 53);
    report.lane = (await snapshot()).player;
    await capture(page, 'lane');
    await hold('w', 186);
    await hold('ArrowLeft', 53);
    await hold('w', 235);
    assert.match(await area(), /Pier 03/);
    report.quay = (await snapshot()).player;
    assert.ok(report.quay.z < 6 && report.quay.x > 3.9);
    await capture(page, 'quay');
    pass('Traversed the covered market, lane and quay with only keyboard input at 1366 × 768');
    await page.keyboard.press('1');
    await step(200, 9);
    const map = await snapshot();
    await hold('ArrowUp', 15);
    await hold('ArrowRight', 15);
    const panned = await snapshot();
    assert.ok(panned.camera[14] < map.camera[14] && panned.camera[12] > map.camera[12]);
    await page.keyboard.press('Home');
    await step();
    assert.deepEqual((await snapshot()).camera, map.camera);
    pass('Arrow keys pan north and east on the chart. Home restores the original view');
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    await context.close();
  }
  {
    const { context, page, step, snapshot, errors, network } = await load(browser);
    await page.evaluate(() => {
      document.querySelector('#reduce').click();
    });
    for (const [target, x, y] of [
      ['F-07', 440, 391],
      ['Signal', 1005, 252],
      ['Lighthouse', 946, 182],
    ]) {
      await page.mouse.click(x, y);
      await step();
      const state = await snapshot();
      assert.equal(state.mode, 'inspect', 'Pick ' + target);
      assert.equal(state.target, target);
      await page.keyboard.press('Escape');
      await step();
    }
    await page.mouse.click(1166, 474);
    await step();
    assert.match(await page.locator('#hint').textContent(), /Move closer/);
    assert.equal((await snapshot()).state, 'Cruising');
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    pass('Ray-picked F-07, the signal, the lighthouse lantern and the out-of-reach call box');
    await context.close();
  }
  {
    const { context, page, step, snapshot, errors, network } = await load(browser, {
      width: 390,
      height: 844,
      touch: true,
      disableAudio: true,
    });
    const centre = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      assert.ok(box, selector + ' is on screen');
      const { x, y, width, height } = box;
      assert.ok(
        x >= 0 && y >= 0 && x + width <= 390 && y + height <= 844,
        selector + ' fits the viewport',
      );
      return { x: x + width / 2, y: y + height / 2 };
    };
    const tap = async (selector) => {
      const p = await centre(selector);
      await page.touchscreen.tap(p.x, p.y);
      await step();
    };
    assert.ok(await page.locator('#pad').isVisible());
    await capture(page, 'touch');
    await tap('#sound');
    assert.match(await page.locator('#hint').textContent(), /unavailable/);
    assert.equal((await snapshot()).sounds.enabled, false);
    const cdp = await context.newCDPSession(page);
    const contact = async (type, touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const w = await centre('[data-hold=KeyW]'),
      d = await centre('[data-hold=KeyD]');
    await contact('touchStart', [
      { ...w, id: 1 },
      { ...d, id: 2 },
    ]);
    await step(200, 5);
    await contact('touchEnd', []);
    await contact('touchStart', [{ ...w, id: 3 }]);
    await step(180, 5);
    await contact('touchEnd', []);
    await step();
    assert.ok((await snapshot()).near);
    await tap('#action');
    assert.equal((await snapshot()).state, 'Called');
    assert.match(await page.locator('#hint').textContent(), /Called/);
    await tap('[data-mode=map]');
    await step(200, 9);
    for (const selector of [
      '[data-target="F-07"]',
      '[data-target=Signal]',
      '[data-target=Lighthouse]',
      '#switch',
    ])
      await centre(selector);
    await tap('[data-target=Lighthouse]');
    const selected = await snapshot();
    assert.equal(selected.target, 'Lighthouse');
    await tap('[data-mode=inspect]');
    await step(200, 9);
    const start = await snapshot();
    await contact('touchStart', [
      { x: 145, y: 420, id: 4 },
      { x: 245, y: 420, id: 5 },
    ]);
    await contact('touchMove', [
      { x: 110, y: 420, id: 4 },
      { x: 280, y: 420, id: 5 },
    ]);
    await contact('touchEnd', []);
    await step();
    const end = await snapshot();
    assert.equal(end.target, 'Lighthouse');
    assert.notDeepEqual(end.camera, start.camera);
    assert.deepEqual(start.player, end.player);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    pass(
      '390 × 844 two-finger movement, tap to call without Web Audio, landmark buttons and pinch zoom',
    );
    await context.close();
  }
  await writeFile(out + '/interactions.json', JSON.stringify(report, null, 2) + '\n');
} finally {
  await browser.close();
}
