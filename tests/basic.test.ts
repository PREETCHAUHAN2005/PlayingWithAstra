import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/simulation/world.ts';
import { neutral, BERTH, distance } from '../src/simulation/harbour.ts';
import { FixedClock } from '../src/simulation/clock.ts';
import { CameraRig } from '../src/camera.ts';

test('Walk from the starting position to the call box, serve once, depart, and serve again', () => {
  const world = new World();
  assert.equal(world.call(), false);
  for (let i = 0; i < 60; i++) world.step({ ...neutral(), forward: 1, right: 1 });
  for (let i = 0; i < 54; i++) world.step({ ...neutral(), forward: 1 });
  assert.ok(world.inReach);
  for (let i = 1; i <= 2; i++) {
    const start = world.tick;
    assert.ok(world.call());
    assert.equal(world.call(), false);
    const events = [];
    for (let n = 0; n < 3000; n++) {
      world.step();
      const event = world.ferry.lastEvent!;
      if (event.tick === world.tick) {
        events.push(event);
        if (event.type === 'Docked') {
          assert.ok(event.tick - start <= 1800);
          assert.ok(distance(world.ferry.pose, BERTH) < 1e-6);
          assert.equal(world.ferry.pose.speed, 0);
        }
        if (event.type === 'Cruising') break;
      }
      assert.ok(!world.call());
    }
    assert.deepEqual(
      events.map((e) => e.type),
      ['Docked', 'Departing', 'Cruising'],
    );
    assert.equal(events[1].tick - events[0].tick, 240);
    assert.equal(world.ferry.arrivals, i);
  }
});

for (const hz of [30, 60, 144])
  test('60 s at ' + hz + ' Hz', () => {
    const world = new World();
    const clock = new FixedClock();
    for (let i = 0; i <= hz * 60; i++) clock.frame((i * 1000) / hz, () => world.step());
    assert.equal(world.tick, 3600);
    assert.equal(clock.dropped, 0);
  });

test('Retarget starts at displayed pose, returns to the player and tracks a moving ship', () => {
  const w = new World(),
    f = w.render(),
    rig = new CameraRig(f, 16 / 9);
  const pose = rig.state.pose;
  const step = () => {
    w.step();
    rig.update(w.render(), 1 / 60);
  };
  rig.request('map', f);
  for (let i = 0; i < 20; i++) step();
  const current = rig.state.pose;
  rig.request('inspect', w.render());
  rig.update(w.render(), 0);
  assert.ok(current.position.distanceTo(rig.state.pose.position) < 0.001);
  assert.equal(current.fov, rig.state.pose.fov);
  for (let i = 0; i < 180; i++) step();
  const first = rig.state.pose.position.clone();
  for (let i = 0; i < 120; i++) step();
  assert.ok(first.distanceTo(rig.state.pose.position) > 1);
  rig.request('walk', w.render());
  for (let i = 0; i < 180; i++) step();
  assert.deepEqual(rig.state.pose, pose);
});
