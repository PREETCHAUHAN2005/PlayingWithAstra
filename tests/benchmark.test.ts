import test from 'node:test';
import assert from 'node:assert/strict';
import { Recorder, Route, summarize } from '../src/benchmark.ts';
import { CameraRig } from '../src/camera.ts';
import { World } from '../src/simulation/world.ts';
import { FixedClock } from '../src/simulation/clock.ts';
import { walkable } from '../src/simulation/harbour.ts';

test('Frame interval statistics use actual rendering intervals, with nearest-rank p95', () => {
  const samples = [16, 19, 18, 34, 32, 16, 16, 15, 50, 11];
  const result = summarize(samples.map((ms) => ({ ms, calls: 51, triangles: 1300, mode: 'map' })))!;
  assert.equal(result.medianMs, 17);
  assert.equal(result.p95Ms, 50);
  assert.equal(result.over33_3ms, 2);
  assert.equal(result.peakDrawCalls, 51);
  assert.equal(result.meanTriangles, 1300);
  assert.ok(Math.abs(result.fps - 10000 / 227) < 1e-8);
  assert.equal(result.gapTo60, 60 - result.fps);
});

test('One reusable benchmark route warms up, calls once, walks, pans and inspects for 20 s each', () => {
  const world = new World(),
    rig = new CameraRig(world.render(), 16 / 9),
    clock = new FixedClock();
  const route = new Route();
  const runs = [];
  for (let run = 0; run < 3; run++) {
    world.restart();
    clock.restart();
    rig.restart(world.render());
    route.begin(0);
    const recorder = new Recorder();
    let completed = false;
    for (let i = 0; i <= 4200; i++) {
      const ms = (i * 1000) / 60;
      route.update(ms, world, rig, (mode) => rig.request(mode, world.render()));
      const alpha = clock.frame(ms, () => world.step(route.input(world)));
      rig.update(world.render(alpha), 1 / 60);
      assert.ok(walkable(world.player));
      completed = recorder.frame(ms, route.elapsed, route.mode, 10, 500);
    }
    const result = recorder.result();
    assert.ok(completed);
    assert.ok(route.called);
    assert.equal(world.ferry.arrivals, 1);
    assert.equal(result.warmupSeconds, 10);
    assert.equal(result.overall.count, 3600);
    assert.ok(Math.abs(result.overall.elapsedSeconds - 60) < 1e-8);
    for (const leg of [result.walking, result.map, result.inspection]) {
      assert.ok(leg && Math.abs(leg.count - 1200) <= 1);
    }
    assert.equal(rig.state.mode, 'inspect');
    runs.push(world.snapshot());
  }
  assert.deepEqual(runs[0], runs[1]);
  assert.deepEqual(runs[0], runs[2]);
});

test('Slow foreground frames still complete a voyage while excessive time is dropped', () => {
  const world = new World(),
    clock = new FixedClock(),
    route = new Route(),
    rig = new CameraRig(world.render(), 16 / 9);
  route.begin(0);
  for (let ms = 0; ms <= 70000; ms += 750) {
    route.update(ms, world, rig, (mode) => rig.request(mode, world.render()));
    const alpha = clock.frame(ms, () => world.step(route.input(world)));
    rig.update(world.render(alpha), 0.5);
  }
  assert.ok(route.called);
  assert.equal(world.ferry.arrivals, 1);
  assert.equal(world.ferry.state, 'Cruising');
  assert.ok(clock.dropped > 0);
  assert.equal(world.tick, Math.floor(70000 / 750) * 30);
});
