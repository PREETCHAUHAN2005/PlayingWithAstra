import { clamp, mix, smooth } from './math.ts';

export interface Point {
  x: number;
  z: number;
}
export interface Player extends Point {
  yaw: number;
  pitch: number;
}
export interface Controls {
  forward: number;
  right: number;
  yaw: number;
  pitch: number;
  run: boolean;
}
export const neutral = (): Controls => ({ forward: 0, right: 0, yaw: 0, pitch: 0, run: false });
export const START: Player = { x: 0, z: 7.8, yaw: 0.105, pitch: -0.084 };
export const SWITCH = { x: 3.35, z: 1.28 };
export const SIGNAL = { x: 3.65, z: -3.81 };
export const LIGHTHOUSE = { x: 12.7, z: -46 };
export const BERTH = { x: 7.6, z: -7.18 };
export const RANGE = 2.35;
export const distance = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.z - p.z);
export const floor = (z: number) => 0.98 + 0.66 * clamp((z - 2.4) / 2.4, 0, 1);
export const eye = (z: number) => floor(z) + 1.66;
export const market = { left: -16.6, right: -2.55, front: 4.45, back: 12.75 };
export const pier = { left: 3.15, right: 12.65, front: -4.8, back: 0 };

export interface Block {
  left: number;
  right: number;
  front: number;
  back: number;
}
export const houses: Block[] = [
  { left: -1.05, right: 3.6, front: 10.65, back: 15.4 },
  { left: 6.7, right: 19.9, front: 7.15, back: 15.4 },
  { left: -16.6, right: -6.5, front: 12.3, back: 15.4 },
];
export const tables: Block[] = [
  { left: -14.5, right: -6.15, front: 4.45, back: 5.65 },
  { left: -15.3, right: -9, front: 8.35, back: 9.65 },
  { left: -6.6, right: -2.7, front: 8.35, back: 9.65 },
  { left: -5.15, right: -2.72, front: 4.4, back: 5.78 },
];
export const posts = [-16.35, -11.8, -7.25, -2.8].flatMap((x) => [4.66, 12.31].map((z) => ({ x, z })));
export const lanePoles = [16.69, 19.67].flatMap((z) => [-19.16, -6.36, 6.44].map((x) => ({ x, z })));
export const moorings = [
  { x: 2.61, z: 4.16 },
  { x: -4.85, z: 0.49 },
  { x: -10.3, z: 0.49 },
  { x: -17, z: 0.49 },
  { x: 6.37, z: -4.22 },
  { x: 11.97, z: -4.22 },
  { x: 15.1, z: 0.48 },
  { x: 19, z: 0.48 },
];
export const lamps = [
  { x: -6.4, z: 1.1 },
  { x: 6.4, z: 2.1 },
  { x: 15.7, z: 5.5 },
  { x: -14.9, z: 2.05 },
  { x: 4.3, z: 16.3 },
];
export const obstacles = [
  ...houses,
  ...tables,
  ...lanePoles.map(({ x, z }) => ({ left: x - 0.06, right: x + 0.06, front: z - 0.06, back: z + 0.06 })),
  ...[...posts, ...moorings, ...lamps, SWITCH, SIGNAL].map(({ x, z }) => ({
    left: x - 0.23,
    right: x + 0.23,
    front: z - 0.23,
    back: z + 0.23,
  })),
];
export const inBlock = (p: Point, b: Block, r = 0) =>
  p.x > b.left - r && p.x < b.right + r && p.z > b.front - r && p.z < b.back + r;
export function walkable(p: Point) {
  if (p.x < -18.6 || p.x > 19.35 || p.z > 19.65) return false;
  if (p.z < 0.33 && (p.z < pier.front + 0.34 || p.x < pier.left + 0.33 || p.x > pier.right - 0.33))
    return false;
  return !obstacles.some((b) => inBlock(p, b, 0.31));
}
export function shelter(p: Point) {
  const d = Math.min(p.x - market.left, market.right - p.x, p.z - market.front, market.back - p.z);
  return Math.max(smooth((d + 0.3) / 1.3), smooth((p.z - 15) / 2.5) * 0.38);
}

export function move(player: Player, input: Controls, dt: number) {
  player.yaw += input.yaw * dt * 1.78;
  player.pitch = clamp(player.pitch + input.pitch * dt * 1.42, -1.38, 1.35);
  const s = Math.sin(player.yaw),
    c = Math.cos(player.yaw);
  const speed = ((input.run ? 5.4 : 3.2) * dt) / Math.max(1, Math.hypot(input.right, input.forward));
  const x = player.x + speed * (input.right * c - input.forward * s);
  const z = player.z - speed * (input.right * s + input.forward * c);
  // Sliding the two axes separately prevents corner tunnelling at a fixed tick.
  if (walkable({ x, z: player.z })) player.x = x;
  if (walkable({ x: player.x, z })) player.z = z;
}

export function blendPlayer(a: Player, b: Player, t: number): Player {
  return {
    x: mix(a.x, b.x, t),
    z: mix(a.z, b.z, t),
    yaw: mix(a.yaw, b.yaw, t),
    pitch: mix(a.pitch, b.pitch, t),
  };
}
