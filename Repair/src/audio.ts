import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import { clamp, randomStream } from './simulation/math.ts';
import { shelter, SIGNAL } from './simulation/harbour.ts';
import type { Frame } from './simulation/world.ts';

type Voice = { gain: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode };
type Partial = { tone: OscillatorNode; envelope: GainNode; level: number; decay: number };
type Graph = {
  context: AudioContext;
  master: GainNode;
  rain: Voice;
  surf: Voice;
  wind: Voice;
  motor: Voice;
  market: Voice;
  bell: Voice;
  engine: OscillatorNode[];
  partials: Partial[];
  nodes: number;
};

function createGraph(context: AudioContext): Graph {
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  let nodes = 1;
  function voice(type: BiquadFilterType, hz: number, q = 0.65): Voice {
    const gain = context.createGain(),
      pan = context.createStereoPanner(),
      filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    gain.gain.value = 0;
    filter.connect(gain).connect(pan).connect(master);
    nodes += 3;
    return { gain, pan, filter };
  }
  const rain = voice('lowpass', 8000),
    surf = voice('bandpass', 400, 0.82),
    wind = voice('bandpass', 190, 1.3);
  const market = voice('bandpass', 1350, 2.4);
  const motor = voice('lowpass', 480),
    bell = voice('lowpass', 9000);
  const rand = randomStream(8187);
  const noise = context.createBuffer(2, context.sampleRate * 4, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = 2 * rand() - 1;
  }
  for (const bus of [rain, surf, wind, market]) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(bus.filter);
    source.start(0, rand() * 3);
    nodes++;
  }
  const engine = [0.34, 0.13, 0.065].map((level, i) => {
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    gain.gain.value = level;
    osc.connect(gain).connect(motor.filter);
    osc.start();
    nodes += 2;
    return osc;
  });
  // Slightly inharmonic bronze partials share one envelope each for the
  // lifetime of the session. Arrival never allocates nodes or audio buffers.
  const partials = [
    [392, 0.29, 3.8],
    [784, 0.23, 2.7],
    [932, 0.108, 2],
    [1593, 0.109, 1.5],
    [2105, 0.062, 0.94],
    [2724, 0.042, 0.59],
    [3645, 0.022, 0.23],
  ].map(([hz, level, decay]) => {
    const tone = context.createOscillator(),
      envelope = context.createGain();
    tone.frequency.value = hz;
    envelope.gain.value = 0;
    tone.connect(envelope).connect(bell.filter);
    tone.start();
    nodes += 2;
    return { tone, envelope, level, decay };
  });
  return { context, master, rain, surf, wind, motor, market, bell, engine, partials, nodes };
}

export class Soundscape {
  private graph?: Graph;
  private seen = 0;
  private hidden = false;
  enabled = false;
  unavailable = false;
  volume = 0.62;
  bells = 0;

  restart() {
    this.seen = this.bells = 0;
    this.setHidden(true);
    this.setHidden(false);
  }
  get nodeCount() {
    return this.graph?.nodes ?? 0;
  }
  get status() {
    return this.graph?.context.state ?? 'silent';
  }

  async toggle() {
    if (this.unavailable) return;
    try {
      this.graph ??= createGraph(new AudioContext());
      this.enabled = !this.enabled;
      if (this.enabled) await this.graph.context.resume();
      this.level();
    } catch {
      this.enabled = false;
      this.unavailable = true;
      this.level();
    }
  }
  setVolume(v: number) {
    this.volume = clamp(v, 0, 1);
    this.level();
  }
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.level();
  }
  private level() {
    const g = this.graph;
    if (!g) return;
    const now = g.context.currentTime;
    const amount = this.enabled && !this.hidden ? this.volume : 0;
    g.master.gain.setTargetAtTime(amount, now, 0.022);
    if (!amount)
      for (const { envelope } of g.partials) {
        envelope.gain.cancelScheduledValues(now);
        envelope.gain.setTargetAtTime(0, now, 0.009);
      }
  }

  arrival(id: number) {
    if (id <= this.seen) return;
    this.seen = id;
    const g = this.graph;
    if (!g || !this.enabled || this.hidden || this.volume === 0 || g.context.state !== 'running') return;
    const now = g.context.currentTime;
    this.bells++;
    for (const { envelope, level, decay } of g.partials) {
      const gain = envelope.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(0.00001, now);
      gain.exponentialRampToValueAtTime(level, now + 0.008);
      gain.exponentialRampToValueAtTime(0.00001, now + decay);
      gain.setValueAtTime(0, now + decay + 0.01);
    }
  }

  update(f: Frame, camera: PerspectiveCamera) {
    const g = this.graph;
    if (!g || !this.enabled || this.hidden) return;
    const now = g.context.currentTime;
    const ramp = (p: AudioParam, v: number) => p.setTargetAtTime(v, now, 0.078);
    const listener = camera.position;
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const cover = shelter(listener) * clamp((6.5 - listener.y) * 0.5, 0, 1);
    const position = (bus: Voice, x: number, z: number, r: number, level: number) => {
      const source = new Vector3(x, 1.5, z).sub(listener);
      const d = source.length();
      ramp(bus.pan.pan, clamp(source.dot(right) / Math.max(2, d), -0.93, 0.93));
      ramp(bus.gain.gain, (level * r) / (d + r));
    };
    const { time: t, gust: w, ship } = f;
    ramp(g.rain.gain.gain, (0.066 + 0.039 * w) * (1 - 0.4 * cover));
    ramp(g.rain.filter.frequency, 8400 - 7100 * cover);
    ramp(g.wind.gain.gain, (0.06 + 0.41 * w * w) * (1 - 0.82 * cover));
    ramp(g.wind.filter.frequency, 180 + 415 * w);
    ramp(g.wind.pan.pan, Math.sin(t * 0.31) * 0.48);
    position(g.surf, listener.x, -2, 9, 0.27 + 0.066 * Math.sin(t * 1.37));
    position(g.market, -9, 7, 4, 0.01 + 0.096 * cover * (1 + 0.32 * Math.sin(t * 5.6)));
    const speed = Math.min(1, ship.speed / 6);
    const frequency = 38 + speed * 46 + Math.sin(t * 13) * 0.66;
    for (const [i, o] of g.engine.entries()) ramp(o.frequency, frequency * [1, 2.01, 3.03][i]);
    ramp(g.motor.filter.frequency, 490 - 230 * cover + speed * 340);
    position(g.motor, ship.x, ship.z, 9, 0.115 + speed * 0.49);
    position(g.bell, SIGNAL.x, SIGNAL.z, 26, 0.86);
    ramp(g.bell.filter.frequency, 9400 - 6200 * cover);
  }
}
