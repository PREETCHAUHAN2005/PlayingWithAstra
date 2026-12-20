import { BERTH } from './harbour.ts';
import { clamp, mix, mixAngle, mod, smooth } from './math.ts';
import { DT } from './clock.ts';

export type Service = 'Cruising' | 'Called' | 'Docked' | 'Departing';
export type Ship = { x: number; z: number; heading: number; speed: number };
export type HarbourEvent = { id: number; tick: number; type: Service };
const WEST = -14,
  EAST = 22.5,
  RADIUS = 9.5,
  NEAR = -10.4;
const LINE = EAST - WEST,
  ARC = Math.PI * RADIUS;
export const LAP = 2 * (LINE + ARC);
const STOP = BERTH.x - WEST;
const RELEASE = EAST - BERTH.x;
const TIE_UP_TICKS = 240;

// Station increases along the near straight, eastern turn, far straight and
// western turn. Both berth diversions meet the circuit with the same tangent.
export function route(station: number, offset = 0, slope = 0) {
  const s = mod(station, LAP);
  // Stern and bow thrusters let the boat crab sideways beside the berth.
  // Limit yaw so the ends and fenders stay clear of the pier.
  if (s < LINE) return { x: WEST + s, z: NEAR + offset, heading: -Math.atan(slope * 0.44) };
  if (s < LINE + ARC) {
    const a = (s - LINE) / RADIUS;
    return { x: EAST + RADIUS * Math.sin(a), z: NEAR - RADIUS + RADIUS * Math.cos(a), heading: a };
  }
  if (s < 2 * LINE + ARC) return { x: EAST - (s - LINE - ARC), z: NEAR - 2 * RADIUS, heading: Math.PI };
  const a = (s - 2 * LINE - ARC) / RADIUS;
  return {
    x: WEST - RADIUS * Math.sin(a),
    z: NEAR - RADIUS - RADIUS * Math.cos(a),
    heading: Math.PI + a,
  };
}

function diversion(remaining: number, length: number, sign: number) {
  const u = clamp((length - remaining) / (length - 2.6), 0, 1);
  const height = BERTH.z - NEAR;
  return { offset: height * smooth(u), slope: (sign * height * 6 * u * (1 - u)) / (length - 2.6) };
}

interface Journey {
  start: number;
  length: number;
  elapsed: number;
  duration: number;
  from: number;
  to: number;
  cruise: number;
  up: number;
  down: number;
}

// Integrate two smoothstep velocity ramps analytically. The middle cruise
// duration satisfies the distance constraint even for a call just past cutoff.
function plan(start: number, length: number, from: number, to: number): Journey {
  const cruise = Math.min(6.35, Math.max(1.95, length * 0.165));
  const rise = to > 0 ? 2.7 : 3.25,
    fall = to > 0 ? 3.1 : 4.55;
  const scale = Math.min(1, (1.94 * length) / ((from + cruise) * rise + (to + cruise) * fall));
  const up = rise * scale,
    down = fall * scale;
  const ramps = 0.5 * ((from + cruise) * up + (to + cruise) * down);
  const duration = up + down + (length - ramps) / cruise;
  return { start, length, elapsed: 0, duration, from, to, cruise, up, down };
}
function integrated(u: number) {
  return u * u * u * (1 - 0.5 * u);
}
function sample(j: Journey) {
  const { elapsed: t, duration, up, down, cruise, from, to, length } = j;
  if (t < up) {
    const u = t / up;
    return {
      distance: from * t + (cruise - from) * up * integrated(u),
      speed: mix(from, cruise, smooth(u)),
    };
  }
  if (t > duration - down) {
    const left = duration - t,
      u = left / down;
    return {
      distance: length - to * left - (cruise - to) * down * integrated(u),
      speed: mix(to, cruise, smooth(u)),
    };
  }
  return { distance: 0.5 * (from + cruise) * up + cruise * (t - up), speed: cruise };
}

export class Ferry {
  station = -5.65 - WEST;
  pose: Ship = { ...route(this.station), speed: 0.86 };
  state: Service = 'Cruising';
  eventId = 0;
  arrivals = 0;
  lastEvent?: HarbourEvent;
  private trip?: Journey;
  private tied = 0;

  restart() {
    this.station = -5.65 - WEST;
    this.pose = { ...route(this.station), speed: 0.86 };
    this.state = 'Cruising';
    this.trip = undefined;
    this.tied = this.eventId = this.arrivals = 0;
    this.lastEvent = undefined;
  }

  private emit(type: Service, tick: number) {
    this.state = type;
    if (type === 'Docked') this.arrivals++;
    this.lastEvent = { id: ++this.eventId, type, tick };
  }

  call(tick: number) {
    if (this.state !== 'Cruising') return false;
    let distance = mod(STOP - this.station, LAP);
    // Too late to turn in safely? Make the next approach around the basin.
    if (distance < 10) distance += LAP;
    this.trip = plan(this.station, distance, this.pose.speed, 0);
    this.emit('Called', tick);
    return true;
  }

  advance(tick: number) {
    if (this.state === 'Docked') {
      if (++this.tied >= TIE_UP_TICKS) {
        this.trip = plan(STOP, RELEASE, 0, 2.8);
        this.emit('Departing', tick);
      }
      return;
    }
    if (!this.trip) {
      const target = 0.86 + 1.94 * smooth((Math.abs(this.station - 13) - 6) / 9);
      const speed = mix(this.pose.speed, target, 0.024);
      this.station = mod(this.station + speed * DT, LAP);
      this.pose = { ...route(this.station), speed };
      return;
    }
    const trip = this.trip;
    trip.elapsed = Math.min(trip.elapsed + DT, trip.duration);
    const { distance, speed } = sample(trip);
    const approaching = this.state === 'Called';
    const { offset, slope } = approaching
      ? diversion(trip.length - distance, Math.min(20, trip.length), 1)
      : diversion(distance, RELEASE, -1);
    this.station = mod(trip.start + distance, LAP);
    this.pose = { ...route(this.station, offset, slope), speed: speed * Math.hypot(1, slope) };
    if (trip.elapsed >= trip.duration) {
      this.trip = undefined;
      this.tied = 0;
      this.emit(approaching ? 'Docked' : 'Cruising', tick);
    }
  }
}
export const blendShip = (a: Ship, b: Ship, t: number): Ship => ({
  x: mix(a.x, b.x, t),
  z: mix(a.z, b.z, t),
  heading: mixAngle(a.heading, b.heading, t),
  speed: mix(a.speed, b.speed, t),
});
