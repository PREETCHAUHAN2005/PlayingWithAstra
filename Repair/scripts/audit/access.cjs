const { launch } = require('./browser.cjs'),
  { save, env } = require('./support.cjs'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  fs = require('node:fs');
function focus() {
  const a = document.activeElement,
    s = ferryTest.snapshot();
  return {
    element: a.id || a.dataset?.mode || a.tagName,
    focusVisible: a.matches(':focus-visible'),
    outline: getComputedStyle(a).outlineStyle,
    visible: !!a.getClientRects().length,
    hasFocus: document.hasFocus(),
    tick: s.tick,
    player: s.player,
    mode: s.mode,
    state: s.state,
    progress: s.progress,
    target: s.target,
    lock: document.pointerLockElement?.id || null,
    hint: document.getElementById('hint').innerText,
  };
}
(async () => {
  const { browser, go, ctx, p, log } = await launch();
  const result = { log };
  try {
    fs.writeFileSync(
      'deny.html',
      '<style>body{margin:0}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="extract/dist/index.html#test"></iframe>',
    );
    await p.goto(pathToFileURL(path.resolve('deny.html')).href);
    const f = p.frames()[1];
    await f.waitForFunction(() => !!window.ferryTest && ferryTest.snapshot().tick > 20);
    await f.evaluate(() => {
      window.events = [];
      for (const name of ['pointerlockerror', 'pointerlockchange'])
        document.addEventListener(name, (e) => events.push([name, e.isTrusted]));
    });
    await f.locator('#settings').click();
    await f.locator('#lock').click();
    await p.waitForTimeout(150);
    result.denied = await f.evaluate(focus);
    result.denied.events = await f.evaluate(() => events);
    await p.screenshot({ path: 'out/denied.jpg', quality: 80 });
    await p.mouse.move(455, 330);
    await p.mouse.down();
    await p.mouse.move(551, 361, { steps: 5 });
    await p.mouse.up();
    await p.waitForTimeout(150);
    result.drag = await f.evaluate(focus);
    await p.keyboard.down('ArrowLeft');
    await p.waitForTimeout(200);
    await p.keyboard.up('ArrowLeft');
    result.keys = await f.evaluate(focus);
    console.log(result.denied, result.drag, result.keys, log);
    save('access', result);
    await go('#test');
    result.environment = await env(p);
    await p.waitForFunction(() => ferryTest.snapshot().tick > 120);
    const key = (x) => p.keyboard.press(x),
      read = () => p.evaluate(focus),
      wait = (n) => p.waitForTimeout(n);
    await key('Tab');
    result.focusInitial = await read();
    await p.keyboard.down('w');
    await p.keyboard.down('d');
    await wait(980);
    await p.keyboard.up('d');
    await wait(930);
    await p.keyboard.up('w');
    await p.locator('#action').waitFor({ state: 'visible', timeout: 4500 });
    const tabTo = async (selector) => {
      for (let i = 0; i < 30; i++) {
        if (await p.evaluate((s) => document.activeElement.matches(s), selector)) return;
        await key('Tab');
      }
      throw Error('Cannot reach ' + selector);
    };
    await tabTo('#action');
    result.callKeyboard = await read();
    await p.screenshot({ path: 'out/call-focus.jpg', quality: 82 });
    await key('Enter');
    await wait(200);
    result.afterCall = await read();
    await p.screenshot({ path: 'out/call-after.jpg', quality: 82 });
    await key('Tab');
    result.tabAfterCall = await read();
    await key('1');
    await p.waitForFunction(() => ferryTest.snapshot().progress === 1);
    await tabTo('[data-target="F-07"]');
    result.marker = await read();
    await key('Enter');
    await wait(300);
    result.markerInBlend = await read();
    await p.waitForFunction(() => ferryTest.snapshot().progress === 1);
    result.markerSettled = await read();
    await key('Tab');
    result.markerTab = await read();
    await tabTo('#subject');
    result.subject = await read();
    await key('Enter');
    await wait(200);
    result.subjectInBlend = await read();
    await p.waitForFunction(() => ferryTest.snapshot().progress === 1);
    result.subjectSettled = await read();
    console.log(result.callKeyboard, result.afterCall, result.markerSettled, result.subjectSettled);
    save('access', result);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
