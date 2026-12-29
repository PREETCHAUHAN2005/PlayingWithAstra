import { benchmarkPanel } from './ui/benchmark-panel.ts';
import { Soundscape } from './audio.ts';
import { CameraRig } from './camera.ts';
import { Harbour } from './render/scene.ts';
import { World } from './simulation/world.ts';
import { FixedClock } from './simulation/clock.ts';
import { controls, el } from './ui/controls.ts';

function boot() {
  const canvas = el<HTMLCanvasElement>('world');
  const world = new World();
  const clock = new FixedClock();
  const rig = new CameraRig(world.render(), innerWidth / innerHeight);
  const harbour = new Harbour(canvas);
  const sound = new Soundscape();
  const ui = controls(world, rig, harbour, sound, clock);
  const benchmark = benchmarkPanel(world, clock, rig, harbour, sound, ui);
  let lastTime = 0;
  const step = () => {
    world.step(benchmark.input());
    const event = world.ferry.lastEvent;
    if (event && event.tick === world.tick && event.type === 'Docked') {
      sound.arrival(event.id);
      ui.notify('F-07 docked at Pier 03', 3.9);
    }
  };
  function animate(ms: number) {
    if (!document.hidden) {
      benchmark.before(ms);
      const alpha = clock.frame(ms, step);
      const f = world.render(alpha);
      rig.update(f, Math.max(0, f.time - lastTime));
      lastTime = f.time;
      harbour.draw(f, rig.camera, rig.reduceMotion, rig.chart, rig.showWalker);
      sound.update(f, rig.camera);
      ui.display(f);
      benchmark.after(ms);
    }
    requestAnimationFrame(animate);
  }
  if (location.hash === '#test') {
    Object.assign(window, {
      ferryTest: {
        isolateCost: (layer: string) => harbour.isolateCost(layer),
        snapshot: () => ({
          ...world.snapshot(),
          mode: rig.state.mode,
          thirdPerson: rig.thirdPerson,
          walker: harbour.walker.group.visible,
          target: rig.state.target,
          progress: rig.state.progress,
          camera: rig.camera.matrixWorld.toArray(),
          fov: rig.camera.fov,
          near: world.inReach,
          sounds: {
            enabled: sound.enabled,
            state: sound.status,
            nodes: sound.nodeCount,
            bells: sound.bells,
          },
          memory: { ...harbour.renderer.info.memory },
          programs: harbour.renderer.info.programs?.length,
          calls: harbour.renderer.info.render.calls,
          triangles: harbour.renderer.info.render.triangles,
          benchmark: benchmark.status(),
          background: clock.background,
          dropped: clock.dropped,
        }),
      },
    });
  }
  // Resolve first-use programs, geometry and texture uploads on the actual
  // opening pose, before the first timestamp becomes the clock origin.
  const opening = world.render();
  harbour.renderer.compile(harbour.scene, rig.camera);
  harbour.draw(opening, rig.camera, rig.reduceMotion);
  ui.display(opening);
  // Attach the scheduler after the parser has finished the inline boot task.
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(animate), { once: true });
}

try {
  boot();
} catch (error) {
  console.error(error);
  el('error').textContent =
    'The harbour needs WebGL2. Enable hardware acceleration or try a current browser, then reopen this file.';
  el('error').hidden = false;
}
