import { neutral } from './simulation/harbour.ts';
import type { World } from './simulation/world.ts';
import type { CameraRig, View } from './camera.ts';

export type Sample = { ms: number; calls: number; triangles: number; mode: View };
export const warmupMs = 10000;
export const durationMs = 60000;

function percentile(sorted: number[], p: number) {
  return sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
}

export function summarize(samples: Sample[]) {
  const deltas = samples.map((sample) => sample.ms).sort((a, b) => a - b);
  const count = deltas.length;
  if (!count) return null;
  const elapsedSeconds = deltas.reduce((n, delta) => n + delta, 0) / 1000;
  const fps = count / elapsedSeconds;
  const mid = Math.floor(count / 2);
  const average = (key: 'calls' | 'triangles') => samples.reduce((sum, s) => sum + s[key], 0) / count;
  const peak = (key: 'calls' | 'triangles') => samples.reduce((v, s) => Math.max(v, s[key]), 0);
  return {
    count,
    elapsedSeconds,
    fps,
    gapTo60: 60 - fps,
    medianMs: count % 2 ? deltas[mid] : (deltas[mid - 1] + deltas[mid]) / 2,
    p95Ms: percentile(deltas, 0.95),
    worstMs: deltas[count - 1],
    over33_3ms: deltas.filter((v) => v > 33.3).length,
    meanDrawCalls: average('calls'),
    peakDrawCalls: peak('calls'),
    meanTriangles: average('triangles'),
    peakTriangles: peak('triangles'),
  };
}

// The route feeds ordinary simulation inputs and camera requests. Performance
// measurements always come from foreground rendered frames, never tick count.
export class Route {
  mode: View = 'walk';
  private start = 0;
  private leg = 0;
  private walkTick?: number;
  private recordingStart?: number;
  called = false;
  elapsed = 0;
  begin(ms: number) {
    this.start = ms;
    this.leg = 0;
    this.walkTick = this.recordingStart = undefined;
    this.called = false;
    this.elapsed = 0;
    this.mode = 'walk';
  }
  update(ms: number, world: World, rig: CameraRig, change: (mode: View) => void) {
    this.elapsed = ms - this.start;
    // Align the three legs with the recorder's actual first post-warm-up frame.
    if (this.elapsed >= warmupMs) this.recordingStart ??= ms;
    const t = (ms - (this.recordingStart ?? this.start + warmupMs)) / 1000;
    if (t >= 0) this.walkTick ??= world.tick;
    const leg = t < -7 ? 0 : t < -4 ? 1 : t < -2 ? 2 : t < 20 ? 3 : t < 40 ? 4 : 5;
    if (leg !== this.leg) {
      this.leg = leg;
      this.mode = (['walk', 'map', 'inspect', 'walk', 'map', 'inspect'] as View[])[leg];
      change(this.mode);
    }
    const p = world.tick / 60;
    if (leg === 4) {
      rig.map.x = 3 + 7 * Math.sin(0.57 * p);
      rig.map.z = -14 + 4 * Math.cos(0.39 * p);
      rig.map.zoom = 1.28 + 0.27 * Math.sin(0.44 * p);
    }
    if (leg === 5) {
      rig.orbit.angle = 0.48 + Math.sin(0.45 * p) * 0.81;
      rig.orbit.elevation = 0.29 + 0.125 * Math.sin(0.79 * p);
      rig.orbit.zoom = 1 + 0.26 * Math.cos(0.52 * p);
    }
  }

  input(world: World) {
    const input = neutral();
    if (this.leg !== 3 || this.walkTick === undefined) return input;
    const i = world.tick - this.walkTick;
    if (i < 114) {
      input.forward = 1;
      input.right = i < 60 ? 1 : 0;
    } else if (i === 114) this.called = world.call();
    else if (i < 265) input.yaw = -0.265;
    else if (i < 445) input.yaw = 0.566;
    else if (i < 620) input.forward = 1;
    else if (i < 795) input.forward = -1;
    else if (i < 981) input.yaw = -0.477;
    else if (i < 1081) input.right = 1;
    else input.yaw = 0.21;
    return input;
  }
}

export class Recorder {
  samples: Sample[] = [];
  private first?: number;
  private last = 0;
  warmup = 0;
  frame(ms: number, elapsed: number, mode: View, calls: number, triangles: number) {
    if (elapsed < warmupMs) return false;
    if (this.first === undefined) {
      this.first = this.last = ms;
      this.warmup = elapsed;
      return false;
    }
    this.samples.push({ ms: ms - this.last, calls, triangles, mode });
    this.last = ms;
    return ms - this.first >= durationMs;
  }
  result() {
    const forMode = (name: View) => summarize(this.samples.filter((s) => s.mode === name));
    return {
      warmupSeconds: this.warmup / 1000,
      overall: summarize(this.samples)!,
      walking: forMode('walk'),
      map: forMode('map'),
      inspection: forMode('inspect'),
      samples: this.samples,
    };
  }
}
