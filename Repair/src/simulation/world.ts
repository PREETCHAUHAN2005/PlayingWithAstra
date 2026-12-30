import { DT } from './clock.ts';
import { Ferry, blendShip } from './ferry.ts';
import type { Ship, Service } from './ferry.ts';
import { START, SWITCH, RANGE, distance, move, neutral, blendPlayer } from './harbour.ts';
import type { Player, Controls } from './harbour.ts';
import { mix, randomStream, smooth, TAU } from './math.ts';

export interface Frame {
  stride: { phase: number; forward: number; right: number };
  time: number;
  player: Player;
  ship: Ship;
  state: Service;
  gust: number;
  sweep: number;
}

export class World {
  readonly seed: number;
  readonly ferry = new Ferry();
  readonly player = { ...START };
  tick = 0;
  gust = 0;
  private oldGust = 0;
  private oldPlayer = { ...START };
  private oldShip = { ...this.ferry.pose };
  private random: () => number;
  private from = 0.22;
  private to = 0.86;
  private windStart = 0;
  private windEnd = 225;
  private stride = { phase: 0, forward: 0, right: 0 };
  private previousStride = { ...this.stride };
  constructor(seed = 731) {
    this.seed = seed;
    this.random = randomStream(seed);
    this.gust = this.oldGust = this.from;
    this.to = 0.65 + 0.35 * this.random();
  }

  // Explicit restart only for a user-requested repeatable benchmark.
  // Object identity, the renderer, scheduler and audio graph persist.
  restart() {
    this.stride = { phase: 0, forward: 0, right: 0 };
    Object.assign(this.previousStride, this.stride);
    this.tick = this.windStart = 0;
    this.windEnd = 225;
    this.random = randomStream(this.seed);
    this.gust = this.oldGust = this.from = 0.22;
    this.to = 0.65 + 0.35 * this.random();
    Object.assign(this.player, START);
    Object.assign(this.oldPlayer, START);
    this.ferry.restart();
    this.oldShip = this.ferry.pose;
  }
  get inReach() {
    return distance(this.player, SWITCH) <= RANGE;
  }
  call() {
    return this.inReach && this.ferry.call(this.tick);
  }
  look(yaw: number, pitch: number) {
    this.player.yaw += yaw;
    this.player.pitch = Math.max(-1.38, Math.min(1.35, this.player.pitch + pitch));
    this.oldPlayer.yaw = this.player.yaw;
    this.oldPlayer.pitch = this.player.pitch;
  }
  step(input: Controls = neutral()) {
    Object.assign(this.oldPlayer, this.player);
    this.oldShip = this.ferry.pose;
    this.oldGust = this.gust;
    this.tick++;
    move(this.player, input, DT);
    // Cosmetic gait follows actual displacement, including sliding at walls.
    Object.assign(this.previousStride, this.stride);
    const dx = this.player.x - this.oldPlayer.x,
      dz = this.player.z - this.oldPlayer.z;
    const sin = Math.sin(this.player.yaw),
      cos = Math.cos(this.player.yaw);
    const distanceMoved = Math.hypot(dx, dz);
    const scale = Math.max(distanceMoved, 3.2 * DT);
    this.stride.phase += distanceMoved * (input.run ? 2.78 : 3.7);
    this.stride.forward = mix(this.stride.forward, (-dx * sin - dz * cos) / scale, 0.3);
    this.stride.right = mix(this.stride.right, (dx * cos - dz * sin) / scale, 0.3);
    this.ferry.advance(this.tick);
    if (this.tick >= this.windEnd) {
      this.windStart = this.tick;
      this.windEnd += Math.round(135 + 210 * this.random());
      this.from = this.to;
      this.to = this.from > 0.52 ? 0.1 + 0.28 * this.random() : 0.64 + 0.36 * this.random();
    }
    this.gust = mix(
      this.from,
      this.to,
      smooth((this.tick - this.windStart) / (this.windEnd - this.windStart)),
    );
  }

  render(alpha = 1): Frame {
    const time = Math.max(0, this.tick + alpha - 1) * DT;
    return {
      time,
      stride: {
        phase: mix(this.previousStride.phase, this.stride.phase, alpha),
        forward: mix(this.previousStride.forward, this.stride.forward, alpha),
        right: mix(this.previousStride.right, this.stride.right, alpha),
      },
      player: blendPlayer(this.oldPlayer, this.player, alpha),
      ship: blendShip(this.oldShip, this.ferry.pose, alpha),
      state: this.ferry.state,
      gust: mix(this.oldGust, this.gust, alpha),
      sweep: ((time * TAU) / 8.8) % TAU,
    };
  }
  snapshot() {
    const { pose, state, arrivals, lastEvent, eventId } = this.ferry;
    return {
      tick: this.tick,
      seed: this.seed,
      player: { ...this.player },
      ship: { ...pose },
      state,
      arrivals,
      eventId,
      lastEvent: lastEvent && { ...lastEvent },
      gust: this.gust,
      sweep: this.render().sweep,
    };
  }
}
