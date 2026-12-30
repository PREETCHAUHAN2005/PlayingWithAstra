const { launch } = require('./browser.cjs'),
  { refs, schedule, env, save } = require('./support.cjs'),
  { recorder, analyse, difference, maxDiff } = require('./poses.cjs'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
(async () => {
  const { World } = await import('./extract/src/simulation/world.ts');
  const model = new World();
  Object.assign(model.player, { x: 3.35, z: 2.5 });
  for (let i = 0; i < 114; i++) model.step();
  model.call();
  while (model.ferry.state !== 'Docked') model.step();
  const dock = model.tick;
  const result = { expectedDockTick: dock, phases: [] };
  const trace = [
    'phase,tag,tick,service,mode,progress,target,aspect,x,y,z,qx,qy,qz,qw,vFov,lock,playerX,playerZ,yaw,pitch',
  ];
  for (const phase of ['inbound', 'arrival']) {
    const { p, ctx, go, browser, log } = await launch();
    try {
      await p.addInitScript(schedule);
      await go('#test');
      await refs(p, ctx);
      await p.evaluate(recorder);
      const run = { phase, log, environment: await env(p), requests: [], captures: [] };
      result.phases.push(run);
      const read = (tag) => p.evaluate((t) => readPose(t), tag);
      const click = async (selector) => {
        const b = await p.locator(selector).boundingBox();
        if (!b) throw Error(selector);
        await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      };
      const advance = async (n, tag = 'frame', stride = 1) =>
        p.evaluate(
          ([n, tag, stride]) => {
            const frames = [];
            for (let i = 0; i < n; i++) {
              const next = Math.min(stride, n - i);
              i += next - 1;
              const count = frameAt(((qa.world.tick + next) * 1000) / 60);
              if (count !== 1) throw Error('unexpected rAF ' + count);
              frames.push(readPose(tag));
            }
            return frames;
          },
          [n, tag, stride],
        );
      const shot = async (name) => {
        const file = phase + '-' + name + '.jpg';
        const now = await read(name);
        await p.screenshot({ path: 'out/' + file, type: 'jpeg', quality: 83, timeout: 12000 });
        run.captures.push({
          file,
          tick: now.tick,
          state: now.state,
          mode: now.mode,
          progress: now.progress,
          fov: now.pose.fov,
        });
      };
      const lock = async () => {
        await click('#settings');
        await click('#lock');
        await p.waitForTimeout(150);
        return p.evaluate(() => ({
          active: document.pointerLockElement?.id || null,
          hint: document.getElementById('hint').textContent,
        }));
      };
      await p.evaluate(() => frameAt(0));
      await p.keyboard.down('w');
      await p.keyboard.down('d');
      await advance(60, 'wd', 10);
      await p.keyboard.up('d');
      await advance(54, 'w', 9);
      await p.keyboard.up('w');
      assert(await p.evaluate(() => ferryTest.snapshot().near));
      run.player = (await read('near')).player;
      await p.keyboard.press('e');
      run.call = await p.evaluate(() => ferryTest.snapshot().lastEvent);
      await p.keyboard.press('3');
      await advance(80, 'inspect', 8);
      if (phase === 'arrival') {
        const n = dock - 41 - (await read('now')).tick;
        await advance(n, 'approach', 6);
      }
      const all = [];
      const add = (frames) => {
        for (const f of frames) {
          all.push(f);
          trace.push(
            [
              phase,
              f.tag,
              f.tick,
              f.state,
              f.mode,
              f.progress,
              f.target,
              f.aspect,
              ...f.pose.xyz,
              ...f.pose.q,
              f.pose.fov,
              +f.lock,
              ...Object.values(f.player),
            ].join(','),
          );
        }
      };
      const request = async (digit, goal) => {
        const before = await read('before-' + goal);
        await p.keyboard.press(digit);
        const after = await read('after-' + goal);
        add([before, after]);
        return { before, after };
      };
      const resized = async () => {
        const before = await read('before-resize');
        await p.setViewportSize({ width: 1024, height: 768 });
        await p.waitForFunction(() => Math.abs(qa.rig.camera.aspect - 1024 / 768) < 1e-9, null, {
          polling: 30,
          timeout: 3000,
        });
        const after = await read('after-resize');
        add([before, after]);
        run.resize = { before, after, instant: difference(before.pose, after.pose) };
        await shot('pre-redraw');
      };
      await shot('start');
      const m = await request('1', 'map');
      const map = await advance(Math.round(m.after.duration * 60 * 0.4), 'to-map');
      add(map);
      run.requests.push(analyse(m.before, m.after, map));
      await shot('map');
      const w = await request('2', 'walk');
      const walk = await advance(8, 'to-walk');
      add(walk);
      run.captureMouse = await lock();
      run.locked = await read('capture');
      add([run.locked]);
      if (phase === 'inbound') await resized();
      const next = await advance(1, 'to-walk');
      if (phase === 'inbound') await shot('resized');
      next.push(...(await advance(3, 'to-walk')));
      add(next);
      walk.push(...next);
      if (phase === 'inbound') run.resize.next = next.slice(0, 3);
      await shot('walk');
      run.requests.push(analyse(w.before, w.after, walk));
      const ins = await request('3', 'inspect');
      await p.waitForTimeout(85);
      const tracking = await advance(3, 'to-inspect');
      add(tracking);
      await shot('inspect3');
      const mid = await advance(Math.round(ins.after.duration * 60 * 0.4) - 3, 'to-inspect');
      add(mid);
      tracking.push(...mid);
      if (phase === 'arrival') await resized();
      const end = await advance(1, 'to-inspect');
      if (phase === 'arrival') await shot('resized');
      end.push(
        ...(await advance(Math.ceil(ins.after.duration * 60) + 4 - tracking.length, 'to-inspect')),
      );
      add(end);
      tracking.push(...end);
      if (phase === 'arrival') run.resize.next = end.slice(0, 3);
      run.requests.push(analyse(ins.before, ins.after, tracking));
      run.final = await read('settled');
      await shot('settled');
      run.dock = await p.evaluate(() => ferryTest.snapshot().lastEvent);
      run.resize.firstFrame = difference(run.resize.after.pose, run.resize.next[0].pose);
      await p.keyboard.down('w');
      await p.keyboard.down('ArrowRight');
      const input = await advance(7, 'input');
      add(input);
      await p.keyboard.up('w');
      await p.keyboard.up('ArrowRight');
      run.afterInput = await read('input');
      await p.keyboard.press('2');
      await advance(90, 'return', 5);
      run.restored = await read('restored');
      run.maxPlayerChange = Math.max(
        ...all.map((x) =>
          Math.hypot(...Object.keys(run.player).map((k) => run.player[k] - x.player[k])),
        ),
      );
      run.wrongTargets = all.filter((x) => x.target !== 'F-07').length;
      run.maxInstant = maxDiff(run.requests.map((r) => r.instant));
      run.maxSource = maxDiff(run.requests.map((r) => r.origin));
      run.maxFirstThree = maxDiff(run.requests.map((r) => r.maxFirstThree));
      console.log(
        phase,
        run.player,
        run.captureMouse,
        run.requests.map((r) => [r.after.mode, r.before.tick, r.before.progress, r.maxStep]),
        run.maxInstant,
        run.maxFirstThree,
        run.maxPlayerChange,
        run.resize.firstFrame,
        run.dock,
        run.final.lock,
        log,
      );
      save('camera', result);
      fs.writeFileSync('out/poses.csv', trace.join('\n') + '\n');
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
