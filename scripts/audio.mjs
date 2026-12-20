// Exercise the production synthesizer independently of rendering speed.
// Observe the real browser audio destination via an additional analysis tap.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { launch } from './chromium.mjs';

const app = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import {PerspectiveCamera} from 'three';
    import {Soundscape} from './src/audio.ts';
    import {World} from './src/simulation/world.ts';
    const camera=new PerspectiveCamera();
    camera.position.set(0,3.3,7.8);
    const world=new World();
    const sound=new Soundscape();
    Object.assign(window,{sound,camera,world});
    document.querySelector('button').onclick=()=>sound.toggle();
  `,
  },
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
});
const out = process.argv.includes('--record') ? 'verification' : '.tmp';
await mkdir(out, { recursive: true });
const browser = await launch();
try {
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setContent('<button>Enable sound</button>');
  await page.evaluate(() => {
    const seen = { nodes: 0, contexts: 0, filters: [], panners: [], oscillators: [] };
    window.probe = seen;
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      constructor() {
        super();
        seen.contexts++;
        const analyser = this.createAnalyser();
        analyser.fftSize = 4096;
        analyser.smoothingTimeConstant = 0;
        seen.tap = analyser;
        for (const method of [
          'createGain',
          'createBiquadFilter',
          'createOscillator',
          'createStereoPanner',
          'createBufferSource',
        ]) {
          const create = this[method].bind(this);
          this[method] = (...args) => {
            const node = create(...args);
            if (seen.nodes === 0) node.connect(analyser);
            if (method === 'createBiquadFilter') seen.filters.push(node);
            if (method === 'createStereoPanner') seen.panners.push(node);
            if (method === 'createOscillator') seen.oscillators.push(node);
            seen.nodes++;
            return node;
          };
        }
      }
    };
  });
  await page.addScriptTag({ content: app.outputFiles[0].text });
  await page.locator('button').click();
  await page.waitForFunction(() => window.sound.status === 'running');
  const report = await page.evaluate(async () => {
    const { probe, sound, world, camera } = window;
    const { tap, filters, panners, oscillators } = probe;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const startNodes = probe.nodes;
    function read() {
      const data = new Float32Array(tap.fftSize);
      tap.getFloatTimeDomainData(data);
      const rms = Math.sqrt(data.reduce((n, x) => n + x * x, 0) / data.length);
      const spectrum = new Float32Array(tap.frequencyBinCount);
      tap.getFloatFrequencyData(spectrum);
      const index = Math.round((392 * tap.fftSize) / tap.context.sampleRate);
      const bellDb = Math.max(...spectrum.slice(index - 1, index + 2));
      return { rms, bellDb: Number.isFinite(bellDb) ? bellDb : null };
    }
    const f = world.render();
    sound.update(f, camera);
    await wait(600);
    const open = read(),
      openLowpass = filters[0].frequency.value;
    const moving = oscillators[0].frequency.value;
    const port = panners[4].pan.value;
    sound.arrival(2);
    sound.arrival(2);
    await wait(115);
    const bell = read();
    await wait(1180);
    const decay = read();
    await sound.toggle();
    sound.arrival(6);
    await wait(420);
    const muted = read();
    await sound.toggle();
    sound.arrival(6);
    await wait(350);
    const unmuted = read();
    sound.setVolume(0);
    sound.arrival(10);
    await wait(420);
    const zeroVolume = read();
    sound.setVolume(0.62);
    sound.setHidden(true);
    sound.arrival(14);
    sound.setHidden(false);
    camera.position.set(-9, 3.3, 7.8);
    sound.update({ ...f, ship: { ...f.ship, speed: 0 } }, camera);
    await wait(600);
    const underRoof = read(),
      shelteredLowpass = filters[0].frequency.value;
    const idle = oscillators[0].frequency.value;
    const starboard = panners[4].pan.value;
    sound.arrival(10);
    sound.arrival(14);
    const bellsBeforeNewArrival = sound.bells;
    sound.arrival(18);
    return {
      sampleRate: tap.context.sampleRate,
      contexts: probe.contexts,
      startNodes,
      endNodes: probe.nodes,
      open,
      bell,
      decay,
      muted,
      unmuted,
      zeroVolume,
      underRoof,
      openLowpass,
      shelteredLowpass,
      moving,
      idle,
      port,
      starboard,
      bellsBeforeNewArrival,
      bells: sound.bells,
    };
  });
  console.log(report);
  assert.equal(report.contexts, 1);
  assert.equal(report.startNodes, 43);
  assert.equal(report.endNodes, report.startNodes);
  assert.ok(report.open.rms > 0.0001);
  assert.ok(report.bell.bellDb > report.open.bellDb + 12);
  assert.ok(report.bell.bellDb > report.decay.bellDb + 8);
  assert.ok(report.muted.rms < 1e-5 && report.zeroVolume.rms < 1e-5);
  assert.ok(report.unmuted.rms > 0.0001 && report.unmuted.bellDb < report.bell.bellDb - 10);
  assert.ok(report.port < 0 && report.starboard > 0);
  assert.ok(report.moving > report.idle && report.openLowpass > report.shelteredLowpass * 4);
  assert.equal(report.bellsBeforeNewArrival, 1);
  assert.equal(report.bells, 2);
  assert.deepEqual(errors, []);
  await writeFile(
    out + '/audio.json',
    JSON.stringify(
      {
        browser: browser.version(),
        method:
          'Real-time Web Audio analyser at the master gain. Bell bin near 392 Hz. Browser gesture, fixed scene snapshots, independent node creation counters. No human listening test.',
        ...report,
        errors,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    'PASS signal, decay, mute, volume, shelter filter, engine, stereo and event deduplication',
  );
} finally {
  await browser.close();
}
