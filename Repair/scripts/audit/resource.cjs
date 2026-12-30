const { launch } = require('./browser.cjs'),
  { save, refs, env } = require('./support.cjs');
(async () => {
  const { browser, ctx, p, go, log } = await launch();
  const c = await ctx.newCDPSession(p),
    result = { log, series: [], checks: [] };
  try {
    const counts = { contexts: 0, destroyed: 0, started: 0, closed: 0, nodes: 0, removed: 0 };
    const active = new Set(),
      nodes = new Set();
    c.on('WebAudio.contextCreated', ({ context }) => {
      counts.contexts++;
      active.add(context.contextId);
    });
    c.on('WebAudio.contextWillBeDestroyed', ({ contextId }) => {
      counts.destroyed++;
      active.delete(contextId);
    });
    c.on('WebAudio.audioNodeCreated', ({ node }) => {
      counts.nodes++;
      nodes.add(node.nodeId);
    });
    c.on('WebAudio.audioNodeWillBeDestroyed', ({ nodeId }) => {
      counts.removed++;
      nodes.delete(nodeId);
    });
    await c.send('WebAudio.enable');
    await c.send('Performance.enable');
    await go('#test');
    await refs(p, ctx, c);
    result.environment = await env(p);
    await p.evaluate(() => {
      const oldStart = AudioScheduledSourceNode.prototype.start,
        oldStop = AudioScheduledSourceNode.prototype.stop;
      window.activeSources = { started: 0, stopped: 0 };
      AudioScheduledSourceNode.prototype.start = function () {
        activeSources.started++;
        return oldStart.apply(this, arguments);
      };
      AudioScheduledSourceNode.prototype.stop = function () {
        activeSources.stopped++;
        return oldStop.apply(this, arguments);
      };
      window.initial = {
        world: qa.world,
        rig: qa.rig,
        camera: qa.rig.camera,
        scene: qa.harbour.scene,
        renderer: qa.harbour.renderer,
        canvas: document.getElementById('world'),
      };
      window.frames = { min: Infinity, max: 0, last: 0, nonFinite: 0, contextLost: 0, hidden: 0 };
      function measure() {
        const s = ferryTest.snapshot();
        if (!Number.isFinite(s.fov) || !s.camera.every(Number.isFinite)) frames.nonFinite++;
        if (initial.renderer.getContext().isContextLost()) frames.contextLost++;
        if (document.hidden) frames.hidden++;
        frames.min = Math.min(frames.min, s.calls);
        frames.max = Math.max(frames.max, s.calls);
        frames.last++;
        requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
    const read = async (n) => {
      const state = await p.evaluate(() => {
        const s = ferryTest.snapshot(),
          q = qa,
          info = q.harbour.renderer.info,
          gl = q.harbour.renderer.getContext();
        return {
          tick: s.tick,
          mode: s.mode,
          progress: s.progress,
          target: s.target,
          drawCalls: s.calls,
          triangles: s.triangles,
          ...s.memory,
          programs: s.programs,
          canvases: document.querySelectorAll('canvas').length,
          sameObjects:
            initial.world === q.world &&
            initial.rig === q.rig &&
            initial.camera === q.rig.camera &&
            initial.canvas === document.getElementById('world') &&
            initial.renderer === q.harbour.renderer &&
            initial.scene === q.harbour.scene &&
            initial.graph === q.sound.graph,
          player: s.player,
          sounds: s.sounds,
          sources: activeSources,
          glError: gl.getError(),
          reduced: q.rig.reduceMotion,
          focus: document.activeElement.id || document.activeElement.tagName,
          focusVisible: document.activeElement.matches(':focus-visible'),
          frame: info.render.frame,
        };
      });
      const targets = {};
      for (const expr of ['window', 'document', 'document.getElementById("world")']) {
        const { result } = await c.send('Runtime.evaluate', { expression: expr });
        const { listeners } = await c.send('DOMDebugger.getEventListeners', {
          objectId: result.objectId,
          depth: expr === 'document' ? -1 : 1,
        });
        const types = {};
        for (const l of listeners) types[l.type] = (types[l.type] || 0) + 1;
        targets[expr] = { total: listeners.length, types };
        await c.send('Runtime.releaseObject', { objectId: result.objectId });
      }
      const metrics = (await c.send('Performance.getMetrics')).metrics;
      const x = {
        n,
        ...state,
        targets,
        allListeners: metrics.find((m) => m.name === 'JSEventListeners')?.value,
        contexts: active.size,
        cdpAudioNodes: nodes.size,
        created: counts.contexts,
        destroyed: counts.destroyed,
      };
      result.series.push(x);
      console.log(
        n,
        state.tick,
        state.geometries,
        state.textures,
        state.programs,
        x.allListeners,
        x.contexts,
        x.cdpAudioNodes,
        state.sources,
        state.focus,
      );
    };
    const press = (x) => p.keyboard.press(x);
    await p.waitForFunction(() => ferryTest.snapshot().tick > 100);
    await press('m');
    await p.waitForFunction(() => qa.sound.graph?.context.state === 'running');
    await p.evaluate(() => {
      initial.graph = qa.sound.graph;
    });
    await p.locator('#settings').click();
    await p.locator('#reduce').check();
    await p.locator('#options .close').click();
    await press('Tab');
    await p.keyboard.press('Shift+Tab');
    const step = async (k, i) => {
      await press(k);
      const s = await p.evaluate(() => {
        const s = ferryTest.snapshot();
        return {
          tick: s.tick,
          mode: s.mode,
          progress: s.progress,
          target: s.target,
          frame: qa.harbour.renderer.info.render.frame,
        };
      });
      result.checks.push({ i, key: k, ...s });
      await p.waitForFunction((n) => qa.harbour.renderer.info.render.frame > n, s.frame, {
        timeout: 7000,
      });
    };
    for (let i = 0; i < 12; i++) {
      await step(['1', '3', '2'][i % 3], i - 12);
      await p.waitForTimeout(115);
    }
    const long = process.argv.includes('--long');
    if (long)
      await p.waitForFunction(() => ferryTest.snapshot().tick >= 1800, undefined, { timeout: 45000 });
    await read(0);
    for (let i = 1; i <= (long ? 200 : 50); i++) {
      await step(['1', '3', '2'][(i - 1) % 3], i);
      await p.waitForTimeout(85);
      if (i % (long ? 10 : 5) === 0) await read(i);
    }
    await p.waitForTimeout(900);
    await read('idle');
    result.summary = await p.evaluate(() => frames);
    result.counts = counts;
    save(long ? 'resources-long' : 'resources', result);
    console.log(result.summary, result.counts, log);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
