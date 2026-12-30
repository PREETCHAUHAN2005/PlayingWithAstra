import { Group } from 'three';
import type { Frame } from '../simulation/world.ts';
import { Shapes } from './geometry.ts';
import type { V } from './geometry.ts';
import { Lights, Signs } from './details.ts';
import { hull, lit } from './materials.ts';
import { randomStream } from '../simulation/math.ts';

const ivory = 0xffebbf,
  cream = 0xe5d6b0,
  red = 0xf13c19,
  blue = 0x163441,
  dark = 0x18232a,
  brass = 0xd79345;
const profile = [
  [-5.34, 1.18, 0.12],
  [-5.08, 1.59, 0.087],
  [-4.37, 1.85, 0.035],
  [-3.5, 1.89, 0],
  [1.76, 1.89, 0],
  [2.96, 1.75, 0.056],
  [4.02, 1.45, 0.15],
  [4.95, 0.82, 0.285],
  [5.64, 0.025, 0.49],
];

function body(q: Shapes) {
  const sections: [number, number, number, number][] = [
    [-0.53, 0.73, 0.9, 0x431f20],
    [0.04, 0.905, 0.54, 0xe03519],
    [0.54, 0.979, 0.22, red],
    [0.61, 0.986, 0.18, 0xab2616],
    [0.705, 0.988, 0.142, blue],
    [1.385, 1, 0.012, ivory],
    [1.465, 1.026, 0, dark],
    [1.533, 1.026, 0, 0x79402c],
    [1.59, 1, 0, cream],
  ];
  function point(i: number, j: number, side: number): V {
    const [x, w, rise] = profile[i],
      [y, scale, inset] = sections[j];
    const end = x > 2 ? (x - 2) / 3.64 : x < -3 ? (x + 3) / 2.3 : 0;
    return [x - end * inset, y + rise * (1 - inset), w * side * scale];
  }
  for (let i = 1; i < profile.length; i++) {
    for (const s of [-1, 1]) {
      for (let j = 1; j < sections.length; j++) {
        const a = point(i - 1, j - 1, s),
          b = point(i, j - 1, s),
          c = point(i, j, s),
          d = point(i - 1, j, s);
        if (s === 1) q.quad(a, b, c, d, sections[j][3]);
        else q.quad(d, c, b, a, sections[j][3]);
      }
      const a = point(i - 1, 8, s),
        b = point(i, 8, s);
      const c: V = [a[0], a[1] + 0.67, a[2]],
        d: V = [b[0], b[1] + 0.67, b[2]];
      if (i > 5 || i < 4) {
        q.rod(a, c, 0.029, ivory).rod(b, d, 0.029, ivory).rod(c, d, 0.034, ivory);
        q.rod([a[0], a[1] + 0.32, a[2]], [b[0], b[1] + 0.32, b[2]], 0.016, cream);
      }
    }
    q.quad(point(i - 1, 8, -1), point(i - 1, 8, 1), point(i, 8, 1), point(i, 8, -1), 0x956346);
  }
  for (const i of [0, profile.length - 1]) {
    for (let j = 1; j < sections.length; j++) {
      q.quad(
        point(i, j - 1, -1),
        point(i, j - 1, 1),
        point(i, j, 1),
        point(i, j, -1),
        sections[j][3],
        true,
      );
    }
  }
  for (const x of [-5.34, 5.6]) {
    const y = x < 0 ? 2.36 : 2.75;
    if (x < 0)
      for (let i = 0; i < 3; i++) q.rod([x, y - i * 0.29, -1.18], [x, y - i * 0.29, 1.18], 0.022, ivory);
    else q.rod([x, 2, 0], [x, 3.35, 0], 0.04, cream);
  }
}

