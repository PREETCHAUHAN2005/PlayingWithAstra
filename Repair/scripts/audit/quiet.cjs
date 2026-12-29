const { launch } = require('./browser.cjs'),
  { refs, fixture, env, save } = require('./support.cjs');
(async () => {
  const { p, ctx, go, log, browser } = await launch({ width: 1024, height: 768 });
  try {
    await p.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window);
      let pending = [];
      window.requestAnimationFrame = (f) => pending.push(f);
      window.releaseFrames = () => {
        window.requestAnimationFrame = request;
        pending.forEach((cb) => request(cb));
        pending = [];
      };
    });
    await go('#test');
    await refs(p, ctx);
    await fixture(p, ctx);
    const environment = await env(p);
    const run = await p.evaluate(async () => {
      const sample = () => {
        const s = ferryTest.snapshot();
        return {
          tick: s.tick,
          state: s.state,
          ship: s.ship,
          gust: s.gust,
          mode: s.mode,
          progress: s.progress,
          eventId: s.eventId,
          dropped: s.dropped,
          calls: s.calls,
        };
      };
      const controls = (code) => {
        for (const type of ['keydown', 'keyup'])
          window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
      };
      const samples = [],
        events = [],
        changes = [],
        issues = [];
      let frames = 0,
        hidden = 0,
        first = null,
        render = 0,
        latency = 0,
        maxResidual = 0,
        lastTime = null,
        previous = 0,
        called = null,
        hitch = 0;
      releaseFrames();
      return new Promise((resolve) => {
        const observe = (ms) => {
          if (!frames) first = ms;
          const elapsed = ms - first;
          const tick = qa.world.tick;
          if (!called && tick >= 120) {
            controls('KeyE');
            called = sample();
          }
          if (qa.world.ferry.eventId > events.length)
            events.push({ ...qa.world.ferry.lastEvent, observedMs: elapsed });
          if (document.hidden) hidden++;
          const current = qa.harbour.renderer.info.render.frame;
          if (current <= render || !qa.harbour.renderer.info.render.calls)
            issues.push({ frame: frames, elapsed, tick });
          render = current;
          frames++;
          if (lastTime !== null) hitch = Math.max(hitch, ms - lastTime);
          lastTime = ms;
          const expected = Math.floor(elapsed * 0.06 + 1e-8);
          maxResidual = Math.max(maxResidual, Math.abs(expected - tick));
          if (elapsed >= samples.length * 1000) samples.push({ elapsed, ...sample() });
          if (elapsed >= 60000) {
            resolve({
              frames,
              hidden,
              elapsed,
              hitch,
              maxResidual,
              issues,
              called,
              changes,
              events,
              samples,
              end: sample(),
            });
            return;
          }
          while (false && elapsed >= (changes.length + 1) * 137 && (changes.length + 1) * 137 <= 25000) {
            const due = (changes.length + 1) * 137;
            controls(['Digit1', 'Digit3', 'Digit2'][changes.length % 3]);
            changes.push({ due, elapsed, tick, mode: qa.rig.state.mode });
          }
          requestAnimationFrame(observe);
        };
        requestAnimationFrame(observe);
      });
    });
    save('wall-quiet', { environment, log, ...run });
    console.log(
      run.frames,
      run.elapsed,
      run.hidden,
      run.issues,
      run.changes.length,
      run.maxResidual,
      run.end,
      run.events,
      log,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
