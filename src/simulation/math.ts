export const TAU = Math.PI * 2;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export function smooth(x: number) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}
export const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const mixAngle = (a: number, b: number, u: number) => a + angleDelta(a, b) * u;
export const mod = (x: number, length: number) => ((x % length) + length) % length;

// Local streams keep decorative changes out of the simulation's random sequence.
export function randomStream(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