function cabins(q: Shapes, w: Shapes, b: Lights, signs: Signs) {
  const rand = randomStream(1352);
  q.box([-0.87, 2.47, 0], [6.92, 1.8, 2.79], blue);
  q.box([-0.87, 1.87, 0], [6.99, 0.67, 2.86], cream);
  q.box([-0.88, 2.11, 0], [7.02, 0.07, 2.92], red);
  q.box([-0.6, 3.36, 0], [8.25, 0.18, 3.7], ivory);
  q.box([-0.6, 3.47, 0], [8.29, 0.078, 3.72], red);
  q.box([-0.6, 3.53, 0], [8.34, 0.07, 3.75], blue);
  for (const side of [-1, 1]) {
    const angle = side === 1 ? 0 : Math.PI;
    const z = side * 1.407;
    for (let i = 0; i < 10; i++) {
      const x = -3.95 + i * 0.686;
      const shade = [0xffb24d, 0xffde88, 0xffc066, 0xffe7a9, 0xe9973d][i % 5];
      w.box([x, 2.666, z], [0.557, 0.865, 0.03], shade);
      q.box([x, 2.994, z * 1.017], [0.58, 0.042, 0.032], 0x7b593a);
      q.box([x, 2.305, z * 1.016], [0.563, 0.105, 0.032], 0x855632);
      q.box([x - 0.319, 2.66, z * 1.014], [0.072, 1.08, 0.076], ivory);
      if (i % 3 !== 0) {
        const dx = 0.14 * (rand() - 0.5);
        q.oval([x + dx, 2.55 + rand() * 0.085, z * 1.018], [0.094, 0.106, 0.035], 0x664631);
        q.oval([x + dx, 2.397, z * 1.018], [0.167, 0.13, 0.029], 0x654330);
      }
      if (i % 2 === 0) b.add([x, 2.7, z * 1.18], 0.94, 0xff922f, 0.31);
    }
    for (const x of [-4.58, -3.69, -1.97, 0.85, 2.67, 3.38]) {
      q.cylinder([x, 2.45, side * 1.7], 0.042, 1.74, ivory, 7);
    }
    for (let j = 0; j < 2; j++)
      q.rod([-4.52, 1.89 + j * 0.27, side * 1.798], [3.04, 1.89 + j * 0.27, side * 1.798], 0.022, ivory);
    signs.add([-0.37, 1.052, side * 1.903], 1.98, 0.599, 'F-07', angle, {
      fg: '#11293a',
      bg: '#f5e1b6',
    });
    signs.add([1.79, 3.96, side * 1.256], 1.33, 0.47, 'F-07', angle, {
      fg: '#fff2cc',
      bg: '#123546',
      border: '#ffe7b2',
    });
    for (const x of [-4, -2.03, 1.4, 2.72]) {
      const zz = side * (x < -3 ? 1.941 : x > 2.4 ? 1.88 : 1.987);
      q.ring([x, 1.15, zz], 0.254, 0.087, 0x101920, [0, 0, 0], 18);
      q.ring([x, 1.15, zz + 0.047 * side], 0.248, 0.039, 0x263137, [0, 0, 0], 18);
      q.rod([x, 1.41, zz], [x - 0.2, 1.74, zz * 0.949], 0.019, 0xb88c59);
      q.rod([x, 1.41, zz], [x + 0.15, 1.74, zz * 0.949], 0.014, brass);
    }
    for (const x of [-3.03, 2.46]) {
      const zz = side * 1.855;
      q.ring([x, 2.28, zz], 0.29, 0.082, red, [0, 0, 0], 24);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        q.box([x + Math.cos(a) * 0.29, 2.28 + Math.sin(a) * 0.29, zz], [0.168, 0.136, 0.154], ivory, [
          0,
          0,
          a,
        ]);
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = -4.54 + i * 0.724;
      q.rod([x, 3.54, side * 1.69], [x, 4.22, side * 1.69], 0.022, ivory);
    }
    for (const y of [3.85, 4.22]) q.rod([-4.54, y, side * 1.69], [0.57, y, side * 1.69], 0.023, ivory);
    for (const x of [-3.02, -1.16]) {
      q.cylinder([x, 3.89, side * 1.03], 0.294, 1.17, ivory, 12, 0.294, [0, 0, Math.PI / 2]);
      for (const i of [-1, 1])
        q.cylinder([x + 0.36 * i, 3.89, side * 1.03], 0.303, 0.081, red, 14, 0.303, [0, 0, Math.PI / 2]);
    }
    const nav = side === 1 ? 0x57ffac : 0xff3c29;
    w.oval([2.91, 5.33, side * 1.25], [0.074, 0.109, 0.079], nav);
    b.add([2.91, 5.36, side * 1.25], 0.86, nav, 1.04);
  }

  // Non-overlapping courses prevent coincident wheelhouse faces flashing.
  q.box([1.88, 3.91, 0], [2.72, 0.76, 2.47], ivory);
  q.box([1.88, 4.69, 0], [2.72, 0.8, 2.47], blue);
  q.box([1.88, 4.295, 0], [2.82, 0.066, 2.56], 0x925531);
  q.box([1.88, 4.337, 0], [2.86, 0.019, 2.59], brass);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      q.box([0.817, 3.806 + j * 0.076, 1.244 * s], [0.277, 0.033, 0.046], 0x564439);
      q.box([2.931, 3.806 + j * 0.076, 1.244 * s], [0.277, 0.033, 0.046], 0x564439);
    }
    q.box([1.88, 5.281, s * 1.221], [2.97, 0.025, 0.027], 0x9c6953);
    q.rod([3.93, 1.802, 0.48 * s], [4.31, 1.797, 0.48 * s], 0.027, brass);
  }
  // Ribbed roof, ventilator and framed foredeck hatch.
  for (let j = 0; j < 7; j++) q.box([0.55 + j * 0.443, 5.295, 0], [0.032, 0.022, 2.35], 0x426271);
  q.box([2.27, 5.327, 0], [0.72, 0.12, 0.81], 0x344652);
  for (let j = 0; j < 7; j++) q.box([2.27, 5.404, -0.314 + j * 0.105], [0.65, 0.034, 0.053], cream);
  q.box([3.91, 1.815, 0], [0.76, 0.082, 0.8], blue, [0, 0, 0.101]);
  q.box([3.91, 1.861, 0], [0.682, 0.038, 0.701], 0xb57b46, [0, 0, 0.101]);
  for (let i = -2; i <= 2; i++)
    q.box([3.91, 1.883, i * 0.126], [0.64, 0.015, 0.017], 0x64422e, [0, 0, 0.101]);
  q.box([1.894, 5.11, 0], [3.14, 0.146, 2.85], ivory);
  q.box([1.894, 5.218, 0], [3.19, 0.086, 2.88], red);
  q.box([1.894, 5.27, 0], [3.11, 0.034, 2.79], blue);
  for (let i = 0; i < 4; i++) {
    const x = 0.913 + i * 0.646,
      z = -0.92 + i * 0.612;
    for (const s of [-1, 1]) {
      w.box([x, 4.72, s * 1.245], [0.525, 0.539, 0.039], i < 2 ? 0xffd887 : 0xffb951);
      q.box([x - 0.294, 4.712, s * 1.273], [0.059, 0.707, 0.072], cream);
      w.box([1.88 + 1.374 * s, 4.706, z], [0.038, 0.532, 0.522], i % 2 ? 0xffcb71 : 0xffb452);
      q.box([1.88 + 1.403 * s, 4.891, z], [0.026, 0.032, 0.525], 0x674026);
    }
    w.box([2.611, 2.711, z], [0.055, 0.83, 0.492], 0xffc361);
  }
  for (const x of [-4.33, 2.63]) {
    q.box([x, 2.516, 0], [0.058, 1.87, 0.83], 0x495f60);
    w.box([x + (x < 0 ? -0.04 : 0.04), 2.777, 0], [0.027, 0.637, 0.565], 0xfec376);
  }
  for (const s of [-1, 1]) {
    const z = s * 0.93;
    q.cylinder([4.31, 1.88, z], 0.088, 0.31, blue, 8);
    q.cylinder([4.31, 2.035, z], 0.144, 0.053, dark, 12);
    w.oval([3.294, 4.13, z], [0.057, 0.12, 0.12], 0xffefbf);
    b.add([3.4, 4.14, z], 1.1, 0xffb956, 0.85);
    b.add([1.78, 4.72, 1.42 * s], 1.55, 0xffc24e, 0.55);
  }
}

