import test from 'node:test';
import assert from 'node:assert/strict';
import { CameraRig, targetPosition } from '../src/camera.ts';
import { World } from '../src/simulation/world.ts';
import { DT } from '../src/simulation/clock.ts';
import { houses, neutral, inBlock, walkable, eye } from '../src/simulation/harbour.ts';

for (const resize of [false, true]) {
  test(
    'F-07 remains above navigation on interrupted descent ' + (resize ? 'with resize' : 'at 1366'),
    () => {
      const world = new World(),
        rig = new CameraRig(world.render(), 1366 / 768);
      for (let i = 1; i <= 738; i++) {
        if (i === 695 && resize) rig.resize(1024 / 768);
        world.step({ ...neutral(), forward: i <= 114 ? 1 : 0, right: i <= 60 ? 1 : 0 });
        const frame = world.render(0);
        rig.update(frame, DT);
        if (i === 114) assert.ok(world.call());
        const mode = i === 114 || i === 669 ? 'inspect' : i === 622 ? 'map' : i === 657 ? 'walk' : null;
        if (mode) {
          const before = rig.camera.matrixWorld.toArray(),
            fov = rig.camera.fov;
          rig.request(mode, frame);
          assert.deepEqual(rig.camera.matrixWorld.toArray(), before);
          assert.equal(rig.camera.fov, fov);
        }
        if (i >= 669) {
          const p = targetPosition('F-07', frame).project(rig.camera);
          assert.ok(Math.abs(p.x) < 1 && p.y > -0.75 && p.y < 1 && Math.abs(p.z) < 1, 'tick ' + i);
        }
      }
      assert.equal(world.ferry.state, 'Docked');
      assert.equal(rig.state.progress, 1);
      assert.equal(rig.state.mode, 'inspect');
    },
  );
}

test('First and third person keep the same body, service and saved heading', () => {
  const w = new World(),
    f = w.render(),
    rig = new CameraRig(f, 16 / 9),
    start = w.snapshot();
  const eyeView = rig.camera.matrixWorld.toArray();
  rig.togglePerspective(f);
  assert.deepEqual(rig.camera.matrixWorld.toArray(), eyeView);
  for (let i = 0; i < 30; i++) rig.update(f, DT);
  assert.ok(rig.showWalker);
  const pose = rig.camera.matrixWorld.toArray();
  assert.ok(rig.camera.position.z > f.player.z + 1);
  for (const mode of ['map', 'inspect', 'walk'] as const) {
    rig.request(mode, f);
    for (let i = 0; i < 110; i++) rig.update(f, DT);
    assert.equal(rig.showWalker, mode === 'walk');
  }
  assert.deepEqual(rig.camera.matrixWorld.toArray(), pose);
  rig.reduceMotion = true;
  rig.togglePerspective(f);
  assert.deepEqual(rig.camera.matrixWorld.toArray(), eyeView);
  assert.equal(rig.showWalker, false);
  assert.deepEqual(w.snapshot(), start);
});

test('Shoulder camera retracts at shop fronts and stays clear of the market roof', () => {
  const world = new World(),
    rig = new CameraRig(world.render(), 16 / 9);
  rig.reduceMotion = true;
  rig.togglePerspective(world.render());
  let checked = 0;
  for (let x = -18; x < 19; x += 1.5)
    for (let z = 0; z <= 19; z += 1.4) {
      if (!walkable({ x, z })) continue;
      for (let a = 0; a < 8; a++) {
        const f = world.render();
        Object.assign(f.player, { x, z, yaw: (a * Math.PI) / 4, pitch: a % 2 ? -0.49 : 0 });
        rig.update(f, DT);
        const p = rig.camera.position;
        assert.ok(!houses.some((b) => inBlock(p, b)));
        assert.ok(p.y > eye(p.z) - 1.55);
        if (p.x > -17.16 && p.x < -2.06 && p.z > 3.26 && p.z < 13.36) assert.ok(p.y < 4.52);
        assert.ok(rig.camera.matrixWorld.elements.every(Number.isFinite));
        checked++;
      }
    }
  assert.ok(checked > 1000);
});
