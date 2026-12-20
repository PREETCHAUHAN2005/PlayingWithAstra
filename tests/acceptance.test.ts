import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CameraRig, targetPosition } from '../src/camera.ts';
import { comparison, clearance, cameraSweep } from './replay.ts';
import { DT, FixedClock, MAX_STEPS } from '../src/simulation/clock.ts';
import { World } from '../src/simulation/world.ts';
import { angleDelta } from '../src/simulation/math.ts';
import {
  houses,
  inBlock,
  move,
  neutral,
  START,
  walkable,
  LIGHTHOUSE,
} from '../src/simulation/harbour.ts';

test('3,600 shared ticks and 100 rapid view changes including reversals', () => {
  const r = comparison();
  assert.equal(r.matchedTicks, 3600);
  assert.equal(r.requests, 100);
  assert.ok(r.interruptions > 80);
  assert.equal(r.finalView, 'inspect');
  assert.equal(r.progress, 1);
  assert.equal(r.maxForegroundTickDelta, 0);
  for (const delta of Object.values(r.maximumDifferences)) assert.ok(delta <= r.tolerance);
  assert.ok(r.beforeAfterRequest.positionM < 0.001);
  assert.ok(r.beforeAfterRequest.rotationDeg < 0.1);
  assert.ok(r.beforeAfterRequest.fovDeg < 0.1);
  assert.ok(r.firstThreeFrames.positionM < 0.32);
  assert.ok(r.firstThreeFrames.rotationDeg < 1.1);
  assert.ok(r.firstThreeFrames.fovDeg < 0.25);
  assert.deepEqual(
    r.events.map((e) => e.id),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
});

test('Pier clearance, bounded speed changes and service time across the full route', () => {
  const r = clearance();
  assert.equal(r.samples, r.roundTrips);
  assert.ok(r.minClearanceM > 0.1);
  assert.ok(r.maxArrivalTicks <= 1800);
  assert.ok(r.maxStepM < 0.12);
  assert.ok(r.maxSpeedStepMps < 0.05);
});

test('Rebase on foreground return and record long-frame debt separately', () => {
  let ticks = 0;
  const clock = new FixedClock(),
    step = () => ticks++;
  clock.frame(0, step);
  clock.frame(1000, step);
  assert.equal(ticks, MAX_STEPS);
  assert.ok(Math.abs(clock.dropped - 0.5) < 1e-9);
  clock.rebase();
  clock.rebase();
  clock.frame(61000, step);
  assert.equal(ticks, MAX_STEPS);
  assert.equal(clock.background, 60);
  clock.frame(61000 + 1000 * DT, step);
  assert.equal(ticks, MAX_STEPS + 1);
});

test('Bounded map and live orbit stay finite throughout a voyage', () => {
  const w = new World(),
    rig = new CameraRig(w.render(), 16 / 9);
  rig.request('map', w.render());
  rig.zoom(1e5);
  rig.drag(1e4, 1e4, 768);
  assert.equal(rig.map.zoom, 3.4);
  assert.equal(rig.map.x, -35);
  rig.request('inspect', w.render());
  rig.orbit.elevation = 0.077;
  w.ferry.call(0);
  let prev = rig.state.pose;
  for (let i = 0; i < 5200; i++) {
    w.step();
    const f = w.render();
    rig.update(f, DT);
    if (i > 120) {
      const position = rig.state.pose.position;
      assert.ok(Math.hypot(position.x - LIGHTHOUSE.x, position.z - LIGHTHOUSE.z) > 4.5);
      const expected = targetPosition('F-07', f);
      const v = expected.project(rig.camera);
      assert.ok(Math.hypot(v.x, v.y) < 1e-6);
      assert.ok(prev.position.distanceTo(rig.state.pose.position) < 0.46);
      assert.ok(prev.rotation.angleTo(rig.state.pose.rotation) < 0.039);
      assert.ok(rig.camera.matrixWorld.elements.every(Number.isFinite));
    }
    prev = rig.state.pose;
  }
  rig.zoom(Infinity);
  rig.drag(20, 9999, 768);
  assert.ok(rig.orbit.elevation < Math.PI / 2 && rig.orbit.zoom <= 2.18);
  assert.deepEqual(w.player, START);
});

test('Cover, wall, pier and lane constrain physical movement and allow the market loop', () => {
  const p = { ...START };
  const walkTo = (x: number, z: number) => {
    for (let i = 0; i < 800; i++) {
      if (Math.hypot(x - p.x, z - p.z) < 0.079) return;
      p.yaw = Math.atan2(p.x - x, p.z - z);
      move(p, { ...neutral(), forward: 1, run: true }, DT);
      assert.ok(walkable(p));
    }
    assert.fail('unreachable ' + x + ',' + z + ' from ' + p.x + ',' + p.z);
  };
  walkTo(-14, 7.1);
  walkTo(-7.7, 7.1);
  walkTo(-7.7, 10.7);
  walkTo(-4.8, 11.4);
  walkTo(-4.8, 17.8);
  walkTo(5.3, 17.8);
  walkTo(5.3, 6.18);
  walkTo(0, 7.8);
  walkTo(0, 0.41);
  walkTo(5.36, 0.41);
  walkTo(5.36, -4.18);
  for (let i = 0; i < 300; i++) move(p, { ...neutral(), forward: 1, run: true }, DT);
  assert.ok(p.z > -4.8);
  assert.ok(!walkable({ x: 7, z: 11 }));
  assert.ok(!walkable({ x: 9, z: 22 }));
  assert.ok(!walkable({ x: -30, z: 1 }));
  assert.ok(!walkable({ x: 6.44, z: 16.69 }));
});

test('Map transitions clear the market fabric and nearby building volumes', () => {
  for (const [x, z] of [
    [-14, 7.1],
    [-3, 7],
    [-5, 11.7],
    [-1.54, 12.1],
    [-1.07, 9.78],
    [-0.61, 9.78],
    [5, 16.1],
    [7.6, 6.6],
    [3.2, 18.95],
  ]) {
    const world = new World();
    Object.assign(world.player, { x, z });
    world.step();
    const f = world.render(),
      rig = new CameraRig(f, 16 / 9),
      start = rig.state.pose;
    for (const mode of ['map', 'walk'] as const) {
      rig.request(mode, f);
      for (let j = 0; j < 120; j++) {
        rig.update(f, DT);
        const p = rig.state.pose.position;
        assert.ok(!houses.some((h) => inBlock(p, h) && p.y < 8.11));
        if (p.z > 3.26 && p.z < 13.36 && p.x > -17.16 && p.x < -2.06) {
          const y = 6.11 - Math.abs(p.z - 8.32) * 0.199;
          assert.ok(Math.abs(p.y - y) > 0.19);
        }
      }
    }
    assert.ok(rig.camera.position.distanceTo(start.position) < 1e-8);
  }
});

test('Weather varies by seed without changing ferry motion, reduced motion resolves immediately', () => {
  const a = new World(),
    b = new World(732);
  for (let i = 0; i < 520; i++) {
    a.step();
    b.step();
  }
  assert.notEqual(a.gust, b.gust);
  assert.deepEqual(a.ferry.pose, b.ferry.pose);
  const rig = new CameraRig(a.render(), 16 / 9);
  rig.reduceMotion = true;
  rig.request('inspect', a.render(), 'Lighthouse');
  assert.equal(rig.state.progress, 1);
  assert.ok(new Vector3().copy(rig.camera.position).length() > 1);
  assert.ok(Math.abs(angleDelta(Math.PI - 0.03, -Math.PI + 0.02) - 0.05) < 1e-8);
});

test('Map selection and orbit reset use the default framing for each landmark', () => {
  const world = new World(),
    f = world.render(),
    rig = new CameraRig(f, 16 / 9);
  rig.reduceMotion = true;
  rig.request('inspect', f);
  rig.zoom(2);
  rig.drag(103, 80, 768);
  rig.request('map', f);
  rig.select('Signal', f);
  rig.request('inspect', f);
  const direct = new CameraRig(f, 16 / 9);
  direct.reduceMotion = true;
  direct.request('inspect', f, 'Signal');
  assert.deepEqual(rig.state.pose, direct.state.pose);
  rig.zoom(2);
  rig.drag(203, 40, 768);
  rig.resetOrbit();
  rig.update(f, 0);
  assert.deepEqual(rig.state.pose, direct.state.pose);
});

test('Market and shop transitions across the walkable grid and tower clearance on a full orbit', () => {
  const r = cameraSweep();
  assert.ok(r.paths > 9000);
  assert.equal(r.crossings, 0);
  assert.ok(r.minTowerDistanceM > 4.5);
});
