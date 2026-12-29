const fs = require('node:fs');
const save = (name, value) =>
  fs.writeFileSync('out/' + name + '.json', JSON.stringify(value, null, 2) + '\n');
// Only the disposable browser uses a virtual rAF queue. No source or bundle rewriting.
function schedule() {
  let pending = new Map(),
    id = 0;
  window.requestAnimationFrame = (fn) => {
    pending.set(++id, fn);
    return id;
  };
  window.cancelAnimationFrame = (n) => pending.delete(n);
  window.frameAt = (ms) => {
    const list = Array.from(pending.values());
    pending.clear();
    list.forEach((cb) => cb(ms));
    return list.length;
  };
}
// Read the objects closed over by the shipped #test snapshot in Chromium DevTools.
// No assumptions about identifier mangling. Seed and pose are test fixtures only.
async function refs(p, ctx, existing) {
  const session = existing ?? (await ctx.newCDPSession(p));
  const props = (o) =>
    session.send('Runtime.getProperties', { objectId: o.objectId, ownProperties: true });
  const fn = (await session.send('Runtime.evaluate', { expression: 'ferryTest.snapshot' })).result;
  const scopes = (await props(fn)).internalProperties.find((o) => o.name === '[[Scopes]]').value;
  const local = (await props(scopes)).result[0].value;
  const objects = (await props(local)).result.filter((o) => o.value?.type === 'object');
  const result = await session.send('Runtime.callFunctionOn', {
    objectId: fn.objectId,
    arguments: objects.map((o) => ({ objectId: o.value.objectId })),
    returnByValue: true,
    functionDeclaration: `function(...objects){
 const find=key=>objects.find(o=>o&&key in o);
 window.qa={world:find('ferry'),rig:find('orbit'),harbour:find('renderer'),sound:find('bells'),clock:find('fraction')};
 return Object.values(qa).every(Boolean);
 }`,
  });
  if (!result.result.value) throw Error('No test closure');
  // Edge resets navigator.onLine when an auxiliary CDP session detaches.
  // The disposable context will close this session with the page.
  await ctx.setOffline(true);
  await session.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  if (await p.evaluate(() => navigator.onLine)) throw Error('Offline fixture unavailable');
}
async function env(p) {
  return p.evaluate(() => {
    const gl = document.getElementById('world').getContext('webgl2'),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      online: navigator.onLine,
      visibility: document.visibilityState,
      protocol: location.protocol,
      hash: location.hash,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      renderer: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown',
      reduced: document.getElementById('reduce').checked,
    };
  });
}
async function fixture(p) {
  return p.evaluate(() => {
    const w = qa.world;
    w.seed = 9143;
    w.restart();
    Object.assign(w.player, { x: 3.35, z: 2.5 });
    Object.assign(w.oldPlayer, w.player);
    return ferryTest.snapshot().near;
  });
}
module.exports = { schedule, refs, env, fixture, save };
