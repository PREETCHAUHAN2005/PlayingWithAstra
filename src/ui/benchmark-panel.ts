import { Recorder, Route, warmupMs, durationMs } from '../benchmark.ts';
import type { CameraRig } from '../camera.ts';
import type { Harbour } from '../render/scene.ts';
import type { World } from '../simulation/world.ts';
import type { FixedClock } from '../simulation/clock.ts';
import type { Soundscape } from '../audio.ts';
import { el } from './controls.ts';
import type { controls } from './controls.ts';

export function benchmarkPanel(
  world: World,
  clock: FixedClock,
  rig: CameraRig,
  harbour: Harbour,
  sound: Soundscape,
  ui: ReturnType<typeof controls>,
) {
  const panel = el('bench-panel'),
    progress = el('bench-progress'),
    options = el<HTMLDialogElement>('options');
  panel.innerHTML = `<h3>Local benchmark</h3>
  <p>Restarts at the quay. Stay in this tab for 10 s of warm-up and a 60 s route per run. Balanced fixes 1920 × 1080, Economy fixes 1280 × 720. Pixel ratio 1.</p>
  <label>Display Hz, if known <input id="refresh" type="number" min="1" max="1000" placeholder="Hz"></label>
  <button id="once">Run once</button><button id="triple">Run 3 times</button>
  <div id="reports" role="status"></div><button id="download" hidden>Export JSON</button>`;
  const reports = el('reports'),
    download = el('download');
  const pilot = new Route(),
    records: unknown[] = [];
  const gl = harbour.renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const vendor = String(gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR));
  const software = /swiftshader|llvmpipe|software rasterizer|softpipe|lavapipe|basic render/i.test(
    renderer,
  );
  let recorder = new Recorder(),
    waiting = false,
    run = 0,
    total = 0,
    previousReduce = false;
  let active = false;
  const lock = (on: boolean) => {
    harbour.fixedBuffer = on;
    for (const node of document.querySelectorAll<HTMLElement>('#app > :not(#bench-progress)'))
      node.inert = on;
    progress.hidden = !on;
    el('app').classList.toggle('benchmark', on);
    ui.resize();
  };
  function start(count: number) {
    if (active || document.hidden) return;
    options.close();
    previousReduce = rig.reduceMotion;
    rig.reduceMotion = false;
    lock(true);
    active = true;
    waiting = true;
    run = 0;
    total = count;
  }
  function end(cancelled: boolean) {
    if (!active) return;
    waiting = active = false;
    rig.reduceMotion = previousReduce;
    lock(false);
    ui.release();
    if (cancelled) reports.prepend('Run interrupted. No incomplete run was saved. ');
    options.showModal();
    panel.scrollIntoView({ block: 'nearest' });
  }
  el('once').onclick = () => start(1);
  el('triple').onclick = () => start(3);
  el('stop').onclick = () => end(true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) end(true);
  });
  document.addEventListener('keydown', (e) => {
    if (active && e.code === 'Escape') {
      e.preventDefault();
      end(true);
    }
  });
  download.onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' }),
    );
    a.download = 'Last-Ferry-benchmark.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  function before(ms: number) {
    if (!active) return;
    if (waiting) {
      waiting = false;
      run++;
      world.restart();
      clock.restart();
      sound.restart();
      rig.restart(world.render());
      ui.restart();
      recorder = new Recorder();
      pilot.begin(ms);
    }
    pilot.update(ms, world, rig, (mode) => ui.change(mode, 'F-07'));
    const warming = pilot.elapsed < warmupMs;
    const remaining = (durationMs + warmupMs - pilot.elapsed) / 1000;
    const label =
      run +
      '/' +
      total +
      ' · ' +
      (warming ? 'Warming up' : pilot.mode) +
      ' · ' +
      Math.max(0, Math.ceil(remaining)) +
      ' s';
    const span = progress.querySelector('span')!;
    if (span.textContent !== label) span.textContent = label;
  }
  function after(ms: number) {
    if (!active) return;
    const { calls, triangles } = harbour.renderer.info.render;
    if (!recorder.frame(ms, pilot.elapsed, pilot.mode, calls, triangles)) return;
    const refreshHz = Number(el<HTMLInputElement>('refresh').value) || null;
    const result = recorder.result();
    const record = {
      run: run,
      seed: world.seed,
      userAgent: navigator.userAgent,
      renderer,
      vendor,
      softwareRendererDetected: software,
      refreshHz,
      logicalCores: navigator.hardwareConcurrency,
      quality: harbour.quality,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      pixelRatio: harbour.renderer.getPixelRatio(),
      adaptiveResolution: false,
      foreground: true,
      called: pilot.called,
      arrivals: world.ferry.arrivals,
      finalTick: world.tick,
      droppedSeconds: clock.dropped,
      audio: sound.enabled,
      ...result,
    };
    records.push(record);
    const label = document.createElement('p');
    label.textContent =
      harbour.quality +
      ' · ' +
      record.buffer.join(' × ') +
      ' · ' +
      record.overall.fps.toFixed(2) +
      ' FPS · p95 ' +
      record.overall.p95Ms.toFixed(1) +
      ' ms' +
      (software ? ' · Software renderer' : '') +
      (clock.dropped > 0 ? ' · Dropped time' : '');
    reports.append(label);
    download.hidden = false;
    if (run < total) waiting = true;
    else end(false);
  }

  return {
    before,
    after,
    input: () => (active ? pilot.input(world) : ui.read()),
    status: () => ({ active, completed: records.length, elapsed: pilot.elapsed }),
  };
}
