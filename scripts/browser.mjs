import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, load } from './chromium.mjs';

const save = process.argv.includes('--record');
const out = save ? 'verification' : '.tmp/browser';
await mkdir(out, { recursive: true });
const browser = await launch();
try {
  const { page, errors, network, step, snapshot } = await load(browser, { denied: true });
  const key = (code) => page.keyboard.press(code);
  const click = async (selector) => {
    const target = page.locator(selector);
    await target.evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
    const b = await target.boundingBox();
    assert.ok(b, selector + ' is visible');
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const advance = async (ms) => {
    let left = ms;
    while (left > 0) {
      const n = Math.min(Math.floor(left / 200), 25);
      const pending = n ? await step(200, n) : await step(left);
      assert.equal(pending, 1, 'one scheduled frame');
      left -= n ? n * 200 : left;
    }
  };
  const visible = (selector) => page.locator(selector).isVisible();
  const capture = async (name) =>
    page.screenshot({ path: out + '/' + name + '.jpg', type: 'jpeg', quality: 91 });
  const report = {
    browser: browser.version(),
    method:
      'Local file in a network-disabled Chromium context. Controlled animation timestamps drive the production scheduler. Pointer lock denial and page visibility events are injected.',
    environment: await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        userAgent: navigator.userAgent,
        renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        webGL2: gl instanceof WebGL2RenderingContext,
        devicePixelRatio,
        scheme: location.protocol,
      };
    }),
    checks: [],
  };
  const check = (message) => {
    report.checks.push(message);
    console.log('PASS', message);
  };
  assert.equal(report.environment.scheme, 'file:');
  assert.ok(report.environment.webGL2);
  assert.deepEqual(report.environment.size, [1366, 768]);
  assert.ok(await visible('#switch'));
  assert.ok(!(await visible('#diagnostics')));
  await capture('opening');
  await key('Backquote');
  await step();
  assert.ok(await visible('#diagnostics'));
  await key('Backquote');
  await step();
  assert.ok(!(await visible('#diagnostics')));
  check('Offline 1366 × 768 boot and hidden diagnostics');
  await click('#sound');
  await page.waitForFunction(() => window.ferryTest.snapshot().sounds.state === 'running', null, {
    polling: 40,
    timeout: 6000,
  });
  const audio = (await snapshot()).sounds;
  assert.ok(audio.enabled && audio.nodes > 0);
  assert.equal(audio.bells, 0);
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await advance(1000);
  await page.keyboard.up('d');
  await advance(900);
  await page.keyboard.up('w');
  const walked = await snapshot();
  assert.ok(walked.near);
  assert.ok(await visible('#action'));
  await click('#action');
  assert.equal((await snapshot()).state, 'Called');
  assert.match(await page.locator('#hint').textContent(), /Called/);
  await key('e');
  await key('e');
  assert.equal((await snapshot()).eventId, 1);
  check('User gesture, walk, on-screen call, immediate Called feedback, duplicate suppression');
  await click('[data-mode=inspect]');
  await advance(400);
  await capture('mid-blend');
  const before = await snapshot();
  assert.ok(before.progress > 0 && before.progress < 1);
  await key('1');
  const interrupted = await snapshot();
  assert.deepEqual(interrupted.camera, before.camera);
  assert.equal(interrupted.fov, before.fov);
  await advance(320);
  await key('3');
  await advance(1780);
  assert.equal((await snapshot()).mode, 'inspect');
  assert.equal((await snapshot()).progress, 1);
  await capture('inspection');
  await key('1');
  await advance(1600);
  assert.equal((await snapshot()).mode, 'map');
  for (const name of [
    '#you',
    '#switch',
    '[data-target="F-07"]',
    '[data-target=Signal]',
    '[data-target=Lighthouse]',
  ])
    assert.ok(await visible(name), name);
  await capture('chart');
  await click('[data-target=Signal]');
  await step();
  assert.equal((await snapshot()).target, 'Signal');
  await click('[data-target=Lighthouse]');
  await step();
  assert.equal((await snapshot()).target, 'Lighthouse');
  await click('[data-target="F-07"]');
  await step();
  assert.equal((await snapshot()).target, 'F-07');
  const originalMap = (await snapshot()).camera;
  await page.mouse.move(541, 318);
  await page.mouse.down();
  await page.mouse.move(611, 349, { steps: 3 });
  await page.mouse.up();
  await step();
  assert.notDeepEqual((await snapshot()).camera, originalMap);
  await click('#plus');
  await step();
  assert.ok((await snapshot()).camera[13] < originalMap[13]);
  await click('#reset');
  await step();
  assert.deepEqual((await snapshot()).camera, originalMap);
  check('Displayed-pose interrupt, latest view, three map targets, pan, zoom and home');
  await key('Escape');
  await advance(1600);
  assert.deepEqual((await snapshot()).player, walked.player);
  const waitForService = async (state) => {
    for (let i = 0; i < 171; i++) {
      const s = await snapshot();
      if (s.state === state) return s;
      await advance(200);
    }
    assert.fail('Timed out waiting for ' + state);
  };
  const dock = await waitForService('Docked');
  assert.equal(dock.sounds.bells, 1);
  assert.equal(dock.ship.speed, 0);
  assert.equal(dock.arrivals, 1);
  assert.ok(dock.lastEvent.tick - walked.tick <= 1800);
  await page.mouse.move(680, 370);
  await page.mouse.down();
  await page.mouse.move(888, 382, { steps: 3 });
  await page.mouse.up();
  await step();
  await capture('docked');
  await key('e');
  await advance(1600);
  const still = await snapshot();
  assert.equal(still.state, 'Docked');
  assert.equal(still.sounds.bells, 1);
  assert.deepEqual(still.ship, dock.ship);
  assert.notEqual(still.sweep, dock.sweep);
  assert.notEqual(still.gust, dock.gust);
  const leaving = await waitForService('Departing');
  assert.equal(leaving.lastEvent.tick - dock.lastEvent.tick, 240);
  check('First approach and 240-tick rest with one bell and ongoing ambient motion');

  await click('#settings');
  await click('#lock');
  await step();
  assert.match(await page.locator('#hint').textContent(), /unavailable/);
  const saved = (await snapshot()).player;
  await page.mouse.move(430, 420);
  await page.mouse.down();
  await page.mouse.move(273, 340, { steps: 4 });
  await page.mouse.up();
  const moved = await snapshot();
  assert.notEqual(moved.player.yaw, saved.yaw);
  await page.keyboard.down('w');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await advance(140);
  assert.deepEqual((await snapshot()).player, moved.player);
  await page.keyboard.up('w');
  await key('1');
  await advance(1600);
  await click('[data-target=Lighthouse]');
  await step();
  await page.keyboard.down('ArrowUp');
  await page.setViewportSize({ width: 750, height: 484 });
  await advance(120);
  await page.keyboard.up('ArrowUp');
  assert.equal((await snapshot()).target, 'Lighthouse');
  await key('3');
  await advance(1600);
  const inspect = await snapshot();
  assert.equal(inspect.target, 'Lighthouse');
  assert.equal(inspect.mode, 'inspect');
  await click('#minus');
  await step();
  assert.notDeepEqual((await snapshot()).camera, inspect.camera);
  await key('Escape');
  await advance(1600);
  assert.deepEqual((await snapshot()).player, moved.player);
  check(
    'Denied pointer lock, drag look, focus loss, resize, preserved selection, orbit zoom and saved walk pose',
  );

  const hidden = (flag) =>
    page.evaluate((flag) => {
      Object.defineProperty(document, 'hidden', { value: flag, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, flag);
  await page.keyboard.down('a');
  const foreground = await snapshot();
  await hidden(true);
  await step(120000);
  await hidden(false);
  await step(16);
  assert.equal((await snapshot()).tick, foreground.tick);
  await advance(100);
  await page.keyboard.up('a');
  const restored = await snapshot();
  assert.deepEqual(restored.player, foreground.player);
  assert.equal(restored.dropped, 0);
  assert.ok(restored.background >= 120);
  check('Two-minute simulated hidden interval rebases with no catch-up or held key');
  await key('m');
  assert.ok(!(await snapshot()).sounds.enabled);
  await key('m');
  assert.ok((await snapshot()).sounds.enabled);
  await waitForService('Cruising');
  await key('e');
  await key('e');
  const called = await snapshot();
  assert.equal(called.state, 'Called');
  assert.equal(called.eventId, 5);
  await key('1');
  await advance(1600);
  await key('3');
  await advance(1600);
  await key('2');
  await advance(1600);
  const samples = [];
  for (let i = 0; i < 100; i++) {
    await key(['1', '3', '2', '3'][i % 4]);
    await advance(130);
    const s = await snapshot();
    assert.ok(s.camera.every(Number.isFinite) && Number.isFinite(s.fov));
    assert.equal(s.sounds.nodes, audio.nodes);
    if (i % 20 === 19)
      samples.push({ request: i + 1, ...s.memory, programs: s.programs, nodes: s.sounds.nodes });
  }
  for (const metric of ['geometries', 'textures', 'programs', 'nodes']) {
    assert.equal(samples[4][metric], samples[2][metric], metric + ' stabilized');
  }
  const second = await waitForService('Docked');
  assert.equal(second.arrivals, 2);
  assert.equal(second.sounds.bells, 2);
  assert.ok(second.lastEvent.tick - called.tick <= 1800);
  await key('m');
  await advance(200);
  await key('m');
  await advance(200);
  const muted = await snapshot();
  assert.equal(muted.sounds.bells, 2);
  const departure = await waitForService('Departing');
  assert.equal(departure.lastEvent.tick - second.lastEvent.tick, 240);
  const cleared = await waitForService('Cruising');
  assert.equal(cleared.eventId, 8);
  assert.equal(cleared.sounds.bells, 2);
  report.resources = samples;
  report.service = {
    arrivalTicks: [dock.lastEvent.tick, second.lastEvent.tick],
    callTicks: [walked.tick, called.tick],
    clearedTick: cleared.tick,
    arrivals: cleared.arrivals,
    audio: cleared.sounds,
    backgroundSeconds: cleared.background,
  };
  check(
    '100 rapid browser switches, finite poses, stable resource counts, second departure and no replay after unmute',
  );

  await key('2');
  await advance(1600);
  await click('#settings');
  await page.selectOption('#quality', 'Economy');
  await click('#reduce');
  await key('Escape');
  await key('1');
  assert.equal((await snapshot()).progress, 1);
  await step();
  await key('2');
  await step();
  await page.setViewportSize({ width: 1366, height: 768 });
  await step();
  const economy = await page.evaluate(() => [
    document.querySelector('canvas').width,
    document.querySelector('canvas').height,
  ]);
  assert.deepEqual(economy, [1280, 720]);
  await key('h');
  assert.ok(await visible('#guide'));
  await key('Escape');
  await click('#settings');
  await click('#once');
  await step();
  const bench = await snapshot();
  assert.ok(bench.benchmark.active);
  await click('#stop');
  assert.ok(!(await snapshot()).benchmark.active);
  await key('Escape');
  await step();
  check('Reduced motion, Economy resolution, guide, benchmark start and cancel');
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  assert.equal(
    await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getError()),
    0,
  );
  report.errors = errors;
  report.networkRequests = network;
  check('No page, console or WebGL errors and no HTTP requests');
  await writeFile(out + '/browser.json', JSON.stringify(report, null, 2) + '\n');
} finally {
  await browser.close();
}
