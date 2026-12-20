import { CameraRig } from '../src/camera.ts';
import type { Pose, View } from '../src/camera.ts';
import { World } from '../src/simulation/world.ts';
import { DT, FixedClock } from '../src/simulation/clock.ts';
import { neutral } from '../src/simulation/harbour.ts';
import { angleDelta, randomStream } from '../src/simulation/math.ts';
import { Ferry, LAP } from '../src/simulation/ferry.ts';
import { houses, inBlock, LIGHTHOUSE, pier, walkable } from '../src/simulation/harbour.ts';
import type { HarbourEvent } from '../src/simulation/ferry.ts';

const degrees = 180 / Math.PI;
const opening = (tick: number) => ({
  ...neutral(),
  forward: tick < 114 ? 1 : 0,
  right: tick < 60 ? 1 : 0,
});

function difference(a: Pose, b: Pose) {
  return {
    positionM: a.position.distanceTo(b.position),
    rotationDeg: a.rotation.angleTo(b.rotation) * degrees,
    fovDeg: Math.abs(a.fov - b.fov),
  };
}

export function replay(switches: boolean) {
  const w = new World(731),
    clock = new FixedClock(),
    rig = new CameraRig(w.render(), 1366 / 768);
  const inputs = new Map<number, View>();
  const modes: View[] = ['map', 'walk', 'inspect', 'map', 'inspect', 'walk'];
  const rand = randomStream(1449);
  let time = 137;
  if (switches)
    for (let i = 0; i < 100; i++) {
      inputs.set(
        time,
        i === 99 ? 'inspect' : i === 98 ? 'map' : i === 97 ? 'walk' : modes[i % modes.length],
      );
      time += 5 + Math.floor(rand() * 47);
    }
  const ticks: ReturnType<World['snapshot']>[] = [],
    foreground: number[] = [],
    events: HarbourEvent[] = [];
  const cuts: ReturnType<typeof difference>[] = [],
    after: ReturnType<typeof difference>[] = [];
  let last = 0,
    interruptions = 0,
    age = Infinity;
  for (let i = 0; i <= 3600; i++) {
    const alpha = clock.frame((1000 * i) / 60, () => {
      const tick = w.tick;
      if ([114, 115, 1400, 1401].includes(tick) && w.call()) events.push(w.ferry.lastEvent!);
      w.step(opening(tick));
      const event = w.ferry.lastEvent;
      if (event?.tick === w.tick) events.push(event);
      ticks.push(w.snapshot());
    });
    foreground.push(w.tick);
    const f = w.render(alpha),
      before = rig.state.pose;
    rig.update(f, f.time - last);
    last = f.time;
    if (age < 3) after.push(difference(before, rig.state.pose));
    age++;
    const mode = inputs.get(i);
    if (mode) {
      if (rig.state.progress < 1) interruptions++;
      const start = rig.state.pose;
      rig.request(mode, f);
      rig.update(f, 0);
      cuts.push(difference(start, rig.state.pose));
      age = 0;
    }
  }
  return {
    ticks,
    foreground,
    events,
    requests: inputs.size,
    interruptions,
    cuts,
    after,
    mode: rig.state.mode,
    progress: rig.state.progress,
  };
}

function maxima<T extends Record<string, number>>(values: T[]) {
  return Object.fromEntries(
    Object.keys(values[0]).map((k) => [k, Math.max(...values.map((v) => v[k]))]),
  );
}
export function comparison() {
  const a = replay(false),
    b = replay(true);
  const deltas = a.ticks.map((v, i) => {
    const u = b.ticks[i];
    return {
      tick: Math.abs(v.tick - u.tick),
      positionM: Math.hypot(v.ship.x - u.ship.x, v.ship.z - u.ship.z),
      velocityMps: Math.abs(v.ship.speed - u.ship.speed),
      headingRad: Math.abs(angleDelta(v.ship.heading, u.ship.heading)),
      dockState: Number(v.state !== u.state),
      eventId: Math.abs(v.eventId - u.eventId),
      event: Number(JSON.stringify(v.lastEvent) !== JSON.stringify(u.lastEvent)),
      gust: Math.abs(v.gust - u.gust),
      lightPhaseRad: Math.abs(v.sweep - u.sweep),
    };
  });
  return {
    seed: 731,
    matchedTicks: deltas.length,
    matchedForegroundTimestamps: a.foreground.length,
    requests: b.requests,
    interruptions: b.interruptions,
    finalView: b.mode,
    progress: b.progress,
    maxForegroundTickDelta: Math.max(...a.foreground.map((t, i) => Math.abs(t - b.foreground[i]))),
    tolerance: 1e-9,
    maximumDifferences: maxima(deltas),
    beforeAfterRequest: maxima(b.cuts),
    firstThreeFrames: maxima(b.after),
    events: b.events,
  };
}