function roof(q: Shapes, w: Shapes, b: Lights) {
  q.cylinder([-1.72, 5.365, 0], 0.458, 0.026, 0x060e17, 20);
  for (const y of [4.241, 4.973, 5.294])
    q.cylinder([-1.72, y, 0], y > 5.1 ? 0.566 : 0.506, 0.03, brass, 20);
  q.cylinder([-1.72, 4.36, 0], 0.479, 1.67, blue, 20);
  q.cylinder([-1.72, 4.62, 0], 0.49, 0.81, red, 20);
  q.cylinder([-1.72, 5.061, 0], 0.495, 0.145, ivory, 20);
  q.cylinder([-1.72, 5.23, 0], 0.553, 0.246, dark, 20);
  for (const x of [-3.66, -0.27]) {
    q.cylinder([x, 3.97, 0], 0.153, 0.79, cream);
    q.rod([x, 4.36, 0], [x + 0.31, 4.36, 0], 0.121, ivory, 12, 0.239);
    q.rod([x + 0.315, 4.36, 0], [x + 0.333, 4.36, 0], 0.188, dark);
  }
  q.rod([1.12, 5.27, 0], [1.12, 7.61, 0], 0.053, ivory, 9, 0.032);
  q.rod([1.12, 6.43, -0.96], [1.12, 6.43, 0.96], 0.039, cream);
  q.rod([2.55, 5.28, 0.63], [2.55, 6.61, 0.63], 0.015, blue);
  q.rod([2.55, 5.28, -0.63], [2.55, 6.61, -0.63], 0.015, blue);
  q.rod([-4.45, 3.52, 0], [-4.77, 5.7, 0], 0.047, ivory, 8, 0.029);
  q.wire([-4.77, 5.66, 0], [1.12, 7.39, 0], 0.416, 0.014, dark);
  q.wire([1.12, 7.39, 0], [5.61, 3.35, 0], 0.32, 0.012, dark);
  for (let i = 1; i < 13; i++) {
    const t = i / 13,
      x = -4.77 + 5.89 * t,
      y = 5.66 + t * 1.73 - 4 * t * (1 - t) * 0.416;
    q.quad(
      [x - 0.103, y - 0.012, 0],
      [x + 0.119, y + 0.044, 0],
      [x - 0.046, y - 0.24, 0.042],
      [x - 0.047, y - 0.235, 0.044],
      [red, ivory, 0x1884a1, brass][i % 4],
      true,
    );
  }
  q.quad([-4.75, 5.51, 0], [-5.26, 5.448, 0.085], [-5.18, 5.12, 0.18], [-4.706, 5.19, 0], red, true);
  for (const p of [
    [1.12, 7.64, 0],
    [-4.77, 5.72, 0],
  ] as V[]) {
    w.oval(p, [0.091, 0.097, 0.091], 0xffedbe);
    b.add(p, 1.15, 0xffba44, 1);
  }
}

export class Vessel {
  readonly group = new Group();
  constructor() {
    const q = new Shapes(),
      w = new Shapes(),
      b = new Lights(),
      signs = new Signs();
    body(q);
    cabins(q, w, b, signs);
    roof(q, w, b);
    q.finish(this.group, hull);
    w.finish(this.group, lit);
    b.finish(this.group);
    signs.finish(this.group);
  }
  update({ ship, time: t, gust }: Frame, motion: number) {
    const sea = (0.55 + gust * 0.4) * motion;
    this.group.position.set(ship.x, 0.057 * Math.sin(t * 1.77) * sea, ship.z);
    this.group.rotation.set(
      0.024 * sea * Math.sin(t * 1.39),
      ship.heading,
      0.012 * sea * Math.cos(t * 1.72),
      'YXZ',
    );
  }
}
