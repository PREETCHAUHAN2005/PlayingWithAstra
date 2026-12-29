const { spawn } = require('node:child_process'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  fs = require('node:fs'),
  { save } = require('./support.cjs'),
  assert = require('node:assert/strict');
const exe = process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const dir = fs.mkdtempSync(path.resolve('tab-test-'));
const app = spawn(
  exe,
  [
    '--user-data-dir=' + dir,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-sync',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-extensions',
    '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion',
    '--window-size=1190,790',
    '--remote-debugging-pipe',
    '--mute-audio',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
);
let id = 0,
  chunk = '';
const callbacks = new Map(),
  log = { requests: [], errors: [], contexts: [], events: [] };
app.stdio[4].setEncoding('utf8').on('data', (b) => {
  chunk += b;
  let ix;
  while ((ix = chunk.indexOf('\0')) >= 0) {
    const data = JSON.parse(chunk.slice(0, ix));
    chunk = chunk.slice(ix + 1);
    if (data.id) {
      const cb = callbacks.get(data.id);
      callbacks.delete(data.id);
      if (data.error) cb?.reject(Error(JSON.stringify(data.error)));
      else cb?.resolve(data.result);
    } else if (data.method === 'Runtime.exceptionThrown')
      log.errors.push(data.params.exceptionDetails.text);
    else if (data.method === 'Network.requestWillBeSent' && /^https?:/.test(data.params.request.url))
      log.requests.push(data.params.request.url);
    else if (data.method === 'WebAudio.contextCreated')
      log.contexts.push(data.params.context.contextType);
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    callbacks.set(++id, { resolve, reject });
    app.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const connect = async (targetId) => {
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const c = (method, params) => send(method, params, sessionId);
  await c('Network.enable');
  await c('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await c('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
  await c('Runtime.enable');
  await c('Page.enable');
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await c('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  const key = (code, type = 'keyDown') =>
    c('Input.dispatchKeyEvent', {
      type,
      code,
      key: code === 'Tab' ? 'Tab' : code.slice(-1).toLowerCase(),
      windowsVirtualKeyCode: code === 'Tab' ? 9 : code.slice(-1).charCodeAt(0),
    });
  const press = async (code) => {
    await key(code);
    await key(code, 'keyUp');
  };
  return {
    c,
    evaluate,
    key,
    press,
    targetId,
    activate: async () => {
      await send('Target.activateTarget', { targetId });
      await c('Page.bringToFront');
    },
  };
};
(async () => {
  const { product } = await send('Browser.getVersion');
  log.version = product;
  const newTab = async () =>
    connect((await send('Target.createTarget', { url: 'about:blank', background: true })).targetId);
  const game = await newTab(),
    other = await newTab();
  await other.evaluate(`document.title = 'The Last Ferry · Tab recovery test';
    document.body.style.cssText = 'background:#112638;color:#faf3d6;padding:10vw;font:22px system-ui';
    document.body.textContent = 'Checking The Last Ferry while the game tab is hidden. This test window will close automatically.';`);
  const { c, evaluate, key, press } = game;
  const until = async (expr, n = 5000) => {
    const t = Date.now();
    while (!(await evaluate(expr))) {
      if (Date.now() - t > n) throw Error('Timeout: ' + expr);
      if (!(await evaluate('document.visibilityState===\u0022visible\u0022'))) await game.activate();
      await sleep(35);
    }
  };
  for (const t of [game, other])
    console.log(await send('Browser.getWindowForTarget', { targetId: t.targetId }));
  await game.activate();
  await c('WebAudio.enable');
  await c('Page.navigate', {
    url: pathToFileURL(path.resolve('extract/dist/index.html')).href + '#test',
  });
  await sleep(1400);
  await other.activate();
  await sleep(260);
  await game.activate();
  console.log(
    await evaluate(
      '[document.title, document.visibilityState, document.hasFocus(), !!window.ferryTest]',
    ),
  );
  await until('!!window.ferryTest && ferryTest.snapshot().tick>0', 13000);
  await evaluate("document.title = 'The Last Ferry · Automated game test'");
  await evaluate(`window.samples=[];window.read=type=>{const s=ferryTest.snapshot(),a=document.activeElement;return {type,now:performance.now(),visible:document.visibilityState,focus:document.hasFocus(),element:a.id||a.tagName,outline:getComputedStyle(a).outlineStyle,keyboard:a.matches(':focus-visible'),online:navigator.onLine,tick:s.tick,background:s.background,dropped:s.dropped,player:s.player,service:s.state,target:s.target,sounds:s.sounds,master:window.g?.master.gain.value,partial:window.g?Math.max(...g.partials.map(p=>p.envelope.gain.value)):null}};
 for(const name of ['blur','focus','visibilitychange','keydown','keyup'])window.addEventListener(name,e=>{if(e.target===window||name==='visibilitychange'||e.code==='KeyW'){samples.push({...read(name),trusted:e.isTrusted});if(name==='visibilitychange'&&!document.hidden)requestAnimationFrame(()=>samples.push(read('first rAF on return')))}},true);
 true`);
  await other.evaluate(
    "window.released=[];window.addEventListener('keyup',e=>released.push({code:e.code,trusted:e.isTrusted,focused:document.hasFocus(),at:performance.now()}));true",
  );
  const snap = (label) => evaluate('read("' + label + '")');
  await game.activate();
  await until('document.hasFocus() && !document.hidden');
  await press('Tab');
  log.before = await snap('initial focus');
  if (!process.env.QUICK) {
    await until('ferryTest.snapshot().tick>210', 20000);
    await press('KeyM');
    await until('ferryTest.snapshot().sounds.state==="running"');
    const props = (o) => c('Runtime.getProperties', { objectId: o.objectId, ownProperties: true });
    const fn = (await c('Runtime.evaluate', { expression: 'ferryTest.snapshot' })).result;
    const scopes = (await props(fn)).internalProperties.find((o) => o.name === '[[Scopes]]').value;
    const local = (await props(scopes)).result[0].value;
    const objs = (await props(local)).result.filter((o) => o.value?.type === 'object');
    await c('Runtime.callFunctionOn', {
      objectId: fn.objectId,
      arguments: objs.map((o) => ({ objectId: o.value.objectId })),
      functionDeclaration: 'function(...a){window.g=a.find(o=>o&&o.bells!==undefined).graph;}',
    });
    const start = await evaluate('ferryTest.snapshot().tick');
    await key('KeyW');
    await key('KeyD');
    await until('ferryTest.snapshot().tick>=' + (start + 59));
    await key('KeyD', 'keyUp');
    await until('ferryTest.snapshot().tick>=' + (start + 119));
    await key('KeyW', 'keyUp');
    console.log(await snap('approach'));
    await until('ferryTest.snapshot().near');
    await press('KeyE');
    await until('ferryTest.snapshot().state==="Docked"', 40000);
  }
  log.beforeW = await snap('before hold');
  await key('KeyW');
  await sleep(165);
  await until('ferryTest.snapshot().tick>' + log.beforeW.tick);
  log.held = await snap('holding W');
  await other.activate();
  await sleep(200);
  log.hidden = await snap('background');
  await other.key('KeyW', 'keyUp');
  log.released = await other.evaluate('released');
  console.log(log.before, log.held, log.hidden, log.released);
  await sleep(process.env.QUICK ? 1000 : 5050);
  log.endHidden = await snap('end of wait');
  await game.activate();
  await sleep(100);
  log.return = await snap('back');
  await sleep(950);
  log.idle = await snap('idle');
  await press('Digit1');
  await sleep(200);
  log.after = await snap('input after return');
  log.mode = await evaluate('ferryTest.snapshot().mode');
  log.events = await evaluate('samples');
  console.log(log.endHidden, log.return, log.idle, log.mode);
  save(process.env.QUICK ? 'quick' : 'recovery', log);
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await send('Browser.close').catch(() => {});
  });