export function schedules() {
  return [30, 60, 144].map((hz) => {
    const w = new World(),
      clock = new FixedClock();
    for (let i = 0; i <= hz * 60; i++) clock.frame((i * 1000) / hz, () => w.step());
    return { hz, frames: hz * 60, seconds: 60, ticks: w.tick, dropped: clock.dropped };
  });
}

// Conservative plan-view sections include the overhanging tyre fenders and
// rubbing strake. Test the whole box edge even where the pier has no posts.
const outline = [
  [-5.34, 1.23],
  [-5.08, 1.64],
  [-4.37, 1.9],
  [-4.2, 2.05],
  [-3.5, 1.95],
  [-2.37, 2.09],
  [1.76, 2.1],
  [2.96, 1.98],
  [4.02, 1.5],
  [4.95, 0.87],
  [5.64, 0.05],
];
export function clearance() {
  let maxArrival = 0,
    minClearance = Infinity,
    maxStep = 0,
    maxSpeedStep = 0,
    roundTrips = 0;
  const step = 0.2;
  for (let station = 0; station < LAP; station += step) {
    const f = new Ferry();
    f.station = station;
    // Begin all samples directly on the route, including the call cutoff.
    f.advance(0);
    f.call(0);
    for (let j = 1; j < 3000; j++) {
      const last = f.pose;
      f.advance(j);
      const { x, z, heading, speed } = f.pose;
      maxStep = Math.max(maxStep, Math.hypot(x - last.x, z - last.z));
      maxSpeedStep = Math.max(maxSpeedStep, Math.abs(speed - last.speed));
      if (z > -12 && x > -3 && x < 20)
        for (const [h, w] of outline) {
          const near = z + Math.cos(heading) * w - Math.sin(heading) * h;
          const along = x + Math.cos(heading) * h + Math.sin(heading) * w;
          if (along >= pier.left && along <= pier.right)
            minClearance = Math.min(minClearance, pier.front - near);
        }
      if (f.lastEvent?.type === 'Docked') maxArrival = Math.max(maxArrival, f.lastEvent.tick);
      if (f.state === 'Cruising') {
        roundTrips++;
        break;
      }
    }
  }
  return {
    spacingM: step,
    samples: Math.ceil(LAP / step),
    roundTrips,
    maxArrivalTicks: maxArrival,
    maxArrivalSeconds: maxArrival * DT,
    minClearanceM: minClearance,
    maxStepM: maxStep,
    maxSpeedStepMps: maxSpeedStep,
  };
}

// Sample complete flights, including the market's four open sides and the
// shop corners. Model the fabric as a sloping roof with a 19 cm margin.
export function cameraSweep() {
  const w = new World(),
    rig = new CameraRig(w.render(), 16 / 9);
  let paths = 0,
    crossings = 0;
  for (let x = -18.55; x < 19.35; x += 0.46)
    for (let z = 0.38; z < 19.65; z += 0.47) {
      if (!walkable({ x, z })) continue;
      Object.assign(w.player, { x, z });
      w.step();
      const f = w.render();
      rig.restart(f);
      for (const mode of ['map', 'walk', 'inspect', 'walk'] as const) {
        rig.request(mode, f);
        paths++;
        let blocked = false;
        for (let j = 0; j < 96; j++) {
          rig.update(f, DT);
          const p = rig.state.pose.position;
          if (p.y < 8.11 && houses.some((b) => inBlock(p, b))) blocked = true;
          if (
            p.z > 3.26 &&
            p.z < 13.36 &&
            p.x > -17.16 &&
            p.x < -2.06 &&
            Math.abs(p.y - (6.11 - Math.abs(p.z - 8.32) * 0.199)) < 0.19
          )
            blocked = true;
        }
        if (blocked) crossings++;
      }
    }
  let minTowerDistanceM = Infinity;
  w.restart();
  rig.restart(w.render());
  rig.request('inspect', w.render());
  for (let i = 0; i < 9000; i++) {
    w.step();
    rig.update(w.render(), DT);
    const p = rig.camera.position;
    minTowerDistanceM = Math.min(minTowerDistanceM, Math.hypot(p.x - LIGHTHOUSE.x, p.z - LIGHTHOUSE.z));
  }
  return { walkLocations: paths / 4, paths, crossings, trackingTicks: 9000, minTowerDistanceM };
}
