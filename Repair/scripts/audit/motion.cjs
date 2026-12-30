const { launch } = require('./browser.cjs'),
  { env, save, refs } = require('./support.cjs'),
  { recorder, analyse, difference, maxDiff } = require('./poses.cjs');
(async () => {
  const { p, ctx, browser, log, go } = await launch();
  try {
    await go('#test');
    await refs(p, ctx);
    await p.evaluate(recorder);
    const environment = await env(p),
      key = (k) => p.keyboard.press(k),
      wait = (ms) => p.waitForTimeout(ms),
      read = () => p.evaluate(() => readPose('now'));
    await p.waitForFunction(() => qa.world.tick > 110);
    await p.keyboard.down('w');
    await p.keyboard.down('d');
    await wait(985);
    await p.keyboard.up('d');
    await wait(960);
    await p.keyboard.up('w');
    await p.locator('#action').waitFor({ timeout: 4000 });
    await p.evaluate(() => {
      const r = (window.rec = {
        requests: [],
        frames: [],
        resize: [],
        locks: [],
        events: [],
        hidden: 0,
      });
      let last = 0;
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.code.startsWith('Digit'))
            r.requests.push({ key: e.code, trusted: e.isTrusted, before: readPose('before') });
        },
        true,
      );
      window.addEventListener('keydown', (e) => {
        if (e.code.startsWith('Digit')) r.requests.at(-1).after = readPose('after');
      });
      window.addEventListener('resize', () => r.resize.push(readPose('resize')));
      document.addEventListener('pointerlockchange', () => r.locks.push(readPose('pointerlock')));
      function observe(ts) {
        const v = readPose('frame');
        v.timestamp = ts;
        const point = qa.harbour.vessel.group.position.clone();
        point.y = 2.95;
        point.project(qa.rig.camera);
        v.aim = [((1 + point.x) * innerWidth) / 2, ((1 - point.y) * innerHeight) / 2];
        r.frames.push(v);
        if (document.hidden) r.hidden++;
        if (qa.world.ferry.eventId !== last) {
          r.events.push(qa.world.ferry.lastEvent);
          last = qa.world.ferry.eventId;
        }
        requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
    });
    await key('e');
    const call = await p.evaluate(() => ferryTest.snapshot().lastEvent);
    const arrival = await p.evaluate(
      () =>
        qa.world.tick +
        Math.ceil(qa.world.ferry.trip.duration * 60 - 1e-9) -
        Math.round(qa.world.ferry.trip.elapsed * 60),
    );
    await key('3');
    await p.waitForFunction(() => qa.rig.state.progress === 1);
    const start = await read();
    for (let i = 0; i < 2; i++) {
      if (i === 1) {
        await p.setViewportSize({ width: 1366, height: 768 });
        await p.waitForFunction((t) => qa.world.tick >= t, arrival - 43, { timeout: 40000 });
      }
      await key('1');
      await p.waitForFunction(() => qa.rig.state.progress >= 0.386);
      await key('2');
      await p.waitForFunction(() => qa.rig.state.progress >= 0.11);
      await p.setViewportSize({ width: 1024, height: 768 });
      await key('3');
      await p.keyboard.down('w');
      await p.keyboard.down('ArrowRight');
      await wait(88);
      await p.keyboard.up('w');
      await p.keyboard.up('ArrowRight');
      await p.waitForFunction(() => qa.rig.state.progress === 1);
      await wait(140);
      if (i === 0) await key('Home');
    }
    const settled = await read();
    await key('2');
    await p.waitForFunction(() => qa.rig.state.progress === 1);
    const restored = await read();
    const { frames, requests, ...events } = await p.evaluate(() => rec);
    const segments = requests.map(({ key, trusted, before, after }, i) => {
      const slice = frames.filter(
        (f) => f.ms >= after.ms && f.ms < (requests[i + 1]?.before.ms ?? Infinity),
      );
      const first = slice.findIndex((v) => v.progress === 1);
      if (first >= 0) slice.length = first + 1;
      const analysis = analyse(before, after, slice);
      const outside = slice.filter(
        (f) => f.aim[1] > f.screen[1] || f.aim[1] < 0 || f.aim[0] < 0 || f.aim[0] > f.screen[0],
      );
      analysis.outsideTicks = outside.map((f) => f.tick);
      analysis.peakY = Math.max(...slice.map((f) => f.aim[1]));
      return {
        key,
        trusted,
        ...analysis,
        firstTicks: slice.slice(0, 3).map((f) => f.tick),
        firstIntervalsMs: slice
          .slice(0, 3)
          .map(
            (f, j) =>
              f.timestamp - (j ? slice[j - 1].timestamp : frames[frames.indexOf(f) - 1]?.timestamp),
          ),
      };
    });
    const playerDrift = Math.max(
      ...frames.map((f) =>
        Math.hypot(...Object.keys(start.player).map((k) => f.player[k] - start.player[k])),
      ),
    );
    const summary = {
      environment,
      log,
      ...events,
      call,
      arrival,
      count: frames.length,
      playerDrift,
      wrongTarget: frames.filter((f) => f.target !== 'F-07').length,
      maxOrigin: maxDiff(segments.map((x) => x.origin)),
      maxInstant: maxDiff(segments.map((x) => x.instant)),
      maxFirstThree: maxDiff(segments.map((x) => x.maxFirstThree)),
      start,
      settled,
      restored,
      segments,
    };
    console.log(
      summary.maxInstant,
      summary.maxFirstThree,
      summary.playerDrift,
      summary.events,
      segments.map((x) => [x.key, x.before.progress, x.before.tick, x.after.mode]),
      log,
    );
    save('live-motion', summary);
    console.log(segments.map((x) => [x.after.mode, x.peakY, x.outsideTicks]));
    require('fs').writeFileSync('live-raw.json', JSON.stringify(frames));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
