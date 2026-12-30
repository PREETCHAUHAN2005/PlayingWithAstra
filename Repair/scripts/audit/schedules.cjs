const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { launch } = require('./browser.cjs'),
  { save, schedule, refs, fixture, env } = require('./support.cjs');
(async () => {
  const { World } = await import('./extract/src/simulation/world.ts');
  const model = new World(9143);
  Object.assign(model.player, { x: 3.35, z: 2.5 });
  const reference = [];
  for (let i = 0; i <= 3600; i++) {
    if (i) model.step();
    if (i === 120) assert(model.call());
    const { tick, ship, state, arrivals, eventId, lastEvent, gust, sweep, player, seed } =
      model.snapshot();
    reference.push([
      tick,
      ship.x,
      ship.z,
      ship.heading,
      ship.speed,
      state,
      eventId,
      lastEvent?.tick ?? 0,
      arrivals,
      gust,
      model.windStart,
      model.windEnd,
      sweep,
      player.x,
      player.z,
      player.yaw,
      player.pitch,
      seed,
    ]);
  }
  const columns =
    'tick x z heading speed service eventId eventTick arrivals gust windStart windEnd sweep playerX playerZ yaw pitch seed'.split(
      ' ',
    );
  const runs = [];
  for (const hz of [30, 60, 144])
    for (const cycling of [false, true]) {
      const { browser, p, ctx, go, log } = await launch({ width: 768, height: 432 });
      try {
        await p.addInitScript(schedule);
        await go('#test');
        await refs(p, ctx);
        assert(await fixture(p));
        const environment = await env(p);
        const result = await p.evaluate(
          async ({ hz, cycling }) => {
            const gl = document.querySelector('#world').getContext('webgl2'),
              w = qa.world;
            const key = (code) => {
              for (const t of ['keydown', 'keyup'])
                window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true, cancelable: true }));
            };
            let next = 137,
              changes = 0,
              call = null,
              minDrawCalls = Infinity,
              invalid = 0,
              hidden = 0,
              schedulerAnomalies = 0,
              missedRenders = 0,
              lastRender = 0;
            const rows = [],
              events = [],
              seconds = [];
            for (let i = 0; i <= hz * 60; i++) {
              const t = (i * 1000) / hz;
              while (cycling && next <= 25000 && next <= t) {
                key(['Digit1', 'Digit3', 'Digit2'][changes % 3]);
                changes++;
                next += 137;
              }
              if (frameAt(t) !== 1) schedulerAnomalies++;
              if (i === hz * 2) {
                call = { t, atTick: w.tick, mode: qa.rig.state.mode, near: w.inReach };
                key('KeyE');
              }
              const s = ferryTest.snapshot(),
                { tick, ship, state, eventId, lastEvent, arrivals, gust, sweep, player, seed } = s;
              rows.push([
                tick,
                ship.x,
                ship.z,
                ship.heading,
                ship.speed,
                state,
                eventId,
                lastEvent?.tick ?? 0,
                arrivals,
                gust,
                w.windStart,
                w.windEnd,
                sweep,
                player.x,
                player.z,
                player.yaw,
                player.pitch,
                seed,
              ]);
              if (lastEvent?.id > events.length) events.push(lastEvent);
              if (document.hidden) hidden++;
              if (!s.camera.every(Number.isFinite) || !Number.isFinite(s.fov)) invalid++;
              const render = qa.harbour.renderer.info.render.frame;
              if (render <= lastRender || !s.calls || !s.triangles) missedRenders++;
              lastRender = render;
              minDrawCalls = Math.min(s.calls, minDrawCalls);
              if (i % hz === 0) seconds.push(tick);
              if (i % 30 === 0) await new Promise((r) => setTimeout(r, 0));
            }
            gl.finish();
            const { dropped, background, mode, progress } = ferryTest.snapshot();
            return {
              hz,
              cycling,
              frameSamples: rows.length,
              changes,
              call,
              events,
              hidden,
              invalid,
              schedulerAnomalies,
              missedRenders,
              minDrawCalls,
              glError: gl.getError(),
              dropped,
              background,
              mode,
              progress,
              seconds,
              rows,
            };
          },
          { hz, cycling },
        );
        const { rows, ...stats } = result;
        let firstDivergence = null,
          maxTickError = 0;
        const maxima = Object.fromEntries(columns.filter((c) => c !== 'service').map((c) => [c, 0]));
        const ticks = new Set();
        for (const [frame, row] of rows.entries()) {
          const tick = Math.floor((frame * 60) / hz);
          maxTickError = Math.max(maxTickError, Math.abs(row[0] - tick));
          ticks.add(row[0]);
          for (const [j, key] of columns.entries()) {
            const expected = reference[tick][j],
              actual = row[j];
            if (typeof expected === 'number')
              maxima[key] = Math.max(maxima[key], Math.abs(expected - actual));
            if (actual !== expected && !firstDivergence)
              firstDivergence = { frame, tick, key, expected, actual };
          }
        }
        runs.push({
          ...stats,
          environment,
          log,
          distinctTicks: ticks.size,
          maxTickError,
          maxima,
          firstDivergence,
          final: rows.at(-1),
        });
        console.log({
          hz,
          cycling,
          changes: stats.changes,
          missed: stats.missedRenders,
          firstDivergence,
          maxTickError,
          end: stats.seconds.at(-1),
          errors: log.errors,
        });
        fs.writeFileSync('trace-' + hz + '-' + cycling + '.json', JSON.stringify(rows));
        const sampleTicks = [
          0,
          120,
          600,
          1200,
          1500,
          1800,
          2400,
          3000,
          3600,
          ...stats.events.map((e) => e.tick),
        ];
        save('schedules', {
          seed: 9143,
          columns,
          samples: [...new Set(sampleTicks)].sort((a, b) => a - b).map((t) => reference[t]),
          runs,
        });
      } finally {
        await browser.close();
      }
    }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
